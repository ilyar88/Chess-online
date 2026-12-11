// Game sounds (Kenney, CC0), each one second long: move, capture, castle, check and checkmate
const sounds = {
    move: new Audio("/sounds/move.wav"),
    capture: new Audio("/sounds/capture.wav"),
    castle: new Audio("/sounds/castle.wav"),
    check: new Audio("/sounds/check.wav"),
    checkmate: new Audio("/sounds/checkmate.wav")
}

let currentSound = null

// Plays the sound by name; a new sound stops the one that is still playing (for example the checkmate jingle replaces the check bell)
const playSound = (name) => {
    if(currentSound){
        currentSound.pause()
    }

    currentSound = sounds[name]
    currentSound.currentTime = 0

    // the browser can refuse to play before the user has clicked on the page
    currentSound.play().catch(() => {})
}
