// DOM Elements
const playedGames = document.getElementById("played-games");

let user;

spinner.classList.remove("hidden"); // shown until the games arrive

const fetchUserCallback = (data) => {
    user = data;

    socket.emit('user-connected', user);

    fetchData(`/api/games/${user.id}`, fetchPlayedGamesCallback);
}

const fetchPlayedGamesCallback = (data) => {
    displayPlayedGames(data);

    hideSpinner();
}

const displayPlayedGames = (games) => {
    games.forEach(game => {
        const {id, timer, moves, started_at, completed_at, user_id_black, winner} = game;

        // the colour of the other player is empty once they removed the game from their list
        const myColor = user.id === user_id_black ? 'black' : 'light';

        const gameMoves = JSON.parse(moves);

        // the saved winner is used (0 is a draw); a game saved without it was won by whoever moved last
        const won = winner != null ? winner === user.id : gameMoves[gameMoves.length - 1]?.pieceColor === myColor;
        const gameWon = won ? "True" : "False";

        playedGames.innerHTML += `
            <tr data-game-id="${id}">
                <td>${id}</td>
                <td>${timer}</td>
                <td>${myColor}</td>
                <td>${started_at}</td>
                <td>${completed_at}</td>
                <td>${gameWon}</td>
                <td>
                    <a href='/my-stats/played-games/${id}'>Check</a>
                </td>
                <td class="game-options">
                    <a href='/api/games/${user.id}/${id}/pgn' download>Download</a>
                    <button type="button" class="delete-game">Delete</button>
                </td>
            </tr>
        `
    })
}

// Removes a game from my list after I confirm
playedGames.addEventListener("click", (e) => {
    if(!e.target.classList.contains("delete-game")){
        return;
    }

    const row = e.target.closest("tr");

    if(!confirm(`Delete game ${row.dataset.gameId}? The other player keeps their copy.`)){
        return;
    }

    fetch(`/api/games/${user.id}/${row.dataset.gameId}`, {method: "DELETE"})
    .then(res => {
        if(!res.ok){
            throw Error("Something went wrong");
        }

        row.remove();
    })
    .catch(err => alert(err.message));
})

fetchData('/api/user-info', fetchUserCallback);
