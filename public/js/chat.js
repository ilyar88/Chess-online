// DOM Elements
const openChatBtn = document.getElementById("open-chat");
const closeChatBtn = document.getElementById("close-chat");
const chat = document.getElementById("chat");
const messages = document.getElementById("messages")
const chatForm = document.getElementById("chat-form")
const messageInput = document.getElementById("message-input");
const emojis = document.getElementById("emojis");
const emojiBtn = document.getElementById("emoji-btn");
const micBtn = document.getElementById("mic-btn");

// Chess emojis (the first six are the white pieces)
const chessEmojis = "♔ ♕ ♖ ♗ ♘ ♙ ♚ ♛ ♜ ♝ ♞ ♟️ 👑 🏆 🥇 🥈 🥉 🏁 🏳️ ⚔️ 🛡️ 🎯 🧠 💡 🤔 🤯 😎 😏 😬 😅 😱 😤 😡 😭 😂 🤝 👏 👍 👎 🔥 💪 🙏 ⏱️ ⏳ ✅ ❌ 🎉".split(" ");
emojis.innerHTML = chessEmojis.map((e, i) => `<button type="button"${i < 6 ? ' class="white-piece"' : ""}>${e}</button>`).join("");

// Functions
const displayMessage = message => {
    messages.innerHTML += `
        <li class="message">
            <span class="time">${message.created_at}</span>

            <p>
                <strong>${message.user}:</strong> ${message.text}
            </p>
        </li>
    `
}

const handleSubmit = (e) => {
    e.preventDefault();

    let text = messageInput.value;

    let date = new Date();

    let message = {
        text,
        user: user.username,
        created_at: `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()} ${date.getHours()}:${date.getMinutes()}`,
    }

    messageInput.value = "";

    displayMessage(message);

    if(typeof roomId !== 'undefined') {
        socket.emit('send-message',text,user.username, roomId);
    }else {
        socket.emit('send-message',text,user.username);
    }
}

//Listeners
openChatBtn.addEventListener("click", () => {
    chat.classList.add("open");
})

closeChatBtn.addEventListener("click", () => {
    chat.classList.remove("open");
    emojis.classList.add("hidden");
})

chatForm.addEventListener("submit",handleSubmit)

emojiBtn.addEventListener("click", () => {
    emojis.classList.toggle("hidden");
})

emojis.addEventListener("click", (e) => {
    if(e.target.tagName === "BUTTON"){
        messageInput.value += e.target.innerText;
        messageInput.focus();
    }
})

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

if(SpeechRecognition) {
    const recognition = new SpeechRecognition();
    let transcript = "";

    recognition.continuous = true;

    recognition.onresult = (e) => {
        transcript = Array.from(e.results).map(r => r[0].transcript).join("");
    }

    recognition.onend = () => {
        micBtn.classList.remove("recording");
        messageInput.value += transcript;
        transcript = "";
    }

    micBtn.addEventListener("click", () => {
        if(micBtn.classList.contains("recording")) {
            recognition.stop();
        }else {
            micBtn.classList.add("recording");
            recognition.start();
        }
    })
}else {
    micBtn.classList.add("hidden");
}

socket.on('receive-message',(text, user, toEveryone=false) => {
    if(typeof roomId !== 'undefined' && toEveryone) {
        return;
    }

    let date = new Date();

    let message = {
        text,
        user,
        created_at: `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()} ${date.getHours()}:${date.getMinutes()}`,
    }

    displayMessage(message);
})