const { redisClient } = require('../config/redis');

// Returns true when the room is password-protected and the given password is missing or wrong
const wrongPassword = (room, password) => room.password && (!password || room.password !== password);

// Returns the room saved in Redis for the id, or null when it doesn't exist
const getRoom = async (roomId) => {
    const reply = await redisClient.get(roomId);

    return reply ? JSON.parse(reply) : null;
}

// Returns true when the user has the same email as one of the room's players
const isRoomPlayer = (room, user) => room.players.some(player => player && player.email === user.email);

// Returns true when the room already has two players and the user is not one of them: such a user can only watch
const isWatcher = (room, user) => !!room.players[1] && !room.players.some(player => player && player.username === user.username) && !(room.saved && isRoomPlayer(room, user));

// The Socket.IO room of the users who watch a game (the players are in the room named by the id)
const watchRoom = (roomId) => `watch:${roomId}`;

// Returns the list of rooms saved in Redis (empty when there are none)
const getRooms = async () => {
    const reply = await redisClient.get('rooms');

    return reply ? JSON.parse(reply) : [];
}

// Saves the room in the rooms list of Redis too (the lobbies read the list)
const updateRoomInList = async (room) => {
    let rooms = await getRooms();
    let index = rooms.findIndex(r => r.id === room.id);

    if (index !== -1) {
        rooms[index] = room;

        await redisClient.set('rooms', JSON.stringify(rooms))
    }
}

// Counts the users connected right now, once each even if a user has several sockets open (several tabs or devices)
const getTotalUsers = async (io) => {
    const socketIds = [...io.sockets.sockets.keys()];
    const users = await Promise.all(socketIds.map(id => redisClient.get(id)));

    return new Set(users.filter(Boolean).map(user => JSON.parse(user).username)).size;
}

module.exports = { wrongPassword, getRoom, isRoomPlayer, isWatcher, watchRoom, getRooms, updateRoomInList, getTotalUsers };
