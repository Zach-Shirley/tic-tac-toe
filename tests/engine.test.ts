import { describe, it, expect } from 'vitest';
import { newClassic, classicPlay, classicBot, classicMoves, newUltimate, ultPlay, ultMoves, ultBot, lineWin, other, type Classic, type Ultimate } from '../src/engine';

function seeded(seed: number) { let a = seed; return () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296; }; }

describe('classic', () => {
  it('detects wins and draws', () => {
    let s = newClassic();
    for (const m of [0, 3, 1, 4, 2]) s = classicPlay(s, m);
    expect(s.result).toBe('X'); expect(s.line).toEqual([0, 1, 2]);
    let d = newClassic();
    for (const m of [0, 1, 2, 4, 3, 5, 7, 6, 8]) d = classicPlay(d, m);
    expect(d.result).toBe('draw');
  });
  it('rejects illegal moves', () => {
    const s = classicPlay(newClassic(), 4);
    expect(() => classicPlay(s, 4)).toThrow();
  });
  it('unbeatable bot never loses to random play from either side', () => {
    const rnd = seeded(7);
    for (const botSide of ['X', 'O'] as const) {
      for (let g = 0; g < 150; g++) {
        let s: Classic = newClassic();
        while (!s.result) {
          const m = s.turn === botSide ? classicBot(s, 'hard', rnd) : classicMoves(s)[Math.floor(rnd() * classicMoves(s).length)];
          s = classicPlay(s, m);
        }
        expect(s.result).not.toBe(other(botSide));
      }
    }
  });
  it('unbeatable vs unbeatable is a draw', () => {
    let s: Classic = newClassic();
    while (!s.result) s = classicPlay(s, classicBot(s, 'hard'));
    expect(s.result).toBe('draw');
  });
  it('medium blocks an immediate win; easy returns legal moves', () => {
    let s = newClassic(); // X: 0,1 -> O must block at 2
    s = classicPlay(s, 0); s = classicPlay(s, 4); s = classicPlay(s, 1);
    expect(classicBot(s, 'medium')).toBe(2);
    for (let i = 0; i < 50; i++) expect(classicMoves(s)).toContain(classicBot(s, 'easy'));
  });
});

describe('ultimate', () => {
  it('sends the opponent to the board matching the cell played', () => {
    let s = newUltimate();
    s = ultPlay(s, 4 * 9 + 2);
    expect(s.next).toBe(2);
    expect(ultMoves(s).every(m => Math.floor(m / 9) === 2)).toBe(true);
    expect(() => ultPlay(s, 0)).toThrow();
  });
  it('gives free choice when sent to a decided board', () => {
    let s: Ultimate = newUltimate();
    // X wins board 0 via cells 0,1,2 while O is sent around
    s = ultPlay(s, 0);       // X board0 cell0 -> O to board 0
    s = ultPlay(s, 3);       // O board0 cell3 -> X to board 3
    s = ultPlay(s, 3 * 9 + 0); // X board3 cell0 -> O to board 0
    s = ultPlay(s, 4);       // O board0 cell4 -> X to board 4
    s = ultPlay(s, 4 * 9 + 0); // X -> O to board 0
    s = ultPlay(s, 5);       // O board0 cell5 completes 3,4,5: O wins board 0
    expect(s.meta[0]).toBe('O');
    s = ultPlay(s, 5 * 9 + 0); // X plays cell 0 in board 5 -> sends O to board 0 which is won
    expect(s.next).toBe(-1);
    expect(ultMoves(s).length).toBeGreaterThan(9);
    expect(ultMoves(s).some(m => Math.floor(m / 9) === 0)).toBe(false);
  });
  it('wins the game with three boards in a row', () => {
    const s0 = newUltimate();
    const s: Ultimate = { ...s0, meta: ['X', 'X', null, null, null, null, null, null, null], cells: s0.cells.slice(), next: 2 };
    s.cells[2 * 9 + 0] = 'X'; s.cells[2 * 9 + 1] = 'X';
    const w = ultPlay(s, 2 * 9 + 2);
    expect(w.meta[2]).toBe('X'); expect(w.result).toBe('X'); expect(w.metaLine).toEqual([0, 1, 2]);
  });
  it('bots always return legal moves and finish games', () => {
    for (const level of ['easy', 'medium', 'hard'] as const) {
      let s: Ultimate = newUltimate(); let plies = 0;
      const rnd = seeded(3);
      while (!s.result && plies < 100) {
        const m = ultBot(s, level, rnd, 60);
        expect(ultMoves(s)).toContain(m);
        s = ultPlay(s, m); plies++;
      }
      expect(plies).toBeLessThanOrEqual(81);
    }
  });
  it('hard beats easy', () => {
    let wins = 0; const rnd = seeded(11);
    for (let g = 0; g < 4; g++) {
      let s: Ultimate = newUltimate(); const hardSide = g % 2 ? 'O' : 'X';
      while (!s.result) s = ultPlay(s, ultBot(s, s.turn === hardSide ? 'hard' : 'easy', rnd, 40));
      if (s.result === hardSide) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(3);
  }, 60000);
  it('lineWin ignores draws markers', () => { expect(lineWin(['D', 'D', 'D', null, null, null, null, null, null])).toBeNull(); });
});
