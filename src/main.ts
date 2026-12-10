import './style.css';
import { type P, type Level, type Classic, type Ultimate, other, newClassic, newMisere, misereLoser, classicPlay, classicBot, classicMoves, newUltimate, ultPlay, ultBot, ultMoves } from './engine';
import { play, unlock, getPrefs, setMusic, setSfx } from './audio-game';

type Mode = 'classic' | 'ultimate' | 'misere';
type Opp = Level | 'friend';
interface Settings { mode: Mode; opp: Opp; side: P; theme: 'neon' | 'ember' | 'mint' }
const SKEY = 'tictactoe.settings', TKEY = 'tictactoe.stats';
const settings: Settings = { mode: 'classic', opp: 'hard', side: 'X', theme: 'neon', ...JSON.parse(localStorage.getItem(SKEY) || '{}') };
type Stat = { w: number; l: number; d: number };
const stats: Record<string, Stat> = JSON.parse(localStorage.getItem(TKEY) || '{}');
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// shared gradients for the SVG marks
document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <linearGradient id="gx" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--x1)"/><stop offset="1" style="stop-color:var(--x2)"/></linearGradient>
  <linearGradient id="go" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--o1)"/><stop offset="1" style="stop-color:var(--o2)"/></linearGradient></defs></svg>`);

const markSvg = (p: P, cls = 'mark', pop = false) => p === 'X'
  ? `<svg class="${cls} X${pop ? ' pop' : ''}" viewBox="0 0 100 100" aria-hidden="true"><path d="M22 22 L78 78"/><path d="M78 22 L22 78"/></svg>`
  : `<svg class="${cls} O${pop ? ' pop' : ''}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="30"/></svg>`;

type State = { kind: 'classic'; s: Classic } | { kind: 'ultimate'; s: Ultimate };
let state: State;
let history: State[] = [];
let busy = false;
let humanSide: P | null = 'X';        // null = hot-seat
let session = { w: 0, l: 0, d: 0, x: 0, o: 0 };
let recorded: { key: string; field: 'w' | 'l' | 'd' | null; sess: 'w' | 'l' | 'd' | 'x' | 'o' } | null = null;
let botTimer = 0;
let gameOverHandled = false;
let firstPlayer: P = 'X';

const boardEl = $('board'), statusEl = $('status');
const isBot = (p: P) => settings.opp !== 'friend' && p !== humanSide;
const statKey = () => `${settings.mode}-${settings.opp}`;

function banner(text: string, color = '#fff') {
  const b = $('banner'); b.textContent = text; b.style.color = color; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
}

function newGame(keepScore = true) {
  clearTimeout(botTimer); busy = false; history = []; gameOverHandled = false;
  humanSide = settings.opp === 'friend' ? null : settings.side;
  if (!keepScore) session = { w: 0, l: 0, d: 0, x: 0, o: 0 };
  recorded = null;
  firstPlayer = 'X';
  state = settings.mode === 'classic' ? { kind: 'classic', s: newClassic('X') } : settings.mode === 'misere' ? { kind: 'classic', s: newMisere('X') } : { kind: 'ultimate', s: newUltimate('X') };
  render(-1);
  maybeBot();
}

function turnOf(): P { return state.s.turn; }
function resultOf() { return state.s.result; }

function legal(): number[] { return state.kind === 'classic' ? classicMoves(state.s) : ultMoves(state.s); }

function apply(idx: number) {
  history.push(state);
  const prevMeta = state.kind === 'ultimate' ? state.s.meta : null;
  const mover = turnOf();
  state = state.kind === 'classic' ? { kind: 'classic', s: classicPlay(state.s, idx) } : { kind: 'ultimate', s: ultPlay(state.s, idx) };
  play(mover === 'X' ? 'x' : 'o');
  if (state.kind === 'ultimate' && prevMeta) {
    const b = Math.floor(idx / 9);
    if (prevMeta[b] === null && state.s.meta[b] !== null && !state.s.result) setTimeout(() => play('claim'), 120);
  }
  render(idx);
  if (resultOf()) { finish(); return; }
  maybeBot();
}

