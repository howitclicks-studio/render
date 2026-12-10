// weightlessPanic.js — zero-g panic pose generator (pure ES module, deterministic)

// ---------- tunable constants ----------
export const ARM_FREQ        = 3.0;   // Hz, base flail rate (irregularity modulates ±~15%)
export const ARM_FREQ_JITTER = 0.15;  // fraction of ARM_FREQ wobble from noise
export const ARM_SWING       = 1.45;   // rad, forward/back arc each way (shoulder x)
export const ARM_RAISE_BASE  = 0.52;  // rad, resting outward lift (shoulder z)
export const ARM_RAISE_AMP   = 0.45;  // rad, up/down flail amplitude (shoulder z)
export const ARM_TWIST_AMP   = 0.25;  // rad, small shoulder y twist
export const ARM_SNAP        = 2.2;   // >1 sharpens swing ends (grab-and-miss snap)
export const ARM_PHASE_SPLIT = 3.05;   // rad, L/R phase separation
export const TIME_WARP       = 0.12;  // s, time warping that creates uneven beats
export const ELBOW_BASE      = 0.55;  // rad, minimum bend (applied as negative x)
export const ELBOW_AMP       = 1.15;  // rad, extra bend driven by the swing
export const LEG_FREQ        = 0.85;  // Hz, slow pedal
export const LEG_LAG         = 0.35;  // s, legs trail the arm rhythm
export const HIP_BASE        = 0.25;  // rad, hips drawn forward (fetal tendency)
export const HIP_AMP         = 0.72;  // rad, kick amplitude (hip x)
export const HIP_SPREAD      = 0.08;  // rad, legs splay (hip z)
export const KNEE_BASE       = 0.55;  // rad, always-bent knees
export const KNEE_AMP        = 0.90;  // rad, flex/extend with the pedal
export const TORSO_COUNTER   = 0.22;  // rad, chest yaw against arm swing
export const TORSO_SWAY      = 0.10;  // rad, chest roll/pitch wander
export const HEAD_DART_AMP   = 0.55;  // rad, side-to-side yaw
export const HEAD_DART_FREQ  = 1.7;   // Hz, dart rhythm (sharpened to flicks)
export const HEAD_DART_SNAP  = 2.6;   // >1 makes darts quicker with holds
export const HEAD_TILT_BACK  = -0.35; // rad, pitch back (negative x = look up)
export const HEAD_TILT_AMP   = 0.18;  // rad, tilt variation
export const NOISE_AMT       = 0.14;  // rad, smoothed noise added to most joints
export const NOISE_FREQ      = 1.3;   // Hz, noise rate
// ---------------------------------------

const TAU = Math.PI * 2;

