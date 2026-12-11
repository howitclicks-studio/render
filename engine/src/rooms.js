// rooms.js — furnished interiors. The brief puts the second half of the film indoors,
// so the rooms have to carry the same weight as the street set: real furniture, texture on every
// surface, and a few lived-in props, not a box with a desk in it.
import * as THREE from 'three';
import * as W from './world.js';
import * as S from './sets.js';

const rr = (seed) => { let r = seed * 9301 + 49297; return () => (r = (r * 9301 + 49297) % 233280) / 233280; };

function frameArt(scene, x, y, z, w, h, colors, rotY = 0) {
  const g = new THREE.Group();
  g.add(W.box(w + 0.06, h + 0.06, 0.04, 0x3a2e24, [0, 0, 0]));
  const art = W.box(w, h, 0.02, colors[0], [0, 0.03, 0.03]);
  g.add(art);
  g.add(W.box(w * 0.55, h * 0.42, 0.012, colors[1], [w * 0.12, h * 0.20, 0.045]));
  g.add(W.box(w * 0.34, h * 0.24, 0.012, colors[2], [-w * 0.22, h * 0.05, 0.045]));
  g.position.set(x, y, z); g.rotation.y = rotY; scene.add(g); return g;
}
function floorLamp(scene, x, z, color = 0xf2d9a8) {
  const g = new THREE.Group();
  g.add(W.cyl(0.02, 1.45, 0x3d4650, [0, 0, 0]));
  g.add(W.cyl(0.16, 0.02, 0x3d4650, [0, 0, 0]));
  const shade = W.cyl(0.20, 0.26, 0xefe3cc, [0, 1.42, 0], { r2: 0.15 });
  g.add(shade);
  const l = new THREE.PointLight(color, 1.6, 5.2, 2); l.position.set(0, 1.36, 0); g.add(l);
  g.position.set(x, 0, z); scene.add(g); return g;
}
function bookcase(scene, x, z, w = 1.1, h = 1.9, rotY = 0) {
  const g = new THREE.Group();
  const body = W.box(w, h, 0.34, 0x8a6a4a, [0, 0, 0]); g.add(body);
  for (let i = 0; i < 4; i++) {
    const y = 0.34 + i * (h - 0.5) / 4;
    g.add(W.box(w - 0.08, 0.03, 0.30, 0x6f5238, [0, y, 0.02]));
    let bx = -w / 2 + 0.10;
    const r = rr(i + Math.round(x * 13));
    while (bx < w / 2 - 0.14) {
      const bw = 0.035 + r() * 0.03, bh = 0.16 + r() * 0.10;
      const cols = [0x8c3b2e, 0x2f5d7c, 0x3f6b46, 0x8a6b2f, 0x54406b, 0xb5472f];
      g.add(W.box(bw, bh, 0.22, cols[Math.floor(r() * cols.length)], [bx, y + 0.02, 0.03]));
      bx += bw + 0.008;
    }
  }
  g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g); return g;
}
function curtains(scene, w, h, d) {
  for (const sx of [-1, 1]) {
    const c = W.box(0.42, h * 0.92, 0.08, 0xd8b7a8, [sx * (w * 0.18 + 0.75), h * 0.46, -d / 2 + 0.12]);
    scene.add(c);
  }
  scene.add(W.cyl(0.02, w * 0.62, 0x8a8a8a, [0, h * 0.94, -d / 2 + 0.12], { r2: 0.02 }));
}

