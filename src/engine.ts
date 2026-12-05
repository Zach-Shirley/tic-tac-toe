// Pure game logic: classic 3x3 and Ultimate (9 boards of 3x3). No DOM here.
export type P = 'X' | 'O';
export type Cell = P | null;
export const other = (p: P): P => (p === 'X' ? 'O' : 'X');
export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

/** Winner of a 9-cell board, treating anything other than 'X'/'O' as empty. */
export function lineWin(b: readonly (string | null)[]): { p: P; line: number[] } | null {
  for (const l of LINES) {
    const v = b[l[0]];
    if ((v === 'X' || v === 'O') && b[l[1]] === v && b[l[2]] === v) return { p: v, line: l };
  }
  return null;
}

// ---------- classic ----------
/** `misere`: making three in a row LOSES. `result` is still the winner (the other player); `line` is the offending three. */
export interface Classic { board: Cell[]; turn: P; result: P | 'draw' | null; line: number[] | null; last: number; misere?: boolean }
export const newClassic = (first: P = 'X', misere = false): Classic => ({ board: Array(9).fill(null), turn: first, result: null, line: null, last: -1, ...(misere ? { misere: true } : {}) });
export const newMisere = (first: P = 'X'): Classic => newClassic(first, true);
/** The player who made three in a misere game (and so lost), else null. */
export const misereLoser = (s: Classic): P | null => (s.misere && s.line && s.result && s.result !== 'draw' ? other(s.result) : null);
export const classicMoves = (s: Classic): number[] => (s.result ? [] : s.board.flatMap((c, i) => (c ? [] : [i])));
export function classicPlay(s: Classic, i: number): Classic {
  if (s.result || s.board[i]) throw new Error('illegal move');
  const board = s.board.slice(); board[i] = s.turn;
  const w = lineWin(board);
  const full = board.every(Boolean);
  const result: Classic['result'] = w ? (s.misere ? other(w.p) : w.p) : full ? 'draw' : null;
  return { ...s, board, turn: other(s.turn), result, line: w ? w.line : null, last: i };
}

const memo = new Map<string, number>();
function minimax(s: Classic, me: P, depth: number): number {
  const ply = s.board.filter(Boolean).length;
  if (s.result) return s.result === 'draw' ? 0 : s.result === me ? 20 - ply : ply - 20;
  const key = s.board.map(c => c ?? '-').join('') + me + (s.misere ? 'm' : '');
  const hit = memo.get(key); if (hit !== undefined) return hit;
  const scores = classicMoves(s).map(m => minimax(classicPlay(s, m), me, depth + 1));
  const v = s.turn === me ? Math.max(...scores) : Math.min(...scores);
  memo.set(key, v); return v;
}
/** All moves with their minimax value for the player to move (higher is better). */
export function classicScores(s: Classic): { move: number; score: number }[] {
  return classicMoves(s).map(move => ({ move, score: minimax(classicPlay(s, move), s.turn, 1) }));
}
export type Level = 'easy' | 'medium' | 'hard';

function findLineMove(s: Classic, p: P): number | null {
  for (const l of LINES) {
    const vals = l.map(i => s.board[i]);
    if (vals.filter(v => v === p).length === 2 && vals.filter(v => v === null).length === 1) return l[vals.indexOf(null)];
  }
  return null;
}
const pick = <T,>(a: T[], rnd: () => number) => a[Math.floor(rnd() * a.length)];

