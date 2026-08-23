document.addEventListener('DOMContentLoaded', () => {
    // DOM elements
    const mazeEl = document.getElementById('maze');
    const legendEl = document.getElementById('legend');
    const generateBtn = document.getElementById('generate');
    const printBtn = document.getElementById('print');
    const rowsInput = document.getElementById('rows');
    const colsInput = document.getElementById('columns');
    const showPathCheckbox = document.getElementById('show-path');
    const easterEggEl = document.getElementById('easter-egg');

    // A secret route for curious maze explorers.
    const SECRET_SEQUENCE = [
        'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
        'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'
    ];
    const SECRET_EMOJIS = ['🥚', '✨', '🧭', '🦄', '🌈', '🎉'];
    let secretProgress = 0;
    let secretActivated = false;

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

    // Per-maze randomized "personality" (turn bias, target length, decoy density) - rolled fresh each generatePath() call
    let mazeStyle = {};
    // Anti-repeat state so consecutive mazes don't reuse the same end corner / emoji theme
    let lastEndCornerKey = null;
    let emojiBag = [];
    let lastEmojiSetIndex = -1;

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
        setupSecretEasterEgg();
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

    // Listen for the classic hidden key sequence without interrupting normal input.
    function setupSecretEasterEgg() {
        document.addEventListener('keydown', (event) => {
            if (secretActivated) return;

            const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
            if (key === SECRET_SEQUENCE[secretProgress]) {
                secretProgress++;
            } else {
                secretProgress = key === SECRET_SEQUENCE[0] ? 1 : 0;
            }

            if (secretProgress === SECRET_SEQUENCE.length) {
                activateSecretEasterEgg();
            }
        });
    }

    function activateSecretEasterEgg() {
        secretActivated = true;
        document.body.classList.add('secret-mode');
        easterEggEl.hidden = false;

        SECRET_EMOJIS.forEach((emoji, index) => {
            const sparkle = document.createElement('span');
            sparkle.className = 'secret-sparkle';
            sparkle.textContent = emoji;
            sparkle.style.setProperty('--sparkle-index', index);
            document.body.appendChild(sparkle);
            sparkle.addEventListener('animationend', () => sparkle.remove(), { once: true });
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

    // Weighted random choice: scoreFn(item) must return a value >= 0.
    function weightedPick(items, scoreFn) {
        const scores = items.map(item => Math.max(0.0001, scoreFn(item)));
        const total = scores.reduce((a, b) => a + b, 0);
        let r = Math.random() * total;
        for (let i = 0; i < items.length; i++) {
            r -= scores[i];
            if (r <= 0) return items[i];
        }
        return items[items.length - 1];
    }

    // Randomize start (any corner or edge midpoint) and end (a different corner,
    // weighted toward corners that are farther away and away from last time's corner)
    function pickStartAndEnd() {
        const possibleStarts = [
            { row: 0, col: 0 },
            { row: 0, col: cols - 1 },
            { row: rows - 1, col: 0 },
            { row: rows - 1, col: cols - 1 },
            { row: 0, col: Math.floor(cols / 2) },
            { row: rows - 1, col: Math.floor(cols / 2) }
        ];
        startPos = possibleStarts[Math.floor(Math.random() * possibleStarts.length)];

        const allCorners = [
            { row: 0, col: 0, key: 'tl' },
            { row: 0, col: cols - 1, key: 'tr' },
            { row: rows - 1, col: 0, key: 'bl' },
            { row: rows - 1, col: cols - 1, key: 'br' }
        ];
        const possibleEnds = allCorners.filter(c => !(c.row === startPos.row && c.col === startPos.col));

        endPos = weightedPick(possibleEnds, (e) => {
            const dist = Math.abs(e.row - startPos.row) + Math.abs(e.col - startPos.col);
            const repeatPenalty = (e.key === lastEndCornerKey) ? 0.15 : 1;
            return Math.max(1, dist) * repeatPenalty;
        });
        lastEndCornerKey = endPos.key;
    }

    // Shuffle-bag emoji theme selection: cycles through all themes before repeating,
    // and never repeats the immediately previous theme across a bag boundary
    function refillEmojiBag() {
        const indices = [...Array(EMOJI_SETS.length).keys()];
        for (let i = indices.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [indices[i], indices[j]] = [indices[j], indices[i]];
        }
        if (indices[0] === lastEmojiSetIndex && indices.length > 1) {
            [indices[0], indices[1]] = [indices[1], indices[0]];
        }
        emojiBag = indices;
    }

    function pickEmojiSetIndex() {
        if (emojiBag.length === 0) refillEmojiBag();
        const idx = emojiBag.pop();
        lastEmojiSetIndex = idx;
        return idx;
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

        // Choose a random emoji set (shuffle-bag: cycles all themes before repeating)
        emojiSet = EMOJI_SETS[pickEmojiSetIndex()];

        // Choose random start/end positions
        pickStartAndEnd();

        // Generate a valid path from start to end (also rolls this maze's mazeStyle)
        generatePath();

        // Add decoy branches growing off the solution path, then fill everything else
        fillDecoyBranches();
        fillRemainingCells();

        // Nudge border-adjacent decoys to point back inward
        smoothBorderDecoys();

        // Dev-time guardrail: verifies the generated maze is solvable (console-only)
        assertPathSolvable();

        // Render the maze and legend
        renderMaze();
        renderLegend();
    }

    // Roll a fresh randomized "personality" for this maze: how much it favors going
    // straight, how hard it gets pulled toward the end late on, how long the path
    // target is, and how dense/long the decoy branches off the path should be
    function rollMazeStyle() {
        return {
            momentumBonus: 0.5 + Math.random() * 2.0,
            endPullMax: 0.5 + Math.random() * 2.5,
            lengthRatio: 0.35 + Math.random() * 0.5,
            branchChance: 0.2 + Math.random() * 0.4,
            maxBranchLen: 2 + Math.floor(Math.random() * Math.max(2, Math.min(rows, cols) - 1)),
            branchMomentum: 0.3 + Math.random() * 1.2
        };
    }

    // Generate the guaranteed start-to-end path as a weighted loop-erased random walk.
    // The walk is never "stuck" (it may freely revisit cells; revisits erase the loop
    // they created), so - unlike a blocked random walk - it always reaches endPos and
    // never needs backtracking or retries.
    function generatePath() {
        mazeStyle = rollMazeStyle();

        const maxPossiblePath = rows * cols;
        const targetLength = Math.max(4, Math.floor(maxPossiblePath * mazeStyle.lengthRatio));
        const maxIterations = maxPossiblePath * 20; // generous safety valve, not expected to trigger

        mazeData = Array(rows).fill().map(() => Array(cols).fill(null));

        const walk = [{ ...startPos }];
        const visitIndex = new Map([[`${startPos.row},${startPos.col}`, 0]]);
        let current = { ...startPos };
        let lastDirection = null;
        let iterations = 0;
        let reachedEnd = (current.row === endPos.row && current.col === endPos.col);

        while (!reachedEnd && iterations < maxIterations) {
            iterations++;

            const neighbors = getNeighbors(current);
            const currentDist = Math.abs(current.row - endPos.row) + Math.abs(current.col - endPos.col);
            const progress = Math.min(1, walk.length / targetLength);
            const pullStrength = progress * progress * mazeStyle.endPullMax;

            const chosen = weightedPick(neighbors, (n) => {
                const dir = getDirectionBetween(current, n);
                const momentumScore = (dir === lastDirection) ? mazeStyle.momentumBonus : 0;
                const newDist = Math.abs(n.row - endPos.row) + Math.abs(n.col - endPos.col);
                const distDelta = currentDist - newDist; // positive = closer to end
                const endScore = distDelta * pullStrength;
                return 1 + momentumScore + endScore; // flat "1" keeps every legal move possible
            });

            lastDirection = getDirectionBetween(current, chosen);
            const key = `${chosen.row},${chosen.col}`;

            if (visitIndex.has(key)) {
                // Loop erasure: snap back to the earlier visit, discarding the loop
                const idx = visitIndex.get(key);
                for (let i = walk.length - 1; i > idx; i--) {
                    visitIndex.delete(`${walk[i].row},${walk[i].col}`);
                }
                walk.length = idx + 1;
            } else {
                walk.push({ row: chosen.row, col: chosen.col });
                visitIndex.set(key, walk.length - 1);
            }

            current = { row: chosen.row, col: chosen.col };
            reachedEnd = (current.row === endPos.row && current.col === endPos.col);
        }

        if (!reachedEnd) {
            // Astronomically unlikely at maxIterations = rows*cols*20 on grids <=15x15;
            // kept purely as a defensive last resort.
            return createSimplePath();
        }

        for (let i = 0; i < walk.length - 1; i++) {
            mazeData[walk[i].row][walk[i].col] = getDirectionBetween(walk[i], walk[i + 1]);
        }
        mazePath = walk.map(p => ({ ...p }));
        return true;
    }

    // Fallback function to create a direct (but not perfectly straight) path if the
    // random walk's safety valve is ever hit. Each step strictly reduces the Manhattan
    // distance to the end, so it always terminates and is always solvable.
    function createSimplePath() {
        mazeData = Array(rows).fill().map(() => Array(cols).fill(null));
        let current = { ...startPos };
        mazePath = [{ ...startPos }];

        while (!(current.row === endPos.row && current.col === endPos.col)) {
            const rowDist = Math.abs(endPos.row - current.row);
            const colDist = Math.abs(endPos.col - current.col);
            const moveAlongRow = (rowDist > 0 && colDist > 0)
                ? Math.random() < rowDist / (rowDist + colDist)
                : rowDist > 0;

            const prev = { ...current };
            let direction;
            if (moveAlongRow) {
                direction = endPos.row > current.row ? DIRECTIONS.DOWN : DIRECTIONS.UP;
                current.row += (direction === DIRECTIONS.DOWN) ? 1 : -1;
            } else {
                direction = endPos.col > current.col ? DIRECTIONS.RIGHT : DIRECTIONS.LEFT;
                current.col += (direction === DIRECTIONS.RIGHT) ? 1 : -1;
            }
            mazeData[prev.row][prev.col] = direction;
            mazePath.push({ ...current });
        }

        return true;
    }

    // All 4 in-bounds neighbors, regardless of what's already in mazeData.
    function getNeighbors(pos) {
        const candidates = [
            { row: pos.row - 1, col: pos.col, dir: DIRECTIONS.UP },
            { row: pos.row, col: pos.col + 1, dir: DIRECTIONS.RIGHT },
            { row: pos.row + 1, col: pos.col, dir: DIRECTIONS.DOWN },
            { row: pos.row, col: pos.col - 1, dir: DIRECTIONS.LEFT }
        ];
        return candidates.filter(c => isValidPosition(c.row, c.col));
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

    // Grow short decoy branches off the solution path so wrong turns lead somewhere
    // deliberate (a false trail that peters out or rejoins the path/another branch)
    // instead of every non-path cell being pure independent noise.
    function fillDecoyBranches() {
        const seeds = [];
        for (const p of mazePath) {
            for (const n of getNeighbors(p)) {
                if (mazeData[n.row][n.col] === null) seeds.push({ row: n.row, col: n.col });
            }
        }

        for (const seed of seeds) {
            if (mazeData[seed.row][seed.col] !== null) continue; // may have been filled by an earlier branch
            if (Math.random() >= mazeStyle.branchChance) continue;

            let cur = { ...seed };
            let lastDir = null;
            const branchLen = 1 + Math.floor(Math.random() * mazeStyle.maxBranchLen);

            for (let step = 0; step < branchLen; step++) {
                if (mazeData[cur.row][cur.col] !== null) break;

                const neighbors = getNeighbors(cur);
                const next = weightedPick(neighbors, (n) => {
                    const dir = getDirectionBetween(cur, n);
                    return (dir === lastDir) ? (1 + mazeStyle.branchMomentum) : 1;
                });

                const dir = getDirectionBetween(cur, next);
                mazeData[cur.row][cur.col] = dir; // safe: confirmed null above
                lastDir = dir;
                cur = { row: next.row, col: next.col };
                // If `cur` is now a path cell or a previously-filled cell, the next
                // loop iteration's guard stops without overwriting it - creating a
                // false trail that dead-ends or rejoins near the real path.
            }
        }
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

    // Nudge non-path border cells that point off the grid back toward the interior
    function smoothBorderDecoys() {
        const pathSet = new Set(mazePath.map(p => `${p.row},${p.col}`));
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                if (pathSet.has(`${row},${col}`)) continue; // never touch path cells
                const dir = mazeData[row][col];
                const pointsOffGrid =
                    (row === 0 && dir === DIRECTIONS.UP) ||
                    (row === rows - 1 && dir === DIRECTIONS.DOWN) ||
                    (col === 0 && dir === DIRECTIONS.LEFT) ||
                    (col === cols - 1 && dir === DIRECTIONS.RIGHT);
                if (pointsOffGrid && Math.random() < 0.7) {
                    const inward = getNeighbors({ row, col });
                    if (inward.length) {
                        const pick = inward[Math.floor(Math.random() * inward.length)];
                        mazeData[row][col] = getDirectionBetween({ row, col }, pick);
                    }
                }
            }
        }
    }

    // Dev-time guardrail (console-only): confirms following the generated arrows from
    // startPos actually reaches endPos, to catch any future regression in the generator.
    function assertPathSolvable() {
        try {
            let pos = { ...startPos };
            let steps = 0;
            const maxSteps = mazePath.length + 1;
            while (!(pos.row === endPos.row && pos.col === endPos.col) && steps <= maxSteps) {
                const dir = mazeData[pos.row][pos.col];
                if (dir === DIRECTIONS.UP) pos = { row: pos.row - 1, col: pos.col };
                else if (dir === DIRECTIONS.RIGHT) pos = { row: pos.row, col: pos.col + 1 };
                else if (dir === DIRECTIONS.DOWN) pos = { row: pos.row + 1, col: pos.col };
                else if (dir === DIRECTIONS.LEFT) pos = { row: pos.row, col: pos.col - 1 };
                else break;
                steps++;
            }
            console.assert(
                pos.row === endPos.row && pos.col === endPos.col,
                'emojimaze: generated maze is NOT solvable from startPos - generator bug', mazeData, startPos, endPos
            );
        } catch (e) {
            console.error('emojimaze: solvability assertion threw', e);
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
