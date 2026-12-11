class Timer{
    constructor(player, roomId, minutes, seconds, updateTimerCallback, timerEndedCallback){
        this.player = player;
        this.roomId = roomId;
        this.minutes = minutes;
        this.seconds = seconds;
        this.interval = null;
        this.updateTimerCallback = updateTimerCallback;
        this.timerEndedCallback = timerEndedCallback
    }

    // Counts down every second, sends the time left and ends the game when it reaches 0:00
    start(){
        this.interval = setInterval(() => {
            this.seconds--;

            if(this.seconds < 0){
                this.minutes--;

                this.seconds = 59;
            }

            socket.emit('update-timer', roomId, this.minutes, this.seconds);
            this.updateTimerCallback(this.player, this.minutes, this.seconds)

            if(this.minutes === 0 && this.seconds === 0){
                this.stop()
                this.timerEndedCallback();
            }
        }, 1000)
    }

    // Stops the countdown
    stop(){
        clearInterval(this.interval)
        this.interval = null
    }
}