// ---------------------------------------------------------------- bedroom
export function bedroom(scene, { w = 7.2, d = 6.2, h = 3.2, wall = 0xefe0c6 } = {}) {
  const g = S.room(scene, { w, d, h, wall, floorKey: 'wood' });
  const bed = S.bed(0x4a78b8); bed.position.set(-1.55, 0, -1.55); scene.add(bed);
  // pillows and a folded throw, so the bed is not a slab
  scene.add(W.box(0.52, 0.12, 0.34, 0xfbf7ee, [-1.85, 0.50, -2.28]));
  scene.add(W.box(0.52, 0.12, 0.34, 0xfbf7ee, [-1.25, 0.50, -2.28]));
  scene.add(W.box(1.45, 0.06, 0.5, 0xc8a24a, [-1.55, 0.50, -0.35]));
  // nightstand and lamp
  scene.add(W.box(0.5, 0.55, 0.45, 0x8a6a4a, [-0.42, 0, -2.35]));
  const lamp = W.cyl(0.09, 0.26, 0xf3e6cc, [-0.42, 0.55, -2.35], { r2: 0.13 }); scene.add(lamp);
  scene.add(W.cyl(0.02, 0.16, 0x5b4a38, [-0.42, 0.55, -2.35]));
  const l2 = new THREE.PointLight(0xffd9a0, 1.1, 3.6, 2); l2.position.set(-0.42, 0.78, -2.35); scene.add(l2);
  scene.add(W.clock7());
  const clock = scene.children[scene.children.length - 1]; clock.position.set(-0.42, 0.56, -2.30); clock.scale.setScalar(0.7);
  // wardrobe
  const wd = W.box(1.7, 2.15, 0.58, 0x9a7a56, [2.55, 0, -2.62]); scene.add(wd);
  scene.add(W.box(1.72, 0.05, 0.60, 0x6f5238, [2.55, 2.15, -2.62]));
  for (const dx of [-0.42, 0.42]) scene.add(W.box(0.02, 1.9, 0.02, 0x5b4a38, [2.55 + dx, 0.12, -2.32]));
  for (const dx of [-0.12, 0.12]) scene.add(W.box(0.04, 0.18, 0.04, 0xc9b17a, [2.55 + dx, 1.05, -2.30]));
  // rug, art, curtains, lamp
  const rug = S.rug(0x9a5a4a, 2.8, 2.0); rug.position.set(-0.9, 0.012, -0.55); scene.add(rug);
  frameArt(scene, -1.55, 1.95, -d / 2 + 0.05, 0.85, 0.6, [0x2f5d7c, 0xe8dcc0, 0xb5472f]);
  frameArt(scene, 1.05, 1.75, -d / 2 + 0.05, 0.55, 0.42, [0x3f6b46, 0xe8dcc0, 0x8a6b2f]);
  curtains(scene, w, h, d);
  floorLamp(scene, 2.75, 0.35);
  bookcase(scene, -2.95, 0.35, 1.0, 1.7, Math.PI / 2);
  const side = S.table(0.5, 0.42, 0.52, 0xa8764a); side.position.set(0.55, 0, -1.65); scene.add(side);
  return g;
}

// ---------------------------------------------------------------- kitchen
export function kitchen(scene, { w = 6.4, d = 5.6, h = 3.1, wall = 0xe2e8e4 } = {}) {
  const g = S.room(scene, { w, d, h, wall, floorKey: 'tiles' });
  const backZ = -d / 2 + 0.31;
  // run of base cabinets with a worktop
  scene.add(W.box(4.4, 0.86, 0.60, 0x2e4a46, [-0.6, 0, backZ]));
  scene.add(W.box(4.5, 0.06, 0.64, 0x24262b, [-0.6, 0.86, backZ]));
  for (let i = 0; i < 6; i++) scene.add(W.box(0.02, 0.7, 0.01, 0x24403c, [-2.7 + i * 0.74, 0.10, backZ + 0.31]));
  for (let i = 0; i < 6; i++) scene.add(W.box(0.14, 0.02, 0.02, 0xb9a06a, [-2.45 + i * 0.74, 0.62, backZ + 0.32]));
  // tiled splashback and upper cabinets
  const spl = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.62), new THREE.MeshStandardMaterial({ map: W.tex().tiles.clone(), color: 0x9fb6c2, roughness: 0.26 }));
  spl.material.map.repeat.set(6, 1.2); spl.material.map.needsUpdate = true;
  spl.position.set(-0.6, 1.22, backZ + 0.31); scene.add(spl);
  scene.add(W.box(3.4, 0.72, 0.34, 0xd6c9b0, [-1.1, 1.62, backZ]));
  for (let i = 0; i < 2; i++) scene.add(W.box(0.02, 0.66, 0.01, 0xb3a68e, [-2.1 + i * 1.4, 1.65, backZ + 0.18]));
  // sink, hob, kettle
  const sink = S.sink(); sink.position.set(-1.9, 0.92, backZ + 0.02); sink.scale.setScalar(0.9); scene.add(sink);
  scene.add(W.box(0.62, 0.02, 0.52, 0x22262c, [0.55, 0.92, backZ]));
  for (const [dx, dz] of [[-0.15, -0.12], [0.15, -0.12], [-0.15, 0.12], [0.15, 0.12]]) scene.add(W.cyl(0.07, 0.012, 0x3a3f45, [0.55 + dx, 0.94, backZ + dz]));
  const kettle = S.kettle(); kettle.position.set(1.55, 0.92, backZ + 0.04); scene.add(kettle);
  // fridge and a microwave shelf
  scene.add(W.box(0.72, 1.85, 0.66, 0x33383d, [-2.55, 0, backZ]));
  scene.add(W.box(0.02, 1.6, 0.02, 0xb9bcc0, [-2.55, 0.18, backZ + 0.34]));
  scene.add(W.box(0.5, 0.30, 0.36, 0x2f3438, [-1.55, 1.68, backZ + 0.19]));
  // a small table and two chairs, a rug by the sink
  const t = S.table(1.0, 0.7, 0.75, 0xa8764a); t.position.set(0.4, 0, -0.35); scene.add(t);
  const ch1 = S.chair(0x8a5a36); ch1.position.set(-0.2, 0, -0.05); ch1.rotation.y = 0.5; scene.add(ch1);
  const ch2 = S.chair(0x8a5a36); ch2.position.set(1.0, 0, -0.05); ch2.rotation.y = -0.5; scene.add(ch2);
  const rug = S.rug(0x6a7f72, 2.0, 1.4); rug.position.set(-1.4, 0.012, -0.2); scene.add(rug);
  frameArt(scene, -2.0, 1.95, -d / 2 + 0.05, 0.6, 0.45, [0x8a6b2f, 0xe8dcc0, 0x3f6b46]);
  curtains(scene, w, h, d);
  floorLamp(scene, -2.85, 1.2);
  return g;
}

