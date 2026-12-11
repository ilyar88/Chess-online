const redis = require("redis");

// Your redis instance must be running on port 6379
const redisClient = redis.createClient();

const connectToRedis = async () => {
    try {
        await redisClient.connect();
        console.log("Connected to Redis...");

        // the rooms and their counters belong to the running server: start without the ones left from before
        const rooms = JSON.parse(await redisClient.get('rooms') || '[]');
        const keys = [...rooms.map(room => room.id), 'rooms', 'roomIndices', 'total-rooms', 'number-of-rooms', 'total-users'];

        await redisClient.del(keys);
    } catch (err) {
        console.error(err.message);
        process.exit(1);
    }
}

module.exports = {connectToRedis, redisClient};
