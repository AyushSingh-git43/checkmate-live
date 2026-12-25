const express = require ("express");
const app = express();
const http = require("http");
const {Chess} = require("chess.js");
const socket = require("socket.io");
const path = require("path");

const server = http.createServer(app);
const io = socket(server);
const chess = new Chess()

let players ={};
let currentPlayers = "w";

app.set("view engine" , "ejs");
app.use(express.static(path.join(__dirname,"public")));

app.get("/" ,(req,res) => {
    res.render("index" , {title:"Chess Game"})
});
io.on("connection" ,function (uniqueSocket) {
    console.log("connected");

    uniqueSocket.on("churan" , function(){
     io.emit("churan papddi")
    })
    if(!players.black){
        players.black = uniqueSocket.id
        uniqueSocket.emit("playerRole","b")
    }else if(!players.white){
        players.white = uniqueSocket.id
        uniqueSocket.emit("playerRole" ,"w")
    }else{
        uniqueSocket.emit("spectatorRole")
    }



    uniqueSocket.on("disconnect", () => {
        if(uniqueSocket.id ===  players.white){
            delete players.white;
        }else if(uniqueSocket.id === players.black){
            delete players.black;
        }
    });
    uniqueSocket.on("move", (move) => {
       try{
        if(chess.turn() == "w" && uniqueSocket.id !== players.white)return;
        if(chess.turn() == "b" && uniqueSocket.id !== players.black)return;
        const result = chess.move(move);

            if(result){
                currentPlayers = chess.turn();
                io.emit("move",move)
                io.emit("boardState")
            
        }

       }catch(err){

       }
    })

    
})

 server.listen(3000 , () => {
    console.log("server running on port 3000")
 })

