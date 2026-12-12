const { redisClient } = require('../config/redis');
const { newUser, removeuser } = require('../util/user');
const { removeRoom } = require('../util/room');
const { wrongPassword, getRoom, isWatcher, watchRoom, isRoomPlayer, updateRoomInList } = require('./helpers');
const registerRoomsEvents = require('./rooms');
const registerGameEvents = require('./game');
const { authenticate, useLoggedInUser } = require('./auth');

// A room that nobody is in (everyone left, also a saved one) is removed after 5 minutes without anyone coming back
const ROOM_IDLE_TIME = 5 * 60 * 1000;
const idleRoomTimers = {};

const removeRoomWhenIdle = (io, roomId) => {
    clearTimeout(idleRoomTimers[roomId]);

    idleRoomTimers[roomId] = setTimeout(async () => {
        delete idleRoomTimers[roomId];

        try {
            const room = await getRoom(roomId);

            if (room && !io.sockets.adapter.rooms.get(roomId)?.size) {
                await removeRoom(roomId, room.players[0].user_rank);

                io.emit("rooms-updated")
            }
        } catch (err) {
            console.log(err);
        }
    }, ROOM_IDLE_TIME);
}

// Registers all the Socket.IO events of the game (rooms in rooms.js, the game in game.js)
module.exports = (io) => {
    io.use(authenticate) // only a logged-in user can connect

    // Registers the user; for a room page, validates the room and password, adds the 2nd player and starts the game
    io.on('connection', (socket) => {
        socket.use(useLoggedInUser(socket))
        io.emit("rooms-updated") // the lobbies ask again for the number of connected users
        registerRoomsEvents(io, socket)
        registerGameEvents(io, socket)

        socket.on('user-connected', async (user, roomId = null, password = null) => {
            if (roomId) {
                try {
                    let room = await getRoom(roomId);

                    if (room && isWatcher(room, user)) {
                        if (wrongPassword(room, password)) {
                            socket.emit("error", "To join the room you need the correct password");

                            return;
                        }

                        // a watcher is not in the players' room and is saved without it, so nothing in the game depends on them
                        socket.join(watchRoom(roomId));
                        await newUser(socket.id, user);
                    } else if (room) {
                        // a saved room (kept after a player left) is only for the players of the game, found by their email
                        if (room.saved && !isRoomPlayer(room, user)) {
                            socket.emit("error", "Only the players of this game can join the room")

                            return;
                        }

                        if (wrongPassword(room, password)) {
                            socket.emit("error", "To join the room you need the correct password");

                            return;
                        }

                        socket.join(roomId);
                        socket.data.playerOf = roomId; // only the players can change the game
                        clearTimeout(idleRoomTimers[roomId]); // someone is back in the room
                        await newUser(socket.id, user, roomId);

                        if(room.players[0].username === user.username || room.gameStarted) {
                            return;
                        }

                        if (room.players[1] === null) {
                            room.players[1] = user;
                        }

                        room.gameStarted = true;
                        room.startedAt = new Date().toISOString().slice(0, 19).replace('T', ' '); // saved with the game in the database
                        await redisClient.set(roomId, JSON.stringify(room));
                        socket.to(roomId).emit("game-started", room.players[1]);
                        await updateRoomInList(room);
                    } else {
                        socket.emit("error", "The room does not exist")
                    }
                } catch (err) {
                    console.log(err);
                }
            } else {
                newUser(socket.id, user);
            }
        })

        // Cleans up on disconnect: notifies the other player, removes the room and the user
        socket.on("disconnect", async () => {
            io.emit("rooms-updated")

            try {
                let socketId = socket.id;

                const reply = await redisClient.get(socketId);

                if(reply) {
                    let user = JSON.parse(reply);

                    // a page refresh disconnects and reconnects within moments: wait and do nothing if the same user is back in the room (a creator still waiting alone keeps the room too)
                    if(user.room) {
                        await new Promise(resolve => setTimeout(resolve, 3000));

                        for (const id of io.sockets.adapter.rooms.get(user.room) || []) {
                            const other = await redisClient.get(id);

                            if (other && JSON.parse(other).username === user.username) {
                                await removeuser(socketId);

                                return;
                            }
                        }
                    }

                    if(user.room) {
                        const room = await getRoom(user.room);

                        if(room) {
                            const playersLeft = io.sockets.adapter.rooms.get(user.room);

                            if(!room.gameFinished && room.gameStarted && playersLeft && playersLeft.size > 0) {
                                // a game with a timer ends here without a winner
                                if(room.time) {
                                    room.gameFinished = true;
                                    await redisClient.set(user.room, JSON.stringify(room));
                                    io.to(watchRoom(user.room)).emit("game-updated");
                                }

                                // the other player decides: continue in the room or end the game
                                io.to(user.room).emit("player-left", user.username)
                            } else if (!room.saved || room.gameFinished) {
                                await removeRoom(user.room, user.user_rank)

                                io.emit("rooms-updated") // the lobbies' lists have the room until now
                            }

                            // nobody is left in the room: it is removed if it stays empty for 5 minutes
                            if(!io.sockets.adapter.rooms.get(user.room)?.size) {
                                removeRoomWhenIdle(io, user.room)
                            }
                        }
                    }
                }

                await removeuser(socketId);
            } catch (err) {
                console.log(err);
            }
        })
    })
}
