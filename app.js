const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { Chess } = require("chess.js");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const chess = new Chess();
const players = {};
const chatHistory = [];

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
  res.render("index", { title: "Checkmate Live" });
});

function broadcastState() {
  let status = `${chess.turn() === "w" ? "White" : "Black"} to move`;

  if (chess.isCheckmate()) {
    status = `Checkmate — ${chess.turn() === "w" ? "Black" : "White"} wins`;
  } else if (chess.isDraw()) {
    status = "Draw";
  } else if (chess.isCheck()) {
    status += " (Check)";
  }

  io.emit("boardState", chess.fen());
  io.emit("gameStatus", status);
}

io.on("connection", (uniqueSocket) => {
  console.log("connected:", uniqueSocket.id);

  if (!players.white) {
    players.white = uniqueSocket.id;
    uniqueSocket.emit("playerRole", "w");
  } else if (!players.black) {
    players.black = uniqueSocket.id;
    uniqueSocket.emit("playerRole", "b");
  } else {
    uniqueSocket.emit("spectatorRole");
  }

  uniqueSocket.emit("boardState", chess.fen());
  uniqueSocket.emit("chatHistory", chatHistory);
  broadcastState();

  uniqueSocket.on("move", (move) => {
    try {
      if (chess.turn() === "w" && uniqueSocket.id !== players.white) return;
      if (chess.turn() === "b" && uniqueSocket.id !== players.black) return;

      const result = chess.move(move);
      if (!result) {
        uniqueSocket.emit("invalidMove", move);
        return;
      }

      io.emit("move", result);
      broadcastState();
    } catch (err) {
      console.error("Invalid move attempt:", err.message);
      uniqueSocket.emit("invalidMove", move);
    }
  });

  uniqueSocket.on("chatMessage", (text) => {
    const cleanText = String(text || "").trim().slice(0, 200);
    if (!cleanText) return;

    let sender = "Spectator";
    if (uniqueSocket.id === players.white) sender = "White";
    else if (uniqueSocket.id === players.black) sender = "Black";

    const payload = {
      sender,
      text: cleanText,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    chatHistory.push(payload);
    if (chatHistory.length > 50) chatHistory.shift();

    io.emit("chatMessage", payload);
  });

  uniqueSocket.on("resetGame", () => {
    chess.reset();
    broadcastState();
  });

  uniqueSocket.on("disconnect", () => {
    console.log("disconnected:", uniqueSocket.id);
    if (uniqueSocket.id === players.white) {
      delete players.white;
    } else if (uniqueSocket.id === players.black) {
      delete players.black;
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`server running on port ${PORT}`);
});