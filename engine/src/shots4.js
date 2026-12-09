import * as THREE from 'three';
import { lerp, smooth, easeOut, easeIn, easeInOut, range, clamp, V, cam, place, shake, ikArm } from './anim.js';
import * as W from './world.js';
import * as S from './sets.js';
import { inst } from './propglb.js';
import { person, standP, detach, rnd, camPath } from './scenes.js';
import { weightlessPanic } from './fable/weightlessPanic.js';
import { CLIPS4, END4 } from './timing4.js';

export const DURATION = END4;
export let CAPTIONS = [];
export const FADES = [];
const STG = { shadowSize: 14, sunDir: [-6, 9, 6], sun: 2.6 };
const D = (focus, ap = 0.0014, mb = 0.006) => ({ dof: { focus, aperture: ap, maxblur: mb }, bloom: 0.25 });

// a weightless, frightened figure: Fable motion on the pose, drifting path on the root
function panicFig(h, t, seed, k = 1) { const p = weightlessPanic(t, seed); const o = {}; for (const key in p) o[key] = p[key].map(v => v * k); h.setPose(o); }
function drift(h, base, t, t0, { up = 3, sp = 0.5, seed = 1, spin = 0.6 } = {}) {
  const s = clamp((t - t0) / 3.2), e = s * s * (3 - 2 * s) * (0.5 + 0.5 * s);
  const r = rnd(seed * 13 + 5); const dx = (r() - 0.5) * sp, dz = (r() - 0.5) * sp;
  h.root.position.set(base[0] + dx * e + Math.sin(t * 0.7 + seed) * 0.05 * s, base[1] + e * up, base[2] + dz * e);
  h.root.rotation.set(Math.sin(t * 0.9 + seed) * 0.35 * s + e * 0.2 * spin, base[3] + Math.sin(t * 0.5 + seed * 2) * 0.4 * s, Math.sin(t * 0.7 + seed * 1.7) * 0.5 * s * spin);
  return s;
}
function street(scene) { S.street(scene); }
function car(tint = 0xffffff) { const c = inst('car_beige-sedan-car', { w: 1.9 }); c.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.setHex(tint); } }); return c; }

