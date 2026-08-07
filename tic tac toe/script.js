/* ============================================================
   Tic-Tac-Toe — game logic, win detection, and minimax AI
   ============================================================ */

// All 8 winning index combinations for a 3x3 board.
const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8], // rows
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8], // columns
  [0, 4, 8],
  [2, 4, 6], // diagonals
];

// Game state held in memory for the session.
const state = {
  board: Array(9).fill(""), // "" = empty, "X" or "O"
  current: "X",
  mode: "pvp", // "pvp" or "ai"
  over: false,
  aiMark: "O", // AI plays O in AI mode
  scores: { X: 0, O: 0, draw: 0 },
};

// DOM refs
const boardEl = document.getElementById("board");
const turnEl = document.getElementById("turnIndicator");
const bannerEl = document.getElementById("banner");
const bannerTitle = document.getElementById("bannerTitle");
const bannerSubtitle = document.getElementById("bannerSubtitle");
const scoreXEl = document.getElementById("scoreX");
const scoreOEl = document.getElementById("scoreO");
const scoreDrawEl = document.getElementById("scoreDraw");

/* ---------- Win checking ----------
 * Returns { winner: "X"|"O", line: [i,j,k] } if a player owns all
 * three cells of a winning line, otherwise null. We only declare a
 * winner when the SAME non-empty mark fills all three cells. */
function checkWinner(board) {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  return null;
}

// A board is a draw when nobody has won and no empty cells remain.
function isDraw(board) {
  return !board.includes("") && !checkWinner(board);
}

/* ---------- Minimax AI ----------
 * Minimax explores every possible game outcome assuming both
 * players play optimally. The AI (maximizer) wants the highest
 * score; the human (minimizer) wants the lowest. Scores:
 *   +10  AI wins (faster wins score slightly higher via depth)
 *   -10  Human wins
 *    0   Draw
 * Depth is subtracted/added so the AI prefers quicker wins and
 * slower losses, making it play naturally rather than stalling. */
function minimax(board, depth, isMaximizing) {
  const result = checkWinner(board);
  if (result) {
    return result.winner === state.aiMark ? 10 - depth : depth - 10;
  }
  if (isDraw(board)) return 0;

  if (isMaximizing) {
    // AI's turn — pick the move with the highest score.
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === "") {
        board[i] = state.aiMark;
        best = Math.max(best, minimax(board, depth + 1, false));
        board[i] = ""; // undo
      }
    }
    return best;
  } else {
    // Human's turn — assume they pick the lowest score (best defense).
    const human = state.aiMark === "X" ? "O" : "X";
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === "") {
        board[i] = human;
        best = Math.min(best, minimax(board, depth + 1, true));
        board[i] = ""; // undo
      }
    }
    return best;
  }
}

// Choose the AI's best move: try every empty cell, run minimax on
// each, and return the one with the highest score.
function bestAiMove() {
  let bestScore = -Infinity;
  let move = -1;
  const board = [...state.board];
  for (let i = 0; i < 9; i++) {
    if (board[i] === "") {
      board[i] = state.aiMark;
      const score = minimax(board, 0, false);
      board[i] = "";
      if (score > bestScore) {
        bestScore = score;
        move = i;
      }
    }
  }
  return move;
}

/* ---------- Rendering ---------- */
function renderBoard() {
  boardEl.innerHTML = "";
  state.board.forEach((mark, i) => {
    const cell = document.createElement("div");
    cell.className = "cell";
    cell.dataset.index = i;
    if (mark) {
      cell.classList.add("filled", mark.toLowerCase());
      cell.innerHTML = `<span class="mark">${mark}</span>`;
    }
    cell.addEventListener("click", onCellClick);
    boardEl.appendChild(cell);
  });
}

function updateTurn() {
  turnEl.className = "turn-indicator " + state.current.toLowerCase();
  const label =
    state.mode === "ai" && state.current === state.aiMark
      ? "AI is thinking…"
      : `<span class="mark">${state.current}</span>'s turn`;
  turnEl.innerHTML = label;
}

function updateScores() {
  scoreXEl.textContent = state.scores.X;
  scoreOEl.textContent = state.scores.O;
  scoreDrawEl.textContent = state.scores.draw;
}

