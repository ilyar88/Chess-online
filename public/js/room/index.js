// =====================
// DOM Elements
// =====================
const room = document.getElementById("game-room")
const boxes = document.querySelectorAll(".box")
const playerLight = document.getElementById("player-light")
const playerBlack = document.getElementById("player-black")
const waitingMessage = document.getElementById("waiting-message")
const playerLightTimer = playerLight.querySelector(".timer")
const playerBlackTimer = playerBlack.querySelector(".timer")
const lightCapturedPieces = document.getElementById("light-captured-pieces")
const blackCapturedPieces = document.getElementById("black-captured-pieces")
const piecesToPromoteContainer = document.getElementById("pieces-to-promote-container")
const piecesToPromote = document.getElementById("pieces-to-promote")

// =====================
// Game Variables
// =====================

let user = null;

// Room id and optional password come from the URL: /room?id=...&password=...
const urlParams = new URLSearchParams(window.location.search);

let roomId = urlParams.get("id");

// Only a tab that entered the room from the games page can play in it (a refresh keeps this); a new tab with the room address is sent away
const enteredFromGames = !!sessionStorage.getItem(`room-${roomId}`)

// A room with a password can also be entered with its address, after typing the password
let askedPassword = null;

if(!enteredFromGames){
    socket.emit("check-room-password", roomId)
}

socket.on("room-password-checked", (hasPassword, passwordIsRight) => {
    if(enteredFromGames){
        return;
    }

    if(passwordIsRight && askedPassword !== null){
        sessionStorage.setItem(`room-${roomId}`, "1")   // this tab entered the room with its password: it can play there

        window.location.href = `/room?id=${roomId}&password=${encodeURIComponent(askedPassword)}`;
    }else if(!hasPassword){
        window.location.href = "/error?message=" + encodeURIComponent("You can enter a game only from the games page")
    }else{
        askedPassword = window.prompt(askedPassword === null ? "This room has a password. Enter it to join:" : "Wrong password. Try again:");

        if(askedPassword === null){
            window.location.href = "/games"
        }else{
            socket.emit("check-room-password", roomId, askedPassword)
        }
    }
})

let gameHasTimer = false;
let timer = null;
let myTurn = true;
let kingIsAttacked = false;
let pawnToPromotePosition = null;  // the square of my pawn that waits for the choice of the new piece

let gameOver = false;
let myScore = 0;
let enemyScore = 0;

let gameStartedAtTimestamp = null

// Current time as "YYYY-MM-DD HH:MM:SS"
const getTimestamp = () => new Date().toISOString().slice(0, 19).replace("T", " ")

// =====================
// Functions
// =====================

// Saves the logged-in user, joins the room on the server and asks for the game details
const fetchUserCallback = (data) => {
    user = data;

    socket.emit("user-connected", user, roomId, urlParams.get("password"));

    socket.emit("get-game-details", roomId, user, urlParams.get("password"))
}

// after a lost connection the server has to know again who I am
socket.io.on("reconnect", () => {
    if(user){
        fetchUserCallback(user)
    }
})

// Watching: the board, the names and the clocks of the players' game, drawn again after every change (nothing can be moved)
let watchedTurn = 'light'

const showWatchedGame = ({players, time, moves, gameFinished, paused, pausedTimes}) => {
    gameOver = true
    myTurn = false

    document.querySelector(".board-and-users").classList.add("light-view")
    lightCapturedPieces.innerHTML = ""
    blackCapturedPieces.innerHTML = ""
    startGame(players[1])
    MovePieces.replayMoves(moves)

    playerLight.querySelector(".username").innerText = players[0].username
    watchedTurn = moves.length % 2 === 0 ? 'light' : 'black'

    let times = {light: `${time}:00`, black: `${time}:00`}
    moves.forEach(move => { if(move.time){ times[move.pieceColor] = move.time } })

    if(paused){
        times = {light: pausedTimes[0], black: pausedTimes[1]}
    }

    ;[playerLightTimer, playerBlackTimer].forEach(clock => clock.classList.toggle("hidden", !(time > 0)))
    playerLightTimer.innerText = times.light.padStart(5, "0")
    playerBlackTimer.innerText = times.black.padStart(5, "0")

    ;["open-chat", "resign-btn", "draw-btn", "pause-btn"].forEach(id => document.getElementById(id).classList.add("hidden"))

    waitingMessage.innerText = gameFinished ? "The game is over" : paused ? "The game is paused" : "You are watching this game"
    waitingMessage.classList.remove("hidden")

    hideSpinner();
    room.classList.remove("hidden")
}

socket.on("game-updated", () => socket.emit("get-game-details", roomId, user, urlParams.get("password")))

socket.on("watch-timer", (minutes, seconds) => updateTimer(watchedTurn, minutes, seconds))

if(enteredFromGames){
    fetchData("/api/user-info", fetchUserCallback)
}

// Timer Logic

