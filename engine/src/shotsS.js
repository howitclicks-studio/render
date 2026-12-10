import * as THREE from 'three';
import { lerp, smooth, easeOut, easeIn, easeInOut, range, clamp, V, cam, place, shake, ikArm } from './anim.js';
import * as W from './world.js';
import * as S from './sets.js';
import { inst } from './propglb.js';
import { person, standP, rnd, camPath } from './scenes.js';
import { weightlessPanic } from './fable/weightlessPanic.js';

export const DURATION = 9.5;
export let CAPTIONS = []; export const FADES = [];
const STG = { shadowSize: 14, sunDir: [-6, 9, 6], sun: 2.6 };
const D = (focus) => ({ dof: { focus, aperture: 0.0008, maxblur: 0.004 }, bloom: 0.2 });
const PI = Math.PI;
// pose smoothing: average the pose over a short window (no stepped or snapping motion)
function smoothPose(fn, t, w = 0.05) { const acc = {}; const N = 5; for (let i = 0; i < N; i++) { const p = fn(t + (i / (N - 1) - 0.5) * 2 * w); for (const k in p) { if (!acc[k]) acc[k] = p[k].map(() => 0); p[k].forEach((v, j) => acc[k][j] += v / N); } } return acc; }
function panic(h, t, seed, k = 1) { const p = smoothPose(tt => weightlessPanic(tt, seed), t); const o = {}; for (const key in p) o[key] = p[key].map(v => v * k); h.setPose(o); }
function car(tint = 0xffffff) { const c = inst('car_beige-sedan-car', { w: 1.9 }); c.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.setHex(tint); } }); return c; }
const wp = (h, n) => h.j[n].getWorldPosition(new THREE.Vector3());

