// DOM Elements
const gameMoves = document.getElementById("game-moves");

// the address is /my-stats/played-games/:gameId
const gameId = window.location.pathname.split("/").pop();

let user;

spinner.classList.remove("hidden"); // shown until the moves arrive

const fetchUserCallback = (data) => {
    user = data;

    socket.emit('user-connected', user);

    fetch(`/api/games/${user.id}/${gameId}/moves`)
    .then(res => {
        if(res.status === 404){
            // a game that doesn't exist (or isn't the user's) - don't leave the spinner running
            window.location.href = "/error?message=" + encodeURIComponent("Game not found");
            return;
        }

        if(!res.ok){
            throw Error("Something went wrong");
        }

        return res.json().then(fetchGameMovesCallback);
    })
    .catch(err => {
        console.log(err.message);
        hideSpinner();
    });
}

const fetchGameMovesCallback = (data) => {
    displayGameMoves(data);

    hideSpinner();
}

const displayGameMoves = (moves) => {
    moves.forEach(({from, to, time, piece, pieceColor}) => {
        const row = gameMoves.insertRow();

        // textContent: the moves come from the players' browsers, so they are shown as text only
        [from, to, time ?? "-"].forEach(value => row.insertCell().textContent = value);

        const icon = document.createElement("img");
        icon.src = `/assets/chess-icons/${pieceColor}/chess-${piece}-${pieceColor}.svg`;
        icon.alt = `${pieceColor} ${piece}`;
        row.insertCell().appendChild(icon);
    })
}

fetchData('/api/user-info', fetchUserCallback);
