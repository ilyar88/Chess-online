class King {
    // Returns the squares one step away from the king in all 8 directions (top, bottom, left, right and diagonals) that are empty or hold an enemy piece to capture
    static getPossibleMoves(xAxisPos, yAxisPos, xAxisIndex, yAxisIndex) {
        let possibleMoves = ChessPieces.getStepMoves(xAxisIndex, yAxisIndex, KING_STEPS)

        // the king can move only to squares that are not attacked by an enemy piece (so it can't capture a protected piece)
        return possibleMoves.filter(possibleMove => !King.isCheck(possibleMove.id, `${xAxisPos}-${yAxisPos}`))
    }

    // Returns true if the attacked enemy king can't escape and none of its pieces can defend it
    static isCheckmate(enemyKingPosition) {
        switchPlayerAndEnemy()

        let splittedPos = enemyKingPosition.split("-")

        let xAxisPos = splittedPos[0];
        let yAxisPos = +splittedPos[1];

        let xAxisIndex = xAxis.findIndex(x => x === xAxisPos)
        let yAxisIndex = yAxis.findIndex(y => y === yAxisPos)

        let kingPossibleMoves = King.getPossibleMoves(xAxisPos, yAxisPos, xAxisIndex, yAxisIndex);

        let myPieces = document.querySelectorAll(`.piece.${player}`);

        // Any other piece that has a move after which its king is no longer attacked saves the game
        let canDefend = kingPossibleMoves.length > 0 || [...myPieces].some(myPiece => {
            if(myPiece.dataset.piece === 'king') return false;

            let possibleMoves = ChessPieces.findPossibleMoves(myPiece.parentNode.id, myPiece.dataset.piece);

            return possibleMoves.some(box => !ChessPieces.isKingUnderAttacked(myPiece, box))
        })

        switchPlayerAndEnemy()

        return !canDefend
    }

    // Returns the position (like "E-1") of the king of the given colour
    static getPosition(playerToCheck) {
        return document.querySelector(`.piece.${playerToCheck}[data-piece="king"]`).parentNode.id
    }

    // Checks if the king of the given player is attacked
    static isAttacked(playerToCheck) {
        let kingPosition = King.getPosition(playerToCheck);

        let check = King.isCheck(kingPosition, kingPosition, playerToCheck === player);

        if(check && player !== playerToCheck){
            if(King.isCheckmate(kingPosition)){
                socket.emit('checkmate', roomId, user.username, myScore, gameStartedAtTimestamp) // the checkmate sound plays when the server tells both players
                // endGame(user.username)
            }else{
                socket.emit('check', roomId);
                playSound('check')
            }
        }

        return check;
    }

    // Returns true if an enemy piece attacks the position
    // isMyKing is false when checking if my pieces attack the enemy king
    static isCheck(position, kingPosition, isMyKing = true) {
        return King.countAttackers(position, kingPosition, isMyKing) > 0
    }

    // Returns how many enemy pieces attack the position (2 means a double check)
    static countAttackers(position, kingPosition, isMyKing = true) {
        let attackers = 0;

        let attacker = isMyKing ? enemy : player;
        let defender = isMyKing ? player : enemy;

        let [file, rank] = position.split("-");
        let x = xAxis.indexOf(file);
        let y = yAxis.indexOf(+rank);

        // Returns the piece on the square at the given offset from the position (null if off the board, empty or the king's own square)
        const getPiece = (xStep, yStep) => {
            let nextX = x + xStep;
            let nextY = y + yStep;

            if(nextX < 0 || nextX >= xAxis.length || nextY < 0 || nextY >= yAxis.length){
                return undefined;
            }

            let id = `${xAxis[nextX]}-${yAxis[nextY]}`;

            return id === kingPosition ? null : document.getElementById(id).querySelector(".piece");
        }

        const isEnemy = (piece, types) => piece && piece.classList.contains(attacker) && types.includes(piece.dataset.piece)

        // The king can't step onto a square on an enemy rook/queen line or bishop/queen diagonal: the first piece on the line decides
        const lines = [
            { directions: STRAIGHT_STEPS, types: ["rook", "queen"] },
            { directions: DIAGONAL_STEPS, types: ["bishop", "queen"] }
        ]

        for(const { directions, types } of lines){
            for(const [xStep, yStep] of directions){
                for(let step = 1; ; step++){
                    let piece = getPiece(xStep * step, yStep * step);

                    if(piece === undefined){ break; }
                    if(piece){
                        if(isEnemy(piece, types)){ attackers++; }
                        break;
                    }
                }
            }
        }

        // Knight jumps
        attackers += KNIGHT_JUMPS.filter(([xStep, yStep]) => isEnemy(getPiece(xStep, yStep), ["knight"])).length

        // Enemy king next to the position
        attackers += KING_STEPS.filter(([xStep, yStep]) => isEnemy(getPiece(xStep, yStep), ["king"])).length

        // Enemy pawns attack diagonally towards us (light pawns move up, so an enemy pawn above us attacks down)
        let pawnRankStep = defender === 'light' ? 1 : -1;
        return attackers + [-1, 1].filter(xStep => isEnemy(getPiece(xStep, pawnRankStep), ["pawn"])).length
    }

    // Castling: the rook goes to file D (left) or F (right) and the king to file C (left) or G (right); my own castling is undone if it leaves my king attacked
    static performCastling(currentPlayer, rookPosition, kingPosition) {
        let rookBox = document.getElementById(rookPosition)
        let kingBox = document.getElementById(kingPosition)

        let rook = rookBox.children[0]
        let king = kingBox.children[0]

        // my king can't castle out of check or across an attacked square
        if(currentPlayer === 'player' && (King.isAttacked(player) || King.isCheck(Rook.getCrossedPosition(rookPosition[0], rookPosition.slice(2)), kingPosition))){
            selectedPiece = null

            displayToast("Your king is under attack")

            return false
        }

        let newRookPosition;
        let newKingPosition;

        if(rookPosition[0] === 'A'){
            newRookPosition = 'D' + rookPosition.slice(1)
            newKingPosition = 'C' + kingPosition.slice(1)
        }else{
            newRookPosition = 'F' + rookPosition.slice(1)
            newKingPosition = 'G' + kingPosition.slice(1)
        }

        rookBox.innerHTML = ""
        kingBox.innerHTML = ""

        let newRookBox = document.getElementById(newRookPosition)
        let newKingBox = document.getElementById(newKingPosition)

        newRookBox.appendChild(rook)
        newKingBox.appendChild(king)

        if(currentPlayer === 'player'){
            let check = King.isAttacked(player)

            if(check){
                newRookBox.innerHTML = ""
                newKingBox.innerHTML = ""

                rookBox.appendChild(rook)
                kingBox.appendChild(king)

                selectedPiece = null

                displayToast("Your king is under attack")

                return false
            }

            // the king has moved, so there is no more castling
            isLeftCastlingPerformed = true
            isRightCastlingPerformed = true
        }

        return true
    }
}
