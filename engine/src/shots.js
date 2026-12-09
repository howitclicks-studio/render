import { CLIPS, END } from './timing.js';
import { A } from './shotsA.js';
import { B } from './shotsB.js';
import { Cs } from './shotsC.js';
import { CL0 } from './shotsC.js';
export const DURATION = END;
export let CAPTIONS = [];
export const FADES = [];
const ALL = [...A, ...B, ...Cs];
export const SHOTS = ALL.map((b, i) => ({ start: CLIPS[i][0], end: i + 1 < CLIPS.length ? CLIPS[i + 1][0] : END, build: b }));
// first shot starts at 0; make it contiguous
SHOTS[0].start = 0;
for (let i = 0; i + 1 < SHOTS.length; i++) SHOTS[i].end = SHOTS[i + 1].start;
SHOTS.push; 

CL0[33] = CLIPS[33][0]; CL0[34] = CLIPS[34][0];
