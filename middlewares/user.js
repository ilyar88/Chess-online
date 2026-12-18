const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');

dotenv.config();

const secret = process.env.JWT_SECRET || "secret";  // the same secret the login uses

// Lets the request continue only if the logged-in user is the one in the address (/:userId)
exports.isAuthorized = (req, res, next) => {
    let userId = parseInt(req.params.userId);

    try {
        jwt.verify(req.cookies.token, secret, (err, userPayload) => {
            if (err) {
                return res.status(401).json({error: "User not authorized"});
            }

            if (userPayload.id !== userId) {
                return res.status(401).json({error: "User not authorized"});
            }

            req.user = userPayload;

            next();
        })
    } catch (err) {
        console.log(err);
        res.status(500).json({error: err.message});
    }
}
