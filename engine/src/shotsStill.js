// shotsStill.js — contact-sheet pass: one still per shot from shotsE.js.
// Each "shot" occupies one second of the render timeline, so a 1 fps run over 0..N-1
// produces exactly one frame per shot, taken 60% of the way through its own action.
import { SHOTS as BASE } from './shotsE.js';

export const DURATION = BASE.length;
export let CAPTIONS = [];
export const FADES = [];

export const SHOTS = BASE.map((s, i) => ({
  start: i, end: i + 1,
  build: (ctx) => {
    const sh = s.build(ctx);
    const up = sh.update.bind(sh);
    const mid = (s.end - s.start) * 0.6;
    sh.update = () => up(mid);
    return sh;
  },
}));