export function classicBot(s: Classic, level: Level, rnd: () => number = Math.random): number {
  const moves = classicMoves(s);
  if (s.misere) return misereBot(s, level, rnd);
  if (level === 'hard') {
    const sc = classicScores(s); const best = Math.max(...sc.map(x => x.score));
    return pick(sc.filter(x => x.score === best).map(x => x.move), rnd);
  }
  if (level === 'easy') {
    // takes a win when it sees one half the time, otherwise wanders
    const win = findLineMove(s, s.turn);
    if (win !== null && rnd() < 0.5) return win;
    return pick(moves, rnd);
  }
  // medium: win, block, then centre / corners / edges. Beatable with a fork.
  const win = findLineMove(s, s.turn); if (win !== null) return win;
  const block = findLineMove(s, other(s.turn)); if (block !== null) return block;
  if (s.board[4] === null) return 4;
  const corners = [0, 2, 6, 8].filter(i => s.board[i] === null);
  if (corners.length) return pick(corners, rnd);
  return pick(moves, rnd);
}

/** Misere bots. Hard = exact minimax (never loses when a draw is possible). */
function misereBot(s: Classic, level: Level, rnd: () => number): number {
  const moves = classicMoves(s);
  if (level === 'hard') {
    const sc = classicScores(s); const best = Math.max(...sc.map(x => x.score));
    return pick(sc.filter(x => x.score === best).map(x => x.move), rnd);
  }
  const makesThree = (m: number) => classicPlay(s, m).line !== null;
  const safe = moves.filter(m => !makesThree(m));
  if (level === 'easy') return pick(safe.length && rnd() < 0.6 ? safe : moves, rnd);
  // medium: never completes three if it can help it; prefers moves that leave the opponent fewer safe replies
  const pool = safe.length ? safe : moves;
  const score = (m: number) => {
    const n = classicPlay(s, m);
    if (n.result) return -1;
    return classicMoves(n).filter(r => classicPlay(n, r).line === null).length;
  };
  const best = Math.min(...pool.map(score));
  return pick(pool.filter(m => score(m) === best), rnd);
}

// ---------- ultimate ----------
export type Meta = (P | 'D' | null)[];
export interface Ultimate { cells: Cell[]; meta: Meta; turn: P; next: number; result: P | 'draw' | null; metaLine: number[] | null; last: number }
export const newUltimate = (first: P = 'X'): Ultimate => ({ cells: Array(81).fill(null), meta: Array(9).fill(null), turn: first, next: -1, result: null, metaLine: null, last: -1 });

export function ultMoves(s: Ultimate): number[] {
  if (s.result) return [];
  const out: number[] = [];
  const boards = s.next >= 0 ? [s.next] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
  for (const b of boards) { if (s.meta[b] !== null) continue; for (let p = 0; p < 9; p++) if (!s.cells[b * 9 + p]) out.push(b * 9 + p); }
  return out;
}
export function ultPlay(s: Ultimate, idx: number): Ultimate {
  if (s.result || s.cells[idx] || s.meta[Math.floor(idx / 9)] !== null) throw new Error('illegal move');
  if (s.next >= 0 && Math.floor(idx / 9) !== s.next) throw new Error('wrong board');
  const cells = s.cells.slice(); cells[idx] = s.turn;
  const meta = s.meta.slice();
  const b = Math.floor(idx / 9), pos = idx % 9;
  const sub = cells.slice(b * 9, b * 9 + 9);
  const w = lineWin(sub);
  if (w) meta[b] = w.p; else if (sub.every(Boolean)) meta[b] = 'D';
  const mw = lineWin(meta);
  let result: Ultimate['result'] = mw ? mw.p : null;
  if (!result && meta.every(m => m !== null)) {
    const x = meta.filter(m => m === 'X').length, o = meta.filter(m => m === 'O').length;
    result = x > o ? 'X' : o > x ? 'O' : 'draw';
  }
  // a board that is won or full sends the opponent anywhere
  const next = meta[pos] === null ? pos : -1;
  const out: Ultimate = { cells, meta, turn: other(s.turn), next, result, metaLine: mw ? mw.line : null, last: idx };
  // safety: if the forced board has no moves, free choice
  if (!result && ultMoves(out).length === 0) out.next = -1;
  return out;
}

