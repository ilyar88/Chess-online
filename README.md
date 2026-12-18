# ♟️ Online Chess

![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?style=for-the-badge&logo=socketdotio&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![Fly.io](https://img.shields.io/badge/Fly.io-8B5CF6?style=for-the-badge&logo=flydotio&logoColor=white)

Play chess against other people in real time. This project is a multiplayer chess game where players register, create or join game rooms, and play together in the browser. Rooms, online users and game state are kept in Redis, so lobbies update live without reloading the page.

## ✨ Key Features

- 👥 **Real-time Multiplayer**: Rooms and players update instantly through Socket.IO
- 🏠 **Game Rooms**: Create a room (optionally with a password and a time limit) or join an existing or random one
- 👀 **Watch Games**: Other players can watch a game that already has two players (with the room password, if it has one), but they cannot change it
- 🏆 **Ranks**: Players are grouped by rank (beginner, intermediate, advanced, expert) in the lobby
- 💬 **Live Chat**: Chat with the other player in the room, with a chess emoji picker
- ♟️ **Interactive Board**: 8x8 board with possible-move markers for the selected piece
- 🔐 **Accounts**: Register and log in with hashed passwords (bcrypt) and JWT cookies
- 🐳 **Easy Setup**: Redis and MySQL run in Docker with a single command

## 🏗️ Architecture

```mermaid
flowchart LR
    A[Browser: HTML + JavaScript + Socket.IO client] --> B[Express + EJS + Socket.IO Server]
    B --> C[(MySQL)]
    B --> D[(Redis)]
```

- **MySQL** stores user accounts, their rank and points, and the finished games with their moves.
- **Redis** stores the live data: rooms, online users and the room counters. It also caches each player's list of played games.
- **Fly.io** hosts the website and MySQL as two apps, with Redis on Upstash (see "Deploying to Fly.io" below).

### Tech Stack

- **Frontend**: HTML, vanilla JavaScript, CSS, Socket.IO client
- **Backend**: Node.js, Express 5, EJS templates (server-rendered pages), Socket.IO, JWT, bcryptjs, express-validator
- **Data**: MySQL 8 (users), Redis 7 (rooms and online users)
- **Tooling**: Docker Compose, nodemon

## 📁 Project Structure

```
├── server.js              # App entry point: Express and Socket.IO setup
├── config/                # MySQL pool and Redis client
├── controllers/           # Page and API request handlers
├── middlewares/           # Login check for the /api routes
├── routes/                # Page routes and /api routes
├── sockets/               # Socket.IO events: login, rooms, game and watching
├── util/                  # Room and online-user helpers (Redis)
├── views/                 # EJS pages (lobby, games, room, stats, profile, auth, error) and partials
├── public/
│   ├── css/               # Styles
│   ├── assets/            # Piece and UI icons
│   ├── sounds/            # Game sounds (move, capture, castle, check, checkmate)
│   ├── downloads/         # The user guide (PDF)
│   └── js/
│       ├── lobby.js, games.js, chat.js, ...   # Page scripts
│       └── room/          # The game room
│           ├── chessBoard.js    # Board data and starting positions
│           ├── pawn.js          # Pawn move rules
│           ├── rook.js          # Rook move rules
│           ├── bishop.js, knight.js, king.js   # Bishop, knight and king move rules
│           ├── chessPieces.js   # Drawing pieces, selecting, move markers
│           ├── movePieces.js    # Moving a piece on the board
│           ├── moveHistory.js   # The list of moves
│           ├── enemyMoves.js    # The other player's moves and clock
│           ├── gameEnd.js       # Checkmate, resign, draw and leaving
│           ├── Timer.js         # Game clock
│           └── index.js         # Room page: setup and socket events
├── chess_online.sql       # MySQL schema
├── Dockerfile             # Redis image
├── docker-compose.yml     # Redis + MySQL containers
├── fly.toml, Dockerfile.fly              # Fly.io: the website
└── fly-mysql.toml, Dockerfile.mysql      # Fly.io: MySQL
```

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18 or newer
- [Docker](https://www.docker.com/) (for Redis and MySQL)

### Installation

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Create a `.env` file in the project root:

   ```env
   PORT=5000
   JWT_SECRET=change_me

   MYSQL_HOST=localhost
   MYSQL_PORT=3306
   MYSQL_USER=root
   MYSQL_PASSWORD=change_me
   MYSQL_DATABASE=chess_online
   ```

3. Start the app. This also starts Redis and MySQL with Docker first:

   ```bash
   npm start
   ```

4. Open [http://localhost:5000](http://localhost:5000) in your browser.

For development with auto-restart, use `npm run dev`.

## ☁️ Deploying to Fly.io

The app runs as two Fly apps in the same organization: the website (`fly.toml`, `Dockerfile.fly`) and a private MySQL (`fly-mysql.toml`, `Dockerfile.mysql`) with a volume for its data. Redis is an Upstash database created with `fly redis create`. App names are unique on Fly.io, so change the `app` name in both toml files.

1. Create the MySQL app and its volume, set its secrets (`MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`) and deploy it:

   ```bash
   fly apps create <mysql-app>
   fly volumes create mysql_data --region fra --size 1 -a <mysql-app>
   fly secrets set MYSQL_ROOT_PASSWORD=... MYSQL_DATABASE=chess_online MYSQL_USER=... MYSQL_PASSWORD=... -a <mysql-app>
   fly deploy -c fly-mysql.toml -a <mysql-app>
   ```

2. Create the website app, set its secrets and deploy it:

   ```bash
   fly apps create <web-app>
   fly secrets set MYSQL_HOST=<mysql-app>.internal MYSQL_PORT=3306 MYSQL_USER=... MYSQL_PASSWORD=... MYSQL_DATABASE=chess_online MYSQL_SSL=1 REDIS_URL=... JWT_SECRET=... -a <web-app>
   fly deploy -a <web-app>
   ```

The database is only reachable inside Fly's private network. The MySQL machine needs 1 GB of memory, and the schema loads from `chess_online.sql` the first time it starts.

## 🎮 How to Play

1. Register and log in.
2. Go to **Play Game**, then **Create Room** (or join a room from the list, or **Join Random**).
3. When a second player joins, the game starts. The room creator plays light and the other player plays black.
4. Click one of your pieces to see where it can move, then click a marker to move it.
5. To watch a game that already has two players, click **Watch** on its room in the list (and type the password if the room has one).

## 🔊 Sound

Game sounds by [Kenney](https://kenney.nl) (Impact Sounds and Music Jingles), released under CC0 1.0.
