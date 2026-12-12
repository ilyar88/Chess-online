const {Router} = require('express');
const { getGames, getGameMoves, deleteGame, downloadGamePgn } = require('../../controllers/api/games');
const { isAuthorized } = require('../../middlewares/user');

const router = Router();

// The games the user played (only the user can ask for them)
router.get("/games/:userId", isAuthorized, getGames);

// The moves of one game the user played
router.get("/games/:userId/:gameId/moves", isAuthorized, getGameMoves);

// One game as a PGN file
router.get("/games/:userId/:gameId/pgn", isAuthorized, downloadGamePgn);

// Removes one game from the user's list
router.delete("/games/:userId/:gameId", isAuthorized, deleteGame);

module.exports = router;
