import { inst } from './propglb.js';
import * as THREE from 'three';
import * as W from './world.js';
import { person } from './scenes.js';

const M = W.mat;
function plane(w, h, mat, pos, rot = [0, 0, 0], shadow = true) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(...pos); m.rotation.set(...rot); m.receiveShadow = shadow; return m;
}
const tcache = {};
function tx(key, rx, ry) { const k = key + rx + ry; if (!tcache[k]) { const t = W.tex()[key].clone(); t.needsUpdate = true; t.repeat.set(rx, ry); tcache[k] = t; } return tcache[k]; }

// ----- generic room: open toward +z. returns group, with dims
export function room(scene, { w = 7, d = 6, h = 3.2, wall = 0xf0e2c8, floorKey = 'wood', trim = 0xffffff, window: win = true, doorLeft = false } = {}) {
  const g = new THREE.Group(); scene.add(g);
  const fl = plane(w, d, new THREE.MeshStandardMaterial({ map: tx(floorKey, w / 2.5, d / 2.5), roughness: 0.7 }), [0, 0, 0], [-Math.PI / 2, 0, 0]); g.add(fl);
  const wm = M(wall, { roughness: 0.95 });
  const back = plane(w, h, wm, [0, h / 2, -d / 2]); g.add(back);
  const L = plane(d, h, wm, [-w / 2, h / 2, 0], [0, Math.PI / 2, 0]); const R = plane(d, h, wm, [w / 2, h / 2, 0], [0, -Math.PI / 2, 0]); g.add(L, R);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M(0xf8f4ee, { roughness: 1, emissive: 0xe8e2d8, emissiveIntensity: 0.6 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = h; g.add(ceil);
  // skirting
  g.add(W.box(w, 0.12, 0.03, trim, [0, 0, -d / 2 + 0.015]));
  g.add(W.box(0.03, 0.12, d, trim, [-w / 2 + 0.015, 0, 0]), W.box(0.03, 0.12, d, trim, [w / 2 - 0.015, 0, 0]));
  if (win) {
    const wx = w * 0.18;
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.2), new THREE.MeshBasicMaterial({ color: 0xbfe2ff })); glow.position.set(wx, 1.75, -d / 2 + 0.01); g.add(glow);
    for (const [bw, bh, bx, by] of [[1.62, 0.07, 0, 0.63], [1.62, 0.07, 0, -0.63], [0.07, 1.34, -0.77, 0], [0.07, 1.34, 0.77, 0], [0.05, 1.2, 0, 0]]) {
      const f = W.box(bw, bh, 0.08, 0xffffff, [wx + bx, 1.75 + by - bh / 2, -d / 2 + 0.04]); g.add(f);
    }
    const curt = (x) => { const c = W.box(0.5, 1.5, 0.04, 0xe9a8a0, [wx + x, 1.0, -d / 2 + 0.1]); g.add(c); };
    curt(-0.95); curt(0.95);
  }
  g.userData = { w, d, h };
  return g;
}
export function bed(color = 0x4a78b8) {
  const g = new THREE.Group();
  g.add(W.box(1.5, 0.28, 2.0, 0x8a5a36)); // frame
  g.add(W.box(1.42, 0.2, 1.92, 0xf6f2ea, [0, 0.28, 0]));
  g.add(W.box(1.46, 0.07, 1.2, color, [0, 0.46, 0.35]));
  g.add(W.box(0.6, 0.14, 0.36, 0xffffff, [-0.3, 0.46, -0.75])); g.add(W.box(0.6, 0.14, 0.36, 0xffffff, [0.35, 0.46, -0.75]));
  g.add(W.box(1.5, 0.9, 0.08, 0x8a5a36, [0, 0, -1.0]));
  return g;
}
export function sofa(color = 0x3f7f7a, w = 2.2) {
  { const t = inst('Sofa_01', { w }); if (t) return t; }
  const g = new THREE.Group();
  g.add(W.box(w, 0.4, 0.9, color)); g.add(W.box(w, 0.55, 0.22, color, [0, 0.4, -0.34]));
  for (const s of [-1, 1]) g.add(W.box(0.2, 0.3, 0.9, color, [s * (w / 2 - 0.1), 0.4, 0]));
  g.add(W.box(w - 0.5, 0.12, 0.7, color, [0, 0.4, 0.08], { roughness: 0.9 }));
  g.add(W.box(0.4, 0.38, 0.12, 0xf2b21c, [-0.6, 0.45, -0.1]));
  return g;
}
export function table(w = 1.4, d = 0.8, h = 0.75, color = 0xa8764a) {
  if (w < 1.0) { const t = inst('SchoolDesk_01', { w: w * 0.72 }); if (t) return t; }
  const g = new THREE.Group();
  g.add(W.box(w, 0.05, d, color, [0, h - 0.05, 0]));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(W.box(0.06, h - 0.05, 0.06, 0x5b3d26, [sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06)]));
  return g;
}
export function chair(color = 0x8a5a36) { { const t = inst('SchoolChair_01', { h: 0.78 }); if (t) return t; } const g = new THREE.Group(); g.add(W.box(0.42, 0.05, 0.42, color, [0, 0.43, 0])); g.add(W.box(0.42, 0.45, 0.04, color, [0, 0.48, -0.19])); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(W.box(0.04, 0.43, 0.04, 0x5b3d26, [sx * 0.18, 0, sz * 0.18])); return g; }
export function counter(w = 3.2) {
  const g = new THREE.Group();
  g.add(W.box(w, 0.9, 0.65, 0xf3efe6)); g.add(W.box(w + 0.04, 0.05, 0.7, 0x4b4f57, [0, 0.9, 0]));
  for (let i = 0; i < Math.floor(w / 0.6); i++) g.add(W.box(0.02, 0.7, 0.01, 0xcfc8ba, [-w / 2 + 0.3 + i * 0.6, 0.1, 0.33]));
  g.add(W.box(w, 0.6, 0.35, 0xf3efe6, [0, 1.65, -0.15])); // upper cabinets
  return g;
}
export function kettle() { const g = new THREE.Group(); g.add(W.cyl(0.11, 0.2, 0xc7ccd2, [0, 0, 0], { metalness: 0.9, roughness: 0.3, r2: 0.08 })); g.add(W.ball(0.04, 0x222222, [0, 0.22, 0])); const sp = W.cyl(0.015, 0.12, 0xc7ccd2, [0.12, 0.08, 0]); sp.rotation.z = -0.9; g.add(sp); return g; }
export function mirror() { const g = new THREE.Group(); g.add(W.box(0.9, 1.2, 0.04, 0x8a5a36)); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.1), new THREE.MeshStandardMaterial({ color: 0xcfe0ea, metalness: 1, roughness: 0.05 })); m.position.set(0, 0.6, 0.025); g.add(m); return g; }
export function sink() { const g = new THREE.Group(); g.add(W.box(0.8, 0.8, 0.5, 0xf3efe6)); g.add(W.box(0.8, 0.06, 0.5, 0xffffff, [0, 0.8, 0])); g.add(W.cyl(0.02, 0.2, 0xaab4be, [0, 0.86, -0.15], { metalness: 1 })); return g; }
export function lampTop(c = 0xf2b21c) { const g = new THREE.Group(); g.add(W.cyl(0.03, 0.3, 0x5b3d26)); const s = W.cyl(0.1, 0.16, c, [0, 0.3, 0], { r2: 0.16 }); g.add(s); return g; }
export function tv() { const g = new THREE.Group(); g.add(W.box(1.2, 0.7, 0.05, 0x15161a, [0, 0.8, 0])); g.add(W.box(1.8, 0.5, 0.4, 0x8a5a36)); return g; }
export function rug(color = 0xb5554a, w = 2.4, d = 1.6) { const m = W.box(w, 0.015, d, color); m.castShadow = false; return m; }

