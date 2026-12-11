// The list of moves of both players
class MoveHistory {
    static entries = []     // {san, color, snapshot}: the board after each move
    static start = null     // the board before the first move
    static viewing = null   // index of the position on the screen (-1 = start), null = the live board
    static positions = {}   // how many times each position (pieces on the board and who moves next) has happened
    static repeated = false // the last position has happened 3 times
    static quietMoves = 0   // moves in a row (of both players) without a pawn move or a capture; 100 of them (50 each) is a draw

    static figurines = {
        light: {king: '♚', queen: '♛', rook: '♜', bishop: '♝', knight: '♞'},
        black: {king: '♔', queen: '♕', rook: '♖', bishop: '♗', knight: '♘'}
    }

    // Saves what is on the board and in the captured lists
    static takeSnapshot() {
        return {
            boxes: [...boxes].map(box => [box, box.innerHTML]),
            light: lightCapturedPieces.innerHTML,
            black: blackCapturedPieces.innerHTML
        }
    }

    // Puts a saved board back on the screen
    static showSnapshot(snapshot) {
        snapshot.boxes.forEach(([box, html]) => { box.innerHTML = html })
        lightCapturedPieces.innerHTML = snapshot.light
        blackCapturedPieces.innerHTML = snapshot.black
    }

    // Remembers the starting position (called when the pieces are drawn)
    static setStart() {
        MoveHistory.entries = []
        MoveHistory.viewing = null
        MoveHistory.start = MoveHistory.takeSnapshot()
        MoveHistory.positions = {}
        MoveHistory.quietMoves = 0
        MoveHistory.countPosition()
        MoveHistory.render()
    }

    // Counts the position on the board (each square's piece and whose turn is next); repeated is true when it has happened 3 times
    static countPosition() {
        const key = [...boxes].map(box => {
            const piece = box.querySelector('.piece')

            return piece ? piece.dataset.piece + (piece.classList.contains('light') ? 'L' : 'B') : '-'
        }).join(',') + MoveHistory.entries.length % 2

        MoveHistory.positions[key] = (MoveHistory.positions[key] || 0) + 1
        MoveHistory.repeated = MoveHistory.positions[key] >= 3
    }

    // Adds a move to the list (the board must already show the position after the move)
    static record(san, color) {
        MoveHistory.entries.push({san, color, snapshot: MoveHistory.takeSnapshot()})
        MoveHistory.countPosition()

        // a pawn move (the text starts with a file letter) or a capture (x) starts the count again
        MoveHistory.quietMoves = /^[a-h]|x/.test(san) ? 0 : MoveHistory.quietMoves + 1
        MoveHistory.render()
    }

    // Move text: the piece figurine (not for a pawn), x for a capture, the destination square, promotion, and + / ++ / # for check / double check / checkmate
    static buildNotation(piece, color, from, to, {isCapture, disambiguation = ''}) {
        const destination = to.replace('-', '').toLowerCase()
        const fromFile = from[0].toLowerCase()

        if(piece === 'pawn'){
            // a pawn that changes file onto an empty square took a pawn "en passant"
            return isCapture ? `${fromFile}x${destination}` : destination
        }

        return `${MoveHistory.figurines[color][piece] || ''}${disambiguation}${isCapture ? 'x' : ''}${destination}`
    }

    // File and/or rank of the start square when another piece of the same kind (mine) can also move to the target
    static getDisambiguation(piece, from, to) {
        if(piece === 'pawn' || piece === 'king'){
            return ''
        }

        const others = [...document.querySelectorAll(`.piece.${player}[data-piece="${piece}"]`)]
            .filter(other => other.parentNode.id !== from)
            .filter(other => ChessPieces.findPossibleMoves(other.parentNode.id, piece)
                .some(box => box.id === to && !ChessPieces.isKingUnderAttacked(other, box)))

        if(others.length === 0){
            return ''
        }

        const [file, rank] = from.split('-')

        if(others.every(other => other.parentNode.id[0] !== file)){
            return file.toLowerCase()
        }

        return others.every(other => other.parentNode.id.split('-')[1] !== rank) ? rank : file.toLowerCase() + rank
    }

    // Draws the list: number, light's move and black's move in each row
    static render() {
        const list = document.getElementById('move-history-list')
        const rows = []

        MoveHistory.entries.forEach(({san}, i) => {
            if(i % 2 === 0){
                rows.push(`<div class="move-row"><span class="move-number">${i / 2 + 1}.</span><span class="move" data-index="${i}">${san}</span><span class="move" data-index="${i + 1}"></span></div>`)
            }else{
                rows[rows.length - 1] = rows[rows.length - 1].replace(`data-index="${i}"></span>`, `data-index="${i}">${san}</span>`)
            }
        })

        list.innerHTML = rows.join('')

        const shown = MoveHistory.viewing === null ? MoveHistory.entries.length - 1 : MoveHistory.viewing
        const current = list.querySelector(`.move[data-index="${shown}"]`)

        if(current){
            current.classList.add('current')
            current.scrollIntoView({block: 'nearest'})
        }

        document.getElementById('history-back').disabled = shown < 0
        document.getElementById('history-forward').disabled = MoveHistory.viewing === null
    }

    // Shows the position after the move with this index (-1 = before the first move); the last one brings back the live board
    static goTo(index) {
        const last = MoveHistory.entries.length - 1

        if(index > last || index < -1){
            return
        }

        ChessPieces.hidePossibleMoves()
        selectedPiece = null

        MoveHistory.showSnapshot(index === -1 ? MoveHistory.start : MoveHistory.entries[index].snapshot)
        MoveHistory.viewing = index === last ? null : index

        // the pieces were redrawn: they need their click listeners and cursor again
        ChessPieces.addPieceListeners()
        ChessPieces.setCursor(myTurn && !gameOver && MoveHistory.viewing === null ? 'pointer' : 'default')

        MoveHistory.render()
    }

    // Goes back to the live board (before the enemy's move is shown)
    static goToLatest() {
        if(MoveHistory.viewing !== null){
            MoveHistory.goTo(MoveHistory.entries.length - 1)
        }
    }

    static isViewing() {
        return MoveHistory.viewing !== null
    }

    static back() {
        const shown = MoveHistory.viewing === null ? MoveHistory.entries.length - 1 : MoveHistory.viewing

        MoveHistory.goTo(shown - 1)
    }

    static forward() {
        if(MoveHistory.viewing !== null){
            MoveHistory.goTo(MoveHistory.viewing + 1)
        }
    }
}

document.getElementById('history-back').addEventListener('click', MoveHistory.back)
document.getElementById('history-forward').addEventListener('click', MoveHistory.forward)
