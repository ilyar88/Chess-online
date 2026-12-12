const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('../../config/db');
const { rankOf } = require('../../util/room');
const { validationResult } = require('express-validator');

const dotenv = require('dotenv');

dotenv.config();

const jwtSecret = process.env.JWT_SECRET || "secret";

const cookieOptions = { maxAge: 1000 * 60 * 60 * 24 * 30 * 6, httpOnly: true, secure: false, sameSite: 'strict' };

// Logs the user in: the token, rank and points cookies
const setUserCookies = (res, token, rank, points) => {
    res.cookie('token', token, cookieOptions);
    res.cookie('user_rank', rank, cookieOptions);
    res.cookie('user-points', points, cookieOptions);
}

exports.register = async (req, res) => {
    try {
        const errors = validationResult(req);

        if (!errors.isEmpty()) {
            return res.redirect("/register?error=" + errors.array()[0].msg);
        }

        const { username, email, password, confirmPassword } = req.body;

        if (password !== confirmPassword) {
            return res.redirect("/register?error=Passwords do not match!");
        }

        let query = `SELECT id FROM users WHERE username = '${username}' OR email = '${email}'`;
        db.query(query, async (err, result) => {
            if (err) {
                throw err;
            }
            if (result.length > 0) {
                return res.redirect("/register?error=Username or email already exists!");
            }
            const ecryptedPassword = await bcrypt.hash(password, 10);
            query = `call createuser('${username}', '${email}', '${ecryptedPassword}')`;
            db.query(query, (err) => {
                if (err) {
                    throw err;
                }
                query = `SELECT id FROM users WHERE email = '${email}'`;
                db.query(query, (err, result) => {
                    if (err) {
                        throw err;
                    }

                    if (result.length === 0) {
                        return res.redirect("/register?error=Something went wrong!");
                    }

                    let userId = result[0].id;
                    const payload = {
                        id: userId, username, email
                    }
                    jwt.sign(payload, jwtSecret, (err, token) => {
                        if (err) {
                            throw err;
                        }
                        setUserCookies(res, token, "Beginner", 1200);

                        res.redirect("/?success=You have registered successfully!");
                    })
                });
            })
        });
    } catch (err) {
        console.log(err);
        res.redirect("/register?error=Something went wrong!");
    }
};

exports.login = (req, res) => {
    try {
        const errors = validationResult(req);

        if (!errors.isEmpty()) {
            return res.redirect("/login?error=" + errors.array()[0].msg);
        }

        const { email, password } = req.body;
        let query = `SELECT * FROM users WHERE email = '${email}'`;
        db.query(query, async (err, result) => {
            if (err) {
                throw err;
            }

            if (result.length === 0) {
                return res.redirect("/login?error=Email or password is incorrect!");
            }
            let user = result[0];
            const isMatch = await bcrypt.compare(password, user.password);
            if (!isMatch) {
                return res.redirect("/login?error=Email or password is incorrect!");
            }

            query = `SELECT user_rank, user_points FROM user_info where user_id = ${user.id}`;
            db.query(query, (err, result) => {
                if (err) {
                    throw err;
                }
                let userInfo = result[0];
                const payload = {
                    id: user.id, username: user.username, email
                }
                jwt.sign(payload, jwtSecret, (err, token) => {
                    if (err) {
                        throw err;
                    }

                    setUserCookies(res, token, userInfo.user_rank, userInfo.user_points);

                    res.redirect("/?success=You have logged in successfully!");
                })
            })
        })

    } catch (err) {
        console.log(err);
        res.redirect("/login?error=Something went wrong!");
    }
}