function maybeBot() {
  if (resultOf() || !isBot(turnOf())) { busy = false; return; }
  busy = true; setStatus();
  const delay = settings.mode === 'ultimate' && settings.opp === 'hard' ? 250 : 420;
  const think = () => {
    if (!$('menu').hidden) { botTimer = window.setTimeout(think, 250); return; }
    const lvl = settings.opp as Level;
    const m = state.kind === 'classic' ? classicBot(state.s, lvl) : ultBot(state.s, lvl);
    busy = false;
    apply(m);
  };
  botTimer = window.setTimeout(think, delay);
}

function finish() {
  if (gameOverHandled) return; gameOverHandled = true; busy = false;
  const r = resultOf()!;
  const key = statKey(); const st = stats[key] ?? { w: 0, l: 0, d: 0 };
  if (humanSide) {
    const f = r === 'draw' ? 'd' : r === humanSide ? 'w' : 'l';
    st[f]++; session[f]++; recorded = { key, field: f, sess: f };
    stats[key] = st; localStorage.setItem(TKEY, JSON.stringify(stats));
  } else {
    const f = r === 'draw' ? 'd' : r === 'X' ? 'x' : 'o';
    session[f]++; recorded = { key, field: null, sess: f };
  }
  setStatus();
  const ml = state.kind === 'classic' ? misereLoser(state.s) : null;
  if (r === 'draw') { play('draw'); banner('Draw', '#cfc8ff'); }
  else if (ml) {
    const col = r === 'X' ? '#ff7a9a' : '#6fdcff';
    if (humanSide && r !== humanSide) play('lose'); else play('win');
    banner(humanSide ? (ml === humanSide ? 'You made three!' : 'Bot made three!') : `${ml} made three and loses`, col);
  }
  else if (humanSide && r !== humanSide) { play('lose'); banner(`${r} wins`, r === 'X' ? '#ff7a9a' : '#6fdcff'); }
  else { play('win'); banner(humanSide ? 'You win!' : `${r} wins!`, r === 'X' ? '#ff7a9a' : '#6fdcff'); }
  $('undo').toggleAttribute('disabled', history.length === 0);
}

function setStatus() {
  const r = resultOf();
  if (r) {
    statusEl.className = 'pill status';
    const ml = state.kind === 'classic' ? misereLoser(state.s) : null;
    statusEl.innerHTML = r === 'draw' ? 'Draw — tap Restart' : ml ? `<span class="dot ${r}"></span> ${humanSide ? (ml === humanSide ? 'Three: you lose' : 'Three: you win') : `${r} wins`}` : `<span class="dot ${r}"></span> ${humanSide ? (r === humanSide ? 'You win' : settings.opp === 'friend' ? '' : 'Bot wins') : r + ' wins'}`;
  } else {
    const p = turnOf();
    const who = humanSide === null ? `${p} to play` : isBot(p) ? 'Bot is thinking' : 'Your move';
    let extra = '';
    if (settings.mode === 'misere') extra = ' · avoid three';
    if (state.kind === 'ultimate') extra = state.s.next >= 0 ? ` · board ${state.s.next + 1}` : ' · play anywhere';
    statusEl.className = 'pill status' + (busy ? ' thinking' : '');
    statusEl.innerHTML = `<span class="dot ${p}"></span> ${who}${extra}`;
  }
  const s = session;
  $('score').textContent = humanSide ? `W ${s.w} · D ${s.d} · L ${s.l}` : `X ${s.x} · O ${s.o} · D ${s.d}`;
  $('undo').toggleAttribute('disabled', history.length === 0 || busy);
}

