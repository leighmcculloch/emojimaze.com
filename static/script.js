document.addEventListener('DOMContentLoaded', () => {
    // DOM elements
    const mazeEl = document.getElementById('maze');
    const legendEl = document.getElementById('legend');
    const generateBtn = document.getElementById('generate');
    const printBtn = document.getElementById('print');
    const rowsInput = document.getElementById('rows');
    const colsInput = document.getElementById('columns');
    const showPathCheckbox = document.getElementById('show-path');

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
    let mazePath = [];
    let rows = 5;
    let cols = 5;
    let startPos = { row: 0, col: 0 };
    let endPos = null;
    
    // Whether to show the solution path
    let showPath = localStorage.getItem('showPath') !== null 
        ? localStorage.getItem('showPath') === 'true'
        : true; // Default to true if not set

    // Initialize
    function init() {
        // Set the checkbox to match the stored value
        showPathCheckbox.checked = showPath;
        
        // Update the maze container class based on initial showPath value
        updatePathVisibility();
        
        generateMaze();
        setupEventListeners();
    }

    // Setup event listeners
    function setupEventListeners() {
        generateBtn.addEventListener('click', generateMaze);
        printBtn.addEventListener('click', () => window.print());
        
        // Add event listener for the show path checkbox
        showPathCheckbox.addEventListener('change', () => {
            showPath = showPathCheckbox.checked;
            
            // Save preference to localStorage
            localStorage.setItem('showPath', showPath);
            
            // Update the UI to reflect the change
            updatePathVisibility();
        });
    }
    
    // Update the path visibility in the UI
    function updatePathVisibility() {
        if (showPath) {
            mazeEl.classList.remove('hide-path');
        } else {
            mazeEl.classList.add('hide-path');
        }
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

    // Generate a balanced path from start to end with some twists and turns
    function generatePath() {
        const path = [{ ...startPos }];
        let current = { ...startPos };
        let lastDirection = null;
        let consecutiveSameDir = 0;
        
        // Set reasonable path length requirements based on grid size
        // For a 5x5 grid, this would be around 5-7 steps minimum
        const minPathLength = Math.max(Math.floor((rows + cols) / 2), 5);
        
        // Safety measure: max attempts to prevent browser lockup
        let attempts = 0;
        const maxAttempts = 5;
        
        while (attempts < maxAttempts) {
            attempts++;
            
            // Reset maze and path
            mazeData = Array(rows).fill().map(() => Array(cols).fill(null));
            path.length = 1;
            path[0] = { ...startPos };
            current = { ...startPos };
            lastDirection = null;
            consecutiveSameDir = 0;
            
            // Max iterations to prevent infinite loops
            let maxIterations = rows * cols * 2;
            let iterations = 0;
            
            let pathComplete = false;
            
            while (!pathComplete && iterations < maxIterations) {
                iterations++;
                
                // Get possible directions from current position
                let possibleMoves = getPossibleMoves(current);
                
                // If no moves available, try to backtrack once
                if (possibleMoves.length === 0) {
                    if (path.length > 1) {
                        // Backtrack one step
                        mazeData[current.row][current.col] = null;
                        path.pop();
                        current = { ...path[path.length - 1] };
                        // Continue with next iteration
                        continue;
                    } else {
                        // Can't backtrack further, restart
                        break;
                    }
                }
                
                // If we've reached the end and have a decent path length, we can finish
                if (current.row === endPos.row && current.col === endPos.col) {
                    if (path.length >= minPathLength) {
                        pathComplete = true;
                        break;
                    } else {
                        // Path too short - don't consider the end yet
                        possibleMoves = possibleMoves.filter(move => 
                            !(move.row === endPos.row && move.col === endPos.col));
                        
                        if (possibleMoves.length === 0) {
                            // If no other moves, we have to restart
                            break;
                        }
                    }
                }
                
                // Choose next move with moderate preference for turns
                let nextMove;
                
                if (path.length > 1 && lastDirection) {
                    // Check if we've been going in the same direction too long
                    const shouldTurn = consecutiveSameDir >= 2 || Math.random() < 0.4;
                    
                    // Group possible moves by direction change
                    const continuingMoves = possibleMoves.filter(move => {
                        const dir = getDirectionBetween(current, move);
                        return dir === lastDirection;
                    });
                    
                    const turningMoves = possibleMoves.filter(move => {
                        const dir = getDirectionBetween(current, move);
                        return dir !== lastDirection;
                    });
                    
                    if (shouldTurn && turningMoves.length > 0) {
                        // Choose a random turning move
                        nextMove = turningMoves[Math.floor(Math.random() * turningMoves.length)];
                    } else if (continuingMoves.length > 0) {
                        // Continue straight if possible
                        nextMove = continuingMoves[Math.floor(Math.random() * continuingMoves.length)];
                    } else {
                        // No choice but to turn
                        nextMove = possibleMoves[Math.floor(Math.random() * possibleMoves.length)];
                    }
                } else {
                    // First move or no last direction, pick randomly
                    nextMove = possibleMoves[Math.floor(Math.random() * possibleMoves.length)];
                }
                
                // Set the direction in the current cell
                const direction = getDirectionBetween(current, nextMove);
                mazeData[current.row][current.col] = direction;
                
                // Track consecutive same direction moves
                if (direction === lastDirection) {
                    consecutiveSameDir++;
                } else {
                    consecutiveSameDir = 0;
                }
                
                // Update last direction
                lastDirection = direction;
                
                // Move to the next cell
                current = { ...nextMove };
                path.push(current);
                
                // If path is getting too long, gently guide toward the end
                if (path.length > rows * cols / 2) {
                    // 25% chance to try to move toward the end
                    if (Math.random() < 0.25) {
                        const distToEnd = Math.abs(current.row - endPos.row) + Math.abs(current.col - endPos.col);
                        
                        // Get viable moves that reduce distance to end
                        possibleMoves = getPossibleMoves(current);
                        const endDirMoves = possibleMoves.filter(move => {
                            const newDist = Math.abs(move.row - endPos.row) + Math.abs(move.col - endPos.col);
                            return newDist < distToEnd;
                        });
                        
                        if (endDirMoves.length > 0) {
                            // Choose one of the moves that gets us closer to the end
                            const endDirMove = endDirMoves[Math.floor(Math.random() * endDirMoves.length)];
                            const endDirection = getDirectionBetween(current, endDirMove);
                            
                            mazeData[current.row][current.col] = endDirection;
                            current = { ...endDirMove };
                            path[path.length - 1] = current; // Replace last entry
                        }
                    }
                }
            }
            
            if (pathComplete) {
                // Store the final path
                mazePath = path.map(pos => ({ ...pos }));
                return true;
            }
        }
        
        // If we've reached maximum attempts, create a simple direct path
        // This is a fallback to ensure the maze is always solvable
        return createSimplePath();
    }
    
    // Fallback function to create a simple direct path if the main algorithm fails
    function createSimplePath() {
        mazeData = Array(rows).fill().map(() => Array(cols).fill(null));
        let current = { ...startPos };
        
        // Reset path and add starting position
        mazePath = [{ ...startPos }];
        
        while (!(current.row === endPos.row && current.col === endPos.col)) {
            // Move horizontally first, then vertically
            if (current.col !== endPos.col) {
                // Move horizontally
                const direction = current.col < endPos.col ? DIRECTIONS.RIGHT : DIRECTIONS.LEFT;
                mazeData[current.row][current.col] = direction;
                
                // Update position
                if (direction === DIRECTIONS.RIGHT) {
                    current.col++;
                } else {
                    current.col--;
                }
            } else if (current.row !== endPos.row) {
                // Move vertically
                const direction = current.row < endPos.row ? DIRECTIONS.DOWN : DIRECTIONS.UP;
                mazeData[current.row][current.col] = direction;
                
                // Update position
                if (direction === DIRECTIONS.DOWN) {
                    current.row++;
                } else {
                    current.row--;
                }
            }
            
            // Add position to path
            mazePath.push({ ...current });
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

    // This function is no longer used with the new algorithm, kept for reference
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
        
        // Apply path visibility setting
        updatePathVisibility();
        
        // Create cells
        const cellElements = [];
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const cell = document.createElement('div');
                cell.className = 'cell';
                cell.dataset.row = row;
                cell.dataset.col = col;
                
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
                
                // Add path class if this cell is in the solution path
                const onPath = mazePath.some(pos => pos.row === row && pos.col === col);
                if (onPath) {
                    cell.classList.add('on-path');
                    
                    // Find position in path to determine sequence
                    const pathIndex = mazePath.findIndex(pos => pos.row === row && pos.col === col);
                    if (pathIndex !== -1) {
                        cell.dataset.pathIndex = pathIndex;
                        
                        // Add special classes for path styling
                        if (pathIndex > 0 && pathIndex < mazePath.length - 1) {
                            const prev = mazePath[pathIndex - 1];
                            const next = mazePath[pathIndex + 1];
                            
                            // Determine path direction for this segment
                            if (prev.row < row) cell.classList.add('path-from-top');
                            if (prev.col > col) cell.classList.add('path-from-right');
                            if (prev.row > row) cell.classList.add('path-from-bottom');
                            if (prev.col < col) cell.classList.add('path-from-left');
                            
                            if (next.row < row) cell.classList.add('path-to-top');
                            if (next.col > col) cell.classList.add('path-to-right');
                            if (next.row > row) cell.classList.add('path-to-bottom');
                            if (next.col < col) cell.classList.add('path-to-left');
                        }
                    }
                }
                
                mazeEl.appendChild(cell);
                cellElements.push(cell);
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