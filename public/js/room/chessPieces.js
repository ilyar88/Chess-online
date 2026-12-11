class ChessPieces {
    // Redraws all light and black pieces on the board and re-attaches the click listeners
    static displayChessPieces() {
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

        ChessPieces.addPieceListeners()

        MoveHistory.setStart()
    }

    // Selects the clicked piece (or deselects it if already selected) and finds its possible moves
    static onClickPiece(e) {
        console.log(e.target)
        if(!myTurn || gameOver || gamePaused || MoveHistory.isViewing()){
            return
        }

        ChessPieces.hidePossibleMoves()

        let element = e.target.closest(".piece");
        let position = element.parentNode.id;
        let piece = element.dataset.piece;

        if(selectedPiece && selectedPiece.piece === piece && selectedPiece.position === position){
            ChessPieces.hidePossibleMoves()
            selectedPiece = null
            return;
        }

        selectedPiece = {position, piece}

        // You can only move the king to a square that is not attacked by the enemy pieces
        let possibleMoves = ChessPieces.findPossibleMoves(position, piece).filter(box => !ChessPieces.isKingUnderAttacked(element, box));

        console.log(possibleMoves)

        ChessPieces.showPossibleMoves(possibleMoves)
    }

    // Makes our own pieces clickable and shows a default cursor on the enemy pieces
    static addPieceListeners() {
        document.querySelectorAll(`.piece.${player}`).forEach(piece => {
            piece.addEventListener("click", ChessPieces.onClickPiece)
        })

        document.querySelectorAll(`.piece.${enemy}`).forEach(piece => {
            piece.style.cursor = "default"
        })
    }

    // Returns the squares one step (or jump) away from a square that stay on the board and are empty or hold an enemy piece to capture (king and knight)
    static getStepMoves(xAxisIndex, yAxisIndex, steps) {
        return steps.flatMap(([xStep, yStep]) => {
            let x = xAxisIndex + xStep;
            let y = yAxisIndex + yStep;

            if(x < 0 || x >= xAxis.length || y < 0 || y >= yAxis.length){
                return [];
            }

            let block = document.getElementById(`${xAxis[x]}-${yAxis[y]}`);

            return block.childElementCount === 0 || ChessPieces.canCapture(block) ? [block] : [];
        })
    }

    // Returns true if the box holds an enemy piece (not the king) that can be captured
    static canCapture(box) {
        let piece = box.children[0]

        return !!piece && piece.classList.contains(enemy) && piece.dataset.piece !== 'king'
    }

    // Tries the move on the board (taking the captured piece off) and returns true if my king is attacked after it (everything is put back)
    static isKingUnderAttacked(piece, box) {
        let currentBox = piece.parentNode
        let capturedPiece = ChessPieces.canCapture(box) ? box.children[0] : null

        if(capturedPiece){
            box.removeChild(capturedPiece)
        }

        box.appendChild(piece)
        let isAttacked = King.isAttacked(player)
        currentBox.appendChild(piece)

        if(capturedPiece){
            box.appendChild(capturedPiece)
        }

        return isAttacked
    }

    // Sets the mouse cursor on all of my pieces
    static setCursor(cursor) {
        document.querySelectorAll(`.piece.${player}`).forEach(piece => {
            piece.style.cursor = cursor
        })
    }

    // --------------------------------

    // Possible Moves Logic

    // Adds a "possible move" marker to each square the selected piece can move to
    static showPossibleMoves(possibleMoves) {
        possibleMoves.forEach(box => {
            let possibleMoveBox = document.createElement('div')
            possibleMoveBox.classList.add("possible-move");
            possibleMoveBox.addEventListener("click", MovePieces.move)
            box.appendChild(possibleMoveBox)
        })
    }

    // Removes all "possible move" markers from the board
    static hidePossibleMoves() {
        document.querySelectorAll('.possible-move').forEach(possibleMoveBox => {
            let parent = possibleMoveBox.parentNode;
            possibleMoveBox.removeEventListener("click", MovePieces.move)
            parent.removeChild(possibleMoveBox)
        })
    }

    // Returns the possible moves (empty squares and enemy pieces to capture) for a piece on the given position (pawn, rook, bishop, knight, queen and king)
    static findPossibleMoves(position, piece) {
        let splittedPos = position.split("-");
        let yAxisPos = +splittedPos[1]
        let xAxisPos = splittedPos[0]

        let yAxisIndex = yAxis.findIndex(y => y === yAxisPos)
        let xAxisIndex = xAxis.findIndex(x => x === xAxisPos)

        switch(piece){
            case "pawn":
                return Pawn.getPossibleMoves(xAxisPos, yAxisPos, xAxisIndex, yAxisIndex);
            case "rook":
                return Rook.getPossibleMoves(xAxisPos, yAxisPos, xAxisIndex, yAxisIndex);
            case "bishop":
                return Bishop.getPossibleMoves(xAxisPos, yAxisPos, xAxisIndex, yAxisIndex);
            case "knight":
                return Knight.getPossibleMoves(xAxisPos, yAxisPos, xAxisIndex, yAxisIndex);
            case "queen":
                return Array.prototype.concat(
                    Rook.getPossibleMoves(xAxisPos, yAxisPos, xAxisIndex, yAxisIndex, false),
                    Bishop.getPossibleMoves(xAxisPos, yAxisPos, xAxisIndex, yAxisIndex)
                )
            case "king":
                return King.getPossibleMoves(xAxisPos, yAxisPos, xAxisIndex, yAxisIndex);
            default:
                return []
        }
    }
}
