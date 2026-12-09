import * as THREE from 'three';
import { kf, lerp, smooth, easeOut, easeIn, easeInOut, range, clamp, V, cam, place, shake, ikArm } from './anim.js';
import * as W from './world.js';
import * as S from './sets.js';
import { person, standP, floatP, buildSouq, detach, rnd, floaters, updFloaters, camPath, lift, spaceStage } from './scenes.js';

const STG = { shadowSize: 14, sunDir: [-6, 9, 6], sun: 2.6 };
const IN = { shadowSize: 8, sunDir: [-2, 7, 5], sun: 1.9 };
const D = (focus, ap = 0.0014, mb = 0.006) => ({ dof: { focus, aperture: ap, maxblur: mb }, bloom: 0.25 });
const AR = (n) => String(n);
const upPose = (a) => ({ lSh: [-2.7 * a, 0, 0.3], rSh: [-2.7 * a, 0, -0.3] });

// 13 stairs: one leap over the whole flight
export function s13({ makeStage }) {
  const scene = makeStage(IN);
  const r = S.room(scene, { w: 14, d: 5, h: 6, wall: 0xc9b99a, floorKey: 'wood' });
  const st = S.stairs(12, 0.18, 0.3, 1.4); st.position.set(-1.8, 0, -1.0); r.add(st);
  const hero = person('hero'); scene.add(hero.root); const c = cam(36);
  return { scene, camera: c, update(t) {
    const k = easeInOut(range(t, 1.6, 7.0));
    const x = lerp(1.6, -4.4, k);
    const y = lerp(2.4, 0.0, k * k * k) + Math.sin(Math.PI * Math.min(1, k * 1.15)) * 0.8;
    hero.root.position.set(x, y, -1.0); hero.root.rotation.y = -Math.PI / 2;
    const a = Math.sin(Math.PI * k);
    standP(hero, t, { lHip: [-0.9 * a, 0, 0.2], rHip: [0.5 * a, 0, -0.2], lKn: [0.5 * a, 0, 0], rKn: [0.3 * a, 0, 0], lSh: [-1.0 * a, 0, 0.6 * a + 0.14], rSh: [1.0 * a, 0, -0.6 * a - 0.14], chest: [0.15 * a, 0, 0] });
    hero.setMouth(0.4 * a);
    camPath(c, t, 8, [0.5, 1.9, 9.8], [-1.5, 1.7, 9.0], [-0.5, 1.9, -1], [-1.6, 1.4, -1]);
    return D(9.5, 0.0008, 0.004);
  } };
}
function kidsStage(scene) { S.street(scene); }
// 14 street kids rise like balloons
export function s14({ makeStage }) {
  const scene = makeStage(STG); kidsStage(scene);
  const ks = ['kid1', 'kid2', 'boy', 'bro'].map((n, i) => { const k = person(n); k.root.position.set(-2.6 + i * 1.8, 0, 0.5 + (i % 2) * 0.6); k.root.rotation.y = 0.2 * i; scene.add(k.root); return k; });
  const c = cam(38);
  return { scene, camera: c, update(t) {
    ks.forEach((k, i) => { const h = lift(t, 0.6 + i * 0.3, 3.2, 2.8 + i * 0.4); k.root.position.y = h; const a = clamp(h / 0.6);
      standP(k, t + i, { ...upPose(a * 0.9), lKn: [0.5 * a, 0, 0], rKn: [0.3 * a, 0, 0], lHip: [-0.3 * a, 0, 0.1], rHip: [-0.15 * a, 0, -0.1] }); k.setMouth(0.8); k.root.rotation.z = Math.sin(t + i) * 0.08 * a; });
    camPath(c, t, 4.3, [0.2, 0.8, 7.4], [0.0, 1.8, 7.0], [0.2, 1.6, 0.5], [0.2, 3.0, 0.5]);
    return D(7.2, 0.0012, 0.005);
  } };
}
// 15 little brother happy
export function s15({ makeStage }) {
  const scene = makeStage(STG); kidsStage(scene);
  const b = person('bro'); scene.add(b.root); const c = cam(36);
  return { scene, camera: c, update(t) {
    b.root.position.set(0, 1.6 + Math.sin(t * 0.8) * 0.12, 0); b.root.rotation.set(-0.15, -0.5 + t * 0.35, 0.1 * Math.sin(t));
    floatP(b, t, 4); b.setMouth(0.85);
    camPath(c, t, 3.9, [2.4, 1.4, 4.2], [1.6, 1.6, 3.8], [0, 1.6, 0], [0, 1.6, 0]);
    return D(4.4, 0.0018, 0.007);
  } };
}
// 16 the ball goes up and never comes back
export function s16({ makeStage }) {
  const scene = makeStage(STG); kidsStage(scene);
  const k = person('kid2'); k.root.position.set(0, 0, 0); k.root.rotation.y = 0.5; scene.add(k.root);
  const ball = W.football(0.18); scene.add(ball); const c = cam(36);
  return { scene, camera: c, update(t) {
    const kick = range(t, 0.7, 1.1);
    standP(k, t, { rHip: [(kick < 0.5 ? 1.0 * kick * 2 : 1.0 - 1.6 * (kick - 0.5) * 2) * -1, 0, 0], lSh: [0.3, 0, 0.2] });
    const e = range(t, 1.0, 4.3); const rise = e * e * e * 22;
    ball.position.set(0.45 + e * 0.5, 0.12 + rise, 0.7 + e * 0.4); ball.rotation.set(t * 3, t * 2, 0);
    const look = [ball.position.x * 0.9, Math.max(1.0, ball.position.y), ball.position.z * 0.9];
    camPath(c, 0, 1, [1.5, 0.9, 5.0], [1.5, 0.9, 5.0], look, look); const k2 = easeIn(range(t, 1.0, 4.3));
    place(c, [1.5 - k2 * 0.8, 0.9 + k2 * 6 + (1 - k2) * 0.0, 5.0 + k2 * 3.0], look);
    return D(8, 0.001, 0.004);
  } };
}
// 17 melon pyramid falls in slow motion
export function s17({ makeStage }) {
  const scene = makeStage(STG); buildSouq(scene);
  const sl = person('seller'); sl.root.position.set(1.7, 0, 1.2); sl.root.rotation.y = -0.6; scene.add(sl.root);
  const ms = []; let n = 0; const layers = [5, 4, 3, 2, 1];
  layers.forEach((cnt, ly) => { for (let i = 0; i < cnt; i++) { const m = W.melon(0.16); const p = V((i - (cnt - 1) / 2) * 0.34, 0.16 + ly * 0.27, 1.8); m.position.copy(p); scene.add(m); ms.push({ m, p, i: n++, ly }); } });
  const c = cam(36);
  return { scene, camera: c, update(t) {
    standP(sl, t, { lSh: [-2.2, 0, 0.5], rSh: [-2.2, 0, -0.5], head: [-0.2, 0, 0] }); sl.setMouth(0.4);
    ms.forEach(({ m, p, i, ly }) => { const r = rnd(i * 3 + 1); const s = Math.max(0, t - 0.5 - ly * 0.15); const d = (r() - 0.5) * 1.6;
      m.position.set(p.x + d * s * 0.5, Math.max(0.16, p.y - 0.12 * s * s + 0.2 * Math.sin(s) * 0.3 + s * 0.05), p.z + (r() - 0.5) * s * 0.5); m.rotation.set(s * (r() - .5), s * (r() - .5), s); });
    camPath(c, t, 4.9, [-0.8, 0.9, 5.2], [0.3, 1.0, 4.4], [0, 0.8, 1.8], [0, 0.7, 1.8]);
    return D(3.6, 0.0016, 0.006);
  } };
}
// 18 chasing the melons
export function s18({ makeStage }) {
  const scene = makeStage(STG); buildSouq(scene);
  const hero = person('hero'); scene.add(hero.root);
  const ms = [0, 1, 2, 3].map(i => { const m = W.melon(0.16); scene.add(m); return m; });
  const c = cam(36);
  return { scene, camera: c, update(t) {
    const h = 0.8 + Math.sin(t * 0.9) * 0.1; const reach = Math.sin(t * 1.6) * 0.5 + 0.5;
    hero.root.position.set(-0.8 + t * 0.15, h + 0.6, 1.0); hero.root.rotation.set(-0.7, 0.4, 0);
    floatP(hero, t, 1, 0.4); scene.updateMatrixWorld(true);
    ms.forEach((m, i) => { m.position.set(0.5 + i * 0.5 + t * 0.3 * (1 + i * 0.3), 1.9 + i * 0.4 + t * 0.25, 1.0 - i * 0.2); m.rotation.set(t * 0.5 + i, t * 0.6, 0); });
    ikArm(hero, 'r', V(-0.3 + t * 0.25, 2.1 + reach * 0.3 + t * 0.1, 1.3), V(-0.4, 1.8, 1.8), V(0, 0, 1));
    hero.setMouth(0.6);
    camPath(c, t, 5.9, [-2.0, 1.3, 5.6], [1.4, 1.9, 5.2], [0.4, 2.0, 1.0], [0.7, 2.4, 1.0]);
    return D(5.2, 0.0012, 0.005);
  } };
}
// 19 classroom: books fly, the teacher holds the blackboard
export function s19({ makeStage }) {
  const scene = makeStage(IN); S.school(scene);
  const bs = []; for (let r = 0; r < 3; r++) for (let c2 = 0; c2 < 4; c2++) { const b = W.book([0xc0392b, 0x2a9bd6, 0xf2b21c, 0x5fb147][(r + c2) % 4]); b.position.set(-3 + c2 * 2, 0.78, -0.5 + r * 1.7); scene.add(b); bs.push(b); }
  const fl = floaters(bs, scene);
  const kids = [['kid1', -2.0, 0.35], ['kid2', 0.0, 2.05], ['boy', 2.0, 0.35]].map(([n, x, z]) => { const k = person(n); k.root.position.set(x, 0, z); scene.add(k.root); return { k, x, z }; });
  const tch = person('seller'); scene.add(tch.root); const c = cam(36);
  return { scene, camera: c, update(t) {
    updFloaters(fl, t, { t0: 0.5, stagger: 0.18, dur: 3.5, h: 2.2, spread: 0.8 });
    kids.forEach(({ k, x, z }, i) => { const h = lift(t, 1.5 + i * 0.7, 3, 1.5); k.root.position.set(x, h, z); const a = clamp(h / 0.5); standP(k, t + i, { ...upPose(a * 0.7), lKn: [0.5 * a, 0, 0] }); k.setMouth(0.7 * a); });
    const lh = lift(t, 1.8, 3.5, 1.2);
    tch.root.position.set(-1.8, 0.2 + lh, -2.6); tch.root.rotation.set(-0.35 * easeOut(range(t, 2, 4.5)), 0.0, 0);
    standP(tch, t, { lKn: [0.3, 0, 0], rKn: [0.1, 0, 0] });
    scene.updateMatrixWorld(true);
    ikArm(tch, 'l', V(-1.2, 1.5, -3.4), V(-0.2, 1.8, -2.6), V(0, 0, 1)); ikArm(tch, 'r', V(-2.5, 1.5, -3.4), V(-2.8, 1.8, -2.6), V(0, 0, 1)); tch.setMouth(0.5);
    camPath(c, t, 7.7, [3.2, 1.7, 5.2], [0.4, 1.9, 4.8], [-1.0, 1.5, -1.0], [-1.2, 1.7, -1.2]);
    return D(6, 0.0012, 0.005);
  } };
}
// 20 mall: balloons to the ceiling
export function s20({ makeStage }) {
  const scene = makeStage({ shadowSize: 14, sunDir: [-3, 8, 4], sun: 1.8 }); S.mall(scene);
  const bs = []; const cols = [0xe94b5b, 0x2a9bd6, 0xf2b21c, 0x5fb147, 0x9a5fd1];
  for (let i = 0; i < 22; i++) { const b = W.balloon(cols[i % 5]); b.position.set(-3 + (i % 11) * 0.6, 1.8 + (i % 3) * 0.1, 1.0 + Math.floor(i / 11) * 0.5); scene.add(b); bs.push(b); }
  const fl = floaters(bs, scene);
  const ppl = [['woman1', -2.4, 2.2], ['seller', 0.2, 2.6], ['kid1', 2.0, 2.0], ['mom', 3.3, 3.0]].map(([n, x, z]) => { const p = person(n); p.root.position.set(x, 0, z); p.root.rotation.y = -0.2 * x * 0.2; scene.add(p.root); return p; });
  const c = cam(40);
  return { scene, camera: c, update(t) {
    updFloaters(fl, t, { t0: 0.3, stagger: 0.1, dur: 3.5, h: 6.2, spread: 1.5, spin: 0.1 });
    ppl.forEach((p, i) => { standP(p, t + i, { neck: [-0.55, 0, 0], head: [-0.4, 0, 0], lSh: [-0.3, 0, 0.3], rSh: [-0.3, 0, -0.3] }); p.setMouth(0.4); });
    camPath(c, t, 5.8, [0.4, 1.3, 10.0], [0.4, 1.8, 8.6], [0.2, 3.0, 0], [0.2, 3.8, 0]);
    return D(8, 0.0008, 0.004);
  } };
}
// 21 friend rises away in the park
export function s21({ makeStage }) {
  const scene = makeStage(STG); S.park(scene);
  const hero = person('hero'); hero.root.position.set(-0.8, 0, 1.5); hero.root.rotation.y = 0.4; scene.add(hero.root);
  const fr = person('friend'); scene.add(fr.root); const c = cam(36);
  return { scene, camera: c, update(t) {
    const h = lift(t, 0.4, 4.5, 6.0); fr.root.position.set(0.8 + range(t, 0.5, 4.9) * 1.2, h, 1.0); fr.root.rotation.set(-0.1, -0.3 + t * 0.2, 0.15);
    floatP(fr, t, 3, clamp(h)); fr.setMouth(0.8);
    standP(hero, t, { neck: [-0.5, 0, 0], lSh: [-2.6 + 0.0, 0, 0.3], rSh: [-2.6, 0, -0.3], lEl: [-0.2, 0, 0] }); hero.setMouth(0.7);
    camPath(c, t, 4.9, [-0.5, 0.7, 7.6], [0.2, 1.5, 7.0], [0.2, 2.2, 1], [0.6, 3.4, 1]);
    return D(7.6, 0.001, 0.005);
  } };
}
// 22 lamp pole: right hand on the pole, left hand holds the friend
export function s22({ makeStage }) {
  const scene = makeStage(STG); S.park(scene);
  const pl = W.pole(4.2, 0x3d4650); pl.position.set(0, 0, 0.6); scene.add(pl);
  const hero = person('hero'); hero.root.position.set(-0.55, 0, 0.9); hero.root.rotation.y = 0.9; scene.add(hero.root);
  const fr = person('friend'); scene.add(fr.root); const c = cam(36);
  return { scene, camera: c, update(t) {
    const swing = Math.sin(t * 0.7) * 0.06;
    standP(hero, t, { lKn: [0.1, 0, 0], neck: [-0.15, 0, 0] }); hero.root.rotation.z = 0.12; hero.setMouth(0.3);
    scene.updateMatrixWorld(true);
    ikArm(hero, 'r', V(-0.07, 1.5, 0.6), V(-0.2, 1.5, 1.1), V(0, 0, 1));
    const handL = V(-1.5, 1.9 + swing, 0.9);
    ikArm(hero, 'l', V(-1.05, 1.9 + swing * 0.5, 0.9), V(-0.8, 1.2, 1.2), V(0, 0, 1));
    fr.root.position.set(-1.9, 2.5 + swing, 0.9); fr.root.rotation.set(0, 0.5, 1.35 + swing);
    floatP(fr, t, 5, 0.5); standP(fr, t, { lSh: [0, 0, 2.2], rSh: [0, 0, -2.2], lKn: [0.4 + 0.2 * Math.sin(t * 2), 0, 0], rKn: [0.3, 0, 0] }); fr.setMouth(0.8);
    camPath(c, t, 6.6, [2.6, 1.6, 5.0], [0.4, 1.8, 4.2], [-0.9, 2.0, 0.8], [-0.9, 2.1, 0.8]);
    return D(5, 0.0012, 0.005);
  } };
}
// 23 rooftop: two hands on the rail
export function s23({ makeStage }) {
  const scene = makeStage(STG); S.rooftop(scene);
  const hero = person('hero'); scene.add(hero.root); const c = cam(36);
  return { scene, camera: c, update(t) {
    const lh = lift(t, 1.6, 3.2, 0.9); const sw = Math.sin(t * 0.8) * 0.04;
    hero.root.position.set(0, 0.6 + lh, 4.3); hero.root.rotation.set(0.9 * easeOut(range(t, 1.2, 3.5)), Math.PI, 0);
    standP(hero, t, { lKn: [0.4, 0, 0], rKn: [0.3, 0, 0], neck: [-0.4, 0, 0] });
    scene.updateMatrixWorld(true);
    ikArm(hero, 'l', V(-0.45, 2.45, 5.1), V(-0.6, 2.0, 4.2), V(0, 0, 1)); ikArm(hero, 'r', V(0.45, 2.45, 5.1), V(0.6, 2.0, 4.2), V(0, 0, 1));
    hero.setMouth(0.5);
    camPath(c, t, 5.0, [3.6, 1.2, -0.2], [2.4, 1.8, 0.6], [0, 2.0, 4.8], [0, 2.1, 4.8]);
    return D(5.6, 0.0014, 0.006);
  } };
}
// 24 look down: the city drops away
export function s24({ makeStage }) {
  const scene = makeStage({ ...STG, shadowSize: 20 }); S.rooftop(scene);
  const hero = person('hero'); scene.add(hero.root); const c = cam(44);
  return { scene, camera: c, update(t) {
    const lh = 1.0 + lift(t, 0.0, 5.8, 1.4);
    hero.root.position.set(0, 0.6 + lh, 4.5); hero.root.rotation.set(1.0, Math.PI, 0); standP(hero, t, { lKn: [0.4, 0, 0], rKn: [0.2, 0, 0], neck: [-0.7, 0, 0], head: [0.5, 0, 0] });
    scene.updateMatrixWorld(true);
    ikArm(hero, 'l', V(-0.45, 2.45, 5.1), V(-0.6, 2.0, 4.2), V(0, 0, 1)); ikArm(hero, 'r', V(0.45, 2.45, 5.1), V(0.6, 2.0, 4.2), V(0, 0, 1));
    const k = easeInOut(range(t, 0, 5.8));
    place(c, [0.9 - k * 0.5, lerp(3.4, 3.9, k), lerp(6.6, 6.0, k)], [0, lerp(-6, -30, k), lerp(0, -4, k)]);
    return D(10, 0.0006, 0.003);
  } };
}
// 25 the ruler: the ground drops away, the counter climbs
export function s25({ makeStage }) {
  const scene = makeStage({ ...STG, shadowSize: 30 }); S.street(scene);
  const hero = person('hero'); scene.add(hero.root);
  for (let m = 0; m <= 45; m += 5) { const tick = W.box(1.2, 0.12, 0.12, m % 15 === 0 ? 0xe94b5b : 0xffffff, [1.4, m, 0]); scene.add(tick); }
  scene.add(W.box(0.16, 46, 0.16, 0xffd400, [0.8, 0, 0]));
  const c = cam(36);
  return { scene, camera: c, update(t) {
    const m = lift(t, 0, 6.2, 18);
    hero.root.position.set(0, m, 0); hero.root.rotation.set(-0.1, 0.5, 0.1); floatP(hero, t, 6, 0.6); hero.setMouth(0.3);
    place(c, [-3.4, m + 0.8, 8.0], [0.4, m + 0.5, 0]);
    const meters = Math.round(m * 45 / 18 * Math.min(1, t / 6.2));
    return { ...D(8.2, 0.001, 0.005), big: '', bigPos: [78, 38], bigScale: 0.55, bigOpacity: 0.95 };
  } };
}
export const B = [s13, s14, s15, s16, s17, s18, s19, s20, s21, s22, s23, s24, s25];
