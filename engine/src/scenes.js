import * as THREE from 'three';
import { makeHuman } from './human.js';
import * as W from './world.js';
import { kf, lerp, smooth, easeOut, easeIn, easeInOut, range, clamp, V, cam, place, shake, ikArm } from './anim.js';

export const rnd = (seed) => { let r = seed * 9301 + 49297; return () => (r = (r * 9301 + 49297) % 233280) / 233280; };

// ---------- people ----------
export const CAST = {
  hero: { shirt: 0xc8281e, pants: 0x2b3a55, hood: true, scale: 1 },
  mom: { shirt: 0x7a4b9a, pants: 0x7a4b9a, dress: true, scarf: 0xe8d9f0, scale: 0.94 },
  bro: { shirt: 0x2e7d5b, pants: 0x3a3f4a, scale: 0.72 },
  seller: { shirt: 0xe5d9a8, pants: 0x6b5a45, scale: 1.02 },
  kid1: { shirt: 0xf2b21c, pants: 0x2b3a55, scale: 0.62 },
  kid2: { shirt: 0x2a9bd6, pants: 0x4a3f3a, scale: 0.6 },
  woman1: { shirt: 0x3f6b66, pants: 0x3f6b66, dress: true, scarf: 0xcfc6b4, scale: 0.95 },
  boy: { shirt: 0xe07a1f, pants: 0x2f3d55, scale: 0.68 },
  friend: { shirt: 0x3b6fd1, pants: 0x3d3d3d, scale: 1.0 },
};
import { person2 } from './realperson.js';
export function person(name) { return person2(name); }
export function personOld(name) { const o = CAST[name]; const h = makeHuman('casual', o); h.root.userData.name = name; return h; }

export const STANDP = {
  lSh: [0.05, 0, 0.14], rSh: [0.05, 0, -0.14], lEl: [-0.22, 0, 0], rEl: [-0.22, 0, 0],
  lHip: [0, 0, 0.05], rHip: [0, 0, -0.05], lAn: [0, 0, -0.05], rAn: [0, 0, 0.05],
};
export function standP(h, t, extra = {}) {
  const p = { ...STANDP, ...extra };
  p.chest = [Math.sin(t * 1.6) * 0.012 + (extra.chest?.[0] || 0), extra.chest?.[1] || 0, extra.chest?.[2] || 0];
  h.setPose(p);
}
// weightless drift pose: arms out, knees bent, slow tumble
export function floatP(h, t, seed = 0, k = 1) {
  const a = Math.sin(t * 1.1 + seed), b = Math.sin(t * 0.8 + seed * 2.1), c = Math.cos(t * 0.9 + seed * 1.3);
  h.setPose({
    chest: [0.12 * a * k, 0, 0.1 * b * k], neck: [-0.1, 0.2 * c, 0], head: [0, 0.1 * a, 0],
    lSh: [0.3 * b, 0, 1.1 + 0.25 * a], rSh: [0.3 * a, 0, -1.1 - 0.25 * b],
    lEl: [-0.4 - 0.2 * c, 0, 0], rEl: [-0.4 - 0.2 * b, 0, 0],
    lHip: [-0.5 - 0.3 * a, 0, 0.2], rHip: [-0.35 - 0.3 * b, 0, -0.2],
    lKn: [0.7 + 0.3 * c, 0, 0], rKn: [0.6 + 0.3 * a, 0, 0],
  });
}

