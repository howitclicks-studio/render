import * as THREE from 'three';
import { kf, lerp, smooth, easeOut, easeIn, easeInOut, range, clamp, V, cam, place, shake, ikArm } from './anim.js';
import * as W from './world.js';
import * as S from './sets.js';
import { person, standP, floatP, buildSouq, detach, rnd, floaters, updFloaters, camPath, lift, spaceStage } from './scenes.js';

const STG = { shadowSize: 12, sunDir: [-6, 9, 6], sun: 2.6 };
const IN = { shadowSize: 6, sunDir: [-2, 7, 5], sun: 1.9 };
const D = (focus, ap = 0.0014, mb = 0.006) => ({ dof: { focus, aperture: ap, maxblur: mb }, bloom: 0.25 });

// 0 souq: phone leaves the hand (ends after phone is gone)
export function s0({ makeStage }) {
  const scene = makeStage(STG); const sq = buildSouq(scene);
  const hero = person('hero'); hero.root.rotation.y = 0.35; scene.add(hero.root);
  const ph = W.phone(); scene.add(ph); const c = cam(36);
  const mel = floaters(sq.melons.slice(0, 8), scene);
  return { scene, camera: c, update(t) {
    const rise = easeIn(range(t, 3.2, 6.0));
    standP(hero, t, { neck: [0.12, -0.2, 0], head: [0.05 - rise * 0.3, -0.1, 0] });
    scene.updateMatrixWorld(true);
    const hand = V(0.28, 1.28, 0.42).applyAxisAngle(V(0, 1, 0), hero.root.rotation.y);
    const pp = hand.clone(); pp.y += rise * 1.9 + rise * rise * 2.4; pp.x += rise * 0.1;
    const armT = hand.clone().lerp(pp, Math.min(1, range(t, 3.2, 4.0)) * (1 - range(t, 4.0, 4.4)));
    ikArm(hero, 'l', armT, V(0.4, 1.2, 0), V(0, 0, 1));
    ph.position.copy(pp); ph.rotation.set(-0.2 + rise * 1.2, hero.root.rotation.y, rise * 0.6);
    updFloaters(mel, t, { t0: 6.4, stagger: 0.2, dur: 3, h: 2.5 });
    camPath(c, t, 7.7, [2.4, 1.5, 6.2], [0.9, 2.0, 4.6], [0, 1.35, 0], [0, 1.9, 0]);
    return D(c.position.distanceTo(V(0, 1.4, 0)));
  } };
}
// 1 souq: all the melons lift
export function s1({ makeStage }) {
  const scene = makeStage(STG); const sq = buildSouq(scene);
  const hero = person('hero'); hero.root.position.set(-0.6, 0, 1.2); hero.root.rotation.y = Math.PI * 0.9; scene.add(hero.root);
  const all = []; scene.traverse(o => { if (o.userData.fl) all.push(o); });
  const mel = floaters(all, scene); const c = cam(40);
  return { scene, camera: c, update(t) {
    standP(hero, t, { neck: [-0.5, 0, 0], head: [-0.4, 0, 0], lSh: [0, 0, 0.6], rSh: [0, 0, -0.6] });
    updFloaters(mel, t, { t0: 0.3, stagger: 0.06, dur: 3.2, h: 4.5, spread: 1.4 });
    camPath(c, t, 5.7, [-1.6, 0.6, 5.2], [-0.6, 0.5, 4.2], [-0.2, 1.6, -1], [-0.2, 3.0, -1]);
    return D(5, 0.0012, 0.005);
  } };
}
// 2 hero's feet leave the ground
export function s2({ makeStage }) {
  const scene = makeStage(STG); buildSouq(scene);
  const hero = person('hero'); hero.root.rotation.y = -0.9; scene.add(hero.root);
  const c = cam(32);
  return { scene, camera: c, update(t) {
    const h = lift(t, 0.4, 3.1, 1.3);
    hero.root.position.y = h;
    const k = clamp(h / 0.5);
    standP(hero, t, { lKn: [0.5 * k, 0, 0], rKn: [0.2 * k, 0, 0], lHip: [-0.4 * k, 0, 0.05], rHip: [-0.1 * k, 0, -0.05], lSh: [0, 0, 0.5 * k + 0.14], rSh: [0, 0, -0.5 * k - 0.14], neck: [-0.15, 0, 0] });
    hero.setMouth(0.3 * k);
    camPath(c, t, 3.5, [2.6, 0.45, 2.4], [2.6, 0.9, 2.4], [0, 0.55, 0], [0, 1.0 + h * 0.5, 0]);
    return D(3.2, 0.0016, 0.006);
  } };
}
// 3 Earth: 60 seconds title
export function s3({ makeStage }) {
  const scene = makeStage(STG); spaceStage(scene);
  const e = W.earth(2.2); scene.add(e); const c = cam(34);
  return { scene, camera: c, update(t) {
    e.userData.body.rotation.y = t * 0.12; e.userData.cloud.rotation.y = t * 0.15 + 0.5;
    camPath(c, t, 4.7, [-1.2, 1.4, 8.2], [-0.4, 0.9, 6.4], [0, 0, 0], [0, 0, 0]);
    return { dof: { focus: 8, aperture: 0, maxblur: 0 }, bloom: 0.5, big: '', bigOpacity: easeOut(range(t, 0.6, 1.4)) * (1 - range(t, 4.1, 4.6)), bigScale: 0.95 + 0.05 * easeOut(range(t, 0.6, 2)) };
  } };
}
// 4 floating through the souq, a slow dolly with hero + melons in the air
export function s4({ makeStage }) {
  const scene = makeStage(STG); const sq = buildSouq(scene);
  const hero = person('hero'); scene.add(hero.root);
  const all = []; scene.traverse(o => { if (o.userData.fl) all.push(o); });
  const mel = floaters(all, scene); const c = cam(34);
  return { scene, camera: c, update(t) {
    updFloaters(mel, t - 4, { t0: 0, stagger: 0, dur: 0.01, h: 0 });
    mel.forEach(({ o, p, i }) => { const r = rnd(i * 5 + 1); o.position.set(p.x + (r() - .5) * 0.8, p.y + 3 + r() * 3 + Math.sin(t * 0.5 + i) * 0.15, p.z + (r() - .5)); o.rotation.set(t * 0.2 + i, t * 0.3, 0); });
    hero.root.position.set(0.5, 3.0 + Math.sin(t * 0.6) * 0.15, 0.8); hero.root.rotation.set(-0.2, 0.5 + t * 0.12, 0.1);
    floatP(hero, t, 2); hero.setMouth(0.2);
    camPath(c, t, 7.0, [-3.4, 1.6, 7.5], [3.0, 3.4, 6.8], [0, 3.0, 0], [0.2, 3.0, 0.5], easeInOut);
    return D(c.position.distanceTo(V(0.5, 3, 0.8)), 0.0016, 0.007);
  } };
}
// ---------- bedroom ----------
function bedroom(scene) {
  const r = S.room(scene, { w: 7, d: 6, wall: 0xcfe2f3, floorKey: 'wood' });
  const b = S.bed(0x4a78b8); b.position.set(-1.9, 0, -2.0); r.add(b);
  const n = S.table(0.5, 0.45, 0.55); n.position.set(-0.55, 0, -2.6); r.add(n);
  const ck = W.clock7(); ck.position.set(-0.55, 0.55 + 0.1, -2.6); r.add(ck);
  const cab = W.box(1.2, 1.9, 0.6, 0x8a5a36, [2.6, 0, -2.6]); r.add(cab);
  const rg = S.rug(0xb5554a, 2.6, 1.6); rg.position.set(0.4, 0.01, 0.2); r.add(rg);
  const sl = W.box(0.3, 0.07, 0.14, 0x2a9bd6, [-0.7, 0, -0.7]); r.add(sl);
  return { r, b, ck };
}
// 5 alarm rings, hero asleep
export function s5({ makeStage }) {
  const scene = makeStage(IN); const { b, ck } = bedroom(scene);
  const hero = person('hero'); hero.root.position.set(-1.9, 0.5 + 0.17, -0.7 + 0.0); hero.root.rotation.x = -Math.PI / 2; scene.add(hero.root);
  const bl = W.box(1.46, 0.14, 1.3, 0x4a78b8, [-1.9, 0.52, -1.0 + 0.9]); scene.add(bl);
  const c = cam(36);
  return { scene, camera: c, update(t) {
    standP(hero, t, { neck: [0, 0.3, 0], head: [0, 0.3, 0.2], lSh: [0, 0, 0.2], rSh: [0, 0, -0.2], lHip: [0, 0, 0.05], rHip: [0, 0, -0.05] });
    ck.rotation.z = Math.sin(t * 60) * 0.06; ck.position.y = 0.65 + Math.abs(Math.sin(t * 30)) * 0.004;
    camPath(c, t, 6.3, [2.2, 2.0, 4.8], [-0.6, 1.5, 2.7], [-1.4, 0.6, -1.6], [-1.3, 0.7, -2.2]);
    return D(4, 0.0012, 0.005);
  } };
}
// 6 wakes, notices
export function s6({ makeStage }) {
  const scene = makeStage(IN); bedroom(scene);
  const hero = person('hero'); scene.add(hero.root);
  const bl = W.box(1.46, 0.14, 1.0, 0x4a78b8, [-1.9, 0.52, -0.4]); scene.add(bl);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const sit = easeInOut(range(t, 0.2, 1.6));
    hero.root.rotation.x = 0; hero.root.position.set(-1.9, 0.5 + 0.1 - 0.95 + 0.0, -1.1 + 0.0);
    standP(hero, t, { lHip: [-1.45, 0, 0.1], rHip: [-1.45, 0, -0.1], lKn: [0.1, 0, 0], rKn: [0.1, 0, 0], chest: [-0.05 + (1 - sit) * -0.6, 0, 0], neck: [0.15, 0.2 * Math.sin(t), 0], lSh: [-0.2, 0, 0.3], rSh: [-0.2, 0, -0.3] });
    hero.setMouth(0.2 * range(t, 3, 4));
    bl.position.y = 0.52 + lift(t, 3.5, 2.2, 0.35); bl.rotation.z = lift(t, 3.5, 2.2, 0.08);
    camPath(c, t, 5.8, [-0.3, 1.5, 1.6], [-1.0, 1.35, 1.7], [-1.9, 1.25, -1.1], [-1.9, 1.25, -1.1]);
    return D(2.6, 0.0016, 0.007);
  } };
}
// 7 floating over the bed, things rise
export function s7({ makeStage }) {
  const scene = makeStage(IN); const { b } = bedroom(scene);
  const hero = person('hero'); scene.add(hero.root);
  const things = [W.box(0.6, 0.14, 0.36, 0xffffff), W.box(0.6, 0.14, 0.36, 0xffffff), W.box(1.46, 0.07, 1.2, 0x4a78b8), W.book(0xc0392b), W.book(0x2a9bd6), W.box(0.3, 0.07, 0.14, 0x2a9bd6)];
  const pos = [[-2.2, 0.5, -2.75], [-1.6, 0.5, -2.75], [-1.9, 0.5, -1.4], [-0.5, 0.58, -2.6], [-0.6, 0.6, -2.5], [-0.7, 0, -0.7]];
  things.forEach((o, i) => { o.position.set(...pos[i]); scene.add(o); });
  const fl = things.map((o, i) => ({ o, p: V(...pos[i]), i }));
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const h = lift(t, 0.8, 6.5, 1.2);
    hero.root.rotation.set(-Math.PI / 2 + Math.sin(t * 0.6) * 0.05, 0, 0); hero.root.position.set(-1.9, 0.67 + h, -0.7);
    standP(hero, t, { neck: [0, 0.2, 0], lSh: [0, 0, 0.3 + h * 0.2], rSh: [0, 0, -0.3 - h * 0.2], lKn: [0.1 * h, 0, 0] });
    hero.setMouth(0.35 * range(t, 1, 2));
    fl.forEach(({ o, p, i }) => { const e = lift(t, 1.4 + i * 0.35, 5, 0.9 + i * 0.12); o.position.set(p.x + Math.sin(t * .7 + i) * 0.05, p.y + e, p.z); o.rotation.y = e * (i % 2 ? 0.8 : -0.6); o.rotation.z = e * 0.3; });
    camPath(c, t, 8.4, [2.8, 1.6, 4.0], [1.3, 1.9, 3.3], [-1.6, 1.4, -1.0], [-1.6, 1.7, -1.0]);
    return D(4, 0.0012, 0.005);
  } };
}
// 8 grabbing the bedpost: stays put
export function s8({ makeStage }) {
  const scene = makeStage(IN); bedroom(scene);
  const hero = person('hero'); scene.add(hero.root);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const h = lift(t, 0.3, 2.2, 0.9) * (1 - range(t, 5.0, 6.2) * 0.0);
    const sw = Math.sin(t * 0.9) * 0.05;
    hero.root.position.set(-0.7, 0.9 + h * 0.5 + sw * 0.5, -0.3);
    hero.root.rotation.set(-1.1 * easeOut(range(t, 0.5, 2.6)) , 0.5, 0.15 * easeOut(range(t, 0.5, 2.6)));
    standP(hero, t, { neck: [0.5, 0, 0], head: [0.2, 0, 0], lSh: [0, 0, 1.0], lEl: [-0.3, 0, 0], rKn: [0.3, 0, 0], lKn: [0.5, 0, 0], lHip: [-0.4, 0, 0.2], rHip: [-0.2, 0, -0.2] });
    scene.updateMatrixWorld(true);
    ikArm(hero, 'r', V(-1.0 + 0.0, 1.0, -1.0), V(0.2, 1.3, -0.3), V(0, 0, 1));
    hero.setMouth(0.25);
    camPath(c, t, 6.2, [0.8, 1.4, 3.4], [0.1, 1.5, 3.0], [-1.2, 1.2, -0.6], [-1.2, 1.3, -0.6]);
    return D(3.6, 0.0014, 0.006);
  } };
}
// ---------- kitchen ----------
function kitchen(scene) {
  const r = S.room(scene, { w: 7, d: 5.5, wall: 0xf6e7b8, floorKey: 'tiles' });
  const cn = S.counter(4.0); cn.position.set(-1.3, 0, -2.4); r.add(cn);
  const tb = S.table(1.3, 0.9, 0.75, 0xc0a070); tb.position.set(1.8, 0, -0.3); r.add(tb);
  for (const [x, z, ry] of [[1.2, 0.5, Math.PI], [2.4, 0.5, Math.PI], [1.2, -1.1, 0], [2.4, -1.1, 0]]) { const ch = S.chair(); ch.position.set(x, 0, z); ch.rotation.y = ry; r.add(ch); }
  const kt = S.kettle(); kt.position.set(-0.4, 0.95, -2.4); r.add(kt);
  return r;
}
// 9 tea glass hangs in front of his face
export function s9({ makeStage }) {
  const scene = makeStage(IN); kitchen(scene);
  const hero = person('hero'); hero.root.position.set(0.2, 0, -0.3); hero.root.rotation.y = 0.5; scene.add(hero.root);
  const cp = W.glass(); scene.add(cp); const c = cam(36);
  return { scene, camera: c, update(t) {
    const up = easeOut(range(t, 3.2, 5.0));
    standP(hero, t, { neck: [0.1 - 0.05 * up, -0.1, 0], lSh: [-0.5, 0, 0.1], lEl: [-1.2, 0, 0] });
    scene.updateMatrixWorld(true);
    const hand = V(0.18, 1.15, 0.45).applyAxisAngle(V(0, 1, 0), 0.5).add(V(0.2, 0, -0.3));
    const tgt = hand.clone(); tgt.y += 0.05 * up; tgt.z += 0.1;
    const armT = tgt.clone().lerp(V(0.23, 1.5, 0.8), range(t, 3.2, 3.8));
    ikArm(hero, 'l', range(t, 3.2, 3.6) < 1 ? hand.clone().lerp(V(0.3, 1.2, 0.55), range(t, 2.8, 3.2)) : V(0.3, 1.2, 0.55).lerp(V(0.28, 0.95, 0.5), range(t, 3.6, 4.4)), V(0.5, 0.9, 0.3), V(0, 0, 1));
    const rel = range(t, 3.4, 3.8);
    const cpP = (rel < 1 ? hand.clone().lerp(V(0.3, 1.2, 0.55), range(t, 2.8, 3.2)) : V(0.3, 1.2, 0.55));
    cp.position.set(0.3, 1.2 + Math.sin(t * 1.3) * 0.015 * rel + up * 0.18, 0.55); cp.rotation.z = rel * 0.2;
    hero.setMouth(0.3 * range(t, 4, 5));
    camPath(c, t, 8.4, [1.5, 1.45, 2.2], [0.4, 1.4, 1.4], [0.3, 1.2, 0.5], [0.3, 1.25, 0.5]);
    return D(c.position.distanceTo(V(0.3, 1.2, 0.5)), 0.0025, 0.01);
  } };
}
// 10 mom enters
export function s10({ makeStage }) {
  const scene = makeStage(IN); kitchen(scene);
  const hero = person('hero'); hero.root.position.set(0.2, 0, -0.3); hero.root.rotation.y = 0.9; scene.add(hero.root);
  const mom = person('momHome'); scene.add(mom.root);
  const cp = W.glass(); cp.position.set(0.55, 1.45, 0.1); scene.add(cp); const c = cam(36);
  return { scene, camera: c, update(t) {
    standP(hero, t, { head: [0, 0.3, 0], lSh: [0, 0, 0.5], rSh: [0, 0, -0.5] });
    const wk = range(t, 0, 2.0); const x = lerp(-3.0, -1.2, easeOut(wk));
    mom.root.position.set(x, 0, 1.0); mom.root.rotation.y = lerp(1.2, 0.7, easeOut(wk));
    const sw = Math.sin(t * 6) * 0.45 * (1 - wk);
    const st = 1 - wk;
    const react = range(t, 2.3, 3.0);
    standP(mom, t, { lHip: [sw * st, 0, 0.05], rHip: [-sw * st, 0, -0.05], lSh: [-sw * st * 0.5 - 2.4 * react, 0, 0.14 + 0.5 * react], rSh: [sw * st * 0.5 - 2.2 * react, 0, -0.14 - 0.5 * react], lEl: [-0.22 - 1.2 * react, 0, 0], rEl: [-0.22 - 1.2 * react, 0, 0], head: [-0.2 * react, 0.4 * react, 0] });
    mom.setMouth(0.5 * range(t, 3.0, 3.4));
    cp.position.y = 1.45 + Math.sin(t * 1.2) * 0.02; cp.rotation.y = t * 0.3;
    camPath(c, t, 5.1, [1.2, 1.6, 4.8], [0.6, 1.5, 4.2], [-0.3, 1.2, 0.3], [-0.2, 1.3, 0.3]);
    return D(4.5, 0.0012, 0.005);
  } };
}
// ---------- living room ----------
function living(scene) {
  const r = S.room(scene, { w: 8, d: 6, wall: 0xe9d5e8, floorKey: 'wood' });
  const sf = S.sofa(0x3f7f7a, 2.6); sf.position.set(0, 0, -2.2); r.add(sf);
  const rg = S.rug(0xb5554a, 3.2, 2.0); rg.position.set(0, 0.01, -0.3); r.add(rg);
  const tv = S.tv(); tv.position.set(3.0, 0, -2.6); r.add(tv);
  const tb = S.table(1.1, 0.6, 0.4, 0xa8764a); tb.position.set(0, 0, -0.6); r.add(tb);
  return r;
}
// 11 little brother bounces up, mom grabs his foot
export function s11({ makeStage }) {
  const scene = makeStage(IN); living(scene);
  const bro = person('bro'); scene.add(bro.root); const mom = person('momHome'); scene.add(mom.root);
  const c = cam(36);
  return { scene, camera: c, update(t) {
    const b = t < 2.6 ? Math.abs(Math.sin(t * 4.2)) * 0.5 : 0.5 + lift(t, 2.6, 2.4, 1.1);
    const by = t < 2.6 ? 0.5 + b * 0.8 : 0.5 + 0.4 + (b - 0.5);
    bro.root.position.set(-0.3, by, -2.1); bro.root.rotation.y = 0.2;
    const air = clamp((by - 0.7) / 0.8);
    standP(bro, t, { lSh: [-2.6 * air, 0, 0.3], rSh: [-2.6 * air, 0, -0.3], lKn: [0.8 * air, 0, 0], rKn: [0.6 * air, 0, 0], lHip: [-0.5 * air, 0, 0.1], rHip: [-0.3 * air, 0, -0.1] });
    bro.setMouth(0.8);
    mom.root.position.set(-1.6, 0, -0.6); mom.root.rotation.y = 0.9;
    standP(mom, t, { lSh: [-2.7, 0, 0.2], rSh: [-2.7, 0, -0.2], head: [-0.1, -0.3, 0] });
    scene.updateMatrixWorld(true);
    const ank = V(-0.3, by + 0.04, -2.1);
    const grab = range(t, 3.6, 4.6);
    if (grab > 0) { ikArm(mom, 'l', V(-0.45, by + 0.0 - 0.2 * 0 + 0.05, -2.0).lerp(V(-0.45, by + 0.05, -2.0), 1), V(-1.5, 1.6, -0.6), V(0, 0, 1)); mom.setPose({ ...{}, }); }
    mom.setMouth(0.5 * range(t, 4, 5));
    camPath(c, t, 6.5, [2.6, 1.5, 4.0], [0.8, 1.6, 3.4], [-0.7, 1.4, -1.5], [-0.6, 1.5, -1.5]);
    return D(4.6, 0.0012, 0.005);
  } };
}
// 12 bathroom mirror, feet off the floor
export function s12({ makeStage }) {
  const scene = makeStage(IN);
  const r = S.room(scene, { w: 5, d: 4.5, wall: 0xcfe9ee, floorKey: 'tiles', window: false });
  const sk = S.sink(); sk.position.set(0, 0, -1.9); r.add(sk);
  const mr = S.mirror(); mr.position.set(0, 1.15, -2.2); r.add(mr);
  const hero = person('hero'); hero.root.position.set(0.0, 0.0, -0.9); scene.add(hero.root);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const h = 0.12 + lift(t, 3, 4, 0.12);
    hero.root.position.y = h; hero.root.position.x = Math.sin(t * 0.5) * 0.03;
    standP(hero, t, { neck: [0.0, 0.1 * Math.sin(t * 0.7), 0], lSh: [-0.2, 0, 0.16], rSh: [-0.2, 0, -0.16], lKn: [0.25, 0, 0], rKn: [0.1, 0, 0] });
    hero.root.rotation.y = Math.PI * 0.0;
    camPath(c, t, 8.4, [1.9, 1.2, 2.2], [1.1, 0.35, 1.8], [0, 1.2, -1.0], [0, 0.45, -0.9]);
    return D(2.6, 0.0016, 0.007);
  } };
}
export const A = [s0, s1, s2, s3, s4, s5, s6, s7, s8, s9, s10, s11, s12];