// ----- stairs: ascending in -z? rises toward +x. returns group with steps
export function stairs(steps = 12, rise = 0.18, run = 0.3, w = 1.3, color = 0xd8d0c0) {
  const g = new THREE.Group();
  for (let i = 0; i < steps; i++) g.add(W.box(run, rise * (i + 1), w, color, [i * run, 0, 0]));
  g.add(W.box(steps * run, 0.04, 0.05, 0x4d5560, [steps * run / 2 - run / 2, rise * 1.0 + 0.95, w / 2]));
  g.userData = { steps, rise, run };
  return g;
}
// ----- street: road along x, buildings both sides
export function street(scene, { len = 60, trees = true, shops = true } = {}) {
  const g = new THREE.Group(); scene.add(g);
  g.add(W.texFloor('asphalt', 140, 0, 30));
  const wk = W.box(len, 0.15, 3, 0xcfc8b8, [0, 0, -5.5]); wk.castShadow = false; g.add(wk);
  const wk2 = W.box(len, 0.15, 3, 0xcfc8b8, [0, 0, 5.5]); wk2.castShadow = false; g.add(wk2);
  for (let i = -8; i < 9; i++) { const d = W.box(1.4, 0.02, 0.25, 0xf3f0e0, [i * 3, 0, 0]); d.castShadow = false; g.add(d); }
  const cols = [0xd9a066, 0xe3c08a, 0xc98a5a, 0xe9d2a2, 0xcf9a6a, 0xb98a6a, 0xe2b8a2];
  const awn = ['stripe', 'stripe2'];
  const rndAt = (n) => { let s = (n * 16807 + 12345) % 2147483647; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  for (let i = -8; i <= 8; i++) {
    const x = i * 4.1, rd = rndAt(i + 40);
    // ---- north terrace: each front face is set back a little differently, so the line has depth
    const zn = -8 - ((i * 7) % 5) * 0.30;
    const hN = 6 + (((i * 5) % 4) + 4) % 4;
    g.add(W.building(4, hN, 4, cols[(i + 8) % cols.length], [x, 0, zn - 2]));
    if (shops) {
      // ground-floor shopfront: glazing, stall riser, pilasters, fascia and a projecting awning
      g.add(W.box(3.52, 2.30, 0.10, 0x1e2b36, [x, 1.15, zn + 0.03]));
      g.add(W.box(3.62, 0.34, 0.18, 0x303a44, [x, 0.17, zn + 0.05]));
      g.add(W.box(3.62, 0.24, 0.22, 0xe4d8c2, [x, 2.44, zn + 0.07]));
      for (const mx of [-1.76, 1.76]) g.add(W.box(0.16, 2.70, 0.24, 0xd6cdb8, [x + mx, 1.35, zn + 0.08]));
      for (const mx of [-0.88, 0.88]) g.add(W.box(0.07, 2.20, 0.12, 0xcfc6b0, [x + mx, 1.15, zn + 0.09]));
      const a = W.awning(3.5, awn[(i + 8) % 2]); a.position.set(x, 2.74, zn + 0.70); g.add(a);
      // balcony above the shop: slab, side cheeks, railing bars
      if (i % 2 === 0) for (const by of [3.55, 5.05]) {
        if (by > hN - 0.6) continue;
        g.add(W.box(3.9, 0.14, 0.95, 0xe6dcc6, [x, by, zn + 0.47]));
        g.add(W.box(0.10, 0.55, 0.95, 0xe6dcc6, [x - 1.9, by + 0.34, zn + 0.47]));
        g.add(W.box(0.10, 0.55, 0.95, 0xe6dcc6, [x + 1.9, by + 0.34, zn + 0.47]));
        g.add(W.box(3.9, 0.07, 0.07, 0x3d4650, [x, by + 0.62, zn + 0.92]));
        for (let k = -4; k <= 4; k++) g.add(W.box(0.035, 0.58, 0.035, 0x3d4650, [x + k * 0.45, by + 0.33, zn + 0.92]));
        if (rd() < 0.5) g.add(W.box(0.75, 0.62, 0.30, 0xd9d5cc, [x + (rd() - 0.5) * 2.4, by + 0.45, zn + 0.55])); // a/c
        if (rd() < 0.4) { const dsh = W.cyl(0.30, 0.05, 0xd8d8d4, [x + (rd() - 0.5) * 2.6, by + 0.95, zn + 0.30]); dsh.rotation.x = 1.2; g.add(dsh); }
      }
      // pavement clutter between the shops
      if (rd() < 0.55) g.add(W.box(0.55, 0.42, 0.42, 0x8a6a44, [x + 1.1, 0.36, zn + 1.15]));
      if (rd() < 0.45) { const pl = W.box(0.7, 0.55, 0.5, 0xa9a094, [x - 1.2, 0.42, zn + 1.20]); g.add(pl); }
    }
    // ---- south terrace (behind most cameras, kept simple but not blank)
    const zs = 8 + ((i * 3) % 3) * 0.25;
    g.add(W.building(4, 6 + (((i * 3) % 3) + 3) % 3, 4, cols[(i + 3 + 8) % cols.length], [x, 0, zs + 2]));
    if (shops && i % 2 === 0) { g.add(W.box(3.52, 2.30, 0.10, 0x24303a, [x, 1.15, zs - 0.03])); const a2 = W.awning(3.5, awn[(i + 9) % 2]); a2.position.set(x, 2.74, zs - 0.70); a2.rotation.y = Math.PI; g.add(a2); }
  }
  for (let i = -4; i <= 4; i++) { if (trees) { const t = W.tree(2.6); t.position.set(i * 6 + 1, 0, -4.8); g.add(t); } const l = W.lampPost(4.2); l.position.set(i * 6 + 4, 0, 5.0); g.add(l); }
  return g;
}
export function school(scene) {
  const g = room(scene, { w: 9, d: 7, h: 3.6, wall: 0xe8e4c8, floorKey: 'tiles' });
  const bb = W.box(4, 1.3, 0.05, 0x1f4a3a, [0, 1.0, -3.45]); g.add(bb);
  g.add(W.box(4.15, 0.06, 0.08, 0x8a5a36, [0, 0.96, -3.44]));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const t = table(0.9, 0.5, 0.72); t.position.set(-3 + c * 2, 0, -0.5 + r * 1.7); g.add(t); const ch = chair(); ch.position.set(-3 + c * 2, 0, -0.5 + r * 1.7 + 0.55); ch.rotation.y = Math.PI; g.add(ch); }
  g.add(W.box(1.3, 0.75, 0.6, 0x8a5a36, [-3.2, 0, -2.9]));
  return g;
}
export function mall(scene) {
  const g = new THREE.Group(); scene.add(g);
  g.add(W.texFloor('tiles', 80, 0, 20));
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), M(0xf4f4f0)); ceil.rotation.x = Math.PI / 2; ceil.position.y = 9; g.add(ceil);
  g.add(plane(60, 9, M(0xe8e4dc), [0, 4.5, -10]));
  const cols = [0xe94b5b, 0x2a9bd6, 0xf2b21c, 0x5fb147, 0x9a5fd1];
  for (let i = -4; i <= 4; i++) {
    g.add(W.box(5, 3.2, 0.2, cols[(i + 4) % 5], [i * 5.4, 0, -9.8]));
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.4), M(0xcfeaff, { emissive: 0x9fd0f0, emissiveIntensity: 0.4 })); gl.position.set(i * 5.4, 1.6, -9.68); g.add(gl);
    g.add(W.box(4.6, 0.5, 0.15, 0xffffff, [i * 5.4, 3.3, -9.7]));
  }
  for (let i = -3; i <= 3; i++) { g.add(W.cyl(0.35, 9, 0xf0ece4, [i * 7, 0, -3])); }
  // skylight
  const sk = new THREE.Mesh(new THREE.PlaneGeometry(40, 12), new THREE.MeshBasicMaterial({ color: 0xdff0ff })); sk.rotation.x = Math.PI / 2; sk.position.set(0, 8.95, -3); g.add(sk);
  return g;
}
export function park(scene) {
  const g = new THREE.Group(); scene.add(g);
  g.add(W.texFloor('grass', 140, 0, 28));
  const path = W.box(40, 0.02, 2.2, 0xd9c9a0, [0, 0, 1]); path.castShadow = false; g.add(path);
  for (let i = 0; i < 14; i++) { const t = W.tree(2.8 + (i % 3) * 0.5); t.position.set(-18 + i * 2.8, 0, -7 - (i % 4) * 2); g.add(t); }
  const b = W.bench(); b.position.set(-3, 0, -1.2); g.add(b);
  const p = W.lampPost(3.8); p.position.set(1.8, 0, -0.6); g.add(p);
  for (let i = 0; i < 6; i++) g.add(W.building(4, 7 + i % 3, 4, [0xd9a066, 0xe3c08a, 0xc98a5a][i % 3], [-16 + i * 7, 0, -24]));
  return g;
}
export function rooftop(scene, { fence = true } = {}) {
  const g = new THREE.Group(); scene.add(g);
  const fl = W.box(12, 0.3, 10, 0xb9b4a8, [0, -0.3, 0]); g.add(fl);
  g.add(W.box(12.4, 1.0, 0.25, 0xd8d2c2, [0, 0, -5.1])); g.add(W.box(0.25, 1.0, 10.4, 0xd8d2c2, [-6.1, 0, 0])); g.add(W.box(0.25, 1.0, 10.4, 0xd8d2c2, [6.1, 0, 0]));
  if (fence) { // front parapet rail: pipe fence the hero grabs
    g.add(W.box(12.4, 1.0, 0.25, 0xd8d2c2, [0, 0, 5.1]));
    for (let i = -5; i <= 5; i++) g.add(W.cyl(0.03, 1.5, 0x3d4650, [i * 1.1 + 0.55, 1.0, 5.1]));
    { const rail = W.cyl(0.04, 12, 0x3d4650, [0, 0, 0]); rail.rotation.z = Math.PI / 2; rail.position.set(0, 2.45, 5.1); g.add(rail); }
  }
  const tank = W.cyl(0.9, 1.6, 0x8a9199, [-4, 0, -3]); g.add(tank);
  const st = W.box(1.4, 2.2, 1.4, 0xe0d6c2, [4.2, 0, -3.4]); g.add(st);
  // city far below
  const cols = [0xd9a066, 0xe3c08a, 0xc98a5a, 0xe9d2a2, 0xcf9a6a, 0xb98a6a];
  for (let i = 0; i < 44; i++) for (let k = 0; k < 3; k++) { const hh = 36 + ((i * 37 + k * 11) % 9); const b = W.building(3.4, hh, 3.4, cols[(i + k) % 6], [-70 + i * 3.8, -46, -14 - k * 16 + ((i * 5) % 3)], { windows: false }); g.add(b); }
  for (let i = 0; i < 40; i++) { const car = W.box(1.0, 0.5, 0.5, [0xe94b5b, 0x2a9bd6, 0xf2b21c, 0xffffff][i % 4], [-60 + i * 3.1, -46, -4 + (i % 2) * 2.2]); g.add(car); }
  g.add(W.box(300, 0.1, 12, 0x555a63, [0, -46.05, -3]));
  const sea = W.floor(0xcfd8c8, 400, -46.2); g.add(sea);
  return g;
}