// deterministic hash in [0,1)
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
// smoothed value noise in [-1,1], channel ch keeps streams independent
function noise1(x, ch) {
  const i = Math.floor(x), f = x - i;
  const u = f * f * (3 - 2 * f);
  const a = hash(i + ch * 57.31), b = hash(i + 1 + ch * 57.31);
  return (a * (1 - u) + b * u) * 2 - 1;
}
function fnoise(x, ch) {
  return 0.62 * noise1(x, ch) + 0.28 * noise1(x * 2.13 + 7.3, ch + 11) + 0.10 * noise1(x * 4.37 + 1.1, ch + 23);
}
// organic oscillator: three sines of different frequency, roughly normalised to [-1,1]
function msin(t, f, ph) {
  return 0.66 * Math.sin(TAU * f * t + ph)
       + 0.24 * Math.sin(TAU * f * 1.731 * t + ph * 1.37 + 0.9)
       + 0.10 * Math.sin(TAU * f * 0.413 * t + ph * 0.71 + 2.2);
}
// sharpen a [-1,1] signal: fast through the middle, holds at the extremes
function snap(s, k) {
  return Math.tanh(k * s) / Math.tanh(k);
}
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function weightlessPanic(t, seed = 0) {
  // per-figure constants derived from seed
  const phA = hash(seed + 1.1) * TAU;
  const phB = hash(seed + 2.2) * TAU;
  const phL = hash(seed + 3.3) * TAU;
  const fScale = 0.9 + 0.2 * hash(seed + 4.4);     // slight tempo difference per figure
  const nOff = seed * 17.3;                          // noise channel offset

  // uneven beats: warp time with slow noise, plus wobble the rate
  const tw = t + TIME_WARP * fnoise(t * 0.9 + nOff, 1);
  const fArm = ARM_FREQ * fScale * (1 + ARM_FREQ_JITTER * fnoise(t * 0.6 + nOff, 2));

  const n = (ch, rate = NOISE_FREQ) => NOISE_AMT * fnoise(t * rate + nOff, ch);

  // ---- arms (forward/back swing on x, up/down on z) ----
  const swL = snap(msin(tw, fArm, phA), ARM_SNAP);                     // -1..1
  const swR = snap(msin(tw, fArm * 1.07, phA + ARM_PHASE_SPLIT), ARM_SNAP);
  const liftL = msin(tw, fArm * 0.83, phB + 1.3);
  const liftR = msin(tw, fArm * 0.91, phB + ARM_PHASE_SPLIT + 0.4);

  const lShX = 0.18 + ARM_SWING * swL + n(3);
  const rShX = 0.18 + ARM_SWING * swR + n(4);
  const lShZ =  (ARM_RAISE_BASE + ARM_RAISE_AMP * liftL) + n(5);       // positive raises left
  const rShZ = -(ARM_RAISE_BASE + ARM_RAISE_AMP * liftR) - n(6);       // negative raises right
  const lShY = ARM_TWIST_AMP * msin(tw, fArm * 0.5, phB) + n(7);
  const rShY = -ARM_TWIST_AMP * msin(tw, fArm * 0.5, phB + 2.0) + n(8);

  // ---- elbows: extend when reaching forward, bend when the arm whips back ----
  const lElX = -(ELBOW_BASE + ELBOW_AMP * (0.5 - 0.5 * swL) + Math.abs(n(9)) * 0.5);
  const rElX = -(ELBOW_BASE + ELBOW_AMP * (0.5 - 0.5 * swR) + Math.abs(n(10)) * 0.5);

  // ---- legs: slow lagging pedal, knees always bent ----
  const tl = t - LEG_LAG;
  const pedL = msin(tl, LEG_FREQ * fScale, phL);
  const pedR = msin(tl, LEG_FREQ * fScale, phL + Math.PI * 0.92);      // near-opposite, not exact
  const lHipX = HIP_BASE + HIP_AMP * pedL + n(11, 0.7);
  const rHipX = HIP_BASE + HIP_AMP * pedR + n(12, 0.7);
  const lHipZ =  HIP_SPREAD + 0.6 * n(13, 0.5);
  const rHipZ = -HIP_SPREAD - 0.6 * n(14, 0.5);
  // knee bends most when the hip swings back (pedal cycle), stays positive
  const lKnX = clamp(KNEE_BASE + KNEE_AMP * (0.5 - 0.5 * msin(tl, LEG_FREQ * fScale, phL + 1.2)) + n(15, 0.7), 0.1, 2.3);
  const rKnX = clamp(KNEE_BASE + KNEE_AMP * (0.5 - 0.5 * msin(tl, LEG_FREQ * fScale, phL + Math.PI * 0.92 + 1.2)) + n(16, 0.7), 0.1, 2.3);

  // ---- torso: counter-rotate against the arm swing, slow wander ----
  const armDiff = (lShX - rShX) / (2 * ARM_SWING);                     // -1..1
  const chestY = -TORSO_COUNTER * armDiff + 0.5 * n(17, 0.4);
  const chestX = 0.25 * TORSO_SWAY * (lHipX + rHipX) + TORSO_SWAY * fnoise(t * 0.5 + nOff, 18);
  const chestZ = 0.35 * TORSO_SWAY * (lShZ + rShZ) + TORSO_SWAY * fnoise(t * 0.45 + nOff, 19);

  // ---- head: quick darts side to side, tilted back ----
  const dart = snap(msin(t, HEAD_DART_FREQ * fScale, phB + 0.7), HEAD_DART_SNAP);
  const headY = HEAD_DART_AMP * dart + n(20, 2.0);
  const neckY = 0.4 * HEAD_DART_AMP * dart;
  const headX = HEAD_TILT_BACK + HEAD_TILT_AMP * msin(t, 0.9 * fScale, phA) + n(21, 0.8);
  const neckX = 0.5 * HEAD_TILT_BACK + 0.3 * HEAD_TILT_AMP * msin(t, 0.9 * fScale, phA + 0.5);
  const headZ = 0.35 * HEAD_DART_AMP * msin(t, 1.1, phL) + n(22);
  const neckZ = -0.3 * headZ;

  return {
    chest: [chestX, chestY, chestZ],
    neck:  [neckX, neckY, neckZ],
    head:  [headX, headY, headZ],
    lSh:   [lShX, lShY, lShZ],
    rSh:   [rShX, rShY, rShZ],
    lEl:   [lElX, 0, 0],
    rEl:   [rElX, 0, 0],
    lHip:  [lHipX, 0, lHipZ],
    rHip:  [rHipX, 0, rHipZ],
    lKn:   [lKnX, 0, 0],
    rKn:   [rKnX, 0, 0],
  };
}

export default weightlessPanic;