// 0: hero on the pavement with the phone, about to cross
function sh0({ makeStage }) {
  const scene = makeStage(STG); street(scene);
  const hero = person('hero'); hero.root.position.set(-0.4, 0.15, 5.3); hero.root.rotation.y = Math.PI * 0.12; scene.add(hero.root);
  const ph = W.phone(); scene.add(ph); const c = cam(44);
  const ex = [['seller', 3.2, 5.4, -0.6]].map(([n, x, z, ry]) => { const p = person(n); p.root.position.set(x, 0.15, z); p.root.rotation.y = ry; scene.add(p.root); return p; });
  const cr = car(0x7aa6e8); cr.position.set(6, 0, 1.3); cr.rotation.y = Math.PI / 2; scene.add(cr);
  const cr2 = new THREE.Group();
  return { scene, camera: c, update(t) {
    standP(hero, t, { neck: [0.1, 0.1, 0], head: [-0.05, 0.1, 0] });
    ex.forEach((p, i) => standP(p, t + i * 2));
    scene.updateMatrixWorld(true);
    ikArm(hero, 'l', V(-0.22, 1.2, 5.62), V(0.1, 0.9, 5.3), V(0, 0, 1));
    ph.position.set(-0.22, 1.28, 5.66); ph.rotation.set(-0.5, Math.PI * 0.12, 0);
    cr.position.x = 6 - t * 0.35; cr2.position.x = -9 + t * 0.4;
    camPath(c, t, 4.2, [-1.6, 1.5, 7.6], [-0.9, 1.45, 7.4], [-0.3, 1.2, 5.3], [-0.3, 1.25, 5.3]);
    return D(4.0);
  } };
}
// 1: the phone slips and goes UP
function sh1({ makeStage }) {
  const scene = makeStage(STG); street(scene);
  const hero = person('hero'); hero.root.position.set(0, 0.15, 5.3); hero.root.rotation.y = 0; scene.add(hero.root);
  const ph = W.phone(); scene.add(ph); const c = cam(40);
  return { scene, camera: c, update(t) {
    const rise = easeIn(range(t, 1.2, 4.4));
    standP(hero, t, { neck: [-0.15 * rise, 0, 0], head: [-0.2 * rise, 0, 0] });
    scene.updateMatrixWorld(true);
    const hand = V(0.12, 1.32, 5.68);
    const pp = hand.clone(); pp.y += rise * 2.6 + rise * rise * 2; pp.x += Math.sin(t * 1.4) * 0.05 * rise; pp.z += rise * 0.15;
    const reach = Math.min(1, range(t, 1.2, 2.2)) * (1 - range(t, 2.2, 3.2));
    ikArm(hero, 'l', hand.clone().lerp(pp, reach), V(0.4, 1.2, 5.2), V(0, 0, 1));
    ph.position.copy(pp); ph.rotation.set(-0.5 + rise * 2.2, 0, rise * 1.1 + Math.sin(t) * 0.1 * rise);
    camPath(c, t, 6.0, [0.9, 1.5, 7.4], [0.5, 2.0, 7.0], [0, 1.45, 5.4], [0, 1.95, 5.4]);
    return D(2.5);
  } };
}
// 2: the whole street starts to float, a car rises, people flail, birds
function sh2({ makeStage }) {
  const scene = makeStage(STG); street(scene);
  const cr = car(); cr.position.set(1.5, 0, 1.0); cr.rotation.y = 0.15; scene.add(cr);
  const cr2 = new THREE.Group();
  const names = ['hero', 'seller', 'woman1', 'kid1'];
  const P = names.map((n, i) => { const p = person(n); const b = [i === 3 ? 3.4 : -3.5 + i * 1.5, 0.15, 4.2 + (i % 3) * 0.7, (i * 1.3) % 6]; p.root.position.set(b[0], b[1], b[2]); scene.add(p.root); return { p, b, i }; });
  const items = [];
  for (let i = 0; i < 6; i++) { const o = i % 2 ? W.orange(0.06) : W.football(0.1); o.position.set(-4 + i * 1.8, 0.1, 3.2); scene.add(o); items.push(o); }
  const birds = []; for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshStandardMaterial({ color: 0x6d6a66 })); b.scale.set(1.6, 0.8, 0.8); b.position.set(-6 + i * 2.3, 3.5 + (i % 3) * 0.7, 2); scene.add(b); birds.push(b); }
  const c = cam(48);
  return { scene, camera: c, update(t) {
    const kc = easeIn(range(t, 0.8, 5.5));
    cr.position.y = kc * 5.2; cr.rotation.z = 0.15 * kc * Math.sin(t * 0.6); cr.rotation.x = -0.12 * kc;
    cr2.position.y = easeIn(range(t, 2.2, 7)) * 2.2; cr2.rotation.z = 0.2 * easeIn(range(t, 2.2, 7));
    P.forEach(({ p, b, i }) => { const s = drift(p, b, t, 1.4 + i * 0.35, { up: 2.4 + i * 0.3, seed: i + 1 }); if (s > 0.05) panicFig(p, t, i * 2.7, smooth(s * 2)); else standP(p, t + i); p.setMouth && p.setMouth(Math.min(1, s * 3) * 0.9); });
    items.forEach((o, i) => { const s = easeIn(range(t, 2 + i * 0.3, 5.5 + i * 0.3)); o.position.y = 0.1 + s * 3.3; o.rotation.set(t * 0.7 * s, t * 0.5 * s, 0); });
    birds.forEach((b, i) => { b.position.y = 3.5 + (i % 3) * 0.7 + Math.sin(t * 2 + i) * 0.15; b.position.x += 0.004; b.rotation.z = Math.sin(t * 9 + i) * 0.4; });
    camPath(c, t, 7.4, [-3.0, 1.3, 7.4], [2.8, 3.0, 7.0], [0, 1.8, 3], [0.6, 3.0, 3]);
    return D(8);
  } };
}
// 3: he tries to run, his feet never touch the ground
function sh3({ makeStage }) {
  const scene = makeStage(STG); street(scene);
  const hero = person('hero'); scene.add(hero.root);
  const c = cam(44);
  return { scene, camera: c, update(t) {
    const y = 0.15 + easeOut(range(t, 0, 0.8)) * 0.55 + Math.sin(t * 2.2) * 0.04;
    hero.root.position.set(-0.4 + t * 0.25, y, 5.0); hero.root.rotation.set(-0.2, Math.PI * 0.12, 0); 
    const r = t * 7.5;
    hero.setPose({ chest: [0.28, 0.15 * Math.sin(r), 0], neck: [-0.2, 0, 0], head: [-0.05, 0, 0], lSh: [0.9 * Math.sin(r), 0, 0.25], rSh: [-0.9 * Math.sin(r), 0, -0.25], lEl: [-1.3, 0, 0], rEl: [-1.3, 0, 0],
      lHip: [-0.95 * Math.sin(r) - 0.2, 0, 0.05], rHip: [0.95 * Math.sin(r) - 0.2, 0, -0.05], lKn: [0.95 + 0.7 * Math.max(0, Math.sin(r + 1.6)), 0, 0], rKn: [0.95 + 0.7 * Math.max(0, -Math.sin(r + 1.6)), 0, 0] });
    camPath(c, t, 3.2, [1.4, 1.3, 7.5], [-0.2, 1.2, 7.2], [0.2, 1.9, 5.0], [0.0, 1.9, 5.0]);
    return D(3);
  } };
}
const ALL = [sh0, sh1, sh2, sh3];
export const SHOTS = ALL.map((b, i) => ({ start: CLIPS4[i][0], end: i + 1 < CLIPS4.length ? CLIPS4[i + 1][0] : END4, build: b }));
SHOTS[0].start = 0; for (let i = 0; i + 1 < SHOTS.length; i++) SHOTS[i].end = SHOTS[i + 1].start;
