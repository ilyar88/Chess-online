const mysql = require('mysql2');
const dotenv = require('dotenv');

dotenv.config();

const user = process.env.MYSQL_USER;
const host = process.env.MYSQL_HOST;
const password = process.env.MYSQL_PASSWORD;
const database = process.env.MYSQL_DATABASE;
const port = process.env.MYSQL_PORT;

const db = mysql.createPool({
    user: user,
    host: host,
    password: password,
    database: database,
    port: port,
    ssl: process.env.MYSQL_SSL ? { rejectUnauthorized: false } : undefined
});

module.exports = db;