function render(lastIdx: number) {
  const focusedI = (document.activeElement as HTMLElement | null)?.closest?.('.cell')?.getAttribute('data-i') ?? null;
  const canPlayNow = !resultOf() && !isBot(turnOf());
  if (state.kind === 'classic') {
    const s = state.s;
    boardEl.className = 'board'; boardEl.style.removeProperty('--n');
    boardEl.innerHTML = s.board.map((c, i) => `<button class="cell${s.line?.includes(i) ? ' win' : ''}${i === lastIdx ? ' last' : ''}${c || !canPlayNow ? ' off' : ''}" data-i="${i}" data-r="${Math.floor(i / 3)}" data-c="${i % 3}" ${c || !canPlayNow ? 'aria-disabled="true"' : ''} aria-label="Square ${i + 1}${c ? ', ' + c : ', empty'}">${c ? markSvg(c, 'mark', i === lastIdx) : ''}</button>`).join('')
      + (s.line ? lineSvg(s.line) : '');
  } else {
    const s = state.s;
    const legalSet = new Set(canPlayNow ? ultMoves(s) : []);
    boardEl.className = 'board ult';
    let html = '';
    for (let b = 0; b < 9; b++) {
      const m = s.meta[b];
      const active = !s.result && (s.next === b || (s.next === -1 && m === null));
      const cls = `sub${active ? ` active turn${s.turn}` : ''}${m ? ' won' : ''}${m === 'X' || m === 'O' ? ' ' + m : ''}${m === 'D' ? ' drawn' : ''}`;
      html += `<div class="${cls}" data-b="${b}">`;
      for (let p = 0; p < 9; p++) {
        const i = b * 9 + p, c = s.cells[i];
        const r = Math.floor(b / 3) * 3 + Math.floor(p / 3), col = (b % 3) * 3 + (p % 3);
        html += `<button class="cell${i === lastIdx ? ' last' : ''}${legalSet.has(i) ? '' : ' off'}" data-i="${i}" data-r="${r}" data-c="${col}" ${legalSet.has(i) ? '' : 'aria-disabled="true"'} aria-label="Board ${b + 1} square ${p + 1}${c ? ', ' + c : ', empty'}">${c ? markSvg(c, 'mark', i === lastIdx) : ''}</button>`;
      }
      if (m === 'X' || m === 'O') html += markSvg(m, 'big', Math.floor(lastIdx / 9) === b);
      html += '</div>';
    }
    if (s.metaLine) html += lineSvg(s.metaLine);
    boardEl.innerHTML = html;
  }
  if (focusedI !== null) boardEl.querySelector<HTMLElement>(`.cell[data-i="${focusedI}"]`)?.focus();
  setStatus();
}

function lineSvg(line: number[]) {
  const c = (i: number) => [(i % 3) + 0.5, Math.floor(i / 3) + 0.5];
  const [x1, y1] = c(line[0]), [x2, y2] = c(line[2]);
  return `<svg class="winline" viewBox="0 0 3 3" aria-hidden="true"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" pathLength="4"/></svg>`;
}

boardEl.addEventListener('click', e => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.cell');
  if (!btn || busy) return;
  unlock(); tryPlay(Number(btn.dataset.i));
});
function tryPlay(i: number) {
  if (busy || resultOf() || isBot(turnOf()) || !legal().includes(i)) { play('illegal'); return; }
  apply(i);
}

// keyboard: arrows move focus across the grid, Enter/Space (native button) plays, 1-9 plays classic squares
window.addEventListener('keydown', e => {
  if (!$('menu').hidden || !$('how').hidden) { if (e.key === 'Escape') { if (!$('how').hidden) $('how').hidden = true; else if (!$('app').hidden) closeMenu(); } return; }
  if (e.key === 'Escape' && !$('app').hidden) { e.preventDefault(); openMenu(); return; }
  const dirs: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  const act = document.activeElement as HTMLElement | null;
  if (e.key in dirs) {
    e.preventDefault();
    const n = state.kind === 'classic' ? 3 : 9;
    let r = 0, c = 0;
    if (act?.classList.contains('cell')) { r = Number(act.dataset.r); c = Number(act.dataset.c); }
    else { const first = boardEl.querySelector<HTMLElement>('.cell:not(.off)') ?? boardEl.querySelector<HTMLElement>('.cell'); if (first) { first.focus(); return; } }
    for (let step = 0; step < n; step++) {
      r = (r + dirs[e.key][0] + n) % n; c = (c + dirs[e.key][1] + n) % n;
      const target = boardEl.querySelector<HTMLElement>(`.cell[data-r="${r}"][data-c="${c}"]`);
      if (target) { target.focus(); break; }
    }
    return;
  }
  if (state.kind === 'classic' && /^[1-9]$/.test(e.key)) { unlock(); tryPlay(Number(e.key) - 1); }
  if (e.key === 'r' || e.key === 'R') newGame();
  if (e.key === 'u' || e.key === 'U') undo();
});

