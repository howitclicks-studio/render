// shotsProbe.js — targeted evidence frames: a named (shot, time) pair per rendered frame.
// Used to check one specific thing per shot instead of a whole contact sheet.
import { SHOTS as BASE } from './shotsE.js';

export const PROBE = [[1, 0.40], [1, 1.30], [1, 2.20], [3, 5.40], [6, 6.00]];
export const DURATION = PROBE.length;
export let CAPTIONS = [];
export const FADES = [];

export const SHOTS = PROBE.map(([idx, at], i) => ({
  start: i, end: i + 1,
  build: (ctx) => {
    const sh = BASE[idx].build(ctx);
    const up = sh.update.bind(sh);
    sh.update = () => up(at);
    return sh;
  },
}));