// ---------- the souq ----------
export function buildSouq(scene, seed = 3) {
  const g = new THREE.Group(); scene.add(g);
  g.add(W.texFloor('sand', 120, 0, 24));
  // back wall of buildings
  const cols = [0xd9a066, 0xe3c08a, 0xc98a5a, 0xe9d2a2, 0xcf9a6a, 0xdcb27a];
  { const fa = W.facade(9, -12, -9, 0), fb = W.facade(9, 12, -9, 0, true), fl = W.facade(9, -9, -2, Math.PI / 2), fr = W.facade(9, 9, -2, -Math.PI / 2, true);
    if (false) { g.add(fa); g.add(fb); g.add(fl); g.add(fr); } else {
  for (let i = -5; i <= 5; i++) g.add(W.building(3.2, 5 + ((i * 7) % 4 + 4) % 4, 3, cols[(i + 5) % cols.length], [i * 3.3, 0, -9]));
  for (let i = 0; i < 4; i++) { g.add(W.building(3, 5 + i % 3, 3.2, cols[(i + 2) % 6], [-9, 0, -7 + i * 3.4])); g.add(W.building(3, 6 - i % 2, 3.2, cols[(i + 4) % 6], [9, 0, -7 + i * 3.4])); }
  } }
  // stalls
  const s1 = W.stall({ w: 2.4, awn: 'stripe', goods: 'melon', seed: 2 }); s1.position.set(-3.2, 0, -3.5); g.add(s1);
  const s2 = W.stall({ w: 2.2, awn: 'stripe2', goods: 'orange', seed: 5 }); s2.position.set(3.4, 0, -3.8); g.add(s2);
  const s3 = W.stall({ w: 2.0, awn: 'stripe', goods: 'melon', seed: 8 }); s3.position.set(0.2, 0, -6.2); g.add(s3);
  // crates
  for (let i = 0; i < 6; i++) { const c = W.box(0.5, 0.35, 0.4, 0xa8764a, [(i - 3) * 1.4 + 5.5, 0, -1.8 - (i % 2) * 0.6]); c.rotation.y = i; g.add(c); }
  // bunting
  const cl = [0xe94b5b, 0xf2b21c, 0x2a9bd6, 0x5fb147];
  for (let i = 0; i < 18; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.28, 3), W.mat(cl[i % 4])); f.rotation.x = Math.PI; f.position.set(-8 + i * 0.95, 3.5 - Math.sin(i / 17 * Math.PI) * -0.25 - 0.4, -2.6); f.castShadow = true; g.add(f); }
  // floaters: melons from the front stall
  const fl = [];
  const r = rnd(seed);
  s1.children.filter(c => c.children.length === 1 && c.children[0].geometry?.type === 'SphereGeometry').forEach(m => fl.push(m));
  return { group: g, melons: fl, stall1: s1, stall2: s2 };
}
export function detach(obj, scene) { obj.updateMatrixWorld(true); const p = new THREE.Vector3(); obj.getWorldPosition(p); const q = new THREE.Quaternion(); obj.getWorldQuaternion(q); scene.attach(obj); obj.position.copy(p); obj.quaternion.copy(q); return p; }

export function spaceStage(scene) {
  const sky = scene.userData.sky; if (sky) sky.visible = false;
  scene.traverse(o => { if (o.isMesh && o.material && o.material.type === 'ShadowMaterial') o.visible = false; });
  scene.traverse(o => { if (o.isHemisphereLight) o.intensity = 0.12; });
  scene.background = new THREE.Color(0x03060f);
  scene.add(W.stars(1800, 70));
  const sun = scene.userData.key; if (sun) { sun.position.set(6, 3, 8); sun.intensity = 3.4; }
}
export const ease = { smooth, easeOut, easeIn, easeInOut };
// weightless lift: eased-in rise with drift
export function lift(t, t0, dur, height) { const k = clamp((t - t0) / dur); return height * k * k * (3 - 2 * k) * (0.6 + 0.4 * k); }

// detach + animate groups of floating things
export function floaters(objs, scene) { return objs.map((o, i) => { const p = detach(o, scene); return { o, p: p.clone(), q: o.quaternion.clone(), r: rnd(i + 11), i }; }); }
export function updFloaters(recs, t, { t0 = 0, stagger = 0.15, dur = 3.5, h = 4, spread = 0.6, spin = 0.5 } = {}) {
  recs.forEach(({ o, p, r, i }) => {
    const s = clamp((t - t0 - i * stagger) / dur); const e = s * s * (3 - 2 * s) * (0.5 + 0.5 * s);
    const rr = rnd(i * 7 + 3); const dx = (rr() - 0.5) * spread, dz = (rr() - 0.5) * spread, ph = rr() * 6;
    o.position.set(p.x + dx * e + Math.sin(t * 0.8 + ph) * 0.06 * s, p.y + e * h * (0.7 + rr() * 0.6), p.z + dz * e);
    o.rotation.set(s * spin * (rr() - 0.3) * 4 + t * 0.1 * s, s * spin * (rr() - 0.5) * 4, s * spin * (rr() - 0.5) * 3);
  });
}
// camera helper: smooth move between two poses over [0,dur]
export function camPath(c, t, dur, a, b, la, lb, ease = easeInOut) {
  const k = ease(clamp(t / dur)); const sh = shake(t, 0.5);
  place(c, [lerp(a[0], b[0], k) + sh[0], lerp(a[1], b[1], k) + sh[1], lerp(a[2], b[2], k)], [lerp(la[0], lb[0], k), lerp(la[1], lb[1], k), lerp(la[2], lb[2], k)]);
}