function undo() {
  if (!history.length || busy) return;
  clearTimeout(botTimer);
  if (recorded) {
    // taking back a finished game removes it from the record
    if (recorded.field) { const st = stats[recorded.key]; st[recorded.field] = Math.max(0, st[recorded.field] - 1); localStorage.setItem(TKEY, JSON.stringify(stats)); }
    session[recorded.sess] = Math.max(0, session[recorded.sess] - 1); recorded = null;
  }
  // go back to a position where a human is to move
  let prev: State | undefined;
  do { prev = history.pop(); } while (prev && history.length && isBot(prev.s.turn));
  if (prev) { state = prev; gameOverHandled = false; render(-1); maybeBot(); }
}
$('undo').addEventListener('click', undo);
$('restart').addEventListener('click', () => { play('click'); newGame(); });
$('menu-btn').addEventListener('click', () => { openMenu(); });

// ---- menu ----
function seg(id: string, key: keyof Settings) {
  const el = $(id);
  const sync = () => el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === settings[key])));
  el.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest('button'); if (!b) return;
    (settings as unknown as Record<string, string>)[key] = b.dataset.v!; play('click'); refreshMenu();
  });
  return sync;
}
const syncs = [seg('seg-mode', 'mode'), seg('seg-opp', 'opp'), seg('seg-side', 'side'), seg('seg-theme', 'theme')];
function refreshMenu() {
  syncs.forEach(f => f());
  document.documentElement.dataset.theme = settings.theme;
  $('hard-btn').textContent = settings.mode === 'ultimate' ? 'Hard' : 'Unbeatable';
  $('side-wrap').hidden = settings.opp === 'friend';
  $('play').textContent = $('app').hidden ? 'Play' : 'New game with these settings';
  const st = stats[statKey()];
  $('records').textContent = settings.opp === 'friend' ? 'Hot-seat: pass the device back and forth.' : st ? `Your record here: ${st.w} won · ${st.d} drawn · ${st.l} lost` : 'No games against this bot yet.';
  const pr = getPrefs();
  $('music').setAttribute('aria-pressed', String(pr.music)); $('sfx').setAttribute('aria-pressed', String(pr.sfx));
  $('hint-sound').setAttribute('aria-pressed', String(pr.music || pr.sfx));
  localStorage.setItem(SKEY, JSON.stringify(settings));
}
let snapshot: Pick<Settings, 'mode' | 'opp' | 'side'> | null = null;
function openMenu() {
  const live = !$('app').hidden;
  if (live) snapshot = { mode: settings.mode, opp: settings.opp, side: settings.side };
  refreshMenu(); $('resume').hidden = !live; $('menu').hidden = false; ($(live ? 'resume' : 'play') as HTMLElement).focus();
}
function closeMenu() {
  if (snapshot) Object.assign(settings, snapshot);
  snapshot = null; $('menu').hidden = true; localStorage.setItem(SKEY, JSON.stringify(settings));
}
$('resume').addEventListener('click', closeMenu);
$('play').addEventListener('click', () => {
  unlock(); play('click');
  snapshot = null; $('menu').hidden = true; $('app').hidden = false;
  newGame(false);
  localStorage.setItem('tictactoe.seenHow', '1');
});
$('how-btn').addEventListener('click', () => { $('how').hidden = false; });
$('how-close').addEventListener('click', () => { $('how').hidden = true; });
$('music').addEventListener('click', () => { unlock(); setMusic(!getPrefs().music); refreshMenu(); });
$('sfx').addEventListener('click', () => { unlock(); setSfx(!getPrefs().sfx); play('click'); refreshMenu(); });
$('hint-sound').addEventListener('click', () => { unlock(); const on = getPrefs().music || getPrefs().sfx; setMusic(!on); setSfx(!on); refreshMenu(); });

openMenu();
if (!localStorage.getItem('tictactoe.seenHow')) $('how').hidden = false;

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}));
}
// test hook
(window as unknown as Record<string, unknown>).__ttt = { get state() { return state; }, get settings() { return settings; }, legal, tryPlay, newGame };
void other;
