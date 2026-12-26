const socket = io();
const chess = new Chess();

const boardElement = document.getElementById("board");
const roleLabel = document.getElementById("role-label");
const statusLabel = document.getElementById("status-label");
const resetBtn = document.getElementById("reset-btn");

const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");
const chatMessages = document.getElementById("chat-messages");

let playerRole = null; // "w", "b", or null (spectator)
let selectedSquare = null;
let draggedSquare = null;

const UNICODE_PIECES = {
  p: { w: "♙", b: "♟" },
  r: { w: "♖", b: "♜" },
  n: { w: "♘", b: "♞" },
  b: { w: "♗", b: "♝" },
  q: { w: "♕", b: "♛" },
  k: { w: "♔", b: "♚" },
};

function squareName(row, col) {
  const files = "abcdefgh";
  return `${files[col]}${8 - row}`;
}

function canControlTurn() {
  return Boolean(playerRole && chess.turn() === playerRole);
}

function trySendMove(from, to) {
  if (!from || !to || from === to || !canControlTurn()) return;

  const legalMoves = chess.moves({ square: from, verbose: true });
  const matching = legalMoves.find((m) => m.to === to);
  if (!matching) return;

  const move = { from, to };
  if (matching.promotion) {
    move.promotion = "q";
  }

  socket.emit("move", move);
  selectedSquare = null;
  draggedSquare = null;
}

function renderBoard() {
  const board = chess.board();
  const legalTargets = selectedSquare
    ? new Set(chess.moves({ square: selectedSquare, verbose: true }).map((m) => m.to))
    : new Set();

  boardElement.innerHTML = "";
  boardElement.classList.toggle("board-flipped", playerRole === "b");

  board.forEach((rowSquares, rowIdx) => {
    rowSquares.forEach((piece, colIdx) => {
      const coord = squareName(rowIdx, colIdx);
      const isLight = (rowIdx + colIdx) % 2 === 0;

      const squareEl = document.createElement("div");
      squareEl.className = `flex items-center justify-center relative select-none text-[clamp(1.75rem,6vw,3rem)] leading-none ${
        isLight ? "bg-[#f0d9b5]" : "bg-[#b58863]"
      }`;
      squareEl.dataset.square = coord;

      if (coord === selectedSquare) {
        squareEl.classList.add("square-selected");
      }
      if (legalTargets.has(coord)) {
        squareEl.classList.add("square-target");
      }

      if (piece) {
        const pieceEl = document.createElement("span");
        const canDrag = canControlTurn() && piece.color === playerRole;

        pieceEl.className = `piece cursor-grab active:cursor-grabbing transition-transform duration-150 ${
          piece.color === "w" ? "piece-white" : "piece-black"
        }`;
        pieceEl.textContent = UNICODE_PIECES[piece.type][piece.color];
        pieceEl.draggable = canDrag;

        pieceEl.addEventListener("dragstart", (e) => {
          if (!canDrag) {
            e.preventDefault();
            return;
          }
          draggedSquare = coord;
          selectedSquare = coord;
          e.dataTransfer.setData("text/plain", coord);
        });

        pieceEl.addEventListener("dragend", () => {
          draggedSquare = null;
        });

        squareEl.appendChild(pieceEl);
      }

      squareEl.addEventListener("dragover", (e) => {
        e.preventDefault();
      });

      squareEl.addEventListener("drop", (e) => {
        e.preventDefault();
        const from = e.dataTransfer.getData("text/plain") || draggedSquare || selectedSquare;
        trySendMove(from, coord);
        renderBoard();
      });

      squareEl.addEventListener("click", () => {
        if (!canControlTurn()) return;

        if (selectedSquare && legalTargets.has(coord)) {
          trySendMove(selectedSquare, coord);
          renderBoard();
          return;
        }

        if (piece && piece.color === playerRole) {
          selectedSquare = selectedSquare === coord ? null : coord;
          renderBoard();
          return;
        }

        selectedSquare = null;
        renderBoard();
      });

      boardElement.appendChild(squareEl);
    });
  });
}

function appendChatMessage({ sender, text, time }) {
  const row = document.createElement("div");
  row.className = "flex flex-col bg-zinc-800/70 rounded px-2.5 py-1.5";

  const meta = document.createElement("span");
  meta.className = "text-xs font-semibold text-amber-300";
  meta.textContent = `${sender} · ${time}`;

  const body = document.createElement("span");
  body.className = "text-zinc-100 break-words";
  body.textContent = text;

  row.append(meta, body);
  chatMessages.appendChild(row);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const message = chatInput.value.trim();
  if (!message) return;

  socket.emit("chatMessage", message);
  chatInput.value = "";
});

socket.on("connect", () => {
  console.log("client connected:", socket.id);
});

socket.on("playerRole", (role) => {
  playerRole = role;
  selectedSquare = null;
  roleLabel.textContent = role === "w" ? "You are White" : "You are Black";
  renderBoard();
});

socket.on("spectatorRole", () => {
  playerRole = null;
  selectedSquare = null;
  roleLabel.textContent = "Spectator mode";
  renderBoard();
});

socket.on("boardState", (fen) => {
  chess.load(fen);
  selectedSquare = null;
  renderBoard();
});

socket.on("gameStatus", (text) => {
  statusLabel.textContent = text;
});

socket.on("invalidMove", (move) => {
  console.warn("Server rejected move:", move);
  selectedSquare = null;
  renderBoard();
});

socket.on("chatHistory", (history) => {
  chatMessages.innerHTML = "";
  history.forEach(appendChatMessage);
});

socket.on("chatMessage", appendChatMessage);

resetBtn.addEventListener("click", () => {
  socket.emit("resetGame");
});

renderBoard();