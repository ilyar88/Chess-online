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
// const piecesToPromoteContainer = document.getElementById("pieces-to-promote-container")
// const piecesToPromote = document.getElementById("pieces-to-promote")
// const gameOverMessageContainer = document.getElementById("game-over-message-container")
// const winnerUsername = gameOverMessageContainer.querySelector("p strong")
// const myScoreElement = document.getElementById("my-score")
// const enemyScoreElement = document.getElementById("enemy-score")

// =====================
// Game Variables
// =====================

let user = null;

// Room id and optional password come from the URL: /room?id=...&password=...
const urlParams = new URLSearchParams(window.location.search);

let roomId = urlParams.get("id");
let password = urlParams.get("password");

let gameDetails = null;

let gameHasTimer = false;
let timer = null;
let myTurn = true;
let kingIsAttacked = false;
let pawnToPromotePosition = null;
let castling = null;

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

    socket.emit("user-connected", user, roomId, password);

    socket.emit("get-game-details", roomId, user)
}

fetchData("/api/user-info", fetchUserCallback)

// Redraws all light and black pieces on the board and re-attaches the click listeners
const displayChessPieces = () => {
    boxes.forEach(box => {
        box.innerHTML = ""
    })

    const piecesByColor = { light: lightPieces, black: blackPieces }

    Object.entries(piecesByColor).forEach(([color, pieces]) => {
        pieces.forEach(piece => {
            let box = document.getElementById(piece.position)

            box.innerHTML += `
                <div class="piece ${color}" data-piece="${piece.piece}" data-points="${piece.points}">
                    <img src="${piece.icon}" alt="Chess Piece" >
                </div>
            `
        })
    })

    addPieceListeners()
}

// Selects the clicked piece (or deselects it if already selected) and finds its possible moves
const onClickPiece = (e) => {
    if(!myTurn || gameOver){
        return
    }

    // hidePossibleMoves()

    let element = e.target.closest(".piece");
    let position = element.parentNode.id;
    let piece = element.dataset.piece;

    if(selectedPiece && selectedPiece.piece === piece && selectedPiece.position === position){
        // hidePossibleMoves()
        selectedPiece = null
        return;
    }

    selectedPiece = {position, piece}

    let possibleMoves = findPossibleMoves(position, piece);

    console.log(possibleMoves)

    // showPossibleMoves(possibleMoves)
}

// Makes our own pieces clickable and shows a default cursor on the enemy pieces
const addPieceListeners = () => {
    document.querySelectorAll(`.piece.${player}`).forEach(piece => {
        piece.addEventListener("click", onClickPiece)
    })

    document.querySelectorAll(`.piece.${enemy}`).forEach(piece => {
        piece.style.cursor = "default"
    })
}

// --------------------------------

// Possible Moves Logic

// Returns the possible moves for a piece on the given position (only pawns are supported so far)
const findPossibleMoves = (position, piece) => {
    let splittedPos = position.split("-");
    let yAxisPos = +splittedPos[1]
    let xAxisPos = splittedPos[0]

    let yAxisIndex = yAxis.findIndex(y => y === yAxisPos)
    let xAxisIndex = xAxis.findIndex(x => x === xAxisPos)

    switch(piece){
        case "pawn":
            return getPawnPossibleMoves(xAxisPos, yAxisPos, xAxisIndex, yAxisIndex);
        default:
            return []
    }
}

// --------------------------------

const updateTimer = () => {}

const timerEndedCallback = () => {}

// Sets the mouse cursor on all of our own pieces
const setCursor = (cursor) => {
    document.querySelectorAll(`.piece.${player}`).forEach(piece => {
        piece.style.cursor = cursor
    })
}

// Shows the second player, hides the waiting message and draws the board
const startGame = (playerTwo) => {
    playerBlack.querySelector(".username").innerText = playerTwo.username;

    waitingMessage.classList.add("hidden")
    playerBlack.classList.remove("hidden")

    displayChessPieces()
}

displayChessPieces()

// =====================
// Socket Listeners
// =====================

// Shows the players and timers from the room details and sets our colour (the room creator is light)
socket.on("receive-game-details", (details) => {
    gameDetails = details;

    let playerOne = gameDetails.players[0];

    gameHasTimer = gameDetails.time > 0

    if(!gameHasTimer){
        playerLightTimer.classList.add("hidden")
        playerBlackTimer.classList.add("hidden")
    }else{
        playerLightTimer.innerText = gameDetails.time + ":00";
        playerBlackTimer.innerText = gameDetails.time + ":00";
    }

    playerLight.querySelector(".username").innerText = playerOne.username;

    if(playerOne.username === user.username){
        player = "light"
        enemy = "black"
        myTurn = true
    }
    else{
        gameStartedAtTimestamp = getTimestamp()
        player = "black"
        enemy = "light"
        
        setCursor("default")
        startGame(user)
    }

    if(gameHasTimer){
        timer = new Timer(player, roomId, gameDetails.time, 0, updateTimer, timerEndedCallback)
    }

    hideSpinner();
    room.classList.remove("hidden")
})

// If we are the first player and someone joins then this event is emitted
socket.on("game-started", (playerTwo) => {
    gameStartedAtTimestamp = getTimestamp()
    startGame(playerTwo)

    if(gameHasTimer){
        timer.start()
    }
})
