// =============================================
// Constant Variables (Initial Values For Game)
// =============================================

let player = 'light';
let enemy = null;

let selectedPiece = null;

const xAxis = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const yAxis = [1, 2, 3, 4, 5, 6, 7, 8];

const backRank = [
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
    ...backRank.map(({ piece, points }, i) => ({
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

// Returns the squares a pawn can move to: forward while empty (2 from its start rank) and diagonal captures of enemy pieces
const getPawnPossibleMoves = (xAxisPos, yAxisPos, xAxisIndex, yAxisIndex) => {
    let possibleMoves = []

    // light moves up the board (rank +1), black moves down (rank -1)
    let direction = player === 'light' ? 1 : -1;
    let startRank = player === 'light' ? lightPawnRank : blackPawnRank;

    let forwardMoves = yAxisPos === startRank ? 2 : 1;

    let yAxisIndexForCapture = yAxisIndex + direction
    let canMoveForward = yAxisIndexForCapture >= 0 && yAxisIndexForCapture < yAxis.length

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

    if(canMoveForward){
        [-1, 1].forEach(offset => {
            let file = xAxis[xAxisIndex + offset];

            if(file === undefined){
                return;
            }

            let pieceToCapture = document.getElementById(`${file}-${yAxis[yAxisIndexForCapture]}`);

            if(pieceToCapture.childElementCount > 0 && pieceToCapture.children[0].classList.contains(enemy)){
                possibleMoves.push(pieceToCapture)
            }
        })
    }

    return possibleMoves
}
