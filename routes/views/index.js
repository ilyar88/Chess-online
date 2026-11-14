const {Router} = require('express');
const {getLobbyPage, getRegisterPage, getLoginPage, getGamesPage, getRoomPage} = require('../../controllers/views');

const router = Router();

router.get("/", getLobbyPage);

router.get("/register", getRegisterPage);

router.get("/login", getLoginPage);

router.get("/games", getGamesPage);

router.get("/room", getRoomPage);

module.exports = router;