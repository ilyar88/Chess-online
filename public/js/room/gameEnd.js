// The end of the game: player left, time over, checkmate, resign and draw

// The other player left: I choose to stay in the room or to close the game (leaving the page closes the room)
const playerLeftContainer = document.getElementById("player-left-container")

socket.on("player-left", (username) => {
    document.getElementById("left-player-name").innerText = username
    document.getElementById("continue-game").hidden = gameHasTimer  // a game with a timer can't continue
    document.getElementById("left-player-question").innerText = gameHasTimer ? "The game with a timer can't continue. Click End to leave the game." : "Do you want to continue or end the game?"

    // a game with a timer ends without a winner
    if(gameHasTimer){
        timer.stop()
        gameOver = true
        myTurn = false
    }

    playerLeftContainer.classList.remove("hidden")
})

document.getElementById("continue-game").addEventListener("click", () => {
    socket.emit("keep-room", roomId)
    playerLeftContainer.classList.add("hidden")
})

document.getElementById("close-game").addEventListener("click", () => {
    if(timer){
        timer.stop()
    }

    // the server removes the room (the game and its timer are lost), then I go to the home page
    socket.emit("end-game", roomId, () => {
        window.location.href = "/"
    })
})

// Leaving a game with a timer (any link on the page) asks first: the room and the game are not saved
document.addEventListener("click", (e) => {
    if(e.target.closest("a") && gameHasTimer && !gameOver && !playerBlack.classList.contains("hidden")
        && !confirm("This game has a timer, so the room and the game will not be saved if you leave. Do you want to leave?")){
        e.preventDefault()
    }
})

socket.on("you-lost", (winner) => {
    finishGame(`Time is over! You lost, ${winner} wins the game`)
    endGame(winner)
})

socket.on("you-won", () => {
    finishGame("Time is over! You won the game")
    endGame(user.username)
})

// Game over: the popup shows who won (nobody in a draw)
const endGame = (winner = null) => {
    // one player asks the server to count the points, so they are saved once: the winner, or light in a draw
    if(winner ? winner === user.username : player === "light"){
        socket.emit("update-score", roomId, winner)
    }

    document.querySelector("#game-over-message strong").innerText = winner || "nobody"
    document.getElementById("game-over-message-container").classList.remove("hidden")
}

// The points each player got or lost (light's first, then black's), shown in the popup
socket.on("score-changed", (changes) => {
    const [mine, enemys] = player === "light" ? changes : [changes[1], changes[0]]

    ;[["my-score", mine], ["enemy-score", enemys]].forEach(([id, change]) => {
        const element = document.getElementById(id)

        element.innerText = change
        element.classList.toggle("positive-score", change > 0)
    })
})

// A player was checkmated: nobody can move anymore, the winner is shown and the checkmate sound plays
socket.on("checkmate", (winner, winnerScore = null) => {
    // I lost: the points are counted by the winner's final score
    if(winner !== user.username && winnerScore !== null){
        enemyScore = winnerScore
    }

    finishGame(`Checkmate! ${winner} wins the game`)

    // the king can't leave the check: the warning stays as the checkmate message
    displayToast(`Checkmate! ${winner} wins the game`, true)

    playSound('checkmate')
    endGame(winner)
})

// Resign and draw

const resignBtn = document.getElementById("resign-btn")
const drawBtn = document.getElementById("draw-btn")
const drawOfferContainer = document.getElementById("draw-offer-container")

// The game is over: the resign, draw and pause buttons are off and a draw offer that was waiting is closed
const disableGameButtons = () => {
    resignBtn.disabled = true
    drawBtn.disabled = true
    pauseBtn.disabled = true
    drawOfferContainer.classList.add("hidden")
}

// Nobody can move anymore: the result is shown and the resign / draw buttons are off
const finishGame = (message) => {
    gameOver = true
    myTurn = false

    if(timer){
        timer.stop()
    }

    ChessPieces.setCursor("default")

    waitingMessage.innerText = message
    waitingMessage.classList.remove("hidden")

    kingIsAttacked = false
    hideToast()

    disableGameButtons()
}

resignBtn.addEventListener("click", () => {
    if(!gameOver && !playerBlack.classList.contains("hidden") && confirm("Do you want to resign?")){
        socket.emit("resign", roomId, user.username)
    }
})

drawBtn.addEventListener("click", () => {
    if(!gameOver && !playerBlack.classList.contains("hidden")){
        socket.emit("draw-offer", roomId, user.username)

        displayToast("Draw offer sent")
    }
})

socket.on("resigned", (loser, winner) => {
    finishGame(`${loser} resigned. ${winner} wins the game`)

    playSound('checkmate')
    endGame(winner)
})

socket.on("draw-offered", (username) => {
    if(gameOver){
        return
    }

    document.getElementById("draw-offer-name").innerText = username
    drawOfferContainer.classList.remove("hidden")
})

document.getElementById("accept-draw").addEventListener("click", () => socket.emit("draw-response", roomId, true))

document.getElementById("decline-draw").addEventListener("click", () => {
    drawOfferContainer.classList.add("hidden")

    socket.emit("draw-response", roomId, false)
})

socket.on("draw-accepted", () => {
    finishGame("Draw! The game ended in a draw")
    endGame()
})

socket.on("draw-declined", () => displayToast("Your draw offer was declined"))

// Pause (only in a game with a timer): either player pauses and resumes for both; nobody can move and my clock stops
const pauseBtn = document.getElementById("pause-btn")
let gamePaused = false

pauseBtn.addEventListener("click", () => {
    if(!gameOver && !playerBlack.classList.contains("hidden")){
        socket.emit("pause", roomId, !gamePaused, [playerLightTimer.innerText, playerBlackTimer.innerText])
    }
})

// Pauses or resumes the game on my screen (also called when the page loads in a paused game)
const setPaused = (paused) => {
    gamePaused = paused
    pauseBtn.innerText = paused ? "Resume" : "Pause"

    if(paused){
        timer.stop()
        ChessPieces.hidePossibleMoves()
        selectedPiece = null
        ChessPieces.setCursor("default")
        displayToast("The game is paused", true)
    }else{
        hideToast()

        // my clock continues only if it is my turn
        if(myTurn && !gameOver){
            ChessPieces.setCursor("pointer")
            timer.start()
        }
    }
}

socket.on("paused", setPaused)
