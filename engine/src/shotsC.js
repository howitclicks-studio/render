import * as THREE from 'three';
import { kf, lerp, smooth, easeOut, easeIn, easeInOut, range, clamp, V, cam, place, shake, ikArm } from './anim.js';
import * as W from './world.js';
import * as S from './sets.js';
import { person, standP, floatP, buildSouq, detach, rnd, floaters, updFloaters, camPath, lift, spaceStage } from './scenes.js';
import { COUNT } from './counts.js';

const STG = { shadowSize: 14, sunDir: [-6, 9, 6], sun: 2.6 };
const D = (focus, ap = 0.0014, mb = 0.006) => ({ dof: { focus, aperture: ap, maxblur: mb }, bloom: 0.25 });
const AR = (n) => String(n);

// 26 a 15-storey tower = 45 m
export function s26({ makeStage }) {
  const scene = makeStage({ ...STG, shadowSize: 60 }); S.street(scene);
  const tw = W.building(5, 45, 5, 0xd9a066, [-3.4, 0, -1], {}); scene.add(tw);
  const hero = person('hero'); hero.root.position.set(0.6, 45, 1.4); hero.root.rotation.set(-0.15, 0.4, 0.1); floatP(hero, 1, 2, 0.6); scene.add(hero.root);
  const c = cam(36);
  return { scene, camera: c, update(t) {
    floatP(hero, t, 2, 0.6); hero.setMouth(0.4);
    const k = easeInOut(range(t, 0.2, 3.8));
    place(c, [lerp(3.2, 12, k), lerp(45.5, 25, k), lerp(8, 78, k)], [lerp(0.4, 0, k), lerp(45, 23, k), 0]);
    return { ...D(40, 0.0002, 0.002), big: '', bigPos: [74, 36], bigScale: 0.7, bigOpacity: easeOut(range(t, 0.2, 0.9)) };
  } };
}
// 27 Earth spins at 1670 km/h
export function s27({ makeStage }) {
  const scene = makeStage(STG); spaceStage(scene);
  const e = W.earth(2.2); scene.add(e);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.025, 8, 128), new THREE.MeshBasicMaterial({ color: 0xffd400 })); ring.rotation.x = Math.PI / 2; scene.add(ring);
  const ar = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.4, 16), new THREE.MeshBasicMaterial({ color: 0xffd400 })); scene.add(ar);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    e.userData.body.rotation.y = t * 0.6; e.userData.cloud.rotation.y = t * 0.66;
    const a = t * 0.9; ar.position.set(Math.cos(a) * 2.55, 0, -Math.sin(a) * 2.55); ar.rotation.set(0, a, -Math.PI / 2);
    place(c, [-4.2, 3.0, 8.0], [0, 0, 0]);
    return { dof: { focus: 9, aperture: 0, maxblur: 0 }, bloom: 0.5, big: '', bigPos: [72, 30], bigScale: 0.55, bigOpacity: easeOut(range(t, 0.6, 1.4)) };
  } };
}
// 28 straight line: the ground curves away
export function s28({ makeStage }) {
  const scene = makeStage({ ...STG, shadowSize: 20 });
  const pl = W.earth(30); pl.position.set(0, -30, 0); scene.add(pl);
  const line = W.box(40, 0.03, 0.03, 0xffd400, [0, 0.55, 0]); line.castShadow = false; scene.add(line);
  const hero = person('hero'); scene.add(hero.root); const c = cam(36);
  return { scene, camera: c, update(t) {
    pl.userData.body.rotation.z = -t * 0.12; pl.userData.cloud.rotation.z = -t * 0.12;
    const x = -8 + t * 2.6; hero.root.position.set(x, 0.55 + 0.0, 0.0); hero.root.rotation.set(0, Math.PI / 2, 0);
    standP(hero, t, { lHip: [-0.3, 0, 0.1], rHip: [0.2, 0, -0.1], lKn: [0.4, 0, 0], lSh: [0, 0, 0.8], rSh: [0, 0, -0.8] });
    place(c, [x * 0.9 + 2, 2.4, 14], [x + 3, 0.8, 0]);
    return D(14, 0.0004, 0.003);
  } };
}
// 29 speed gauge: about 100 km/h
export function s29({ makeStage }) {
  const scene = makeStage(STG); scene.userData.sky.visible = false; scene.background = new THREE.Color(0x10141f);
  const g = new THREE.Group(); scene.add(g);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.2, 64), new THREE.MeshStandardMaterial({ color: 0x1a2233, roughness: 0.4, metalness: 0.5 })));
  g.children[0].rotation.x = Math.PI / 2;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.1, 16, 96), new THREE.MeshStandardMaterial({ color: 0xcfd6e0, metalness: 1, roughness: 0.25 })); g.add(ring);
  for (let i = 0; i <= 12; i++) { const a = Math.PI * 1.25 - i / 12 * Math.PI * 1.5; const tk = W.box(0.08, i % 3 === 0 ? 0.35 : 0.2, 0.05, i >= 9 ? 0xe94b5b : 0xffffff, [0, 0, 0.12]); tk.position.set(Math.cos(a) * 1.85, Math.sin(a) * 1.85, 0.12); tk.rotation.z = a - Math.PI / 2; g.add(tk); }
  const nd = new THREE.Group(); const nb = W.box(0.08, 1.7, 0.05, 0xffd400, [0, 0, 0.18]); nb.castShadow = false; nd.add(nb); nd.add(W.ball(0.14, 0xffd400, [0, 0, 0.18])); g.add(nd);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const k = easeInOut(range(t, 1.0, 6.0)); nd.rotation.z = lerp(Math.PI * 1.25 - Math.PI / 2 + 0.0, Math.PI * 1.25 - Math.PI * 1.5 * 0.55 - Math.PI / 2, k) + Math.sin(t * 40) * 0.004 * k;
    g.rotation.y = Math.sin(t * 0.5) * 0.12;
    place(c, [0, 0, 8.5], [0, 0, 0]);
    return { dof: { focus: 8.5, aperture: 0, maxblur: 0 }, bloom: 0.6, big: '', bigPos: [50, 78], bigScale: 0.42, bigOpacity: easeOut(range(t, 2, 3)) };
  } };
}
// 30 hold the fixed pole: the others float
export function s30({ makeStage }) {
  const scene = makeStage(STG); S.park(scene);
  const pl = W.pole(4.2, 0x3d4650); pl.position.set(0, 0, 0.6); scene.add(pl);
  const hero = person('hero'); hero.root.position.set(-0.5, 0, 0.9); hero.root.rotation.y = 0.9; scene.add(hero.root);
  const fl = ['friend', 'kid1', 'kid2', 'boy'].map((n, i) => { const p = person(n); scene.add(p.root); return p; }); const c = cam(36);
  return { scene, camera: c, update(t) {
    standP(hero, t, { neck: [-0.15, 0, 0] }); hero.root.rotation.z = 0.1; hero.setMouth(0.3); scene.updateMatrixWorld(true);
    ikArm(hero, 'r', V(-0.07, 1.5, 0.6), V(-0.2, 1.5, 1.1), V(0, 0, 1));
    fl.forEach((p, i) => { p.root.position.set(-3 + i * 2.0 + Math.sin(t * 0.5 + i) * 0.2, 3.5 + i * 0.7 + Math.sin(t * 0.7 + i) * 0.2, 0.2 - i * 0.3); p.root.rotation.set(-0.2, i + t * 0.1, 0.2); floatP(p, t, i * 2, 1); p.setMouth(0.5); });
    camPath(c, t, 4.6, [-1.0, 1.2, 7.4], [1.2, 1.8, 7.0], [-0.5, 2.8, 0.6], [-0.3, 2.6, 0.6]);
    return D(7, 0.0008, 0.004);
  } };
}
function astro(color = 0xf2f2f2) { const a = person('friend'); const hs = new THREE.Mesh(new THREE.SphereGeometry(0.23, 32, 24), new THREE.MeshPhysicalMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.35, roughness: 0.05, clearcoat: 1 })); hs.position.set(0, 0.1, 0.0); a.j.head.add(hs); return a; }
// 31 astronauts: falling around the Earth, all the time
export function s31({ makeStage }) {
  const scene = makeStage(STG); spaceStage(scene);
  const e = W.earth(6); e.position.set(0, -7.2, -4); scene.add(e);
  const st = new THREE.Group(); st.add(W.box(1.6, 0.6, 0.6, 0xd8dce2)); for (const s of [-1, 1]) { const pn = W.box(2.2, 0.04, 0.9, 0x264a8a, [s * 2.0, 0.3, 0]); pn.castShadow = true; st.add(pn); } scene.add(st); st.position.set(0, 0.3, 0);
  const as = [0, 1].map(i => { const a = person(i ? 'friend' : 'hero'); scene.add(a.root); return a; });
  const c = cam(36);
  return { scene, camera: c, update(t) {
    e.userData.body.rotation.y = t * 0.03; e.userData.cloud.rotation.y = t * 0.04;
    st.rotation.set(0.1, t * 0.05, 0.05); st.position.y = 0.3 + Math.sin(t * 0.4) * 0.1;
    as.forEach((a, i) => { a.root.position.set(-2.2 + i * 4.0 + Math.sin(t * 0.5 + i) * 0.2, 0.0 + i * 0.5 + Math.cos(t * 0.4 + i) * 0.15, 2.0); a.root.rotation.set(0.2, 0.3 - i * 0.6, 0.1 + t * 0.05); floatP(a, t, i * 3, 1); a.setMouth(0.3); });
    camPath(c, t, 7.4, [0, 0.5, 9.5], [-1.0, 0.8, 8.0], [0, -0.3, 0], [0, -0.1, 0]);
    return { dof: { focus: 9, aperture: 0.0005, maxblur: 0.003 }, bloom: 0.5 };
  } };
}
// 32 no switch for gravity
export function s32({ makeStage }) {
  const scene = makeStage({ shadowSize: 8, sunDir: [-2, 5, 6], sun: 1.8 });
  const r = S.room(scene, { w: 7, d: 4, wall: 0xe8e0c8, floorKey: 'wood', window: false });
  const plate = W.box(0.36, 0.5, 0.03, 0xffffff, [0, 1.15, -1.98]); r.add(plate);
  const sw = W.box(0.14, 0.3, 0.06, 0xe94b5b, [0, 1.25, -1.95]); r.add(sw);
  const gl = W.ball(0.45, 0x2a6fb0, [1.6, 1.12, -1.2]); r.add(gl); r.add(W.cyl(0.04, 0.5, 0x8a5a36, [1.6, 0.62, -1.2])); r.add(W.box(0.7, 0.62, 0.7, 0xa8764a, [1.6, 0, -1.2]));
  const hero = person('hero'); hero.root.position.set(-0.8, 0, -0.2); hero.root.rotation.y = 0.4; scene.add(hero.root);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    standP(hero, t, { neck: [0.0, 0.1, 0], lSh: [-1.5, 0, 0.2], lEl: [-0.3, 0, 0] }); hero.setMouth(0.2); scene.updateMatrixWorld(true);
    const flip = easeOut(range(t, 2.6, 3.0)); sw.rotation.x = lerp(0.35, -0.35, flip); sw.position.y = 1.25;
    const reach = V(-0.05, 1.28 - 0.0 * flip, -1.6).lerp(V(-0.05, 1.22, -1.88), range(t, 1.6, 2.6));
    ikArm(hero, 'r', V(-0.05, 1.28, -1.8 + 0.1 * (1 - range(t, 1.8, 2.6))), V(-0.6, 1.4, -0.6), V(0, 0, 1));
    const sp = gl; sp.rotation.y = t * 0.9; sp.position.y = 1.12;
    camPath(c, t, 7.7, [1.6, 1.4, 3.0], [0.6, 1.3, 1.6], [0.2, 1.2, -1.5], [0, 1.2, -1.7]);
    return D(3, 0.0016, 0.007);
  } };
}
function countdown(scene, hero, c, t, nums) {
  const lh = 0.0;
  hero.root.position.set(0, 1.0 + Math.sin(t * 0.7) * 0.05, 4.3); hero.root.rotation.set(0.9, Math.PI, 0); standP(hero, t, { lKn: [0.4, 0, 0], rKn: [0.2, 0, 0], neck: [-0.4, 0, 0] });
  scene.updateMatrixWorld(true);
  ikArm(hero, 'l', V(-0.45, 2.45, 5.1), V(-0.6, 2.0, 4.2), V(0, 0, 1)); ikArm(hero, 'r', V(0.45, 2.45, 5.1), V(0.6, 2.0, 4.2), V(0, 0, 1));
  hero.setMouth(0.3);
}
function pickNum(t, base, list) { let cur = null, ct = 0; for (const [n, tt] of list) if (t + base >= tt) { cur = n; ct = tt; } return cur === null ? null : [cur, t + base - ct]; }
export function s33({ makeStage }) {
  const scene = makeStage(STG); S.rooftop(scene); const hero = person('hero'); scene.add(hero.root); const c = cam(36);
  const fl = []; for (let i = 0; i < 6; i++) { const m = W.melon(0.16); m.position.set(-3 + i * 1.1, 4 + (i % 3) * 0.7, 1.5); scene.add(m); fl.push(m); }
  return { scene, camera: c, update(t, g) {
    countdown(scene, hero, c, t, COUNT);
    fl.forEach((m, i) => { m.position.y = 4 + (i % 3) * 0.7 + Math.sin(t * 0.6 + i) * 0.15; m.rotation.set(t * 0.2 + i, t * 0.3, 0); });
    camPath(c, t, 9.6, [4.2, 1.6, 1.6], [2.0, 2.0, 2.4], [0, 2.0, 4.8], [0, 2.2, 4.8]);
    const n = pickNum(t, CL0[33], COUNT);
    return { ...D(5.6, 0.0014, 0.006), big: '', bigScale: n ? 1.15 - 0.15 * easeOut(clamp(n[1] / 0.25)) : 1, bigPos: [26, 40], bigOpacity: n ? 1 : 0 };
  } };
}
export function s34({ makeStage }) {
  const scene = makeStage(STG); S.rooftop(scene); const hero = person('hero'); scene.add(hero.root); const c = cam(36);
  const fl = []; for (let i = 0; i < 6; i++) { const m = W.melon(0.16); m.position.set(-3 + i * 1.1, 3.5 + (i % 3) * 0.7, 1.5); scene.add(m); fl.push(m); }
  return { scene, camera: c, update(t) {
    countdown(scene, hero, c, t, COUNT);
    fl.forEach((m, i) => { m.position.y = 3.5 + (i % 3) * 0.7 + Math.sin(t * 0.6 + i) * 0.15 - range(t, 5.0, 7.8) * 0.1; m.rotation.set(t * 0.2 + i, t * 0.3, 0); });
    camPath(c, t, 7.8, [-3.2, 1.8, 2.6], [-1.6, 2.1, 3.0], [0, 2.0, 4.8], [0, 2.2, 4.8]);
    const n = pickNum(t, CL0[34], COUNT);
    return { ...D(5.6, 0.0014, 0.006), big: '', bigScale: n ? 1.15 - 0.15 * easeOut(clamp(n[1] / 0.25)) : 1, bigPos: [74, 40], bigOpacity: n ? 1 : 0 };
  } };
}
export function s35({ makeStage }) {
  const scene = makeStage(STG); S.rooftop(scene); const hero = person('hero'); scene.add(hero.root); const c = cam(36);
  return { scene, camera: c, update(t) {
    countdown(scene, hero, c, t, COUNT); const k = easeIn(range(t, 0.6, 2.6)); hero.root.position.y -= k * 0.5;
    camPath(c, t, 2.6, [0, 1.7, 1.2], [0, 1.9, 1.8], [0, 2.0, 4.8], [0, 2.0, 4.8]);
    return { ...D(4, 0.0014, 0.006), bloom: 0.25 + 1.2 * Math.max(0, 1 - t / 0.5), big: '', bigPos: [50, 40], bigScale: 1.1, bigOpacity: 1 - range(t, 1.6, 2.4), exposure: 1 + Math.max(0, 1 - t / 0.4) * 1.2 };
  } };
}
// 36 everything comes down, he stays on his feet holding the rail
export function s36({ makeStage }) {
  const scene = makeStage(STG); S.rooftop(scene); const hero = person('hero'); scene.add(hero.root); const c = cam(36);
  const items = []; const cols = [0xe94b5b, 0x2a9bd6, 0xf2b21c, 0x5fb147];
  for (let i = 0; i < 7; i++) { const m = W.melon(0.16); m.position.set(-3 + i * 1.0, 4.5 + (i % 3) * 0.9, 1.0 + (i % 2) * 0.8); scene.add(m); items.push({ o: m, y0: m.position.y, r: 0.0 }); }
  for (let i = 0; i < 8; i++) { const b = W.balloon(cols[i % 4]); b.position.set(-3.5 + i * 0.95, 6 + (i % 3) * 0.7, 0.2 + (i % 2) * 0.9); scene.add(b); items.push({ o: b, y0: b.position.y, bal: true }); }
  const ph = W.phone(); ph.position.set(1.2, 7, 1.5); scene.add(ph); items.push({ o: ph, y0: 7, ph: true });
  return { scene, camera: c, update(t) {
    const f = easeInOut(range(t, 3.0, 8.0));
    items.forEach((it, i) => { const lag = range(t, 3.0 + i * 0.12, 8.2); const e = lag * lag; const floor = it.ph ? 1.2 : it.bal ? 0.9 : 0.18; it.o.position.y = lerp(it.y0, floor, e) + Math.sin(t + i) * 0.04 * (1 - e); it.o.rotation.set(Math.sin(t * 0.4 + i) * 0.3, t * 0.3, 0); });
    const dn = easeInOut(range(t, 3.4, 6.0));
    hero.root.position.set(0, lerp(1.0, 0.0, dn), lerp(4.3, 4.3, dn)); hero.root.rotation.set(0.9 * (1 - dn), Math.PI, 0);
    standP(hero, t, { lKn: [0.4 * (1 - dn), 0, 0], rKn: [0.2 * (1 - dn), 0, 0], neck: [-0.4 * (1 - dn), 0, 0] }); scene.updateMatrixWorld(true);
    ikArm(hero, 'l', V(-0.45, 2.45, 5.1), V(-0.6, 2.0, 4.2), V(0, 0, 1)); ikArm(hero, 'r', V(0.45, 2.45, 5.1), V(0.6, 2.0, 4.2), V(0, 0, 1));
    hero.setMouth(0.4);
    camPath(c, t, 10.8, [2.8, 1.8, 0.8], [-1.0, 2.2, 1.8], [0, 3.2, 3.8], [0, 2.2, 4.6]);
    return D(5, 0.0012, 0.005);
  } };
}
// 37 back in the souq, the phone lands in his hand
export function s37({ makeStage }) {
  const scene = makeStage(STG); buildSouq(scene);
  const hero = person('hero'); hero.root.rotation.y = 0.35; scene.add(hero.root); const ph = W.phone(); scene.add(ph); const c = cam(36);
  return { scene, camera: c, update(t) {
    standP(hero, t, { neck: [0.05, -0.2, 0], head: [-0.25 * (1 - range(t, 5, 6.5)), -0.1, 0] });
    scene.updateMatrixWorld(true);
    const hand = V(0.28, 1.28, 0.42).applyAxisAngle(V(0, 1, 0), hero.root.rotation.y);
    const k = easeOut(range(t, 0.5, 6.0)); const pp = V(hand.x + (1 - k) * 0.1, hand.y + (1 - k) * (1 - k) * 4.2, hand.z);
    ikArm(hero, 'l', V(hand.x, hand.y - 0.05, hand.z).lerp(hand, 0.5), V(0.4, 1.2, 0), V(0, 0, 1));
    ph.position.copy(pp); ph.rotation.set(-0.2 + (1 - k) * 1.2, hero.root.rotation.y, (1 - k) * 0.6);
    camPath(c, t, 7.8, [0.9, 1.6, 4.4], [2.4, 1.5, 6.2], [0, 1.9, 0], [0, 1.35, 0]);
    return D(c.position.distanceTo(V(0, 1.4, 0)));
  } };
}
// 38 loop: ends on the very first frame of the film
export function s38({ makeStage }) {
  const scene = makeStage(STG); buildSouq(scene);
  const hero = person('hero'); hero.root.rotation.y = 0.35; scene.add(hero.root); const ph = W.phone(); scene.add(ph); const c = cam(36);
  return { scene, camera: c, update(t) {
    const look = easeInOut(range(t, 0.8, 2.2));
    standP(hero, t, { neck: [0.12, -0.2 * (1 - look) - 0.0, 0], head: [0.05, -0.1, 0] });
    scene.updateMatrixWorld(true);
    const hand = V(0.28, 1.28, 0.42).applyAxisAngle(V(0, 1, 0), hero.root.rotation.y);
    ikArm(hero, 'l', hand.clone(), V(0.4, 1.2, 0), V(0, 0, 1));
    ph.position.copy(hand); ph.rotation.set(-0.2, hero.root.rotation.y, 0);
    hero.setMouth(0);
    camPath(c, t, 6.0, [1.0, 1.5, 3.2], [2.4, 1.5, 6.2], [0.1, 1.4, 0], [0, 1.35, 0]);
    return D(c.position.distanceTo(V(0, 1.4, 0)));
  } };
}
export const CL0 = { 33: 0, 34: 0 };
export const Cs = [s26, s27, s28, s29, s30, s31, s32, s33, s34, s35, s36, s37, s38];
