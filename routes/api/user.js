const {Router} = require('express');
const { check } = require('express-validator');
const { register, login, getInfo, logout, deleteAccount, changeUsername, changeEmail, changePassword } = require('../../controllers/api/user');
const { isAuthorized } = require('../../middlewares/user');

const router = Router();

router.post("/register", [
    check("username", "Username is required").isString().matches(/\S/),
    check("email", "Email is required").isString().notEmpty(),
    check("email", "Please enter a valid email").isEmail(),
    check("password", "Password is required").isString().matches(/\S/),
    check("password", "Password must be 8 to 16 characters").isLength({min: 8, max: 16}),
    check("confirmPassword", "Please confirm your password").isString().notEmpty(),
], register);

router.post("/login", [
    check("email", "Email is required").isString().notEmpty(),
    check("email", "Please enter a valid email").isEmail(),
    check("password", "Password is required").isString().notEmpty(),
], login);

router.put("/user/username/:userId", isAuthorized, [
    check("username", "Username is required").isString().matches(/\S/),
], changeUsername);

router.put("/user/email/:userId", isAuthorized, [
    check("email", "Email is required").isString().notEmpty(),
    check("email", "Please enter a valid email").isEmail(),
], changeEmail);

router.put("/user/password/:userId", isAuthorized, [
    check("oldPassword", "Old password is required").isString().notEmpty(),
    check("newPassword", "New password is required").isString().matches(/\S/),
    check("newPassword", "Password must be 8 to 16 characters").isLength({min: 8, max: 16}),
], changePassword);

router.get("/logout", logout);

router.delete("/user/:userId", isAuthorized, deleteAccount);

router.get("/user-info",getInfo);

module.exports = router;