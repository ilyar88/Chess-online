class Rook {
    // Walks from a square in one direction: collects empty squares and stops at the first piece (which is added if it can be captured) or the board edge
    static getMovesInDirection(xAxisIndex, yAxisIndex, xStep, yStep) {
        let moves = []

        let x = xAxisIndex + xStep;
        let y = yAxisIndex + yStep;

        while(x >= 0 && x < xAxis.length && y >= 0 && y < yAxis.length){
            let box = document.getElementById(`${xAxis[x]}-${yAxis[y]}`);

            if(box.childElementCount > 0){
                if(ChessPieces.canCapture(box)){
                    moves.push(box)
                }

                break;
            }

            moves.push(box)

            x += xStep;
            y += yStep;
        }

        return moves
    }

    // The square the king crosses when castling with this corner rook (file D on the left, file F on the right)
    static getCrossedPosition(xAxisPos, yAxisPos) {
        return (xAxisPos === 'A' ? 'D' : 'F') + '-' + yAxisPos
    }

    // Castling: a rook in its corner (file A or H) can move onto its own king (file E) when the squares between them are empty, the king isn't in check and doesn't cross an attacked square
    static getCastlingMoves(xAxisPos, yAxisPos, xAxisIndex) {
        let backRankNumber = player === 'light' ? lightBackRank : blackBackRank;

        let isLeftRook = xAxisPos === 'A';
        let isRightRook = xAxisPos === 'H';

        if(yAxisPos !== backRankNumber || (!isLeftRook && !isRightRook)){
            return []
        }

        if(isLeftRook ? isLeftCastlingPerformed : isRightCastlingPerformed){
            return []
        }

        // the left rook looks right towards the king, the right rook looks left
        let step = isLeftRook ? 1 : -1;

        for(let x = xAxisIndex + step; x >= 0 && x < xAxis.length; x += step){
            let box = document.getElementById(`${xAxis[x]}-${yAxisPos}`);

            if(box.childElementCount > 0){
                let pieceCollideWith = box.children[0]
                let isMyKing = pieceCollideWith.dataset.piece === 'king' && pieceCollideWith.classList.contains(player)

                return isMyKing && box.id === 'E-' + backRankNumber && !King.isAttacked(player) && !King.isCheck(Rook.getCrossedPosition(xAxisPos, yAxisPos), box.id) ? [box] : []
            }
        }

        return []
    }

    // Returns the squares a rook can move to: straight up, down, left and right until blocked (including a capture), plus castling (the queen reuses this without castling)
    static getPossibleMoves(xAxisPos, yAxisPos, xAxisIndex, yAxisIndex, canCastle = true) {
        return [
            ...STRAIGHT_STEPS.flatMap(([xStep, yStep]) => Rook.getMovesInDirection(xAxisIndex, yAxisIndex, xStep, yStep)),
            ...(canCastle ? Rook.getCastlingMoves(xAxisPos, yAxisPos, xAxisIndex) : [])
        ]
    }
}
