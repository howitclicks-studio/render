// shotsClip.js — a 20 s motion check of the opening beats only: E0 (second zero), E1 (the glass),
// E3 (the water). Same builders as the film, no separate animation: this is what the shots do.
import { SHOTS as BASE } from './shotsE.js';

export const DURATION = 20;
export let CAPTIONS = [];
export const FADES = [];

const PICK = [[0, 0.0, 8.0], [1, 8.0, 13.0], [3, 13.0, 20.0]];
export const SHOTS = PICK.map(([idx, start, end]) => ({ start, end, build: BASE[idx].build }));
