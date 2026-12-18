const { redisClient } = require('../config/redis');
const db = require('../config/db');
const { removeRoom, rankRatings } = require('../util/room');
const { getRoom, updateRoomInList, wrongPassword, isWatcher, watchRoom } = require('./helpers');

// The events that change a room are handled one at a time for each room: each one reads the room and saves it again, so two at once (a move and the checkmate) could overwrite each other
const roomQueues = {};

const inOrder = (roomId, task) => {
    const run = (roomQueues[roomId] || Promise.resolve()).then(task);

    roomQueues[roomId] = run.catch(() => {});

    return run;
}

// Saves a finished game in the database: only the games of registered players (a guest has no user in the database)
const saveGame = (room, startedAt, winnerName) => {
    let [light, black] = room.players;
    let winner = room.players.find(player => player.username === winnerName); // no winner in a draw

    if (light.id && black.id) {
        db.query('INSERT INTO games(timer, moves, user_id_light, user_id_black, started_at, winner) VALUES(?, ?, ?, ?, ?, ?)',
            [String(room.time), JSON.stringify(room.moves), light.id, black.id, startedAt || room.startedAt || new Date(), winner ? winner.id : 0],
            async (err) => {
                if (err) {
                    console.log(err);
                    return;
                }

                // the lists of played games kept in Redis are old now
                await redisClient.del([`${light.id}-played-games`, `${black.id}-played-games`]);
            })
    }
}

// The points a player gets for a game, like the Elo rating in chess: beating a stronger player gives more points, beating a weaker one gives less (at most 32)
const getPointsChange = (points, opponentPoints, result) => {
    const expectedResult = 1 / (1 + 10 ** ((opponentPoints - points) / 400));

    return Math.round(32 * (result - expectedResult));
}

