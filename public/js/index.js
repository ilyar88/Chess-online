const socket = io();

// Temporary: every browser tab gets its own id, so two tabs can play against each other without logging in
let tabId = sessionStorage.getItem("tab-id");

if(!tabId){
    tabId = Math.random().toString(36).slice(2, 8);
    sessionStorage.setItem("tab-id", tabId);
}

const fetchData = (url, callback) => {
    fetch(`${url}?tab=${tabId}`)
    .then(res => {
        if(!res.ok){
            throw Error("Something went wrong");
        }

        return res.json();
    })
    .then(callback)
    .catch(err => console.log(err.message))
}

socket.on("error", (errorMessage) => {
    window.location.href = "/error?message=" + encodeURIComponent(errorMessage);
})