// Author: Anush Aryal
const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
const ws = new WebSocket(`${protocol}//${window.location.host}`);

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const statusText = document.getElementById("status");
const loginStatus = document.getElementById("loginStatus");
const spectatorInfo = document.getElementById("spectatorInfo");
const joinBtn = document.getElementById("joinBtn");
const resetBtn = document.getElementById("resetBtn");
const usernameInput = document.getElementById("username");

const CELL_SIZE = 200;
let myRole = null;
let currentBoard = Array(9).fill("");
let currentTurn = "X";
let gameWinner = null;
let spectatorCount = 0;

joinBtn.addEventListener("click", () => {
    if (myRole) return; // already joined
    const username = usernameInput.value.trim();
    if (!username) {
        alert("Please enter a username.");
        return;
    }
    if (ws.readyState !== WebSocket.OPEN) {
        alert("Still connecting to the server. Try again in a few seconds.");
        return;
    }
    ws.send(JSON.stringify({ type: "joinGame", username }));
});

function updateSpectatorInfo() {
    if (!spectatorInfo) return;
    if (!myRole) {
        spectatorInfo.textContent = "";
    } else if (myRole === "Spectator") {
        spectatorInfo.textContent = "You are a spectator";
    } else {
        spectatorInfo.textContent = `Spectators watching: ${spectatorCount}`;
    }
}

ws.onmessage = (event) => {
    const data = JSON.parse(event.data);

    if (data.type === "assignedRole") {
        myRole = data.role;
        loginStatus.textContent = `Logged in as ${data.username} (${myRole})`;
        updateSpectatorInfo();
    }

    if (data.type === "gameState") {
        currentBoard = data.board;
        currentTurn = data.currentPlayer;
        gameWinner = data.winner;
        spectatorCount = data.spectatorCount || 0;

        if (gameWinner) {
            statusText.textContent = gameWinner === "Draw"
                ? "It's a Draw!"
                : `Winner: ${gameWinner}`;
        } else {
            statusText.textContent = `Current Turn: ${currentTurn}`;
        }
        updateSpectatorInfo();
        drawBoard();
    }
};

canvas.addEventListener("click", (event) => {
    if (!myRole || myRole === "Spectator" || gameWinner || currentTurn !== myRole) {
        return;
    }

    const rect = canvas.getBoundingClientRect();
    const col = Math.floor((event.clientX - rect.left) / rect.width * 3);
    const row = Math.floor((event.clientY - rect.top) / rect.height * 3);
    const index = row * 3 + col;

    if (currentBoard[index] !== "") return;

    ws.send(JSON.stringify({ type: "makeMove", index }));
});

resetBtn.addEventListener("click", () => {
    ws.send(JSON.stringify({ type: "resetGame" }));
});

function drawBoard() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawGrid();
    drawPieces();
}

function drawGrid() {
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(200, 0); ctx.lineTo(200, 600);
    ctx.moveTo(400, 0); ctx.lineTo(400, 600);
    ctx.moveTo(0, 200); ctx.lineTo(600, 200);
    ctx.moveTo(0, 400); ctx.lineTo(600, 400);
    ctx.stroke();
}

function drawPieces() {
    for (let i = 0; i < currentBoard.length; i++) {
        const x = (i % 3) * CELL_SIZE;
        const y = Math.floor(i / 3) * CELL_SIZE;
        if (currentBoard[i] === "X") drawX(x, y);
        else if (currentBoard[i] === "O") drawO(x, y);
    }
}

function drawX(x, y) {
    ctx.beginPath();
    ctx.moveTo(x + 30, y + 30);
    ctx.lineTo(x + 170, y + 170);
    ctx.moveTo(x + 170, y + 30);
    ctx.lineTo(x + 30, y + 170);
    ctx.stroke();
}

function drawO(x, y) {
    ctx.beginPath();
    ctx.arc(x + 100, y + 100, 70, 0, Math.PI * 2);
    ctx.stroke();
}

drawBoard();
