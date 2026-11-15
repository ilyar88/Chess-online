const express = require('express');
const dotenv = require('dotenv');
const db = require('./config/db');
const path = require('path');
const http = require('http');
const socketIO = require('socket.io');
const cookieParser = require('cookie-parser');
const { connectToRedis, redisClient } = require('./config/redis');

const { newUser, removeuser } = require("./util/user")

dotenv.config();

// Routes
const viewRoutes = require('./routes/views');
const userRoutes = require('./routes/api/user');
const { createRoom, joinRoom, removeRoom } = require('./util/room');

// Returns true when the room is password-protected and the given password is missing or wrong
const wrongPassword = (room, password) => room.password && (!password || room.password !== password);

const app = express();

const server = http.createServer(app);

db.getConnection((err, connection) => {
    if (err) {
        console.log(err);
        process.exit(1);
    }
    connection.release();
    console.log('Connected to MySQL Database...');
})

app.use(cookieParser("secret"));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/', viewRoutes);
app.use('/api', userRoutes);

const io = socketIO(server);

 // Registers the user; for a room page, validates the room and password, adds the 2nd player and starts the game
io.on('connection', (socket) => {
    socket.on('user-connected', async (user, roomId = null, password = null) => {
        if (roomId) {
            try {
                const reply = await redisClient.get(roomId);

                if (reply) {
                    let room = JSON.parse(reply);

                    if (room.gameStarted && !room.players.some(player => player && player.username === user.username)) {
                        socket.emit("error", "The room is full")

                        return;
                    }

                    if (wrongPassword(room, password)) {
                        socket.emit("error", "To join the room you need the correct password");

                        return;
                    }

                    socket.join(roomId);
                    await newUser(socket.id, user, roomId);

                    if(room.players[0].username === user.username || room.gameStarted) {
                        return;
                    }

                    if (room.players[1] === null) {
                        room.players[1] = user;
                    }

                    room.gameStarted = true;
                    await redisClient.set(roomId, JSON.stringify(room));
                    socket.to(roomId).emit("game-started");

                    const roomsReply = await redisClient.get('rooms');

                    if (roomsReply) {
                        let rooms = JSON.parse(roomsReply);
                        let index = rooms.findIndex(r => r.id === roomId);

                        if (index !== -1) {
                            rooms[index] = room;

                            await redisClient.set('rooms', JSON.stringify(rooms))
                        }
                    }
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

    // Sends the room's players and time to the client
    socket.on("get-game-details", async (roomId, user) => {
        try {
            const reply = await redisClient.get(roomId);

            if (reply) {
                let room = JSON.parse(reply);

                let details = { players: room.players, time: room.time }

                socket.emit("receive-game-details", details)
            }
        } catch (err) {
            console.log(err);
        }
    })

    // Sends the lobby counters (rooms per rank, total rooms, total users) from Redis
    socket.on('send-total-rooms-and-users', async () => {
        try {
            let totalUsers = 0;
            let totalRooms = 0;
            let numberOfRooms = [0, 0, 0, 0];

            let reply = await redisClient.get('total-users');

            if (reply) {
                totalUsers = parseInt(reply);
            }

            reply = await redisClient.get('total-rooms');

            if (reply) {
                totalRooms = parseInt(reply);
            }

            reply = await redisClient.get('number-of-rooms');

            if (reply) {
                numberOfRooms = JSON.parse(reply);
            }

            socket.emit('receive-number-of-rooms-and-users', numberOfRooms, totalRooms, totalUsers);
        } catch (err) {
            console.log(err);
        }
    })

    // Creates a new room (with optional password) unless the id already exists
    socket.on("create-room", async (roomId, time, user, password = null) => {
        try {
            const reply = await redisClient.get(roomId);

            if (reply) {
                socket.emit("create-room-error", `Room with id '${roomId}' already exists!`)
            } else {
                if (password) {
                    await createRoom(roomId, user, time, password)
                } else {
                    await createRoom(roomId, user, time)
                }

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
            const reply = await redisClient.get(roomId);

            if (reply) {
                let room = JSON.parse(reply);

                if (room.players[1] === null) {
                    if(wrongPassword(room, password)) {
                        socket.emit("error", "To join the room you need the correct password!")

                        return;
                    }

                    await joinRoom(roomId, user);

                    if(room.password && password !== "") {
                        socket.emit("room-joined", roomId, password);
                    }
                    else {
                        socket.emit("room-joined", roomId);
                    }
                } else {
                    socket.emit("error", "The room is full!")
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
            const reply = await redisClient.get("rooms");

            let rooms = reply ? JSON.parse(reply) : [];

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

    // Sends the rooms list, optionally filtered by the creator's rank
    socket.on('get-rooms', async (rank) => {
        try {
            const reply = await redisClient.get('rooms');
            const rooms = reply ? JSON.parse(reply) : [];

            socket.emit('receive-rooms', rank === 'all' ? rooms : rooms.filter(room => room.players[0].user_rank === rank));
        } catch (err) {
            console.log(err);
        }
    })

    // Relays a chat message to the room, or to everyone when there is no room
    socket.on('send-message',(message,user,roomId=null) => {
        if (roomId) {
            socket.to(roomId).emit("receive-message", message, user);
        } else {
            socket.broadcast.emit('receive-message', message, user, true);
        }
    })

    // Cleans up on disconnect: notifies the other player, removes the room and the user
    socket.on("disconnect", async () => {
        try {
            let socketId = socket.id;

            const reply = await redisClient.get(socketId);

            if(reply) {
                let user = JSON.parse(reply);

                if(user.room) {
                    const roomReply = await redisClient.get(user.room);

                    if(roomReply) {
                        let room = JSON.parse(roomReply);

                        if(!room.gameFinished) {
                            io.to(user.room).emit("error", "The other player left the game")
                        }
                    }

                    removeRoom(user.room, user.user_rank)
                }
            }

            await removeuser(socketId);
        } catch (err) {
            console.log(err);
        }
    })
})

const PORT = process.env.PORT || 5000;

connectToRedis().then(() => {
    server.listen(PORT, () => console.log(`Server started at http://localhost:${PORT}`));
});
