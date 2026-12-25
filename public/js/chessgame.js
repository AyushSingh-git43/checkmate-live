alert("hello👋");
const socket = io();

socket.on("connect",() => console.log("clint connected ", socket.id))
socket.emit("churan");
socket.on("churan papddi", function () {
    console.log("Churan Pappdi accepted")
})


