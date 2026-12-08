// Author: Anush Aryal
const express = require("express");
const http = require("http");
const WebSocket = require("ws");

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Serve the front-end files from the public folder
app.use(express.static("Public"));

// Joined users, in join order: 1st = X, 2nd = O, everyone else = Spectator
let players = [];
let gameState = newGame();

function newGame() {
    return { board: Array(9).fill(""), currentPlayer: "X", winner: null };
}

function roleFor(position) {
    if (position === 0) return "X";
    if (position === 1) return "O";
    return "Spectator";
}

function stateMessage() {
    return JSON.stringify({
        type: "gameState",
        board: gameState.board,
        currentPlayer: gameState.currentPlayer,
        winner: gameState.winner,
        spectatorCount: players.filter(p => p.role === "Spectator").length
    });
}

function broadcastState() {
    const message = stateMessage();
    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });
}

function sendRole(player) {
    if (player.ws.readyState === WebSocket.OPEN) {
        player.ws.send(JSON.stringify({
            type: "assignedRole",
            role: player.role,
            username: player.name
        }));
    }
}

function checkWinner() {
    const lines = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6]
    ];
    const b = gameState.board;
    for (const [x, y, z] of lines) {
        if (b[x] && b[x] === b[y] && b[x] === b[z]) {
            return b[x];
        }
    }
    if (!b.includes("")) return "Draw";
    return null;
}

wss.on("connection", ws => {
    // Send the current board to the new connection right away
    ws.send(stateMessage());

    ws.on("message", message => {
        let data;
        try {
            data = JSON.parse(message);
        } catch (e) {
            return;
        }

        // JOIN
        if (data.type === "joinGame") {
            if (players.find(p => p.ws === ws)) return; // already joined

            const name = String(data.username || "").trim().slice(0, 20) || "Player";
            const player = { ws, name, role: roleFor(players.length) };
            players.push(player);

            sendRole(player);
            broadcastState();
            return;
        }

        const me = players.find(p => p.ws === ws);
        if (!me) return; // ignore everything until joined

        // MOVE
        if (data.type === "makeMove") {
            const i = data.index;
            if (!Number.isInteger(i) || i < 0 || i > 8) return;
            if (me.role !== gameState.currentPlayer) return;
            if (gameState.winner || gameState.board[i] !== "") return;

            gameState.board[i] = gameState.currentPlayer;
            gameState.winner = checkWinner();

            if (!gameState.winner) {
                gameState.currentPlayer = gameState.currentPlayer === "X" ? "O" : "X";
            }
            broadcastState();
        }

        // RESET
        if (data.type === "resetGame") {
            gameState = newGame();
            broadcastState();
        }
    });

    ws.on("close", () => {
        const index = players.findIndex(p => p.ws === ws);
        if (index === -1) return;

        const leftRole = players[index].role;
        players.splice(index, 1);

        // Re-assign roles so a waiting spectator can take an open X/O seat
        players.forEach((p, position) => {
            const newRole = roleFor(position);
            if (p.role !== newRole) {
                p.role = newRole;
                sendRole(p);
            }
        });

        // Only restart the game if an actual player (X or O) left
        if (leftRole !== "Spectator") {
            gameState = newGame();
        }
        broadcastState();
    });
});

// Render assigns the port through process.env.PORT; 3000 is used locally
const PORT = process.env.PORT || 3000;
server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
});
