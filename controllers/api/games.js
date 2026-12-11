const db = require('../../config/db');
const { redisClient } = require('../../config/redis');

// Sends the moves of one of the user's games, from Redis if they are there, otherwise from the database (then kept in Redis for a day)
exports.getGameMoves = async (req, res) => {
    try {
        const gameId = req.params.gameId;
        const key = `${req.user.id}-played-game-${gameId}-moves`;
        const reply = await redisClient.get(key);

        if (reply) {
            return res.json(JSON.parse(reply));
        }

        const query = `SELECT moves FROM games WHERE id = ? AND (user_id_light = ? OR user_id_black = ?)`;

        const [result] = await db.promise().query(query, [gameId, req.user.id, req.user.id]);

        if (result.length === 0) {
            return res.status(404).json({error: "Game not found"});
        }

        // the moves are saved in the database as JSON text already
        await redisClient.setEx(key, 3600 * 24, result[0].moves);

        res.json(JSON.parse(result[0].moves));
    } catch (err) {
        console.log(err);
        res.status(500).json({error: err.message});
    }
}

// Sends the games the user played, from Redis if they are there, otherwise from the database (then kept in Redis for a day)
exports.getGames = async (req, res) => {
    try {
        const key = `${req.user.id}-played-games`;
        const reply = await redisClient.get(key);

        if (reply) {
            return res.json(JSON.parse(reply));
        }

        const query = `
            SELECT id, timer, moves, user_id_light, user_id_black, winner,
            date_format(started_at, '%d/%m/%y %H:%i') as started_at,
            date_format(completed_at, '%d/%m/%y %H:%i') as completed_at
            FROM games WHERE user_id_light = ? OR user_id_black = ?
        `;

        const [result] = await db.promise().query(query, [req.user.id, req.user.id]);

        await redisClient.setEx(key, 3600 * 24, JSON.stringify(result));

        res.json(result);
    } catch (err) {
        console.log(err);
        res.status(500).json({error: err.message});
    }
}