// ---------------------------------------------------------------- study / desk room
export function study(scene, { w = 7.0, d = 6.0, h = 3.2, wall = 0xe8ddc8 } = {}) {
  const g = S.room(scene, { w, d, h, wall, floorKey: 'wood' });
  const desk = S.table(1.75, 0.82, 0.78, 0xa8764a); desk.position.set(-0.35, 0, -1.55); scene.add(desk);
  // papers, books, a mug, a desk lamp
  scene.add(W.box(0.30, 0.004, 0.22, 0xf3efe2, [0.30, 0.78, -1.62]));
  const b1 = W.book(0x3a6ea5); b1.position.set(-0.95, 0.78, -1.58); scene.add(b1);
  const b2 = W.book(0x8c3b2e); b2.position.set(-0.95, 0.81, -1.55); b2.rotation.y = 0.2; scene.add(b2);
  const mug = W.cup(); mug.position.set(-0.58, 0.78, -1.44); scene.add(mug);
  scene.add(W.cyl(0.09, 0.02, 0x3d4650, [-0.95, 0.78, -1.72]));
  scene.add(W.cyl(0.012, 0.34, 0x3d4650, [-0.95, 0.80, -1.72]));
  const shade = W.cyl(0.10, 0.12, 0xf3e6cc, [-0.95, 1.10, -1.72], { r2: 0.06 }); scene.add(shade);
  const dl = new THREE.PointLight(0xffdca8, 1.4, 4.0, 2); dl.position.set(-0.95, 1.06, -1.72); scene.add(dl);
  const ch = S.chair(0x8a5a36); ch.position.set(-0.35, 0, -0.75); ch.rotation.y = Math.PI; scene.add(ch);
  const rug = S.rug(0x8a5a52, 2.6, 1.8); rug.position.set(-0.35, 0.012, -0.95); scene.add(rug);
  bookcase(scene, 2.55, -1.9, 1.2, 1.95, -0.35);
  bookcase(scene, -3.0, -0.6, 1.0, 1.75, Math.PI / 2);
  frameArt(scene, -1.95, 1.95, -d / 2 + 0.05, 0.9, 0.62, [0x2f5d7c, 0xe8dcc0, 0xb5472f]);
  frameArt(scene, -0.95, 1.72, -d / 2 + 0.05, 0.5, 0.4, [0x3f6b46, 0xe8dcc0, 0x8a6b2f]);
  curtains(scene, w, h, d);
  floorLamp(scene, 2.6, 0.9);
  // a plant by the window
  const pot = W.cyl(0.16, 0.28, 0xb5714a, [-2.55, 0, -2.15]); scene.add(pot);
  for (let i = 0; i < 5; i++) scene.add(W.ball(0.11 + (i % 2) * 0.03, 0x3f7a44, [-2.55 + (i - 2) * 0.07, 0.36 + (i % 3) * 0.09, -2.15], { roughness: 0.9 }));
  return g;
}
