// =============================================
// Constant Variables (Initial Values For Game)
// =============================================

let player = 'light';
let enemy = 'black';

const lightPiecesEndingPosition = ['A-8', 'B-8', 'C-8', 'D-8', 'E-8', 'F-8', 'G-8', 'H-8'];
const blackPiecesEndingPosition = ['A-1', 'B-1', 'C-1', 'D-1', 'E-1', 'F-1', 'G-1', 'H-1'];

let isRightCastlingPerformed = false;
let isLeftCastlingPerformed = false;

let selectedPiece = null;


// The steps (file, rank) of the pieces: straight and diagonal lines (rook, bishop, queen), the king's steps and the knight's jumps
const STRAIGHT_STEPS = [[0, 1], [0, -1], [1, 0], [-1, 0]];
const DIAGONAL_STEPS = [[-1, 1], [1, 1], [-1, -1], [1, -1]];
const KING_STEPS = [...STRAIGHT_STEPS, ...DIAGONAL_STEPS];
const KNIGHT_JUMPS = [[-2, 1], [-2, -1], [2, 1], [2, -1], [-1, 2], [1, 2], [-1, -2], [1, -2]];

const xAxis = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const yAxis = [1, 2, 3, 4, 5, 6, 7, 8];

const pieces = [
    { piece: 'rook', points: 5 },
    { piece: 'knight', points: 3 },
    { piece: 'bishop', points: 3 },
    { piece: 'queen', points: 9 },
    { piece: 'king', points: 10 },
    { piece: 'bishop', points: 3 },
    { piece: 'knight', points: 3 },
    { piece: 'rook', points: 5 },
]

// Builds the 16 starting pieces (back row + pawns) of one colour on the given ranks
const createPieces = (color, backRankNumber, pawnRankNumber) => [
    ...pieces.map(({ piece, points }, i) => ({
        position: `${xAxis[i]}-${backRankNumber}`,
        icon: `../assets/chess-icons/${color}/chess-${piece}-${color}.svg`,
        points,
        piece
    })),
    ...xAxis.map(file => ({
        position: `${file}-${pawnRankNumber}`,
        icon: `../assets/chess-icons/${color}/chess-pawn-${color}.svg`,
        points: 1,
        piece: 'pawn'
    }))
]

const lightBackRank = 1, lightPawnRank = 2;
const blackBackRank = 8, blackPawnRank = 7;

const lightPieces = createPieces('light', lightBackRank, lightPawnRank);
const blackPieces = createPieces('black', blackBackRank, blackPawnRank);
