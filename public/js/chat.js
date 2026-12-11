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
// The time as D/M/YYYY H:MM
const getMessageTime = () => {
    let date = new Date();

    return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`
}

// The text of a message is shown as text: the HTML characters in it are escaped
const escapeHtml = text => String(text).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]))

const displayMessage = message => {
    messages.innerHTML += `
        <li class="message">
            <span class="time">${escapeHtml(message.created_at)}</span>

            <p>
                <strong>${escapeHtml(message.user)}:</strong> ${escapeHtml(message.text)}
            </p>
        </li>
    `
}

const handleSubmit = (e) => {
    e.preventDefault();

    let text = messageInput.value;

    let message = {
        text,
        user: user.username,
        created_at: getMessageTime(),
    }

    messageInput.value = "";

    displayMessage(message);

    socket.emit('send-message', text, user.username, typeof roomId !== 'undefined' ? roomId : null);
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

    let message = {
        text,
        user,
        created_at: getMessageTime(),
    }

    displayMessage(message);
})