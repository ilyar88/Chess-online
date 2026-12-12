const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
const { rankRatings } = require('../../util/room');

dotenv.config();

const jwtSecret = process.env.JWT_SECRET || "secret";   // the same secret the login uses

// A user is logged in only with a token that the login created (a missing or made-up cookie is not enough)
const isLoggedIn = (req) => {
    try {
        jwt.verify(req.cookies.token, jwtSecret);

        return true;
    } catch (err) {
        return false;
    }
}

exports.getRegisterPage = (req, res) => {
    if(isLoggedIn(req)){
        return res.redirect("/")
    }

    res.render("auth/register", {authorized: false})
}

exports.getLoginPage = (req, res) => {
    if(isLoggedIn(req)){
        return res.redirect("/")
    }

    res.render("auth/login", {authorized: false})
}

// Shows the page to a logged-in user, anyone else is sent to the login page
const renderForUser = (view) => (req, res) => {
    if(!isLoggedIn(req)){
        return res.redirect("/login")
    }

    res.render(view, {authorized: true, rankRatings});
}

// The page the browser is sent to when something is refused (for example a full room); the text comes from the address
exports.getErrorPage = (req, res) => {
    res.render("error/index", {authorized: isLoggedIn(req), message: req.query.message || "Something went wrong"})
}

exports.getLobbyPage = renderForUser("lobby")

exports.getGamesPage = renderForUser("games")

exports.getRoomPage = renderForUser("room")

exports.getStatsPage = renderForUser("stats")

exports.getProfilePage = renderForUser("profile")

exports.getPlayedGamesPage = renderForUser("stats/playedGames")
