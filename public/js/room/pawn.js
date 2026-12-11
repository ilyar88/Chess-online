class Pawn {
    // Where the enemy pawn that has just moved two squares stands (it can be taken en passant on my turn), or null
    static enemyDoubleStep = null

    // En passant: the pawn that was passed stands on the file of the new position and the rank of the start position; it is taken off the board
    static performElPassant(prevPawnPosition, newPawnPosition) {
        let capturedPawnBox = document.getElementById(newPawnPosition[0] + '-' + prevPawnPosition.slice(2))

        MovePieces.capturePiece(capturedPawnBox.children[0])
    }

    // Remembers the enemy move if it was a pawn moving two squares with one of my pawns right beside it (left or right)
    static setEnemyDoubleStep(piece, from, to) {
        Pawn.enemyDoubleStep = null

        if(piece !== 'pawn' || Math.abs(Number(to.slice(2)) - Number(from.slice(2))) !== 2){
            return;
        }

        let xAxisIndex = xAxis.indexOf(to[0])

        for(const x of [xAxisIndex - 1, xAxisIndex + 1]){
            if(x < 0 || x >= xAxis.length){
                continue;
            }

            let sidePiece = document.getElementById(`${xAxis[x]}-${to.slice(2)}`).children[0]

            if(sidePiece && sidePiece.classList.contains(player) && sidePiece.dataset.piece === 'pawn'){
                Pawn.enemyDoubleStep = to

                return;
            }
        }
    }

    // Returns the squares a pawn can move to: forward while empty (2 from its start rank) and diagonally forward to capture an enemy piece
    static getPossibleMoves(xAxisPos, yAxisPos, xAxisIndex, yAxisIndex) {
        let possibleMoves = []

        // light moves up the board (rank +1), black moves down (rank -1)
        let direction = player === 'light' ? 1 : -1;
        let startRank = player === 'light' ? lightPawnRank : blackPawnRank;

        let forwardMoves = yAxisPos === startRank ? 2 : 1;

        for(let step = 1; step <= forwardMoves; step++){
            let y = yAxisIndex + direction * step;

            if(y < 0 || y >= yAxis.length){
                break;
            }

            let box = document.getElementById(`${xAxisPos}-${yAxis[y]}`);

            if(box.childElementCount === 0){
                possibleMoves.push(box);
            }else{
                break;
            }
        }

        // diagonal captures: one square forward to the left or right
        let captureY = yAxisIndex + direction;

        if(captureY >= 0 && captureY < yAxis.length){
            [-1, 1].forEach(xStep => {
                let x = xAxisIndex + xStep;

                if(x < 0 || x >= xAxis.length){
                    return;
                }

                let box = document.getElementById(`${xAxis[x]}-${yAxis[captureY]}`);

                if(ChessPieces.canCapture(box)){
                    possibleMoves.push(box);
                }
            })
        }

        // en passant: the enemy pawn that just moved two squares stands beside my pawn, I can take it by moving behind it
        if(Pawn.enemyDoubleStep && captureY >= 0 && captureY < yAxis.length){
            let enemyFile = Pawn.enemyDoubleStep[0];

            if(Number(Pawn.enemyDoubleStep.slice(2)) === yAxisPos && Math.abs(xAxis.indexOf(enemyFile) - xAxisIndex) === 1){
                possibleMoves.push(document.getElementById(`${enemyFile}-${yAxis[captureY]}`));
            }
        }

        return possibleMoves
    }

    // Returns true if the pawn stands on the last rank of its colour (rank 8 for light, rank 1 for black)
    static isAtTheEndOfTheBoard(currentPlayer, pawnPosition) {
        let endingPositions = currentPlayer === 'light' ? lightPiecesEndingPosition : blackPiecesEndingPosition;

        return endingPositions.includes(pawnPosition)
    }

    // Pawn Promotion Logic
    // Fills the "pieces to promote" list with the pieces of my colour a pawn can become (each type once, no pawn and no king)
    static setPiecesToPromote() {
        const myPieces = player === 'light' ? lightPieces : blackPieces;
        const addedPieces = new Set()

        piecesToPromote.innerHTML = ""

        myPieces.forEach(piece => {
            if(piece.piece === 'pawn' || piece.piece === 'king' || addedPieces.has(piece.piece)){
                return;
            }

            addedPieces.add(piece.piece)

            const li = document.createElement("li")
            li.setAttribute("data-piece", piece.piece);

            const img = document.createElement("img");
            img.src = piece.icon;

            li.appendChild(img);
            piecesToPromote.appendChild(li);
        })
    }

    // Turns the pawn element into the chosen piece (data and image)
    static promotePawn(pawnElement, color, newPiece) {
        pawnElement.dataset.piece = newPiece
        pawnElement.dataset.points = pieces.find(p => p.piece === newPiece).points
        pawnElement.querySelector("img").src = `../assets/chess-icons/${color}/chess-${newPiece}-${color}.svg`
    }

    // My choice from the "pieces to promote" list: promotes the pawn, closes the list and ends my turn
    static onChoosePieceToPromote(e) {
        const li = e.target.closest("li")

        if(!pawnToPromotePosition || !li){
            return;
        }

        const box = document.getElementById(pawnToPromotePosition)

        Pawn.promotePawn(box.querySelector(".piece"), player, li.dataset.piece)

        piecesToPromoteContainer.classList.add('hidden')
        pawnToPromotePosition = null

        playSound('move')

        MovePieces.pendingSan += '=' + MoveHistory.figurines[player][li.dataset.piece]

        MovePieces.endMyTurn(box, li.dataset.piece)
    }
}