exports.getInfo = (req, res) => {
    try {
        jwt.verify(req.cookies.token, jwtSecret, async (err, userPayload) => {
            // Temporary: no valid token -> return a guest user (one per browser tab) so pages work without login
            if(err) return res.json({id: 0, username: "guest-" + String(req.query.tab || "").replace(/[^a-z0-9]/gi, "").slice(0, 8), email: "", user_rank: "beginner", user_points: 1200});

            const {id, email, username} = userPayload

           // the rank and points come from the database: the cookies are only set at login, so they are old after a game
           const [[info]] = await db.promise().query('SELECT user_points FROM user_info WHERE user_id = ?', [id]).catch(() => [[]]);

           let user = {
               id,
               username,
               email,
               user_rank: info ? rankOf(info.user_points).replace(/^./, first => first.toUpperCase()) : req.cookies.user_rank,
               user_points: info ? info.user_points : req.cookies['user-points']
           }

           return res.json(user);
        })
    } catch (err) {
        console.log(err)
        res.status(500).json({error: err.message});
    }
}

exports.changeUsername = async (req, res) => {
    try {
        const errors = validationResult(req);

        if (!errors.isEmpty()) {
            return res.status(400).json({error: errors.array()[0].msg});
        }

        const { username } = req.body;

        const [result] = await db.promise().query('SELECT id FROM users WHERE username = ?', [username]);

        if (result.length > 0) {
            return res.status(400).json({error: "Username is already taken"});
        }

        await db.promise().query('UPDATE users SET username = ? WHERE id = ?', [username, req.user.id]);

        // a new token, because the old one holds the old username
        const payload = {
            id: req.user.id, username, email: req.user.email
        }
        const token = jwt.sign(payload, jwtSecret);

        res.cookie('token', token, cookieOptions);

        res.json({message: "Your username updated successfully!", username});
    } catch (err) {
        console.log(err);
        res.status(500).json({error: err.message});
    }
}

exports.changeEmail = async (req, res) => {
    try {
        const errors = validationResult(req);

        if (!errors.isEmpty()) {
            return res.status(400).json({error: errors.array()[0].msg});
        }

        const { email } = req.body;

        const [result] = await db.promise().query('SELECT id FROM users WHERE email = ?', [email]);

        if (result.length > 0) {
            return res.status(400).json({error: "Email is already taken"});
        }

        await db.promise().query('UPDATE users SET email = ? WHERE id = ?', [email, req.user.id]);

        // a new token, because the old one holds the old email
        const payload = {
            id: req.user.id, username: req.user.username, email
        }
        const token = jwt.sign(payload, jwtSecret);

        res.cookie('token', token, cookieOptions);

        res.json({message: "Your email updated successfully!", email});
    } catch (err) {
        console.log(err);
        res.status(500).json({error: err.message});
    }
}

exports.changePassword = async (req, res) => {
    try {
        const errors = validationResult(req);

        if (!errors.isEmpty()) {
            return res.status(400).json({error: errors.array()[0].msg});
        }

        const { oldPassword, newPassword } = req.body;

        const [result] = await db.promise().query('SELECT password FROM users WHERE id = ?', [req.user.id]);

        const isMatch = await bcrypt.compare(oldPassword, result[0].password);

        if (!isMatch) {
            return res.status(401).json({error: "Your password is incorrect"});
        }

        // only the hash is saved, like in register
        const encryptedPassword = await bcrypt.hash(newPassword, 10);

        await db.promise().query('UPDATE users SET password = ? WHERE id = ?', [encryptedPassword, req.user.id]);

        res.json({message: "Your password updated successfully!"});
    } catch (err) {
        console.log(err);
        res.status(500).json({error: err.message});
    }
}

// The cookies that keep the user logged in (the points cookie is named like login sets it)
const clearUserCookies = res => {
    res.clearCookie("token");
    res.clearCookie("user-points");
    res.clearCookie("user_rank");
}

exports.logout = (req, res) => {
    clearUserCookies(res);

    res.redirect("/login")
}

exports.deleteAccount = async (req, res) => {
    try {
        await db.promise().query('DELETE FROM users WHERE id = ?', [req.user.id]);

        clearUserCookies(res);

        res.json({message: "Account deleted successfully"})
    } catch (err) {
        console.log(err);
        res.status(500).json({error: err.message});
    }
}
