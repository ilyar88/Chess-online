const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
const db = require('../config/db');
const { rankOf } = require('../util/room');

dotenv.config();

const secret = process.env.JWT_SECRET || "secret";  // the same secret the login uses

// Accepts a connection only with the token that the login created, and keeps who the user is on the server
const authenticate = async (socket, next) => {
    try {
        const token = /(?:^|;\s*)token=([^;]+)/.exec(socket.handshake.headers.cookie || "")?.[1];
        const { id, username, email } = jwt.verify(token, secret);

        // the points come from the database, like in /api/user-info, and the rank follows from them
        const [[info]] = await db.promise().query('SELECT user_points FROM user_info WHERE user_id = ?', [id]);

        if (!info) {
            throw Error("The user does not exist");
        }

        socket.data.user = { id, username, email, user_rank: rankOf(info.user_points), user_points: info.user_points };

        next();
    } catch (err) {
        next(Error("You have to log in"));
    }
}

// The place of the user, or only the username, in each event that has one (0 is the event's name)
const userArgument = { 'user-connected': 1, 'create-room': 3, 'join-room': 2, 'join-random': 1, 'get-game-details': 2 };
const usernameArgument = { 'send-message': 2, 'resign': 2, 'draw-offer': 2, 'timer-ended': 2 };

// What the browser says about who the user is gets replaced with the logged-in user
const useLoggedInUser = (socket) => (packet, next) => {
    const event = packet[0];

    if (Object.hasOwn(userArgument, event)) {
        packet[userArgument[event]] = { ...socket.data.user };
    } else if (Object.hasOwn(usernameArgument, event)) {
        packet[usernameArgument[event]] = socket.data.user.username;
    }

    next();
}

module.exports = { authenticate, useLoggedInUser };
