const toast = document.getElementById("toast")
const toastMessage = document.getElementById("toast-message")
const closeToast = document.getElementById("close-toast");

let toastTimeout = null
let persistentToast = null  // a warning that stays until hideToast() is called (for example "Your king is under attack")

closeToast.addEventListener("click", () => {
    hideToast()
})

// Hides the toast, also a warning that was staying
const hideToast = () => {
    clearTimeout(toastTimeout)
    persistentToast = null

    toast.classList.add('hidden')
}

// 'success' makes the toast green, any other type leaves it red
const setToastType = type => {
    toast.classList.toggle("success", type === "success")
}

// Shows the message for 2 seconds, or until hideToast() when persistent is true (a short message then goes back to the warning)
const displayToast = (message, persistent = false) => {
    clearTimeout(toastTimeout)

    toastMessage.innerText = message;

    toast.classList.remove("hidden")

    if(persistent){
        persistentToast = message

        return;
    }

    toastTimeout = setTimeout(() => {
        if(persistentToast){
            toastMessage.innerText = persistentToast
        }else{
            toast.classList.add("hidden")
        }
    }, 2000)
}