/* ---------- Win line overlay ----------
 * Draws a glowing gradient bar across the winning cells. We
 * compute start/end points from the cell centers and rotate the
 * bar to match the line angle. */
function drawWinLine(line) {
  const cells = [...boardEl.children];
  const start = cells[line[0]].getBoundingClientRect();
  const end = cells[line[2]].getBoundingClientRect();
  const boardRect = boardEl.getBoundingClientRect();

  const x1 = start.left + start.width / 2 - boardRect.left;
  const y1 = start.top + start.height / 2 - boardRect.top;
  const x2 = end.left + end.width / 2 - boardRect.left;
  const y2 = end.top + end.height / 2 - boardRect.top;

  const length = Math.hypot(x2 - x1, y2 - y1);
  const angle = Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI);

  const lineEl = document.createElement("div");
  lineEl.className = "win-line";
  lineEl.style.width = length + "px";
  lineEl.style.height = "6px";
  lineEl.style.left = x1 + "px";
  lineEl.style.top = y1 - 3 + "px";
  lineEl.style.transform = `rotate(${angle}deg)`;
  boardEl.appendChild(lineEl);

  line.forEach((i) => cells[i].classList.add("win"));
}

/* ---------- Banner ---------- */
function showBanner(title, subtitle) {
  bannerTitle.textContent = title;
  bannerSubtitle.textContent = subtitle;
  bannerEl.classList.add("show");
}
function hideBanner() {
  bannerEl.classList.remove("show");
}

/* ---------- Game flow ---------- */
function onCellClick(e) {
  if (state.over) return;
  const i = Number(e.currentTarget.dataset.index);
  if (state.board[i] !== "") return;

  // Ignore clicks during the AI's turn.
  if (state.mode === "ai" && state.current === state.aiMark) return;

  placeMark(i, state.current);
  afterMove();

  // Let the AI respond if it's now its turn and the game isn't over.
  if (!state.over && state.mode === "ai" && state.current === state.aiMark) {
    updateTurn();
    setTimeout(() => {
      const move = bestAiMove();
      if (move >= 0) {
        placeMark(move, state.aiMark);
        afterMove();
        if (!state.over) updateTurn();
      }
    }, 420);
  } else if (!state.over) {
    updateTurn();
  }
}

function placeMark(i, mark) {
  state.board[i] = mark;
  // Re-render only the target cell to keep the pop animation crisp.
  const cell = boardEl.children[i];
  cell.classList.add("filled", mark.toLowerCase());
  cell.innerHTML = `<span class="mark">${mark}</span>`;
}

function afterMove() {
  const result = checkWinner(state.board);
  if (result) {
    state.over = true;
    state.scores[result.winner]++;
    updateScores();
    drawWinLine(result.line);
    const msg =
      state.mode === "ai" && result.winner === state.aiMark
        ? "AI wins this round"
        : `Player ${result.winner} wins!`;
    setTimeout(() => showBanner(`${result.winner} wins!`, msg), 650);
    return;
  }
  if (isDraw(state.board)) {
    state.over = true;
    state.scores.draw++;
    updateScores();
    setTimeout(() => showBanner("It's a draw!", "No winner this time"), 300);
    return;
  }
  // No win/draw — swap turns.
  state.current = state.current === "X" ? "O" : "X";
}

/* ---------- Controls ---------- */
function restart() {
  state.board = Array(9).fill("");
  state.current = "X";
  state.over = false;
  hideBanner();
  renderBoard();
  updateTurn();
}

function resetScore() {
  state.scores = { X: 0, O: 0, draw: 0 };
  updateScores();
}

function setMode(mode) {
  state.mode = mode;
  document.querySelectorAll("#modeToggle button").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === mode);
  });
  restart();
}

// Wire up controls
document.getElementById("restartBtn").addEventListener("click", restart);
document.getElementById("resetScoreBtn").addEventListener("click", resetScore);
document.getElementById("bannerBtn").addEventListener("click", restart);
document.getElementById("modeToggle").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (btn) setMode(btn.dataset.mode);
});

// Initial render
renderBoard();
updateTurn();
updateScores();
