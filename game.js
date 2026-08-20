const gameState = {
    board: [],
    rows: 9,
    cols: 9,
    mines: 10,
    gameOver: false,
    firstClick: true,
    timer: 0,
    timerInterval: null,
    flags: 0,
    revealedCount: 0
};

const difficultyConfig = {
    easy: { rows: 9, cols: 9, mines: 10 },
    medium: { rows: 16, cols: 16, mines: 40 },
    hard: { rows: 16, cols: 30, mines: 99 }
};

// Initialize a new game by resetting state and creating the game board
function initGame() {
    const difficulty = document.getElementById('difficulty').value;
    const config = difficultyConfig[difficulty];
    
    gameState.rows = config.rows;
    gameState.cols = config.cols;
    gameState.mines = config.mines;
    gameState.gameOver = false;
    gameState.firstClick = true;
    gameState.timer = 0;
    gameState.flags = 0;
    gameState.revealedCount = 0;
    gameState.board = [];
    
    stopTimer();
    document.getElementById('message').textContent = '';
    document.getElementById('mine-count').textContent = formatNumber(gameState.mines);
    document.getElementById('timer').textContent = '000';
    
    createBoard();
}

// Create the game board by generating cell data and DOM elements
function createBoard() {
    const board = document.getElementById('game-board');
    board.innerHTML = '';
    board.style.gridTemplateColumns = `repeat(${gameState.cols}, 24px)`;
    
    for (let r = 0; r < gameState.rows; r++) {
        const row = [];
        for (let c = 0; c < gameState.cols; c++) {
            const cell = {
                row: r,
                col: c,
                isMine: false,
                revealed: false,
                flagged: false,
                adjacentMines: 0
            };
            row.push(cell);
            
            const cellElement = document.createElement('div');
            cellElement.className = 'cell';
            cellElement.dataset.row = r;
            cellElement.dataset.col = c;
            cellElement.addEventListener('click', () => handleCellClick(r, c));
            cellElement.addEventListener('contextmenu', (e) => handleRightClick(e, r, c));
            board.appendChild(cellElement);
        }
        gameState.board.push(row);
    }
}

// Place mines randomly on the board, excluding the first-clicked cell for safety
function placeMines(excludeRow, excludeCol) {
    let minesPlaced = 0;
    while (minesPlaced < gameState.mines) {
        const r = Math.floor(Math.random() * gameState.rows);
        const c = Math.floor(Math.random() * gameState.cols);
        
        if (gameState.board[r][c].isMine) continue;
        if (r === excludeRow && c === excludeCol) continue;
        
        gameState.board[r][c].isMine = true;
        minesPlaced++;
    }
    
    calculateAdjacentMines();
}

// Calculate the number of adjacent mines for each non-mine cell
function calculateAdjacentMines() {
    for (let r = 0; r < gameState.rows; r++) {
        for (let c = 0; c < gameState.cols; c++) {
            if (gameState.board[r][c].isMine) continue;
            
            let count = 0;
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr >= 0 && nr < gameState.rows && nc >= 0 && nc < gameState.cols) {
                        if (gameState.board[nr][nc].isMine) count++;
                    }
                }
            }
            gameState.board[r][c].adjacentMines = count;
        }
    }
}

// Handle left-click on a cell - either reveal or perform chord reveal
function handleCellClick(row, col) {
    if (gameState.gameOver || gameState.board[row][col].flagged) return;
    
    if (gameState.firstClick) {
        gameState.firstClick = false;
        placeMines(row, col);
        startTimer();
    }
    
    const cell = gameState.board[row][col];
    if (cell.revealed && cell.adjacentMines > 0) {
        chordReveal(row, col);
    } else {
        revealCell(row, col);
    }
}

// Reveal a cell and perform flood fill if it's empty (0 adjacent mines)
function revealCell(row, col) {
    const cell = gameState.board[row][col];
    if (cell.revealed) return;
    
    cell.revealed = true;
    gameState.revealedCount++;
    
    const cellElement = getCellElement(row, col);
    cellElement.classList.add('revealed');
    
    if (cell.isMine) {
        cellElement.classList.add('mine');
        cellElement.textContent = '💣';
        endGame(false);
        return;
    }
    
    if (cell.adjacentMines > 0) {
        cellElement.textContent = cell.adjacentMines;
        cellElement.classList.add(`number-${cell.adjacentMines}`);
    } else {
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                const nr = row + dr;
                const nc = col + dc;
                if (nr >= 0 && nr < gameState.rows && nc >= 0 && nc < gameState.cols) {
                    revealCell(nr, nc);
                }
            }
        }
    }
    
    checkWin();
}

// Handle right-click to flag/unflag a cell
function handleRightClick(e, row, col) {
    e.preventDefault();
    if (gameState.gameOver || gameState.board[row][col].revealed) return;
    
    const cell = gameState.board[row][col];
    cell.flagged = !cell.flagged;
    
    const cellElement = getCellElement(row, col);
    if (cell.flagged) {
        cellElement.classList.add('flagged');
        cellElement.textContent = '🚩';
        gameState.flags++;
    } else {
        cellElement.classList.remove('flagged');
        cellElement.textContent = '';
        gameState.flags--;
    }
    
    document.getElementById('mine-count').textContent = formatNumber(gameState.mines - gameState.flags);
}

