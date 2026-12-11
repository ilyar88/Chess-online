const {Router} = require('express');
const { getGames, getGameMoves } = require('../../controllers/api/games');
const { isAuthorized } = require('../../middlewares/user');

const router = Router();

// The games the user played (only the user can ask for them)
router.get("/games/:userId", isAuthorized, getGames);

// The moves of one game the user played
router.get("/games/:userId/:gameId/moves", isAuthorized, getGameMoves);

module.exports = router;
