const express = require('express');
const dotenv = require('dotenv');
const db = require('./config/db');
const path = require('path');
const http = require('http');
const socketIO = require('socket.io');
const cookieParser = require('cookie-parser');
const { connectToRedis } = require('./config/redis');

dotenv.config();

// Routes
const viewRoutes = require('./routes/views');
const userRoutes = require('./routes/api/user');
const gameRoutes = require('./routes/api/games');

const app = express();

const server = http.createServer(app);

db.getConnection((err, connection) => {
    if (err) {
        console.log(err);
        process.exit(1);
    }
    connection.release();
    console.log('Connected to MySQL Database...');
})

app.use(cookieParser("secret"));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/', viewRoutes);
app.use('/api', userRoutes);
app.use('/api', gameRoutes);

const io = socketIO(server);

// Socket.IO events (rooms, chat, moves and timers)
require('./sockets')(io);

const PORT = process.env.PORT || 5000;

connectToRedis().then(() => {
    server.listen(PORT, () => console.log(`Server started at http://localhost:${PORT}`));
});
