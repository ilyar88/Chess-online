class Knight {
    // Returns the squares a knight can move to: the 8 L-shaped jumps (2 + 1 squares) that stay on the board and are empty or hold an enemy piece to capture
    static getPossibleMoves(xAxisPos, yAxisPos, xAxisIndex, yAxisIndex) {
        return ChessPieces.getStepMoves(xAxisIndex, yAxisIndex, KNIGHT_JUMPS)
    }
}