// Shows the time left (MM:SS) in the timer of the given player
const updateTimer = (currentPlayer, minutes, seconds) => {
    let timerElement = currentPlayer === 'light' ? playerLightTimer : playerBlackTimer;

    timerElement.innerText = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`

    // both clocks and the time are kept in this tab, so a refresh can continue them
    sessionStorage.setItem(`clock-${roomId}`, JSON.stringify({light: playerLightTimer.innerText, black: playerBlackTimer.innerText, at: Date.now()}))
}

// Tells the server that my time ran out
const timerEndedCallback = () => {
    socket.emit('timer-ended', roomId, user.username, gameStartedAtTimestamp)
}

// Game logic

// Swaps the colours of player and enemy (light becomes black and black becomes light)
const switchPlayerAndEnemy = () => {
    if(player === 'light'){
        player = 'black'
        enemy = 'light'
    }else{
        player = 'light'
        enemy = 'black'
    }
}

// The chat button appears only when the second player joins
document.getElementById("open-chat").classList.add("hidden")

// Shows the second player, hides the waiting message and draws the board (and shows the chat button)
const startGame = (playerTwo) => {
    playerBlack.querySelector(".username").innerText = playerTwo.username;

    waitingMessage.classList.add("hidden")
    playerBlack.classList.remove("hidden")
    document.getElementById("open-chat").classList.remove("hidden")

    ChessPieces.displayChessPieces()
}

// Turns the board 180 degrees for the black player (rank 8 at the bottom) by reversing the squares; the rank and file labels move with the new first column and bottom row
const flipBoard = () => {
    const board = document.querySelector(".chess-board")

    ;[...board.children].reverse().forEach((box, i) => {
        board.appendChild(box)

        box.classList.toggle("display-position-left", i % 8 === 0)
        box.classList.toggle("display-position-bottom", i >= 56)
    })

    board.classList.add("black-view")
}

// --------------------------------

ChessPieces.displayChessPieces()

// =====================
// Socket Listeners
// =====================

// Shows the players and timers from the room details and sets our colour (the room creator is light)
socket.on("receive-game-details", (gameDetails) => {
    if(gameDetails.watching){
        showWatchedGame(gameDetails)

        return;
    }

    let playerOne = gameDetails.players[0];

    // the clocks kept in this tab (read first: showing the clocks below saves them again)
    let savedClocks = gameDetails.moves.length > 0 ? JSON.parse(sessionStorage.getItem(`clock-${roomId}`) || "null") : null

    gameHasTimer = gameDetails.time > 0

    if(!gameHasTimer){
        playerLightTimer.classList.add("hidden")
        playerBlackTimer.classList.add("hidden")
        document.getElementById("pause-btn").classList.add("hidden")
    }else{
        updateTimer("light", gameDetails.time, 0);
        updateTimer("black", gameDetails.time, 0);
    }

    playerLight.querySelector(".username").innerText = playerOne.username;

    if(playerOne.username === user.username){
        document.querySelector(".board-and-users").classList.add("light-view")
        player = "light"
        enemy = "black"
        myTurn = true

        // the second player may already be in the room when this page loads
        if(gameDetails.players[1]){
            startGame(gameDetails.players[1])
        }
    }
    else{
        gameStartedAtTimestamp = getTimestamp()
        player = "black"
        enemy = "light"
        myTurn = false
        
        ChessPieces.setCursor("default")
        flipBoard()
        startGame(user)
    }

    Pawn.setPiecesToPromote()

    // the clocks: the time each player had left after his last move (the full time before it), or the clocks saved with a pause
    if(gameHasTimer){
        let times = {light: [gameDetails.time, 0], black: [gameDetails.time, 0]}

        gameDetails.moves.forEach(move => { if(move.time){ times[move.pieceColor] = move.time.split(":").map(Number) } })

        // the clocks as they were when this page was closed
        if(savedClocks){
            times = {light: savedClocks.light.split(":").map(Number), black: savedClocks.black.split(":").map(Number)}
        }

        if(gameDetails.paused){
            times = {light: gameDetails.pausedTimes[0].split(":").map(Number), black: gameDetails.pausedTimes[1].split(":").map(Number)}
        }

        updateTimer("light", ...times.light)
        updateTimer("black", ...times.black)

        timer = new Timer(player, roomId, times[player][0], times[player][1], updateTimer, timerEndedCallback)
    }

    // a game that was already started (after a refresh): put the pieces where the saved moves left them
    if(gameDetails.moves && gameDetails.moves.length > 0){
        MovePieces.replayMoves(gameDetails.moves)
    }else if(gameHasTimer && myTurn && gameDetails.players[1]){
        timer.start()   // the game started before the refresh and nobody has moved yet
    }

    // my clock was running while the page was reloading: take that time off it
    if(gameHasTimer && savedClocks && myTurn && !gameDetails.paused){
        let left = Math.max(timer.minutes * 60 + timer.seconds - Math.floor((Date.now() - savedClocks.at) / 1000), 1)

        timer.minutes = Math.floor(left / 60)
        timer.seconds = left % 60

        updateTimer(player, timer.minutes, timer.seconds)
    }

    // a draw offer from the other player is still waiting for my answer
    if(gameDetails.drawOffer && gameDetails.drawOffer !== user.username && !gameDetails.gameFinished){
        document.getElementById("draw-offer-name").innerText = gameDetails.drawOffer
        drawOfferContainer.classList.remove("hidden")
    }

    // the game was paused before the refresh
    if(gameDetails.paused){
        setPaused(true)
    }

    // the messages saved in the room
    messages.innerHTML = ""
    gameDetails.messages.forEach(displayMessage)

    // a finished game (resign, draw, checkmate, time over): nobody can move and the resign / draw buttons stay off
    if(gameDetails.gameFinished){
        finishGame("The game is over")
    }

    hideSpinner();
    room.classList.remove("hidden")
})

// If first player and someone joins then this event is emitted
socket.on("game-started", (playerTwo) => {
    gameStartedAtTimestamp = getTimestamp()
    startGame(playerTwo)

    if(gameHasTimer){
        timer.start()
    }
})

piecesToPromote.addEventListener("click", Pawn.onChoosePieceToPromote)
