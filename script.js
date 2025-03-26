document.addEventListener('DOMContentLoaded', () => {
    // DOM elements
    const mazeEl = document.getElementById('maze');
    const legendEl = document.getElementById('legend');
    const generateBtn = document.getElementById('generate');
    const printBtn = document.getElementById('print');
    const rowsInput = document.getElementById('rows');
    const colsInput = document.getElementById('columns');

    // Direction constants
    const DIRECTIONS = {
        UP: 'up',
        RIGHT: 'right',
        DOWN: 'down',
        LEFT: 'left'
    };

    // Emojis for each direction (these will be randomized)
    const EMOJI_SETS = [
        { 
            UP: '⬆️', RIGHT: '➡️', DOWN: '⬇️', LEFT: '⬅️',
        },
        { 
            UP: '🚀', RIGHT: '🚗', DOWN: '🐘', LEFT: '🐬',
        },
        { 
            UP: '🦄', RIGHT: '🦊', DOWN: '🐢', LEFT: '🦉',
        },
        { 
            UP: '🌲', RIGHT: '🌻', DOWN: '🍄', LEFT: '🌵',
        },
        { 
            UP: '🏀', RIGHT: '⚽', DOWN: '🏈', LEFT: '🎾',
        },
        { 
            UP: '🍎', RIGHT: '🍌', DOWN: '🍇', LEFT: '🍉',
        }
    ];

    // Current emoji set and maze data
    let emojiSet = {};
    let mazeData = [];
    let rows = 5;
    let cols = 5;
    let startPos = { row: 0, col: 0 };
    let endPos = null;

    // Initialize
    function init() {
        generateMaze();
        setupEventListeners();
    }

    // Setup event listeners
    function setupEventListeners() {
        generateBtn.addEventListener('click', generateMaze);
        printBtn.addEventListener('click', () => window.print());
    }

    // Generate a new maze
    function generateMaze() {
        rows = parseInt(rowsInput.value) || 5;
        cols = parseInt(colsInput.value) || 5;
        
        // Clamp values
        rows = Math.max(3, Math.min(rows, 15));
        cols = Math.max(3, Math.min(cols, 15));
        rowsInput.value = rows;
        colsInput.value = cols;

        // Choose a random emoji set
        emojiSet = EMOJI_SETS[Math.floor(Math.random() * EMOJI_SETS.length)];
        
        // Create empty maze
        mazeData = Array(rows).fill().map(() => Array(cols).fill(null));
        
        // Start at top-left
        startPos = { row: 0, col: 0 };
        
        // Choose a random corner for the end
        const possibleEnds = [
            { row: 0, col: cols - 1 },          // Top-right
            { row: rows - 1, col: 0 },          // Bottom-left
            { row: rows - 1, col: cols - 1 }    // Bottom-right
        ];
        endPos = possibleEnds[Math.floor(Math.random() * possibleEnds.length)];
        
        // Generate a valid path from start to end
        generatePath();
        
        // Fill remaining cells with random emojis
        fillRemainingCells();
        
        // Render the maze and legend
        renderMaze();
        renderLegend();
    }

    // Generate a valid path from start to end
    function generatePath() {
        const path = [{ ...startPos }];
        let current = { ...startPos };
        
        while (!(current.row === endPos.row && current.col === endPos.col)) {
            // Get possible directions from current position
            const possibleMoves = getPossibleMoves(current);
            
            if (possibleMoves.length === 0) {
                // No valid moves, backtrack or restart
                if (path.length > 1) {
                    path.pop();
                    current = { ...path[path.length - 1] };
                } else {
                    // Start over if we can't progress
                    return generatePath();
                }
                continue;
            }
            
            // Choose a direction that generally moves toward the end
            const move = chooseSmartMove(current, possibleMoves);
            
            // Determine direction emoji
            const direction = getDirectionBetween(current, move);
            mazeData[current.row][current.col] = direction;
            
            // Move to the next cell
            current = { ...move };
            path.push(current);
        }
        
        return true;
    }

    // Get possible moves from a position
    function getPossibleMoves(pos) {
        const moves = [];
        
        // Check each direction
        const potentialMoves = [
            { row: pos.row - 1, col: pos.col, dir: DIRECTIONS.UP },    // Up
            { row: pos.row, col: pos.col + 1, dir: DIRECTIONS.RIGHT }, // Right
            { row: pos.row + 1, col: pos.col, dir: DIRECTIONS.DOWN },  // Down
            { row: pos.row, col: pos.col - 1, dir: DIRECTIONS.LEFT }   // Left
        ];
        
        for (const move of potentialMoves) {
            if (isValidPosition(move.row, move.col) && mazeData[move.row][move.col] === null) {
                moves.push(move);
            }
        }
        
        return moves;
    }

    // Choose a move that generally moves toward the end
    function chooseSmartMove(current, possibleMoves) {
        // Calculate distances to end
        const movesWithScores = possibleMoves.map(move => {
            const distToEnd = Math.abs(move.row - endPos.row) + Math.abs(move.col - endPos.col);
            return { ...move, score: distToEnd };
        });
        
        // Sort by distance (lower is better)
        movesWithScores.sort((a, b) => a.score - b.score);
        
        // Add some randomness - 60% chance to choose the best move, 40% chance for a random one
        if (Math.random() < 0.6 || movesWithScores.length === 1) {
            return movesWithScores[0];
        } else {
            return movesWithScores[Math.floor(Math.random() * movesWithScores.length)];
        }
    }

    // Get direction between two cells
    function getDirectionBetween(from, to) {
        if (from.row > to.row) return DIRECTIONS.UP;
        if (from.col < to.col) return DIRECTIONS.RIGHT;
        if (from.row < to.row) return DIRECTIONS.DOWN;
        if (from.col > to.col) return DIRECTIONS.LEFT;
        return null;
    }

    // Check if a position is within maze bounds
    function isValidPosition(row, col) {
        return row >= 0 && row < rows && col >= 0 && col < cols;
    }

    // Fill remaining cells with random directions
    function fillRemainingCells() {
        const directionValues = Object.values(DIRECTIONS);
        
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                // Skip cells that already have a direction
                if (mazeData[row][col] === null) {
                    const randomIndex = Math.floor(Math.random() * directionValues.length);
                    mazeData[row][col] = directionValues[randomIndex];
                }
            }
        }
    }

    // Render the maze
    function renderMaze() {
        mazeEl.innerHTML = '';
        mazeEl.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
        
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const cell = document.createElement('div');
                cell.className = 'cell';
                
                // Add special classes for start and end
                if (row === startPos.row && col === startPos.col) {
                    cell.classList.add('start');
                }
                if (row === endPos.row && col === endPos.col) {
                    cell.classList.add('end');
                }
                
                // Add the emoji for this cell's direction
                const direction = mazeData[row][col];
                cell.textContent = emojiSet[direction.toUpperCase()];
                
                mazeEl.appendChild(cell);
            }
        }
    }

    // Render the legend
    function renderLegend() {
        legendEl.innerHTML = '';
        
        for (const [dir, emoji] of Object.entries(emojiSet)) {
            const item = document.createElement('div');
            item.className = 'legend-item';
            
            const emojiSpan = document.createElement('span');
            emojiSpan.className = 'legend-emoji';
            emojiSpan.textContent = emoji;
            
            const textSpan = document.createElement('span');
            textSpan.textContent = dir.toLowerCase();
            
            item.appendChild(emojiSpan);
            item.appendChild(textSpan);
            legendEl.appendChild(item);
        }
    }

    // Initialize the app
    init();
});