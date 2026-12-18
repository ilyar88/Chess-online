const { redisClient } = require("../config/redis")

// user object -> {socket_id: {'username': 'testuser', 'user_rank': 'beginner', 'user_points': 1200, 'room': null}}
const newUser = async (socketId, user, roomId=null) => {
    if(roomId){
        user.room = roomId;
    }

    await redisClient.set(socketId, JSON.stringify(user));

    const reply = await redisClient.get('total-users');

    if(reply){
        let totalUsers = parseInt(reply);

        totalUsers += 1;
        await redisClient.set('total-users', totalUsers + "");
    }else{
        await redisClient.set('total-users', '1');
    }
}

const removeuser = async (socketId) => {
    await redisClient.del(socketId);
    const reply = await redisClient.get('total-users');

    if(reply){
        let totalUsers = parseInt(reply);

        totalUsers -= 1;

        if(totalUsers == 0) {
            await redisClient.del('total-users');
        }else {
            await redisClient.set('total-users', totalUsers + "");
        }
    }
}

module.exports = {newUser, removeuser}