// Registers the events of a game in a room: details, saving or ending the room, chat, moves, timers and the end of the game
module.exports = (io, socket) => {
    // Only the players of a room can change it
    const isPlayer = (roomId) => socket.data.playerOf === roomId;

    // Like socket.on, for an event of a player whose first argument is the room id; the watchers then ask for the game again
    const onRoom = (event, handler) => socket.on(event, (roomId, ...args) => isPlayer(roomId) && inOrder(roomId, async () => {
        await handler(roomId, ...args);
        io.to(watchRoom(roomId)).emit('game-updated');
    }))

    // Sends the room's players and time to the client (a watcher gets only the names, without the chat)
    socket.on("get-game-details", async (roomId, user, password = null) => {
        try {
            let room = await getRoom(roomId);

            if (room && user && !wrongPassword(room, password)) {
                let details = { players: room.players, time: room.time, moves: room.moves, messages: room.messages || [], gameFinished: !!room.gameFinished, paused: !!room.paused, pausedTimes: room.pausedTimes, drawOffer: room.drawOffer }

                if (isWatcher(room, user)) {
                    details = { ...details, watching: true, players: room.players.map(({ username }) => ({ username })), messages: [], drawOffer: null }
                }

                socket.emit("receive-game-details", details)
            }
        } catch (err) {
            console.log(err);
        }
    })

    // The player chose to continue: the room (without a timer) is saved and stays even when everyone closes the browser
    socket.on("keep-room", async (roomId) => {
        if (!isPlayer(roomId)) return;

        try {
            let room = await getRoom(roomId);

            if (room && !room.time) {
                room.saved = true;
                await redisClient.set(roomId, JSON.stringify(room));
                await updateRoomInList(room);
            }
        } catch (err) {
            console.log(err);
        }
    })

    // The player chose to end the game: the room is removed even if it was saved, then the client is told it can leave
    socket.on("end-game", async (roomId, callback) => {
        try {
            const room = await getRoom(roomId);
            const reply = await redisClient.get(socket.id);

            if (room && reply && isPlayer(roomId)) {
                await removeRoom(roomId, JSON.parse(reply).user_rank);

                io.emit("rooms-updated")
            }
        } catch (err) {
            console.log(err);
        }

        callback()
    })

    // Relays a chat message to the players of the room (nobody outside the room receives it)
    socket.on('send-message', async (message,user,roomId=null) => {
        if (roomId && isPlayer(roomId)) {
            socket.to(roomId).emit("receive-message", message, user);

            // the room keeps its messages, so they come back with a saved game
            await inOrder(roomId, async () => {
                try {
                    let room = await getRoom(roomId);

                    if (room) {
                        let date = new Date();

                        room.messages = room.messages || [];
                        room.messages.push({text: message, user, created_at: `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`});

                        await redisClient.set(roomId, JSON.stringify(room));
                    }
                } catch (err) {
                    console.log(err);
                }
            })
        }
    })

    // Passes the player's time left to the other player in the room
    socket.on('update-timer', (roomId, minutes, seconds) => {
        if (!isPlayer(roomId)) return;

        socket.to(roomId).emit('update-enemy-timer', minutes, seconds);
        socket.to(watchRoom(roomId)).emit('watch-timer', minutes, seconds);
    })

    // A player checkmated the other one: marks the game as finished, tells the room who won and saves the game in the database
    onRoom('checkmate', async (roomId, winner, score, startedAt) => {
        try {
            let room = await getRoom(roomId);

            if (room && !room.gameFinished) {
                winner = socket.data.user.username; // the winner is the player who sends the checkmate, not a name from the browser
                room.gameFinished = true;
                room.winner = winner;

                await redisClient.set(roomId, JSON.stringify(room));

                io.to(roomId).emit('checkmate', winner, score);

                saveGame(room, startedAt, winner);
            }
        } catch (err) {
            console.log(err);
        }
    })

    // A player resigned: marks the game as finished and tells the room who won
    onRoom('resign', async (roomId, username) => {
        try {
            let room = await getRoom(roomId);

            if (room && !room.gameFinished) {
                let winner = room.players.find(player => player && player.username !== username);

                room.gameFinished = true;
                room.winner = winner ? winner.username : null;

                await redisClient.set(roomId, JSON.stringify(room));

                io.to(roomId).emit('resigned', username, winner ? winner.username : null);

                saveGame(room, null, winner && winner.username);
            }
        } catch (err) {
            console.log(err);
        }
    })

    // A player offers a draw: the other player is asked (the offer is saved in the room until it is answered, so a refresh keeps it)
    onRoom('draw-offer', async (roomId, username) => {
        try {
            let room = await getRoom(roomId);

            if (room) {
                room.drawOffer = username;

                await redisClient.set(roomId, JSON.stringify(room));
            }

            socket.to(roomId).emit('draw-offered', username);
        } catch (err) {
            console.log(err);
        }
    })

    // The answer to a draw offer: an accepted draw finishes the game
    onRoom('draw-response', async (roomId, accepted) => {
        try {
            let room = await getRoom(roomId);

            if (room) {
                let drawAccepted = accepted && !room.gameFinished;

                room.drawOffer = null;
                room.gameFinished = room.gameFinished || drawAccepted;

                await redisClient.set(roomId, JSON.stringify(room));

                if (drawAccepted) {
                    io.to(roomId).emit('draw-accepted');

                    saveGame(room);
                }
            }

            if (!accepted) {
                socket.to(roomId).emit('draw-declined');
            }
        } catch (err) {
            console.log(err);
        }
    })

    // Counts the new points of both players after a game (winner is null in a draw), shows the change to the room and saves it in the database
    onRoom('update-score', async (roomId, winner) => {
        try {
            let room = await getRoom(roomId);

            // the points are counted once, and only after the game ended (otherwise a player could ask again and again)
            if (room && room.players[1] && room.gameFinished && !room.scored) {
                room.scored = true;
                winner = room.winner || null; // the winner the server saved when the game ended (nobody in a draw), not the one the browser sends

                await redisClient.set(roomId, JSON.stringify(room));

                let [userOne, userTwo] = room.players;
                let pointsOne = Number(userOne.user_points);
                let pointsTwo = Number(userTwo.user_points);

                // registered players: the points saved in the database, because the ones in the room come from a cookie that is only refreshed at login
                if (userOne.id && userTwo.id) {
                    const [rows] = await db.promise().query('SELECT user_id, user_points FROM user_info WHERE user_id IN (?, ?)', [userOne.id, userTwo.id]);

                    pointsOne = Number(rows.find(row => row.user_id === userOne.id)?.user_points ?? pointsOne);
                    pointsTwo = Number(rows.find(row => row.user_id === userTwo.id)?.user_points ?? pointsTwo);
                }

                // the result of the first player: 1 won, 0 lost, 0.5 draw
                let result = !winner ? 0.5 : (winner === userOne.username ? 1 : 0);
                let change = getPointsChange(pointsOne, pointsTwo, result);

                // the second player gets the opposite change, and nobody goes below 0 or above the highest rating
                let newPointsOne = Math.min(Math.max(pointsOne + change, 0), rankRatings.max);
                let newPointsTwo = Math.min(Math.max(pointsTwo - change, 0), rankRatings.max);

                io.to(roomId).emit('score-changed', [newPointsOne - pointsOne, newPointsTwo - pointsTwo]);

                // only registered players have points in the database
                if (userOne.id && userTwo.id) {
                    db.query('CALL updatescores(?, ?, ?, ?)', [userOne.username, newPointsOne, userTwo.username, newPointsTwo], async (err) => {
                        if (err) {
                            console.log(err);
                            return;
                        }

                        // marks that the points of both players changed
                        await redisClient.set(userOne.username + '-score-updated', 'true');
                        await redisClient.set(userTwo.username + '-score-updated', 'true');
                    })
                }
            }
        } catch (err) {
            console.log(err);
        }
    })

    // A player pauses or resumes a game with a timer: the pause and both clocks are saved in the room (a refresh keeps them) and both players are told
    onRoom('pause', async (roomId, paused, times) => {
        try {
            let room = await getRoom(roomId);

            if (room && !room.gameFinished) {
                room.paused = paused;
                room.pausedTimes = paused ? times : null;

                await redisClient.set(roomId, JSON.stringify(room));

                io.to(roomId).emit('paused', paused);
            }
        } catch (err) {
            console.log(err);
        }
    })

    // A player's time ran out: marks the game as finished and tells the room that the other player won
    onRoom('timer-ended', async (roomId, username, startedAt) => {
        try {
            let room = await getRoom(roomId);

            if (room && !room.gameFinished) {
                let winner = room.players.find(player => player && player.username !== username);

                room.gameFinished = true;
                room.winner = winner ? winner.username : null;

                await redisClient.set(roomId, JSON.stringify(room));

                // the player whose time ran out (the sender) lost, the other player won
                socket.emit('you-lost', winner ? winner.username : null);
                socket.to(roomId).emit('you-won');

                saveGame(room, startedAt, winner && winner.username);
            }
        } catch (err) {
            console.log(err);
        }
    })

    // Saves the move in the room and tells the other player about it (a normal move, promotion, castling or en passant)
    onRoom('move-made', async (roomId, move, pawnPromotion = null, castling = null, elPassantPerformed = false) => {
        try {
            let room = await getRoom(roomId);

            if (room) {
                room.moves.push(move);

                await redisClient.set(roomId, JSON.stringify(room));

                if (pawnPromotion) {
                    socket.to(roomId).emit('enemy-moved_pawn-promotion', move, pawnPromotion);
                } else if (castling) {
                    socket.to(roomId).emit("enemy-moved_castling", castling, move.san);
                } else if (elPassantPerformed) {
                    socket.to(roomId).emit('enemy-moved_el-passant', move)
                } else {
                    socket.to(roomId).emit('enemy-moved', move)
                }
            } else {
                socket.emit("error", "Something went wrong with the connection")
            }
        } catch (err) {
            console.log(err);
        }
    })
}