function lineScore(b: readonly (string | null)[], me: P, wMe: number[], unit: number): number {
  let sc = 0; const op = other(me);
  for (const l of LINES) {
    let m = 0, o = 0;
    for (const i of l) { const v = b[i]; if (v === me) m++; else if (v === op) o++; }
    if (o === 0) sc += wMe[m] * unit; else if (m === 0) sc -= wMe[o] * unit;
  }
  return sc;
}
const W = [0, 1, 4, 0];
/** Heuristic value from `me`'s point of view. */
export function ultEval(s: Ultimate, me: P): number {
  if (s.result) return s.result === 'draw' ? 0 : s.result === me ? 100000 : -100000;
  const op = other(me);
  let v = 0;
  for (let b = 0; b < 9; b++) {
    const m = s.meta[b];
    if (m === me) v += 40 + (b === 4 ? 15 : 0); else if (m === op) v -= 40 + (b === 4 ? 15 : 0);
    else if (m === null) v += lineScore(s.cells.slice(b * 9, b * 9 + 9), me, W, 3) + (s.cells[b * 9 + 4] === me ? 2 : s.cells[b * 9 + 4] === op ? -2 : 0);
  }
  v += lineScore(s.meta, me, [0, 1, 3, 0], 60);
  // being sent to a decided board is a freebie for whoever moves
  if (s.next === -1) v += s.turn === me ? 6 : -6;
  return v;
}

function negamax(s: Ultimate, depth: number, alpha: number, beta: number, deadline: number, nodes: { n: number; stop: boolean }): number {
  if (s.result || depth === 0) return ultEval(s, s.turn) * (s.result ? 1 + depth : 1);
  if ((++nodes.n & 255) === 0 && Date.now() > deadline) nodes.stop = true;
  if (nodes.stop) return 0;
  let best = -Infinity;
  const moves = orderMoves(s, ultMoves(s));
  for (const m of moves) {
    const v = -negamax(ultPlay(s, m), depth - 1, -beta, -alpha, deadline, nodes);
    if (v > best) best = v;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}
function orderMoves(s: Ultimate, moves: number[]): number[] {
  const key = (m: number) => {
    const b = Math.floor(m / 9);
    const sub = s.cells.slice(b * 9, b * 9 + 9); sub[m % 9] = s.turn;
    return (lineWin(sub) ? 100 : 0) + (m % 9 === 4 ? 3 : 0) + (s.meta[m % 9] !== null ? -5 : 0);
  };
  return moves.map(m => [m, key(m)] as const).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}

export function ultBot(s: Ultimate, level: Level, rnd: () => number = Math.random, budgetMs = 600): number {
  const moves = ultMoves(s);
  if (level === 'easy') {
    // prefers grabbing a small board when it can, otherwise random
    const grabs = moves.filter(m => { const b = Math.floor(m / 9); const sub = s.cells.slice(b * 9, b * 9 + 9); sub[m % 9] = s.turn; return !!lineWin(sub); });
    if (grabs.length && rnd() < 0.55) return pick(grabs, rnd);
    return pick(moves, rnd);
  }
  const maxDepth = level === 'medium' ? 2 : 8;
  const deadline = Date.now() + (level === 'medium' ? 200 : budgetMs);
  let bestMove = pick(moves, rnd);
  const ordered = orderMoves(s, moves);
  for (let d = 1; d <= maxDepth; d++) {
    const nodes = { n: 0, stop: false };
    let alpha = -Infinity, cur = ordered[0], curScore = -Infinity;
    for (const m of ordered) {
      const v = -negamax(ultPlay(s, m), d - 1, -Infinity, -alpha, deadline, nodes);
      if (nodes.stop) break;
      if (v > curScore || (v === curScore && rnd() < 0.3)) { curScore = v; cur = m; }
      if (v > alpha) alpha = v;
    }
    if (nodes.stop) break;
    bestMove = cur;
    if (curScore > 50000) break;
  }
  return bestMove;
}
