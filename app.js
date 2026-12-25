const express = require ("express");
const app = express();
const http = require("http")
const socket = require("socket.io");
const {Chess} = require("chess.js")
const path = require("path")

const server = http.createServer(app);
const io = socket(server);
const chess = new Chess();

let players ={};
let currentPlayers = 'w';

app.set("view engine" , "ejs");
app.use(express.static(path.join(__dirname,'public')));

app.get("/" , (req,res) => {
    res.render("index" , {title:"Chess Game"})
})
io.on("connection" , () => console.log("connected"));

server.listen (3000 , () => {
    console.log("server connected on port 3000")
})

