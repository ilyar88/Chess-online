const { redisClient } = require('../config/redis');
const db = require('../config/db');
const { createRoom, joinRoom, rankOf } = require('../util/room');
const { wrongPassword, getRoom, isRoomPlayer, getRooms, getTotalUsers } = require('./helpers');

// The most games (rooms) that can run at the same time
const MAX_ROOMS = 100;

// The arguments of room-joined: the password is sent too when the room has one, so the page can open the room with it
const roomJoinedArgs = (room, roomId, password) => room.password && password !== "" ? [roomId, password] : [roomId];

// Registers the lobby events of a socket: counters, creating and joining rooms and the rooms list
module.exports = (io, socket) => {
    // Sends the lobby counters (rooms per rank, total rooms, total users) from Redis
    socket.on('send-total-rooms-and-users', async () => {
        try {
            let totalUsers = await getTotalUsers(io); // each logged-in user once, even with several tabs or devices open
            let totalRooms = parseInt(await redisClient.get('total-rooms')) || 0;
            let numberOfRooms = JSON.parse(await redisClient.get('number-of-rooms') || '[0, 0, 0, 0]');

            socket.emit('receive-number-of-rooms-and-users', numberOfRooms, totalRooms, totalUsers);
        } catch (err) {
            console.log(err);
        }
    })

    // Creates a new room (with optional password) unless the id already exists
    // rank is the list the player creates the room in ('all' = no specific one): only the rank of his own rating is allowed
    socket.on("create-room", async (roomId, time, user, password = null, rank = 'all') => {
        try {
            // the points are read again: a game may have ended since this page was opened
            const [[info]] = await db.promise().query('SELECT user_points FROM user_info WHERE user_id = ?', [user.id]);
            user = { ...user, user_points: info.user_points, user_rank: rankOf(info.user_points) };

            if (rank !== 'all' && rank !== user.user_rank) {
                socket.emit("create-room-error", `Your rating is ${user.user_points} (${user.user_rank}), you can't create a room in the ${rank} rank!`)
            } else if(await getRoom(roomId) || roomId.startsWith('watch:')) { // 'watch:' names are for the watchers
                socket.emit("create-room-error", `Room with id '${roomId}' already exists!`)
            } else if ((await getRooms()).length >= MAX_ROOMS) {
                socket.emit("create-room-error", `The server is full, ${MAX_ROOMS} games are running. Try again later!`)
            } else {
                await createRoom(roomId, user, time, password)

                socket.emit("room-created")
                io.emit("rooms-updated")
            }
        } catch (err) {
            console.log(err);
        }
    })

    // Joins the 2nd player to an existing room after checking it exists, has space and the password is right
    socket.on("join-room", async (roomId, user, password = null) => {
        try {
            let room = await getRoom(roomId);

            if (room) {
                if (room.players[1] === null) {
                    if(wrongPassword(room, password)) {
                        socket.emit("error", "To join the room you need the correct password!")

                        return;
                    }

                    await joinRoom(roomId, user);

                    socket.emit("room-joined", ...roomJoinedArgs(room, roomId, password));
                } else if ((room.saved && isRoomPlayer(room, user)) || !wrongPassword(room, password)) {
                    // a player of a saved room comes back, or someone else comes to watch
                    socket.emit("room-joined", ...roomJoinedArgs(room, roomId, password));
                } else {
                    socket.emit("error", "To join the room you need the correct password!")
                }
            }else {
                socket.emit("error", `Room with id '${roomId}' does not exist!`)
            }
        } catch (err) {
            console.log(err);
        }
    })

    // Joins the user to the first open room that has no password
    socket.on("join-random", async (user) => {
        try {
            let rooms = await getRooms();

            let room = rooms.find(room => room.players[1] === null && !room.password);

            if (room) {
                await joinRoom(room.id, user);
                socket.emit("room-joined", room.id);
            } else {
                socket.emit("error", "No room found!")
            }
        } catch (err) {
            console.log(err);
        }
    })

    // Tells a page that opened a room address if the room has a password and if the given one is right
    socket.on("check-room-password", async (roomId, password = null) => {
        try {
            let room = await getRoom(roomId);

            socket.emit("room-password-checked", !!(room && room.password), !!(room && !wrongPassword(room, password)));
        } catch (err) {
            console.log(err);
        }
    })

    // Sends the rooms list, optionally filtered by the creator's rank
    socket.on('get-rooms', async (rank) => {
        try {
            const rooms = await getRooms();

            // the lobby only needs to know if a room has a password, never the password itself
            const list = rank === 'all' ? rooms : rooms.filter(room => room.players[0].user_rank === rank);

            socket.emit('receive-rooms', list.map(room => ({ ...room, password: !!room.password })));
        } catch (err) {
            console.log(err);
        }
    })
}