// Get the DOM element for a cell at the specified row and column
function getCellElement(row, col) {
    return document.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
}

// Chord reveal: when clicking a revealed number, if the correct number of flags are around it, reveal the remaining hidden cells
function chordReveal(row, col) {
    const cell = gameState.board[row][col];
    let flaggedCount = 0;
    
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            const nr = row + dr;
            const nc = col + dc;
            if (nr >= 0 && nr < gameState.rows && nc >= 0 && nc < gameState.cols) {
                if (gameState.board[nr][nc].flagged) flaggedCount++;
            }
        }
    }
    
    if (flaggedCount === cell.adjacentMines) {
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                const nr = row + dr;
                const nc = col + dc;
                if (nr >= 0 && nr < gameState.rows && nc >= 0 && nc < gameState.cols) {
                    if (!gameState.board[nr][nc].revealed && !gameState.board[nr][nc].flagged) {
                        revealCell(nr, nc);
                    }
                }
            }
        }
    }
}

// Flood fill algorithm to recursively reveal connected empty cells
function floodFill(row, col) {
    const cell = gameState.board[row][col];
    if (cell.revealed || cell.flagged) return;
    
    revealCell(row, col);
    
    if (cell.adjacentMines === 0) {
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                const nr = row + dr;
                const nc = col + dc;
                if (nr >= 0 && nr < gameState.rows && nc >= 0 && nc < gameState.cols) {
                    floodFill(nr, nc);
                }
            }
        }
    }
}

// Check if the player has won by revealing all non-mine cells
function checkWin() {
    const totalCells = gameState.rows * gameState.cols;
    if (gameState.revealedCount === totalCells - gameState.mines) {
        endGame(true);
    }
}

// End the game with either a win or loss, showing appropriate animations and revealing mines
function endGame(win) {
    gameState.gameOver = true;
    stopTimer();
    
    const message = document.getElementById('message');
    message.textContent = win ? 'YOU WIN! 🎉' : 'GAME OVER! 💀';
    
    if (win) {
        message.className = 'message win win-pop win-message-explode';
        createConfettiRain();
        createConfettiExplosion();
    } else {
        message.className = 'message lose lose-shake';
        const board = document.getElementById('game-board');
        board.classList.add('lose-shake');
        setTimeout(() => board.classList.remove('lose-shake'), 500);
    }
    
    for (let r = 0; r < gameState.rows; r++) {
        for (let c = 0; c < gameState.cols; c++) {
            const cell = gameState.board[r][c];
            if (cell.isMine && !cell.flagged) {
                const cellElement = getCellElement(r, c);
                cellElement.classList.add('revealed');
                cellElement.classList.add('mine');
                cellElement.textContent = '💣';
            } else if (!cell.isMine && cell.flagged) {
                const cellElement = getCellElement(r, c);
                cellElement.classList.add('flagged-wrong');
                cellElement.textContent = '❌';
            }
        }
    }
}

// Create confetti particles that fall from top of the screen to celebrate a win
function createConfettiRain() {
    const colors = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff', '#ffffff'];
    
    for (let i = 0; i < 200; i++) {
        const confetti = document.createElement('div');
        confetti.className = 'confetti';
        confetti.style.left = Math.random() * 100 + 'vw';
        confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        confetti.style.animationDuration = (Math.random() * 3 + 2) + 's';
        confetti.style.animationDelay = Math.random() * 2 + 's';
        document.body.appendChild(confetti);
        
        setTimeout(() => confetti.remove(), 5000);
    }
}

// Create confetti particles that explode outward from the center of the board to celebrate a win
function createConfettiExplosion() {
    const board = document.getElementById('game-board');
    const rect = board.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const colors = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff'];
    
    for (let i = 0; i < 100; i++) {
        setTimeout(() => {
            const confetti = document.createElement('div');
            confetti.className = 'confetti';
            confetti.style.left = centerX + 'px';
            confetti.style.top = centerY + 'px';
            confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
            
            const angle = Math.random() * Math.PI * 2;
            const velocity = Math.random() * 200 + 100;
            const tx = Math.cos(angle) * velocity;
            const ty = Math.sin(angle) * velocity;
            
            confetti.animate([
                { transform: 'translate(0, 0) scale(1)', opacity: 1 },
                { transform: `translate(${tx}px, ${ty}px) scale(0)`, opacity: 0 }
            ], {
                duration: Math.random() * 800 + 400,
                easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)'
            }).onfinish = () => confetti.remove();
            
            document.body.appendChild(confetti);
        }, i * 15);
    }
}

// Start the game timer that counts up in seconds
function startTimer() {
    stopTimer();
    gameState.timerInterval = setInterval(() => {
        gameState.timer++;
        document.getElementById('timer').textContent = formatNumber(gameState.timer);
    }, 1000);
}

// Stop the game timer by clearing the interval
function stopTimer() {
    if (gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
        gameState.timerInterval = null;
    }
}

// Format a number to always display with 3 digits (zero-padded)
function formatNumber(num) {
    return num.toString().padStart(3, '0');
}

document.getElementById('difficulty').addEventListener('change', initGame);
document.getElementById('reset').addEventListener('click', initGame);

initGame();
