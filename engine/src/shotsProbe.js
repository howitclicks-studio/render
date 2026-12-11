import { SHOTS as BASE } from './shotsE.js';
export const PROBE = [[0, 4.00], [1, 2.60]];
export const DURATION = PROBE.length;
export let CAPTIONS = [];
export const FADES = [];
export const SHOTS = PROBE.map(([idx, at], i) => ({ start: i, end: i + 1, build: (ctx) => { const sh = BASE[idx].build(ctx); const up = sh.update.bind(sh); sh.update = () => up(at); return sh; } }));
