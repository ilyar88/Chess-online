class MovePieces {
    // The notation of my move that is being made (the check sign is added when the turn ends)
    static pendingSan = '';

    // Moves Logic
    // Moves the selected piece to the clicked possible-move square (en passant is still TODO)
    static move(e) {
        let currentBox = document.getElementById(selectedPiece.position);
        let boxToMove = e.target.parentNode;
        let piece = currentBox.querySelector(".piece");

        ChessPieces.hidePossibleMoves();

        let pieceToRemove = null;
        let pieceToRemovePieceImg = null;

        if(boxToMove.children.length > 0){
            if(boxToMove.children[0].classList.contains(player)){
                // the rook was moved onto my own king: castling
                if(King.performCastling('player', currentBox.id, boxToMove.id)){
                    playSound('castle')

                    MovePieces.pendingSan = currentBox.id[0] === 'A' ? 'O-O-O' : 'O-O'

                    MovePieces.endMyTurn(boxToMove, false, {rookPosition: currentBox.id, kingPosition: boxToMove.id})
                }

                return;
            }

            pieceToRemove = boxToMove.children[0];
            pieceToRemovePieceImg = pieceToRemove.children[0]
        }

        // pawn that changes file onto an empty square = en passant
        let isCapture = !!pieceToRemove || (selectedPiece.piece === 'pawn' && currentBox.id[0] !== boxToMove.id[0])

        MovePieces.pendingSan = MoveHistory.buildNotation(selectedPiece.piece, player, currentBox.id, boxToMove.id, {
            isCapture,
            disambiguation: MoveHistory.getDisambiguation(selectedPiece.piece, currentBox.id, boxToMove.id)
        }) + (!pieceToRemove && isCapture ? ' e.p.' : '')

        // en passant: the enemy pawn that passed beside mine is taken from its own square
        let elPassantBox = !pieceToRemove && isCapture ? document.getElementById(`${boxToMove.id[0]}-${currentBox.id.slice(2)}`) : null

        if(elPassantBox){
            pieceToRemove = elPassantBox.children[0];
            pieceToRemovePieceImg = pieceToRemove.children[0]
        }

        let pieceToRemoveBox = pieceToRemove ? pieceToRemove.parentNode : null

        currentBox.innerHTML = "";

        if(pieceToRemove){
            MovePieces.capturePiece(pieceToRemove)
        }

        let boxesNeededForCheck = {
            currentBox, boxToMove
        }

        let piecesNeededForCheck = {
            piece, pieceToRemove, pieceToRemovePieceImg, pieceToRemoveBox
        }

        let isMovePossible = MovePieces.canMakeMove(boxesNeededForCheck, piecesNeededForCheck);

        if(!isMovePossible){
            return;
        }

        // a king or a corner rook that has moved can't castle anymore
        if(selectedPiece.piece === 'king' || (selectedPiece.piece === 'rook' && currentBox.id[0] === 'A')){
            isLeftCastlingPerformed = true
        }

        if(selectedPiece.piece === 'king' || (selectedPiece.piece === 'rook' && currentBox.id[0] === 'H')){
            isRightCastlingPerformed = true
        }

        // a pawn that reached the last rank waits for the choice of the new piece (the turn ends after the choice)
        if(selectedPiece.piece === 'pawn' && Pawn.isAtTheEndOfTheBoard(player, boxToMove.id)){
            pawnToPromotePosition = boxToMove.id;

            piecesToPromoteContainer.classList.remove('hidden');

            // the list is centred on the board, not on the screen
            let boardRect = document.querySelector('.chess-board').getBoundingClientRect();
            Object.assign(piecesToPromote.style, {position: 'fixed', left: boardRect.left + boardRect.width / 2 + 'px', top: boardRect.top + boardRect.height / 2 + 'px', transform: 'translate(-50%, -50%)'});

            return;
        }

        playSound(pieceToRemove ? 'capture' : 'move')

        MovePieces.endMyTurn(boxToMove, false, false, !!elPassantBox)
    }

    // Ends my turn: blocks my pieces until the enemy moves and sends my move to the server and tells if the enemy king is attacked
    static endMyTurn(newPieceBox, pawnPromoted = false, castlingPerformed = false, elPassantPerformed = false) {
        // my move ended the check: the warning goes away
        if(kingIsAttacked){
            kingIsAttacked = false
            hideToast()
        }

        myTurn = false;
        ChessPieces.setCursor("default")

        // + check, ++ double check, # checkmate
        let enemyKing = King.getPosition(enemy)
        let checkers = King.countAttackers(enemyKing, enemyKing, false)

        if(checkers > 0){
            MovePieces.pendingSan += King.isCheckmate(enemyKing) ? '#' : (checkers > 1 ? '++' : '+')
        }

        MoveHistory.record(MovePieces.pendingSan, player)

        MovePieces.saveMove(newPieceBox, pawnPromoted, castlingPerformed, elPassantPerformed);

        // check or checkmate on the enemy king
        King.isAttacked(enemy)

        // not enough pieces to checkmate, the same position 3 times, 50 moves each without a pawn move or capture, or the enemy is not in check and has no move (stalemate): the server ends the game in a draw for both players
        if(MovePieces.isDraw() || MoveHistory.repeated || MoveHistory.quietMoves >= 100 || (checkers === 0 && King.isCheckmate(enemyKing))){
            socket.emit('draw-response', roomId, true)
        }
    }

    // Draw: nobody can checkmate - only the kings, the kings and one knight, or the kings and bishops that are all on squares of the same colour
    static isDraw() {
        let otherPieces = [...document.querySelectorAll('.piece')].filter(piece => piece.dataset.piece !== 'king')

        // the colour of the square: 0 or 1 (file number + rank number is even or odd)
        let squareColors = otherPieces.map(piece => (xAxis.indexOf(piece.parentNode.id[0]) + Number(piece.parentNode.id.slice(2))) % 2)

        return otherPieces.length === 0
            || (otherPieces.length === 1 && otherPieces[0].dataset.piece === 'knight')
            || (otherPieces.every(piece => piece.dataset.piece === 'bishop') && squareColors.every(color => color === squareColors[0]))
    }

    // Builds the move (from, to, piece, colour and the time left), resets the selection, stops my timer and sends a normal move to the server
    static saveMove(newPieceBox, pawnPromoted, castlingPerformed, elPassantPerformed) {
        let move = {from: selectedPiece.position, to: newPieceBox.id, piece: selectedPiece.piece, pieceColor: player, san: MovePieces.pendingSan}
        selectedPiece = null

        // the server saves the move in the room, so a saved game can be replayed
        if(pawnPromoted){
            move.promotion = pawnPromoted
        }else if(castlingPerformed){
            move.castling = castlingPerformed
        }

        if(gameHasTimer){
            move.time = (player === 'light' ? playerLightTimer : playerBlackTimer).innerText

            timer.stop()
        }

        socket.emit('move-made', roomId, move, pawnPromoted || null, castlingPerformed || null, !!elPassantPerformed)
    }

    // Applies the enemy's move on my board (capturing if needed), gives me the turn and restarts my timer (en passant is still TODO)
    static moveEnemy(move, pawnPromotion = null, elPassantPerformed = false) {
        const {from, to} = move;

        MoveHistory.goToLatest()

        let boxMovedFrom = document.getElementById(from);
        let boxMovedTo = document.getElementById(to);

        let isCapture = boxMovedTo.children.length > 0;

        if(isCapture){
            let pieceToRemove = boxMovedTo.children[0];

            MovePieces.capturePiece(pieceToRemove)
        }

        boxMovedTo.innerHTML = "";

        let enemyPiece = boxMovedFrom.children[0];

        if(pawnPromotion){
            Pawn.promotePawn(enemyPiece, enemy, pawnPromotion)
        }

        boxMovedFrom.innerHTML = ""
        boxMovedTo.appendChild(enemyPiece);

        if(elPassantPerformed){
            // the enemy pawn took my pawn that stands beside its start square
            Pawn.performElPassant(from, to)

            isCapture = true
        }

        Pawn.setEnemyDoubleStep(move.piece, from, to)

        MoveHistory.record(move.san || `${from}-${to}`, enemy)

        playSound(isCapture ? 'capture' : 'move')

        MovePieces.startMyTurn()
    }

    // Replays the moves saved in the room on the starting board (when I come back to a saved game) and gives the turn to whoever is next
    static replayMoves(moves) {
        moves.forEach(({from, to, piece, pieceColor, promotion, castling, san}) => {
            if(castling){
                King.performCastling('enemy', castling.rookPosition, castling.kingPosition)
            }else{
                let boxToMove = document.getElementById(to)

                if(boxToMove.children.length > 0){
                    MovePieces.capturePiece(boxToMove.children[0])
                }else if(piece === 'pawn' && from[0] !== to[0]){
                    // a pawn that changed file onto an empty square took a pawn en passant
                    Pawn.performElPassant(from, to)
                }

                let movedPiece = document.getElementById(from).children[0]

                if(promotion){
                    Pawn.promotePawn(movedPiece, pieceColor, promotion)
                }

                boxToMove.appendChild(movedPiece)
            }

            MoveHistory.record(san || `${from}-${to}`, pieceColor)

            Pawn.setEnemyDoubleStep(piece, from, to)

            // my king or corner rook that has moved can't castle anymore
            if(pieceColor === player){
                isLeftCastlingPerformed = isLeftCastlingPerformed || !!castling || piece === 'king' || (piece === 'rook' && from[0] === 'A')
                isRightCastlingPerformed = isRightCastlingPerformed || !!castling || piece === 'king' || (piece === 'rook' && from[0] === 'H')
            }
        })

        // light moves first, so light is next when an even number of moves were made
        myTurn = (moves.length % 2 === 0) === (player === 'light')

        if(myTurn){
            MovePieces.startMyTurn()
        }else{
            ChessPieces.setCursor("default")
        }
    }

    // Gives me the turn: my pieces are clickable again, I'm warned if my king is in check and my timer starts
    static startMyTurn() {
        myTurn = true;
        ChessPieces.setCursor('pointer')

        if(King.isAttacked(player)){
            kingIsAttacked = true
            displayToast("Your king is under attack", true)
            playSound('check')
        }

        if(gameHasTimer){
            timer.start()
        }
    }

    // Takes the captured piece off the board, moves its image to the captured list of its colour and adds its points to the score of the player who took it
    static capturePiece(pieceToRemove) {
        let pawnImg = pieceToRemove.children[0];

        let li = document.createElement('li')
        li.appendChild(pawnImg);

        pieceToRemove.remove()

        let capturedColor = pieceToRemove.classList.contains('black') ? 'black' : 'light';

        (capturedColor === 'black' ? blackCapturedPieces : lightCapturedPieces).appendChild(li);

        if(!gameOver){
            // the captured piece belongs to the enemy when I took it
            if(capturedColor === enemy){
                myScore += parseInt(pieceToRemove.dataset.points)
            }else{
                enemyScore += parseInt(pieceToRemove.dataset.points)
            }
        }
    }

    // Makes the move and undoes it (including a capture) if it leaves my own king attacked
    static canMakeMove({currentBox, boxToMove}, {piece, pieceToRemove, pieceToRemovePieceImg, pieceToRemoveBox}) {
        boxToMove.appendChild(piece)

        let moveIsNotValid = King.isAttacked(player);

        if(moveIsNotValid){
            selectedPiece = null;

            if(pieceToRemove){
                pieceToRemove.appendChild(pieceToRemovePieceImg)

                boxToMove.removeChild(piece)
                pieceToRemoveBox.appendChild(pieceToRemove);

                let capturedPieces = pieceToRemove.classList.contains("black") ? blackCapturedPieces : lightCapturedPieces;
                capturedPieces.removeChild(capturedPieces.lastChild)

                // take back the points that capturePiece added
                if(!gameOver){
                    if(pieceToRemove.classList.contains(enemy)){
                        myScore -= parseInt(pieceToRemove.dataset.points)
                    }else{
                        enemyScore -= parseInt(pieceToRemove.dataset.points)
                    }
                }
            }

            currentBox.appendChild(piece);

            displayToast("You can't make this move. Your king is under attack")

            return false
        }

        return true
    }
}
