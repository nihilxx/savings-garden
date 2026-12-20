// QuietMoneyClub · 2027 Savings Bingo — shared amount engine.
// The Google Sheet formulas, the phone app and the printables must all match this.
// Pure function, no DOM. Works in browsers and Node (module.exports at bottom).

const PACES = {
  // weight for size-rank r = 1 (smallest) .. 24 (largest)
  steady: (r) => r + 8,          // even ladder: no square is scary
  micro: (r) => r,               // lots of tiny quick wins early
  front: (r) => r * r + 24,      // a few big squares for bonuses / tax refunds
};

// Where each size-rank sits on the 5x5 board (row-major, index 12 = FREE centre).
// Every row and column mixes small and large squares.
const RANK_GRID = [
  1, 14, 7, 20, 11,
  18, 5, 22, 3, 13,
  9, 24, 0, 16, 2,
  21, 10, 15, 8, 19,
  12, 4, 17, 23, 6,
];

const MIN_GOAL = 100;
const MAX_GOAL = 1000000;

// Round amounts to friendly steps: $1 under $500, $5 under $5k, $10 under $20k, else $25.
function stepFor(goal) {
  if (goal < 500) return 1;
  if (goal < 5000) return 5;
  if (goal < 20000) return 10;
  return 25;
}

// Largest-remainder rounding: every square is a whole number of steps, the 24 squares
// sum to the goal exactly, and the ladder stays sorted (smallest rank = smallest amount).
// Any cents that don't fit a step (goal not divisible by step) go on the largest square.
function buildAmounts(goal, pace = 'steady') {
  goal = Math.round(Number(goal));
  if (!Number.isFinite(goal) || goal < MIN_GOAL || goal > MAX_GOAL) {
    throw new Error(`Goal must be between ${MIN_GOAL} and ${MAX_GOAL}`);
  }
  const w = PACES[pace] || PACES.steady;
  const weights = Array.from({ length: 24 }, (_, i) => w(i + 1));
  const W = weights.reduce((a, b) => a + b, 0);
  const step = stepFor(goal);
  const units = Math.floor(goal / step);
  const exact = weights.map((wi) => (units * wi) / W);
  const u = exact.map((x) => Math.max(1, Math.floor(x)));
  let left = units - u.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  for (let k = 0; left > 0; k = (k + 1) % 24, left--) u[order[k][1]]++;
  for (let i = 23; left < 0; i = i === 0 ? 23 : i - 1) if (u[i] > 1) { u[i]--; left++; }
  const byRank = u.map((x) => x * step).sort((a, b) => a - b);
  byRank[23] += goal - units * step;
  const grid = RANK_GRID.map((r) => (r === 0 ? 0 : byRank[r - 1]));
  return { step, byRank, grid };
}

// 12 lines: 5 rows, 5 columns, 2 diagonals (board indexes 0..24)
const LINES = [
  ...[0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3, 4].map((c) => r * 5 + c)),
  ...[0, 1, 2, 3, 4].map((c) => [0, 1, 2, 3, 4].map((r) => r * 5 + c)),
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
];

// state per square: 0 open, 1 half-saved (tight week), 2 done. Centre is always done.
function summarize(grid, state) {
  const done = (i) => i === 12 || state[i] === 2;
  const saved = grid.reduce((s, a, i) => s + (done(i) ? a : state[i] === 1 ? a / 2 : 0), 0);
  const goal = grid.reduce((a, b) => a + b, 0);
  const bingos = LINES.filter((L) => L.every(done)).length;
  const squaresDone = grid.filter((_, i) => done(i)).length; // includes FREE
  const toNext = Math.min(...LINES.map((L) => L.filter((i) => !done(i)).length).filter((n) => n > 0), 99);
  return { goal, saved, remaining: goal - saved, pct: goal ? saved / goal : 0, bingos, squaresDone, toNextBingo: toNext === 99 ? 0 : toNext, blackout: squaresDone === 25 };
}

// Tight week: the smallest open square becomes "half saved".
function tightWeekTarget(grid, state) {
  let best = -1;
  grid.forEach((a, i) => { if (i !== 12 && state[i] === 0 && (best < 0 || a < grid[best])) best = i; });
  return best; // -1 if nothing open
}

if (typeof module !== 'undefined') module.exports = { PACES, RANK_GRID, LINES, MIN_GOAL, MAX_GOAL, stepFor, buildAmounts, summarize, tightWeekTarget };
