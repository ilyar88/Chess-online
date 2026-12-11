// Socket listeners for the enemy's moves and timer

socket.on("enemy-moved", (move) => {
    MovePieces.moveEnemy(move)
})

socket.on("enemy-moved_pawn-promotion", (move, pawnPromotion) => {
    MovePieces.moveEnemy(move, pawnPromotion)
})

socket.on("enemy-moved_castling", (castling, san) => {
    MoveHistory.goToLatest()

    King.performCastling('enemy', castling.rookPosition, castling.kingPosition)

    Pawn.enemyDoubleStep = null

    playSound('castle')

    MoveHistory.record(san || 'O-O', enemy)

    MovePieces.startMyTurn()
})

socket.on("enemy-moved_el-passant", (move) => {
    MovePieces.moveEnemy(move, null, true)
})

// Shows the enemy's time left in his timer
socket.on("update-enemy-timer", (minutes, seconds) => {
    updateTimer(enemy, minutes, seconds)
})
