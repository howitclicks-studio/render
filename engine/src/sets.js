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
    const wx = w * 0.18, wy = 1.75, ww = 1.50, wh = 1.20, rev = 0.16;
    // an actual outside: sky gradient, a warm band at the horizon, and the building opposite
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(ww - 0.02, wh - 0.02), new THREE.MeshBasicMaterial({ color: 0xa9cdf0 }));
    sky.position.set(wx, wy + 0.10, -d / 2 + 0.014); g.add(sky);
    const horizon = new THREE.Mesh(new THREE.PlaneGeometry(ww - 0.02, 0.26), new THREE.MeshBasicMaterial({ color: 0xe8dcc4 }));
    horizon.position.set(wx, wy - 0.34, -d / 2 + 0.016); g.add(horizon);
    const gy = wy - 0.34 - 0.13;   // the ground line the buildings stand on
    const tower = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.62), new THREE.MeshBasicMaterial({ color: 0x9fb0be }));
    tower.position.set(wx + 0.42, gy + 0.31, -d / 2 + 0.024); g.add(tower);
    const tower2 = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.44), new THREE.MeshBasicMaterial({ color: 0xb4bfc9 }));
    tower2.position.set(wx - 0.55, gy + 0.22, -d / 2 + 0.024); g.add(tower2);
    // the pane is cut larger than the opening so no gap shows between glass and frame
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(ww + 0.18, wh + 0.18), new THREE.MeshBasicMaterial({ color: 0xdcecfb, transparent: true, opacity: 0.14 }));
    glass.position.set(wx, wy, -d / 2 + 0.030); g.add(glass);
    // four jambs with real depth, and a shadow band under the head so the reveal reads from the front
    const jm = M(0xf2ece0, { roughness: 0.9, emissive: 0x8f887c, emissiveIntensity: 0.45 });
    const jamb = (bw, bh, bx, by) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, rev), jm); m.position.set(wx + bx, wy + by, -d / 2 + rev / 2); g.add(m); };
    jamb(ww + 0.24, 0.11, 0, wh / 2 + 0.055);
    jamb(ww + 0.24, 0.11, 0, -wh / 2 - 0.055);
    jamb(0.11, wh + 0.24, -ww / 2 - 0.055, 0);
    jamb(0.11, wh + 0.24, ww / 2 + 0.055, 0);
    const shade = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.02, 0.07, 0.02), new THREE.MeshBasicMaterial({ color: 0xc6bdae }));
    shade.position.set(wx, wy + wh / 2 - 0.05, -d / 2 + 0.012); g.add(shade);
    const shadeL = new THREE.Mesh(new THREE.BoxGeometry(0.02, wh, 0.02), new THREE.MeshBasicMaterial({ color: 0xd0c8ba }));
    shadeL.position.set(wx - ww / 2 + 0.01, wy, -d / 2 + 0.012); g.add(shadeL);
    // a crisp white sash at the front of the reveal, one mullion, nothing doubled
    const fm = M(0xffffff, { roughness: 0.45, emissive: 0x9a948a, emissiveIntensity: 0.40 });
    const bar = (bw, bh, bx, by) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.055), fm); m.position.set(wx + bx, wy + by, -d / 2 + rev + 0.022); g.add(m); };
    bar(ww + 0.10, 0.07, 0, wh / 2 + 0.005); bar(ww + 0.10, 0.07, 0, -wh / 2 - 0.005);
    bar(0.07, wh + 0.10, -ww / 2 - 0.005, 0); bar(0.07, wh + 0.10, ww / 2 + 0.005, 0); bar(0.05, wh, 0, 0);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.32, 0.06, 0.22), M(0xf7f2e8, { roughness: 0.8, emissive: 0x8f887c, emissiveIntensity: 0.45 }));
    sill.position.set(wx, wy - wh / 2 - 0.115, -d / 2 + 0.11); g.add(sill);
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
  g.add(W.texFloor('asphalt', 160, 0, 30));
  // road runs x = -4..+4; pavements 7.5 m deep on both sides, so the building line sits far enough back to read as a street
  const pv = W.tex().paving.clone(); pv.needsUpdate = true; pv.repeat.set(len / 2.6, 7.5 / 2.6);
  const pmat = new THREE.MeshStandardMaterial({ map: pv, color: 0xa9a49a, roughness: 0.95 });
  const wk = W.box(len, 0.15, 7.5, 0, [0, 0, -7.75], { material: pmat }); wk.castShadow = false; g.add(wk);
  const wk2 = W.box(len, 0.15, 7.5, 0, [0, 0, 7.75], { material: pmat }); wk2.castShadow = false; g.add(wk2);
  g.add(W.box(len, 0.19, 0.24, 0x9b938a, [0, 0.02, -4.02]));
  g.add(W.box(len, 0.19, 0.24, 0x9b938a, [0, 0.02, 4.02]));
  for (let i = -8; i < 9; i++) { const d = W.box(1.4, 0.02, 0.25, 0xf3f0e0, [i * 3, 0.008, 0]); d.castShadow = false; g.add(d); }
  const cols = [0xd9a066, 0xe3c08a, 0xc98a5a, 0xe9d2a2, 0xcf9a6a, 0xb98a6a, 0xe2b8a2];
  const awn = ['stripe', 'stripe2'];
  const rndAt = (n) => { let s = (n * 16807 + 12345) % 2147483647; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  for (let i = -9; i <= 9; i++) {
    const x = i * 3.6, rd = rndAt(i + 40);
    // ---- north terrace: narrow tall buildings, each front face set back a little differently
    const zn = -11.6 - ((i * 7) % 5) * 0.22;
    const hN = 6 + (((i * 5) % 4) + 4) % 4;
    g.add(W.building(3.4, hN, 3.4, cols[(i + 9) % cols.length], [x, 0, zn - 1.7]));
    if (shops) {
      // ground floor: roller shutter or a warm lit window, with a fascia band above
      if (rd() < 0.45) {
        const lit = new THREE.MeshStandardMaterial({ color: 0x4a4335, emissive: 0x7a6134, emissiveIntensity: 0.35, roughness: 0.6 });
        g.add(W.box(2.9, 2.15, 0.05, 0, [x, 1.16, zn + 0.03], { material: lit }));
        for (const mx of [-1.0, 0, 1.0]) g.add(W.box(0.09, 2.15, 0.10, 0xd6cdb8, [x + mx, 1.16, zn + 0.05]));
      } else {
        g.add(W.box(2.9, 2.15, 0.05, 0xa8adb0, [x, 1.16, zn + 0.03]));
        for (let k = 0; k < 7; k++) g.add(W.box(2.9, 0.035, 0.07, 0x8d9295, [x, 0.22 + k * 0.30, zn + 0.05]));
      }
      g.add(W.box(3.1, 0.34, 0.12, 0xe4d8c2, [x, 2.42, zn + 0.06]));
      for (const mx of [-1.5, 1.5]) g.add(W.box(0.14, 2.5, 0.14, 0xd6cdb8, [x + mx, 1.25, zn + 0.05]));
      if (rd() < 0.6) { const a = W.awning(3.0, awn[(i + 9) % 2]); a.position.set(x, 2.98, zn + 0.60); g.add(a); }
      // a stall or crates on the pavement in front of some shops
      if (rd() < 0.30) { const st = W.stall({ w: 1.9, awn: awn[(i + 10) % 2], goods: 'orange', seed: i + 3 }); st.position.set(x + 0.5, 0.075, zn + 2.1); st.rotation.y = 0.10 * (i % 3); g.add(st); }
      else if (rd() < 0.45) for (let k = 0; k < 3; k++) g.add(W.box(0.5, 0.36, 0.42, 0xa8764a, [x - 0.9 + k * 0.55, 0.075 + 0.18, zn + 1.5 + (k % 2) * 0.35]));
      // balconies on the upper floors, with railings and a/c units
      for (const by of [3.9, 5.4, 6.9]) {
        if (by > hN - 1.2) continue;
        g.add(W.box(3.3, 0.13, 0.80, 0xc4bcac, [x, by, zn + 0.40]));
        g.add(W.box(3.3, 0.06, 0.06, 0x3d4650, [x, by + 0.56, zn + 0.78]));
        for (let k = -3; k <= 3; k++) g.add(W.box(0.032, 0.52, 0.032, 0x3d4650, [x + k * 0.45, by + 0.29, zn + 0.78]));
        if (rd() < 0.35) g.add(W.box(0.62, 0.50, 0.26, 0xd9d5cc, [x + (rd() - 0.5) * 1.6, by + 0.32, zn + 0.60]));
      }
      // cornice band at each floor line so the wall is not one flat field
      for (let k = 1; k <= 2; k++) { const by = 2.9 + k * 1.5; if (by < hN - 0.4) g.add(W.box(3.44, 0.11, 0.13, 0xd8cfba, [x, by, zn + 0.05])); }
    }
    // ---- south terrace (behind most cameras, kept simple but not blank)
    const zs = 11.6 + ((i * 3) % 3) * 0.20;
    g.add(W.building(3.4, 6 + (((i * 3) % 3) + 3) % 3, 3.4, cols[(i + 12) % cols.length], [x, 0, zs + 1.7]));
    if (shops && i % 2 === 0) {
      g.add(W.box(2.9, 2.15, 0.05, 0xa8adb0, [x, 1.16, zs - 0.03]));
      g.add(W.box(3.1, 0.34, 0.12, 0xe4d8c2, [x, 2.42, zs - 0.06]));
      const a2 = W.awning(3.0, awn[(i + 10) % 2]); a2.position.set(x, 2.98, zs - 0.60); a2.rotation.y = Math.PI; g.add(a2);
    }
  }
  for (let i = -4; i <= 4; i++) { if (trees) { const t = W.tree(2.6); t.position.set(i * 6 + 1, 0.075, -5.2); g.add(t); } const l = W.lampPost(4.2); l.position.set(i * 6 + 4, 0.075, 5.2); g.add(l); }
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
