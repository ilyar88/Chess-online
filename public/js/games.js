// DOM Elements
const gamesDivElement = document.getElementById("games");
const rankFilter = document.getElementById("filter");
const gamesList = document.getElementById("games-list");
const noGamesMessage = document.getElementById("no-games-message");

const createRoomBtn = document.getElementById("create-room");
const JoinRandomBtn = document.getElementById("join-random");

const createRoomFormContainer = document.getElementById("create-room-form-container");
const createRoomForm = document.getElementById("create-room-form");
const roomId = document.getElementById("room-id");
const gameTime = document.getElementById("game-time");
const closeCreateRoomFormBtn = document.getElementById("close-create-form");
const addPassword = document.getElementById("add-password");
const passwordInputGroup = document.getElementById("password-input-group");
const roomPassword = document.getElementById("room-password");

const joinRoomFormContainer = document.getElementById("join-room-form-container");
const joinRoomForm = document.getElementById("join-room-form");
const roomPasswordJoin = document.getElementById("room-password-join");
const closeJoinRoomFormBtn = document.getElementById("close-join-form");

roomPassword.readOnly = true;

let user;

let gameId = null;

const intervals = [0, 5, 10, 15, 30, 45, 60];

// Functions
const fetchUserCallback = (data) => {
    user = data;

    socket.emit("user-connected", user);
    socket.emit('get-rooms', rankFilter.value)

    gamesDivElement.classList.remove("hidden")

    hideSpinner();
}

const handleCreateRoomFormSubmit = e => {
    e.preventDefault();

    let id = roomId.value;
    let time = intervals[+gameTime.value]

    const password = addPassword.checked && roomPassword.value !== "" ? roomPassword.value : null;

    socket.emit('create-room', id, time, user, password, rankFilter.value)

    createRoomFormContainer.classList.add("hidden")
}

const handleJoinRoomFormSubmit = e => {
    e.preventDefault();

    if(roomId) {
        const password = roomPasswordJoin.value;

        socket.emit('join-room', gameId, user, password)

        joinRoomFormContainer.classList.add("hidden")
    }
}

const addJoinButtonListeners = () => {
    document.querySelectorAll(".game button").forEach(button => {
        if(!button.classList.contains("disabled")){
            button.addEventListener("click", () => {
                let game = button.parentNode;

                if(game.dataset.withpassword === 'true'){
                    gameId = game.id;
                    joinRoomFormContainer.classList.remove('hidden');
                }
                else {
                    socket.emit('join-room', game.id, user);
                }
            })
        }
    })
}

const displayRooms = rooms => {
    gamesList.innerHTML = "";

    rooms.forEach(room => {
        let {username, user_rank} = room.players[0];
        let numberOfPlayersInRoom = room.players[1] ? 2 : 1
        let hasPassword = !!room.password

        gamesList.innerHTML += `
            <li class='game' id='${room.id}' data-withpassword="${hasPassword}">
                <div class="user">
                    <span>${username}</span>
                    <span>( ${user_rank.charAt(0).toUpperCase() + user_rank.slice(1)} )</span>
                </div>

                <div class="users-in-room">${numberOfPlayersInRoom} / 2</div>

                <button>${numberOfPlayersInRoom === 2 && !room.saved ? "Watch" : "Join"}</button>
            </li>
        `
    })

    addJoinButtonListeners()
}

// the rank chosen in the lobby (/games?rank=...) is chosen here too
rankFilter.value = new URLSearchParams(window.location.search).get('rank') || "all";
if (!rankFilter.value) rankFilter.value = "all";

fetchData('/api/user-info', fetchUserCallback)

// Listeners
socket.on('receive-rooms', rooms => {
    if(rooms.length > 0){
        noGamesMessage.classList.add("hidden");
        gamesList.classList.remove('hidden');

        displayRooms(rooms);
    }else{
        gamesList.classList.add('hidden');
        noGamesMessage.classList.remove('hidden');
    }
})

// Opens the room page (the tab entered the room from the games page, so it can play there), with the password when the room has one
const goToRoom = (id, password = null) => {
    sessionStorage.setItem(`room-${id}`, "1")

    window.location.href = window.location.origin + "/room?id=" + id + (password ? "&password=" + encodeURIComponent(password) : "");
}

socket.on('room-created', () => {
    goToRoom(roomId.value, addPassword.checked && roomPassword.value !== "" ? roomPassword.value : null)
})

socket.on('create-room-error', message => alert(message))

socket.on("room-joined", goToRoom)

rankFilter.addEventListener("change", e => {
    socket.emit('get-rooms', e.target.value)
})

// a room was created, filled or closed: the list is asked again with the chosen rank
socket.on("rooms-updated", () => socket.emit('get-rooms', rankFilter.value))

createRoomBtn.addEventListener("click", () => createRoomFormContainer.classList.remove("hidden"))

closeCreateRoomFormBtn.addEventListener("click", () => createRoomFormContainer.classList.add("hidden"))

closeJoinRoomFormBtn.addEventListener("click", () => joinRoomFormContainer.classList.add("hidden"))

addPassword.addEventListener("change", e => {
    roomPassword.readOnly = !e.target.checked;
    passwordInputGroup.classList.toggle("disabled", !e.target.checked);
})

createRoomForm.addEventListener("submit", handleCreateRoomFormSubmit);

joinRoomForm.addEventListener("submit", handleJoinRoomFormSubmit)

JoinRandomBtn.addEventListener("click", () => {
    socket.emit("join-random", user)
})