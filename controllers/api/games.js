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

// Removes one game from the user's list. The other player keeps it; a game nobody has anymore is deleted
exports.deleteGame = async (req, res) => {
    try {
        const gameId = req.params.gameId;
        const userId = req.user.id;

        const [result] = await db.promise().query(
            `UPDATE games SET user_id_light = IF(user_id_light = ?, NULL, user_id_light), user_id_black = IF(user_id_black = ?, NULL, user_id_black)
             WHERE id = ? AND (user_id_light = ? OR user_id_black = ?)`, [userId, userId, gameId, userId, userId]);

        if (result.affectedRows === 0) {
            return res.status(404).json({error: "Game not found"});
        }

        await db.promise().query('DELETE FROM games WHERE id = ? AND user_id_light IS NULL AND user_id_black IS NULL', [gameId]);

        // the other player's lists in Redis are still right, only mine change
        await redisClient.del([`${userId}-played-games`, `${userId}-played-game-${gameId}-moves`]);

        res.json({message: "Game deleted"});
    } catch (err) {
        console.log(err);
        res.status(500).json({error: err.message});
    }
}

// The piece figurines of the saved moves are written as letters in a PGN file
const PGN_PIECES = {'♚': 'K', '♔': 'K', '♛': 'Q', '♕': 'Q', '♜': 'R', '♖': 'R', '♝': 'B', '♗': 'B', '♞': 'N', '♘': 'N'};

const toPgnMove = ({san, from, to}) => san
    ? san.replace(/[♚♔♛♕♜♖♝♗♞♘]/g, piece => PGN_PIECES[piece]).replace('++', '+')
    : `${from}${to}`.replace(/-/g, '').toLowerCase(); // a game saved without the notation

// Sends one of the user's games as a PGN file
exports.downloadGamePgn = async (req, res) => {
    try {
        const query = `
            SELECT g.id, g.timer, g.moves, g.winner, g.user_id_light, g.user_id_black,
            date_format(g.started_at, '%Y.%m.%d') as date, l.username as light, b.username as black
            FROM games g LEFT JOIN users l ON l.id = g.user_id_light LEFT JOIN users b ON b.id = g.user_id_black
            WHERE g.id = ? AND (g.user_id_light = ? OR g.user_id_black = ?)
        `;

        const [[game]] = await db.promise().query(query, [req.params.gameId, req.user.id, req.user.id]);

        if (!game) {
            return res.status(404).json({error: "Game not found"});
        }

        // a game saved without the winner was won by whoever moved last
        const moves = JSON.parse(game.moves);
        const lastColor = moves[moves.length - 1]?.pieceColor;
        const result = game.winner === 0 ? '1/2-1/2'
            : game.winner == null ? (lastColor === 'light' ? '1-0' : lastColor === 'black' ? '0-1' : '*')
            : game.winner === game.user_id_light ? '1-0' : game.winner === game.user_id_black ? '0-1' : '*';

        const text = moves.map((move, i) => (i % 2 === 0 ? `${i / 2 + 1}. ` : '') + toPgnMove(move)).join(' ');

        const pgn = [
            `[Event "Online Chess game ${game.id}"]`,
            `[Date "${game.date}"]`,
            `[White "${game.light || '?'}"]`,
            `[Black "${game.black || '?'}"]`,
            `[Result "${result}"]`,
            `[TimeControl "${game.timer ? game.timer * 60 : '-'}"]`,
            '',
            `${text} ${result}`,
            ''
        ].join('\n');

        res.set('Content-Type', 'application/x-chess-pgn');
        res.set('Content-Disposition', `attachment; filename="chess-game-${game.id}.pgn"`);
        res.send(pgn);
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
