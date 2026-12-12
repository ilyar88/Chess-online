const { redisClient } = require("../config/redis");

/*
    roomObj = {
        'room_id': {
            'id': 'room_id',
            'players': [user1, user2],
            'moves': [],
            'time': 60 (in minutes),
            'password': 'password',
            gameStarted: false
        }
    }
*/

let numberOfRoomIndices = {
    'beginner': 0,
    'intermediate': 1,
    'advanced': 2,
    'expert': 3
}

// A rank starts above its rating, so a new player (1200) is a beginner (the same as getrank in chess_online.sql); max is the highest rating there is
const rankRatings = { intermediate: 1200, advanced: 1800, expert: 2200, max: 2800 };
const rankOf = points => points <= rankRatings.intermediate ? 'beginner' : points <= rankRatings.advanced ? 'intermediate' : points <= rankRatings.expert ? 'advanced' : 'expert';

const createRoom = async (roomId, user, time, password=null) => {
    let room = {id: roomId, players: [user, null], moves: [], time, gameStarted: false}

    if(password){
        room.password = password;
    }

    redisClient.set(roomId, JSON.stringify(room));

    let rooms = JSON.parse(await redisClient.get('rooms') || '[]');
    let roomIndices = JSON.parse(await redisClient.get('roomIndices') || '{}');

    roomIndices[roomId] = rooms.push(room) - 1;

    redisClient.set('rooms', JSON.stringify(rooms));
    redisClient.set('roomIndices', JSON.stringify(roomIndices));

    redisClient.incr('total-rooms');

    let numberOfRooms = JSON.parse(await redisClient.get('number-of-rooms') || '[0, 0, 0, 0]');

    numberOfRooms[numberOfRoomIndices[user.user_rank.toLowerCase()]] += 1;

    redisClient.set('number-of-rooms', JSON.stringify(numberOfRooms));
}

const joinRoom = async (roomId, user) => {
    const roomReply = await redisClient.get(roomId);
    const roomIndicesReply = await redisClient.get('roomIndices');
    const roomsReply = await redisClient.get('rooms');

    if(roomReply){
        let room = JSON.parse(roomReply);

        room.players[1] = user;

        redisClient.set(roomId, JSON.stringify(room));

        if(roomIndicesReply && roomsReply){
            let rooms = JSON.parse(roomsReply);

            rooms[JSON.parse(roomIndicesReply)[roomId]].players[1] = user;
            redisClient.set('rooms', JSON.stringify(rooms))
        }
    }
}

const removeRoom = async (roomId, userRank) => {
    redisClient.del(roomId);

    const roomIndicesReply = await redisClient.get('roomIndices');
    const roomsReply = await redisClient.get('rooms');

    if(roomIndicesReply && roomsReply){
        let roomIndices = JSON.parse(roomIndicesReply);
        let rooms = JSON.parse(roomsReply);

        // the rooms after the removed one move up, so the indices are built again (a stale index would hit another room)
        const index = rooms.findIndex(r => r.id === roomId);

        if(index !== -1){
            // the count to lower is of the creator's rank (the one it was added to), also when another player removes the room
            userRank = rooms[index].players[0].user_rank;
            rooms.splice(index, 1)
        }

        roomIndices = {};
        rooms.forEach((r, i) => roomIndices[r.id] = i);

        redisClient.set('rooms', JSON.stringify(rooms));
        redisClient.set('roomIndices', JSON.stringify(roomIndices))
    }

    if(await redisClient.get('total-rooms')){
        redisClient.decr('total-rooms');
    }

    const numberOfRoomsReply = await redisClient.get('number-of-rooms');

    if(numberOfRoomsReply){
        let numberOfRooms = JSON.parse(numberOfRoomsReply)

        numberOfRooms[numberOfRoomIndices[userRank.toLowerCase()]] -= 1;

        redisClient.set('number-of-rooms', JSON.stringify(numberOfRooms));
    }
}

module.exports = {createRoom, joinRoom, removeRoom, rankOf, rankRatings}