// A: he walks toward the road (the road is in front of him), phone carried at his side
function shA({ makeStage }) {
  const scene = makeStage(STG); S.street(scene);
  const hero = person('hero'); scene.add(hero.root);
  const ph = W.phone(); scene.add(ph);
  const curb = W.box(60, 0.17, 0.22, 0x9b938a, [0, 0.03, -4.02]); curb.castShadow = false; scene.add(curb);
  const cr = car(0x7aa6e8); cr.position.set(7, 0, -2.6); cr.rotation.y = PI / 2; scene.add(cr);
  const man = person('seller'); man.root.position.set(5.8, 0.15, -5.9); man.root.rotation.y = -PI * 0.25; scene.add(man.root);
  const c = cam(36);
  return { scene, camera: c, update(t) {
    const w = t * 6.0, z = -7.4 + 0.75 * t;
    hero.root.position.set(4.0, 0.15 + Math.abs(Math.sin(w)) * 0.012, z); hero.root.rotation.set(0, 0.06 * Math.sin(w * 0.5), 0);
    const s = Math.sin(w), s2 = Math.sin(w + PI);
    hero.setPose({ chest: [0.03, 0.10 * s, 0], neck: [0.02, -0.05 * s, 0], head: [0, 0.02 * s, 0],
      lHip: [0.42 * s, 0, 0.03], rHip: [0.42 * s2, 0, -0.03], lKn: [0.12 + 0.45 * Math.max(0, Math.sin(w + 1.3)), 0, 0], rKn: [0.12 + 0.45 * Math.max(0, Math.sin(w + 1.3 + PI)), 0, 0],
      lAn: [-0.12 * s, 0, 0], rAn: [-0.12 * s2, 0, 0], rSh: [0.34 * s, 0, -0.10], rEl: [-0.25 - 0.15 * Math.max(0, s), 0, 0], lSh: [0.04, 0, 0.12], lEl: [-0.25, 0, 0] });
    hero.setFace(0, 0, 0);
    standP(man, t); man.setFace(0, 0, 0);
    scene.updateMatrixWorld(true);
    const S0 = wp(hero, 'lSh'); const hand = V(S0.x + 0.04, S0.y - 0.60, S0.z - 0.04); const pole = V(S0.x + 0.12, S0.y - 0.30, S0.z - 0.35);
    ikArm(hero, 'l', hand, pole, V(0, 0, 1));
    ph.position.set(hand.x, hand.y + 0.02, hand.z + 0.02); ph.rotation.set(-0.15, -PI * 0.5, -0.12);
    cr.position.x = 7 - t * 3.0;
    place(c, [2.6, 1.55, 2.2], [4.0, 1.15, -5.6]);
    return D(6.0);
  } };
}
// B: the phone slips and floats up, he looks up, astonished
function shB({ makeStage }) {
  const scene = makeStage(STG); S.street(scene);
  const hero = person('hero'); hero.root.position.set(4.0, 0.15, -4.6); hero.root.rotation.y = 0; scene.add(hero.root);
  const ph = W.phone(); scene.add(ph); const c = cam(32);
  return { scene, camera: c, update(t) {
    const rise = easeIn(range(t, 0.7, 3.0)), look = smooth(range(t, 0.9, 1.7)), react = smooth(range(t, 1.0, 1.5));
    standP(hero, t, { neck: [-0.30 * look, 0.05 * look, 0], head: [-0.25 * look, 0, 0], chest: [-0.06 * look, 0, 0] });
    hero.setFace(react, 0.95 * react, react);
    scene.updateMatrixWorld(true);
    const S0 = wp(hero, 'lSh'); const hand = V(S0.x + 0.04, S0.y - 0.60, S0.z - 0.04);
    const hp0 = wp(hero, 'head');
    const pp = hand.clone().lerp(V(hp0.x - 0.34, hp0.y + 0.72, hp0.z + 0.14), Math.min(1, rise * 1.12));
    pp.x += Math.sin(t * 1.4) * 0.04 * rise;
    const reach = Math.min(1, range(t, 0.7, 1.4)) * (1 - range(t, 1.4, 2.2));
    ikArm(hero, 'l', hand.clone().lerp(pp.clone().setY(Math.min(pp.y, S0.y + 0.2)), reach), V(S0.x + 0.15, S0.y - 0.3, S0.z - 0.3), V(0, 0, 1));
    ph.position.copy(pp); ph.rotation.set(-0.3 + rise * 2.0, -PI * 0.5 * (1 - rise), rise * 1.2 + Math.sin(t) * 0.1 * rise);
    const hp = wp(hero, 'head');
    place(c, [3.55, hp.y + 0.02, -1.3], [4.0, hp.y + 0.20 + 0.10 * rise, -4.6]);
    return D(2.7);
  } };
}
// C: the whole pavement lifts, people flail frightened, the car rises; everyone clear of the lamp posts (x = -2, 4)
function shC({ makeStage }) {
  const scene = makeStage(STG); S.street(scene);
  const cr = car(); cr.position.set(4.6, 0, -3.0); cr.rotation.y = 0.12; scene.add(cr);
  // bounce fill under the car so the underbody is not a black slab once it lifts
  const bounce = new THREE.PointLight(0xf6ead6, 0, 3.4, 2); scene.add(bounce);
  const defs = [['hero', 3.3, -5.4, 0.15], ['woman1', 4.4, -5.0, -0.1], ['seller', 5.5, -5.7, -0.25]];
  const P = defs.map(([n, x, z, ry], i) => { const p = person(n); p.root.position.set(x, 0.15, z); scene.add(p.root); return { p, b: [x, 0.15, z, ry], i }; });
  const items = []; for (let i = 0; i < 5; i++) { const o = i % 2 ? W.orange(0.06) : W.football(0.1); o.position.set(2.5 + i * 1.1, 0.1, -3.0); scene.add(o); items.push(o); }
  const c = cam(44);
  return { scene, camera: c, update(t) {
    const kc = easeIn(range(t, 0.3, 3.4)); cr.position.y = kc * 3.6; cr.rotation.z = 0.06 * kc * Math.sin(t * 0.6); cr.rotation.x = -0.02 * kc;
    bounce.position.set(cr.position.x, cr.position.y - 0.5, cr.position.z); bounce.intensity = 3.4 * kc;
    P.forEach(({ p, b, i }) => { const t0 = 0.5 + i * 0.3; const s = clamp((t - t0) / 3.2), e = s * s * (3 - 2 * s) * (0.5 + 0.5 * s);
      p.root.position.set(b[0] + Math.sin(t * 0.7 + i) * 0.05 * s + (i - 1) * 0.12 * e, b[1] + e * (2.2 + i * 0.3), b[2] + e * 0.3);
      p.root.rotation.set(Math.sin(t * 0.9 + i) * 0.30 * s, b[3] + Math.sin(t * 0.5 + i * 2) * 0.25 * s, Math.sin(t * 0.7 + i * 1.7) * 0.35 * s);
      if (s > 0.02) panic(p, t, i * 2.7 + 1, smooth(s * 2.5)); else standP(p, t + i);
      const r = smooth(range(t, t0 - 0.1, t0 + 0.35)); p.setFace(r, 0.9 * r * (0.7 + 0.3 * Math.sin(t * 6 + i)), r);
    });
    items.forEach((o, i) => { const s = easeIn(range(t, 0.8 + i * 0.25, 3.6 + i * 0.25)); o.position.y = 0.1 + s * 3.0; o.rotation.set(t * 0.7 * s, t * 0.5 * s, 0); });
    place(c, [0.6, 1.62 + 0.10 * kc, -6.6], [4.6, 1.85 + 1.35 * kc, -5.35]);
    return D(4.6);
  } };
}
const ALL = [shA, shB, shC]; const ST = [0, 3.2, 6.2];
export const SHOTS = ALL.map((b, i) => ({ start: ST[i], end: i + 1 < ST.length ? ST[i + 1] : DURATION, build: b }));
