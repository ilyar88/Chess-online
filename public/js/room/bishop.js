class Bishop {
    // Returns the squares a bishop can move to: the four diagonals until blocked, including a capture (uses Rook.getMovesInDirection from rook.js)
    static getPossibleMoves(xAxisPos, yAxisPos, xAxisIndex, yAxisIndex) {
        return DIAGONAL_STEPS.flatMap(([xStep, yStep]) => Rook.getMovesInDirection(xAxisIndex, yAxisIndex, xStep, yStep))
    }
}
