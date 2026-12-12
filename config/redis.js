const redis = require("redis");

// Locally this runs on port 6379; in production REDIS_URL points at the hosted Redis instead
const redisClient = redis.createClient({ url: process.env.REDIS_URL });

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
