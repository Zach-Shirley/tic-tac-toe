import { initAudio, sfx, tone, mtof, noise } from './audio';

// Original lo-fi night-drive loop: slow minor progression with a sparse lead.
initAudio('tictactoe', {
  bpm: 84,
  chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
  lead: [[0, 0, 76, 0, 72, 0, 0, 0], [0, 0, 77, 0, 0, 72, 0, 69], [0, 0, 79, 0, 76, 0, 72, 0], [0, 71, 0, 0, 74, 0, 0, 0]],
  wave: 'triangle',
});
export type Fx = 'x' | 'o' | 'claim' | 'win' | 'lose' | 'draw' | 'click' | 'illegal';
export function play(k: Fx) {
  sfx(t => {
    switch (k) {
      case 'x': tone(t, 620, 0.12, 0.12, 'triangle', 330); noise(t, 0.04, 0.05, 2400); break;
      case 'o': tone(t, 330, 0.12, 0.16, 'sine', 520); break;
      case 'claim': [72, 76, 79].forEach((m, i) => tone(t + i * 0.07, mtof(m), 0.09, 0.4, 'sine')); break;
      case 'win': [72, 76, 79, 84, 88].forEach((m, i) => tone(t + i * 0.09, mtof(m), 0.1, 0.6, 'triangle')); break;
      case 'lose': [67, 63, 60, 55].forEach((m, i) => tone(t + i * 0.14, mtof(m), 0.09, 0.5, 'triangle')); break;
      case 'draw': [64, 64].forEach((m, i) => tone(t + i * 0.16, mtof(m), 0.08, 0.3, 'sine')); break;
      case 'click': tone(t, 880, 0.05, 0.05, 'sine'); break;
      case 'illegal': tone(t, 140, 0.08, 0.12, 'square'); break;
    }
  });
}
export { unlock, getPrefs, setMusic, setSfx } from './audio';
