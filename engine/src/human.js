import * as THREE from 'three';
import { materials } from './materials.js';
import { buildFaceDetails, buildHair } from './fableFace.js';

// ---------- torso profile (radius by height in spine space) ----------
const KEYS = [
  [-0.16, 0.150], [-0.08, 0.165], [0.0, 0.160], [0.10, 0.148], [0.20, 0.160],
  [0.30, 0.178], [0.40, 0.188], [0.46, 0.180], [0.51, 0.150], [0.55, 0.100], [0.58, 0.055],
];
export function torsoR(y) {
  if (y <= KEYS[0][0]) return KEYS[0][1];
  for (let i = 0; i < KEYS.length - 1; i++) {
    const [y0, r0] = KEYS[i], [y1, r1] = KEYS[i + 1];
    if (y <= y1) {
      const t = (y - y0) / (y1 - y0);
      const s = t * t * (3 - 2 * t);
      return r0 + (r1 - r0) * s;
    }
  }
  return KEYS[KEYS.length - 1][1];
}
export const TORSO_SX = 1.13, TORSO_SZ = 0.66;

// Lathe shell following the torso. offset(y) can be number or function.
export function torsoShell(y0, y1, offset, { ridge = 0, segs = 72, rows = 40, flare = 0 } = {}) {
  const pts = [];
  for (let i = 0; i <= rows; i++) {
    const y = y0 + (y1 - y0) * (i / rows);
    const off = typeof offset === 'function' ? offset(y) : offset;
    const f = flare ? flare * Math.max(0, (y0 + 0.12 - y) / 0.12) ** 2 : 0;
    pts.push(new THREE.Vector2(torsoR(y) + off + f, y));
  }
  const g = new THREE.LatheGeometry(pts, segs, Math.PI, Math.PI * 2);
  g.scale(TORSO_SX, 1, TORSO_SZ);
  if (ridge) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
      if (z > 0) {
        const k = Math.exp(-((x / 0.045) ** 2)) * Math.min(1, z / 0.08);
        const yk = Math.min(1, Math.max(0, (y - y0) / 0.1)) * Math.min(1, Math.max(0, (y1 - y) / 0.08));
        p.setZ(i, z + ridge * k * yk);
      }
    }
  }
  g.computeVertexNormals();
  return g;
}

// thick rim along the edge of a shell at height y
function rim(y, offset, tube, mat) {
  const r = torsoR(y) + offset;
  const g = new THREE.TorusGeometry(r, tube, 8, 72);
  g.rotateX(Math.PI / 2);
  g.scale(TORSO_SX, 1, TORSO_SZ);
  const m = new THREE.Mesh(g, mat);
  m.position.y = y;
  return m;
}

function cap(r, len, mat, seg = 20) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 8, seg), mat);
  m.position.y = -len / 2;
  m.castShadow = m.receiveShadow = true;
  return m;
}
function sph(r, mat, pos = [0, 0, 0], scl = [1, 1, 1], seg = 32) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), mat);
  m.position.set(...pos); m.scale.set(...scl);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function shadowAll(o) { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); }

// ---------- head ----------
function buildHead(M, { helmet = false, hood = false, clean = false, female = false, child = false, scarf = false } = {}) {
  const head = new THREE.Group();
  const jaw = new THREE.Group(); jaw.position.set(0, 0.06, 0.0); head.add(jaw);
  const parts = {};
  if (helmet) {
    const h = sph(0.128, M.steel, [0, 0.1, 0], [0.92, 1.12, 1.02], 48);
    head.add(h);
    // visor slit + face plate
    const plate = new THREE.Mesh(new THREE.SphereGeometry(0.131, 48, 24, -0.9, 1.8, 0.9, 1.3), M.steelDark);
    plate.scale.set(0.92, 1.12, 1.04); plate.position.y = 0.1; head.add(plate);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.03), M.mouth);
    slit.position.set(0, 0.12, 0.128); head.add(slit);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05, 0.26), M.steel);
    crest.position.set(0, 0.235, -0.01); head.add(crest);
    for (let i = 0; i < 7; i++) { // breaths holes
      const d = sph(0.005, M.mouth, [-0.04 + i * 0.013, 0.06, 0.135]); head.add(d);
    }
    shadowAll(head);
    return { head, jaw, setMouth() {} };
  }
  const skull = sph(0.1, M.skin, [0, 0.095, 0], [0.82, 1.1, 1.0], 48); head.add(skull);
  const cheeks = sph(0.08, M.skin, [0, 0.06, 0.022], [0.93, 0.85, 1.0], 40); 
  const chin = sph(0.04, M.skin, [0, -0.035, 0.05], [1.0, 0.8, 0.8], 32); chin.visible=false; jaw.add(chin);
  const jawM = sph(0.082, M.skin, [0, 0.0, -0.002], [0.88, 0.85, 1.0], 40); jaw.add(jawM);
  // nose
  head.add(sph(0.014, M.skin, [0, 0.085, 0.102], [0.8, 1.9, 1.1]));
  head.add(sph(0.015, M.skin, [0, 0.066, 0.107], [1.2, 0.95, 1.05]));
  head.add(sph(0.0075, M.skin, [-0.011, 0.064, 0.098], [1, 0.8, 1]));
  head.add(sph(0.0075, M.skin, [0.011, 0.064, 0.098], [1, 0.8, 1]));
  // eyes
  for (const s of [-1, 1]) {
    head.add(sph(0.0158, M.eyeWhite, [s * 0.035, 0.11, 0.079]));
    if (clean) { head.add(sph(0.0035, M.eyeWhite, [s * 0.035 + 0.004, 0.115, 0.0985], [1, 1, 0.5])); }
    head.add(sph(0.0105, M.iris, [s * 0.035, 0.11, 0.0905], [1, 1, 0.5]));
    { const lash = new THREE.Mesh(new THREE.TorusGeometry(0.0172, 0.0016, 6, 20, Math.PI * 0.95), M.mouth); lash.position.set(s * 0.035, 0.1105, 0.0795); lash.rotation.set(0.1, 0, Math.PI * 0.025); head.add(lash); } head.add(sph(0.0042, M.mouth, [s * 0.035, 0.11, 0.0948], [1, 1, 0.4]));
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.0168, 24, 12, 0, Math.PI * 2, 0, 0.8), M.skin);
    lid.position.set(s * 0.035, 0.11, 0.079); lid.rotation.x = 0.25; head.add(lid);
    parts['lid' + s] = lid;
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0058, 0.034, 4, 8), M.hair);
    brow.scale.z = 0.6; brow.rotation.z = Math.PI / 2 - s * 0.09; brow.position.set(s * 0.036, 0.134, 0.093); head.add(brow);
    parts['brow' + s] = brow;
    head.add(sph(0.024, M.skin, [s * 0.087, 0.098, -0.005], [0.38, 1, 0.7]));
  }
  // hair (cap) + sideburns
  const hairG = new THREE.SphereGeometry(0.106, 48, 24, 0, Math.PI * 2, 0, 1.45);
  const hair = new THREE.Mesh(hairG, M.hair);
  hair.scale.set(0.9, 1.1, 1.02); hair.position.set(0, 0.103, -0.006); hair.rotation.x = -0.42; head.add(hair);
  const quiff = sph(0.07, M.hair, [0.01, 0.19, 0.035], [1.1, 0.55, 0.9]); quiff.rotation.z = -0.2; head.add(quiff);
  for (let i = 0; i < 6; i++) { const f = sph(0.024, M.hair, [-0.055 + i * 0.022, 0.178 - Math.abs(i - 2.5) * 0.004, 0.078], [1.0, 0.55, 0.45], 18); f.rotation.z = (i - 2.5) * -0.14; f.rotation.x = -0.35; head.add(f); }
  head.add(sph(0.11, M.hair, [0, 0.12, -0.04], [0.96, 1.05, 0.95], 36));
  for (const s of [-1, 1]) head.add(sph(0.02, M.hair, [s * 0.083, 0.118, -0.002], [0.32, 1.3, 0.9]));
  // goatee + moustache
  jaw.add(sph(0.02, M.beard, [0, -0.055, 0.088], [1.0, 1.1, 0.45]));
  const mst = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.042, 4, 8), M.beard);
  mst.scale.z = 0.6; mst.rotation.z = Math.PI / 2; mst.position.set(0, 0.043, 0.104); head.add(mst);
  parts.mst = mst;
  // stubble shell on jaw
  const stub = sph(0.071, M.beard, [0, -0.02, 0.022], [1.09, 0.76, 1.01], 32);
  stub.material = M.beard.clone(); stub.material.transparent = true; stub.material.opacity = 0.2;
  jaw.add(stub); stub.visible = false;
  if (clean) { head.children.slice().forEach(c => { if (c.material === M.beard) c.visible = false; }); jaw.children.slice().forEach(c => { if (c.material === M.beard || (c.material && c.material.opacity === 0.2)) c.visible = false; }); mst.visible = false; }
  // mouth
  const mouth = sph(0.02, M.mouth, [0, 0.026, 0.097], [1.1, 0.1, 0.45]); head.add(mouth);
  const lipU = sph(0.02, M.lip, [0, 0.031, 0.099], [1.1, 0.16, 0.42]); head.add(lipU);
  const lipL = sph(0.019, M.lip, [0, 0.019, 0.096], [1.0, 0.2, 0.42]); jaw.add(lipL); lipL.position.y -= 0.036; lipL.scale.set(0.95,0.2,0.4);
  const teeth = sph(0.016, M.teeth, [0, 0.03, 0.093], [1.2, 0.3, 0.4]); head.add(teeth);
  if (hood) {
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.135, 48, 24, 0, Math.PI * 2, 0, 2.0), M.cloth);
    hd.scale.set(0.95, 1.12, 1.08); hd.position.set(0, 0.095, -0.025); hd.rotation.x = -0.75; head.add(hd);
  }
  if (clean) {
    head.children.forEach(c => {
      if (!c.isMesh) return;
      if (c.material === M.hair && !(c.geometry.type === 'CapsuleGeometry')) c.visible = false;
      else if (c.material === M.lip) c.visible = false;
      else if (c.material === M.skin && c.position.z > 0.095 && c.position.y > 0.04 && c.position.y < 0.1 && Math.abs(c.position.x) < 0.02) c.visible = false;
    });
    // ---- toon face (v6): hide old facial parts, build large-eye stylized face ----
    const keepSkin = new Set([skull, cheeks, jawM]);
    head.children.forEach(c => { if (!c.isMesh) return; if (c === skull || c === cheeks) return; if (c.material === M.cloth) return; if (c.material === M.skin && Math.abs(c.position.x) > 0.08) return; c.visible = false; });
    jaw.children.forEach(c => { if (c !== jawM) c.visible = false; });
    const tf = new THREE.Group(); head.add(tf);
    const K = child ? 1.12 : 1.0;
    const ell = (r, mat, p, sc, seg = 28) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), mat); m.position.set(...p); m.scale.set(...sc); return m; };
    for (const sd of [-1, 1]) {
      const ex = sd * 0.038, ey = 0.106, ez = 0.079;
      tf.add(ell(1, M.eyeWhite, [ex, ey, ez], [0.0225 * K, 0.0245 * K, 0.0135 * K], 36));
      tf.add(ell(1, M.iris, [ex + sd * -0.001, ey - 0.002, ez + 0.0118], [0.0148 * K, 0.0155 * K, 0.0045], 32));
      tf.add(ell(1, M.mouth, [ex + sd * -0.001, ey - 0.002, ez + 0.0158], [0.0075 * K, 0.0078 * K, 0.0022], 20));
      tf.add(ell(1, M.eyeWhite, [ex + 0.0055, ey + 0.0065, ez + 0.0172], [0.0036, 0.0036, 0.0015], 12));
      tf.add(ell(1, M.eyeWhite, [ex - 0.0045, ey - 0.0075, ez + 0.0168], [0.0016, 0.0016, 0.001], 10));
      const lidm = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, 0.62), M.skin);
      lidm.scale.set(0.0236 * K, 0.0258 * K, 0.0145 * K); lidm.position.set(ex, ey + 0.0005, ez); lidm.rotation.x = 0.2; tf.add(lidm);
      parts['lid' + sd] = lidm;
      const liner = new THREE.Mesh(new THREE.TorusGeometry(1, 0.075, 6, 36, Math.PI * 0.82), M.mouth);
      liner.scale.set(0.0236 * K, 0.0215 * K, 0.0215 * K); liner.position.set(ex, ey - 0.0085, ez + 0.0128); liner.rotation.z = Math.PI * 0.09; tf.add(liner);
      if (female) { const l2 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.1, 6, 30, Math.PI * 0.5), M.mouth); l2.scale.set(0.0244 * K, 0.0222 * K, 0.0215 * K); l2.position.set(ex, ey - 0.0085, ez + 0.0132); l2.rotation.z = sd < 0 ? Math.PI * 0.42 : Math.PI * 0.08; tf.add(l2); }
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(female ? 0.0042 : 0.0062, 0.026, 6, 12), M.hair);
      brow.scale.z = 0.55; brow.rotation.z = Math.PI / 2 + sd * (female ? 0.14 : 0.10); brow.position.set(ex + sd * 0.001, 0.143 + (female ? 0.002 : 0), 0.087); tf.add(brow);
      parts['brow' + sd] = brow;
      { const bm = M.skin.clone(); bm.color.lerp(new THREE.Color(0xe0707a), 0.22); bm.transparent = true; bm.opacity = 0.55; tf.add(ell(1, bm, [sd * 0.05, 0.057, 0.0765], [0.016, 0.0105, 0.004], 16)); }
    }
    tf.add(ell(1, M.skin, [0, 0.074, 0.0985], [0.0125, 0.0112, 0.0112], 28));
    tf.add(ell(1, M.skin, [0, 0.090, 0.0955], [0.0065, 0.014, 0.006], 20));
    const smile = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.026, 0.0435, 0.086), new THREE.Vector3(-0.014, 0.0345, 0.0925),
      new THREE.Vector3(0, 0.032, 0.0945), new THREE.Vector3(0.014, 0.0345, 0.0925), new THREE.Vector3(0.026, 0.0435, 0.086)]), 24, 0.0026, 8, false), M.mouth);
    tf.add(smile);
    const lipLow = ell(1, M.lip, [0, 0.0205, 0.0905], [0.0125, 0.0058, 0.0058], 20); tf.add(lipLow);
    if (!scarf) { const hr = buildHair(THREE, M.hair, { style: child ? 'kid' : 'manSidePart' }); hr.scale.set(0.93,1.07,1.0); hr.position.y += 0.014; head.add(hr); }
  }
  shadowAll(head);
  function setMouth(v) {
    jaw.rotation.x = v * 0.22;
    mouth.scale.set(1.1 + v * 0.4, 0.1 + v * 1.7, 0.45);
    mouth.position.y = 0.026 - v * 0.012;
    teeth.visible = v > 0.15; teeth.position.y = 0.03 + v * 0.002;
    lipU.position.y = 0.032 + v * 0.004;
    parts.mst.position.y = 0.043 + v * 0.004;
    parts['brow-1'].position.y = parts['brow1'].position.y = 0.136 - v * 0.006;
    parts['brow-1'].rotation.z = Math.PI / 2 + 0.09 - v * 0.15;
    parts['brow1'].rotation.z = Math.PI / 2 - 0.09 + v * 0.15;
    for (const s of [-1, 1]) parts['lid' + s].rotation.x = 0.25 + v * 0.9;
  }
  return { head, jaw, setMouth };
}

// ---- smoother casual-body builders ----
function taper(profile, mat, seg = 40) { // profile: [[y, r], ...] from top (0) downwards (negative y)
  const pts = profile.map(([y, r]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, seg);
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
function limb(len, r0, r1, rmid, mat, midAt = 0.35, rows = 12) {
  const prof = [];
  for (let i = 0; i <= rows; i++) { const u = i / rows; let r = r0 + (r1 - r0) * u; r += (rmid - (r0 + (r1 - r0) * midAt)) * Math.exp(-(((u - midAt) / 0.28) ** 2)); r = Math.max(r, 0.001); prof.push([-len * u, r]); }
  return taper(prof, mat);
}
function handC(M, mat, side) {
  const g = new THREE.Group();
  g.add(sph(0.038, mat, [0, -0.052, 0.002], [1.0, 1.15, 0.62], 28));
  const lens = [0.036, 0.041, 0.039, 0.031];
  for (let i = 0; i < 4; i++) {
    const x = -0.026 + i * 0.0175, L = lens[i];
    const f1 = new THREE.Group(); f1.position.set(x, -0.088, 0.004); f1.rotation.x = -0.45;
    f1.add(sph(0.0112, mat, [0, 0, 0])); const c1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0108, L * 0.6, 4, 10), mat); c1.position.y = -L * 0.35; f1.add(c1);
    const f2 = new THREE.Group(); f2.position.y = -L * 0.7; f2.rotation.x = -0.7; f1.add(f2);
    const c2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0098, L * 0.5, 4, 10), mat); c2.position.y = -L * 0.3; f2.add(c2);
    g.add(f1);
  }
  const th = new THREE.Group(); th.position.set(side * -0.032, -0.05, 0.012); th.rotation.set(0.2, 0, side * 0.9);
  const t1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0125, 0.03, 4, 10), mat); t1.position.y = -0.02; th.add(t1);
  const t2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.02, 4, 10), mat); t2.position.set(0, -0.045, 0.006); t2.rotation.x = -0.4; th.add(t2); g.add(th);
  shadowAll(g); return g;
}
function shoe(M, matShoe, matSole, side) {
  const g = new THREE.Group();
  const body = sph(0.052, matShoe, [0, -0.04, 0.06], [0.98, 0.78, 2.1], 36); g.add(body);
  const toe = sph(0.05, matShoe, [0, -0.052, 0.125], [1.0, 0.7, 1.15], 28); g.add(toe);
  const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.17, 6, 20), matSole); sole.rotation.x = Math.PI / 2; sole.scale.set(1, 1, 0.34); sole.position.set(0, -0.083, 0.07); sole.castShadow = true; g.add(sole);
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), matShoe); tongue.position.set(0, 0.0, 0.05); tongue.rotation.x = -0.5; g.add(tongue);
  shadowAll(g); return g;
}
function fist(M, mat, side) {
  const g = new THREE.Group();
  g.add(sph(0.045, mat, [0, -0.055, 0.005], [0.85, 1.05, 0.62]));
  for (let i = 0; i < 4; i++) g.add(sph(0.014, mat, [-0.027 + i * 0.018, -0.1, 0.022], [1, 1, 1.2]));
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.03, 4, 8), mat);
  th.position.set(side * -0.03, -0.06, 0.03); th.rotation.set(0.6, 0, side * 0.5); g.add(th);
  shadowAll(g);
  return g;
}

// ---------- full character ----------
// outfit: 'vest' | 'chainmail' | 'plate' | 'knight' | 'archer'
export function makeHuman(outfit = 'plate', opts = {}) {
  const M = materials();
  const knight = outfit === 'knight';
  const casual = outfit === 'casual';
  const mk = (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r, bumpMap: M.cloth.bumpMap, bumpScale: 1.2 });
  const shirtMat = casual ? mk(opts.shirt ?? 0xc62828) : null;
  const pantsMat = casual ? mk(opts.pants ?? 0x2b3a55) : null;
  const shoeMat = casual ? mk(opts.shoes ?? 0xf2f2f2, 0.6) : null;
  const limbMat = casual ? shirtMat : knight ? M.steel : (outfit === 'archer' ? M.clothGrey : M.cloth);
  const legMat = casual ? pantsMat : knight ? M.steel : M.cloth;
  const handMat = knight ? M.steelDark : M.skin;
  const thick = knight ? 0.014 : 0;

  const root = new THREE.Group();
  const pelvis = new THREE.Group(); pelvis.position.y = 0.95; root.add(pelvis);
  const spine = new THREE.Group(); pelvis.add(spine);
  const chest = new THREE.Group(); chest.position.y = 0.2; spine.add(chest); // upper spine pivot
  const j = { root, pelvis, spine, chest };

  // body: lower torso on spine, upper torso on chest (both lathe pieces)
  const bodyMat = casual ? shirtMat : knight ? M.steel : (outfit === 'archer' ? M.cloth : M.cloth);
  const lower = new THREE.Mesh(torsoShell(-0.18, 0.2, 0), bodyMat); spine.add(lower);
  const upperG = torsoShell(0.18, 0.58, 0); upperG.translate(0, -0.2, 0);
  const upper = new THREE.Mesh(upperG, bodyMat); chest.add(upper);

  // neck + head
  const neck = new THREE.Group(); neck.position.y = 0.36; chest.add(neck);
  const neckM = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.12, 24), knight ? M.steelDark : M.skin);
  neckM.position.y = 0.04; neck.add(neckM);
  const H = buildHead(M, { helmet: knight, hood: outfit === 'archer', clean: outfit === 'casual', female: !!opts.dress, child: (opts.scale || 1) < 0.75, scarf: !!opts.scarf });
  H.head.position.y = 0.085; neck.add(H.head);
  j.neck = neck; j.head = H.head;

  // arms
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r';
    const sh = new THREE.Group(); sh.position.set(s * 0.19, 0.235, -0.005); chest.add(sh);
    if (casual) {
      sh.add(sph(0.056, limbMat, [0, -0.01, 0], [1, 1.0, 1], 36));
      sh.add(limb(0.33, 0.058, 0.052, 0.052, limbMat, 0.3));
      const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
//      el.add(sph(0.036, limbMat, [0, 0, 0], [1, 1, 1], 28));
      el.add(limb(0.30, 0.052, 0.042, 0.05, limbMat, 0.25));
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.014, 10, 24), limbMat); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.255; el.add(cuff);
      const wr = new THREE.Group(); wr.position.y = -0.27; el.add(wr);
      wr.add(handC(M, handMat, s));
      j[k + 'Sh'] = sh; j[k + 'El'] = el; j[k + 'Wr'] = wr;
    } else {
    sh.add(sph(0.062 + thick, limbMat, [0, -0.01, 0]));
    sh.add(cap(0.052 + thick, 0.24, limbMat));
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
    el.add(sph(0.046 + thick, limbMat));
    el.add(cap(0.043 + thick, 0.21, limbMat));
    const wr = new THREE.Group(); wr.position.y = -0.27; el.add(wr);
    wr.add(fist(M, handMat, s));
    j[k + 'Sh'] = sh; j[k + 'El'] = el; j[k + 'Wr'] = wr;
    }
    // legs
    const hip = new THREE.Group(); hip.position.set(s * 0.095, -0.06, 0); pelvis.add(hip);
    const kn = new THREE.Group(); kn.position.y = -0.44; hip.add(kn);
    const an = new THREE.Group(); an.position.y = -0.45; kn.add(an);
    if (casual) {
      hip.add(limb(0.46, 0.082, 0.060, 0.08, legMat, 0.25));
//      kn.add(sph(0.044, legMat, [0, 0, 0], [1, 1, 1], 28));
      kn.add(limb(0.46, 0.062, 0.043, 0.065, legMat, 0.22));
    } else {
    hip.add(cap(0.078 + thick, 0.34, legMat));
    kn.add(sph(0.06 + thick, legMat));
    kn.add(cap(0.056 + thick, 0.36, legMat));
    }
    const footMat = casual ? shoeMat : knight ? M.steel : (outfit === 'archer' ? M.cloth : M.skin);
    if (casual) { an.add(shoe(M, shoeMat, mk(0xf4f4f4, 0.5), s)); }
    const ank = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.11, 20), footMat); ank.position.y = 0.0; ank.visible = !casual; an.add(ank);
    if (!knight && !casual) { const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 20), legMat); cuff.position.y = 0.045; an.add(cuff); }
    if (!casual) { const foot = sph(0.05, footMat, [0, -0.035, 0.05], [0.95, 0.62, 2.3]); an.add(foot); }
    if (!knight && !casual && outfit !== 'archer') for (let t = 0; t < 5; t++) an.add(sph(0.011 - t * 0.0008, M.skin, [s * (-0.03 + t * 0.014), -0.055, 0.155 - t * 0.008]));
    j[k + 'Hip'] = hip; j[k + 'Kn'] = kn; j[k + 'An'] = an;
  }

  const armor = {};
  // ----- outfits -----
  if (outfit === 'vest') {
    const g = torsoShell(0.02, 0.5, (y) => 0.022 + 0.01 * Math.max(0, (0.1 - y) / 0.1), { ridge: 0.006 });
    g.translate(0, -0.2, 0);
    const v = new THREE.Mesh(g, M.steel); chest.add(v); armor.plate = v;
    const lo = torsoShell(-0.14, 0.2, 0.026); spine.add(new THREE.Mesh(lo, M.steel));
    spine.add(rim(-0.14, 0.026, 0.006, M.leather));
    // buckle straps down the front
    for (let i = 0; i < 4; i++) {
      const y = 0.0 + i * 0.1;
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.016, 0.01), M.leather);
      st.position.set(0.018, y - 0.2 + 0.05, torsoR(y + 0.05) * TORSO_SZ + 0.022);
      if (y + 0.05 <= 0.2) { st.position.y = y + 0.05; spine.add(st); } else chest.add(st);
      const bk = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0035, 6, 16), M.rivet);
      bk.position.copy(st.position); bk.position.x = -0.025; bk.position.z += 0.006; (st.parent).add(bk);
    }
    // center split line
    const split = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.62, 0.006), M.mouth);
    split.position.set(0, 0.12, 0.128); spine.add(split);
    // spiky leather shoulder trim
    for (const s of [1, -1]) for (let i = 0; i < 6; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.055, 4), M.leather);
      const a = i / 5;
      c.position.set(s * (0.08 + a * 0.13), 0.3 - a * 0.04, 0.02 - a * 0.03);
      c.rotation.set(-0.3, 0, -s * (0.2 + a * 0.9)); chest.add(c);
    }
    const vr = rim(0.5, 0.022, 0.008, M.leather); vr.position.y = 0.3; chest.add(vr);
  }
  if (outfit === 'chainmail') {
    const g = torsoShell(-0.26, 0.54, (y) => 0.028 + Math.max(0, (0.0 - y)) * 0.12, {});
    const cm = new THREE.Mesh(g, M.chainmail); spine.add(cm); armor.plate = cm;
    for (const s of [1, -1]) {
      const k = s > 0 ? 'l' : 'r';
      const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.092, 0.24, 40, 1, true), M.chainmail);
      sl.material = M.chainmail; sl.position.y = -0.08; j[k + 'Sh'].add(sl);
      j[k + 'Sh'].add(sph(0.083, M.chainmail, [0, -0.0, 0], [1, 0.9, 1]));
    }
  }
  if (outfit === 'plate' || knight) {
    const g = torsoShell(-0.02, 0.52, (y) => 0.034 + 0.015 * Math.sin(Math.max(0, Math.min(1, (y - 0.02) / 0.45)) * Math.PI), { ridge: 0.022 });
    g.translate(0, -0.2, 0);
    const bp = new THREE.Mesh(g, M.steel); chest.add(bp); armor.plate = bp;
    const r1 = rim(0.52, 0.036, 0.01, M.steel); r1.position.y = 0.32; chest.add(r1);
    // faulds (stepped bands)
    for (let i = 0; i < 3; i++) {
      const y0 = 0.08 - i * 0.075;
      const f = new THREE.Mesh(torsoShell(y0 - 0.085, y0 + 0.02, 0.05 + i * 0.008, { rows: 6 }), M.steel);
      spine.add(f);
      spine.add(rim(y0 - 0.085, 0.05 + i * 0.008, 0.005, M.steelDark));
    }
    // gorget
    const gor = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.12, 0.07, 40, 1, true), M.steel);
    gor.position.y = 0.355; gor.scale.z = 0.85; chest.add(gor);
    // pauldrons (layered caps)
    for (const s of [1, -1]) {
      const k = s > 0 ? 'l' : 'r';
      for (let i = 0; i < 4; i++) {
        const pg = new THREE.SphereGeometry(0.098 + i * 0.005, 40, 10, 0, Math.PI * 2, i * 0.34, 0.5);
        const p = new THREE.Mesh(pg, i % 2 ? M.steelDark : M.steel);
        p.material = p.material.clone(); p.material.side = THREE.DoubleSide;
        p.position.set(s * 0.012, 0.0, 0); p.scale.set(1.08, 0.95, 1.05); p.rotation.z = -s * 0.42;
        j[k + 'Sh'].add(p);
      }
      // rerebrace + vambrace + couter
      const rb = new THREE.Mesh(new THREE.CylinderGeometry(0.063, 0.058, 0.16, 32), M.steel); rb.position.y = -0.17; j[k + 'Sh'].add(rb);
      const vb = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.18, 32), M.steel); vb.position.y = -0.13; j[k + 'El'].add(vb);
      const cp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 12, 0, Math.PI * 2, 0, 1.4), M.steel);
      cp.rotation.x = Math.PI / 2 + 0.6; cp.position.set(0, 0, -0.01); j[k + 'El'].add(cp);
    }
    if (knight) for (const s of [1, -1]) {
      const k = s > 0 ? 'l' : 'r';
      const kc = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 12, 0, Math.PI * 2, 0, 1.3), M.steelDark);
      kc.rotation.x = Math.PI / 2 - 0.4; kc.position.z = 0.02; j[k + 'Kn'].add(kc);
      const gr = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.3, 32), M.steelBright); gr.position.y = -0.2; j[k + 'Kn'].add(gr);
    }
  }
  if (outfit === 'archer') {
    const g = torsoShell(-0.3, 0.5, (y) => 0.025 + Math.max(0, -y) * 0.15);
    spine.add(new THREE.Mesh(g, M.cloth));
    spine.add(rim(0.0, 0.03, 0.02, M.leather));
    for (const s of [1, -1]) { const k = s > 0 ? 'l' : 'r'; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.047, 0.14, 24), M.leather); b.position.y = -0.17; j[k + 'El'].add(b); }
  }
  if (casual) {
    // collar ring + optional hood behind the head
    const col = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 12, 32), shirtMat);
    col.rotation.x = Math.PI / 2; col.position.set(0, 0.35, -0.005); chest.add(col);
    if (opts.hood) {
      const hg = new THREE.SphereGeometry(0.15, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.62);
      const hd = new THREE.Mesh(hg, shirtMat); hd.rotation.x = Math.PI * 0.62; hd.position.set(0, 0.36, -0.11); hd.scale.set(0.95, 0.55, 0.55); chest.add(hd);
    }
    if (!opts.dress) {
      const hem = new THREE.Mesh(new THREE.TorusGeometry(0.0, 0.0, 4, 4), shirtMat); // placeholder
      const hemB = new THREE.Mesh(new THREE.TorusGeometry(torsoR(-0.17) * 1.0 + 0.012, 0.022, 10, 48), shirtMat); hemB.rotation.x = Math.PI / 2; hemB.scale.set(TORSO_SX, TORSO_SZ, 1); hemB.position.y = -0.17; spine.add(hemB);
      const pk = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.04), shirtMat); pk.geometry.translate(0, 0, 0); pk.position.set(0, 0.03, torsoR(0.03) * TORSO_SZ + 0.018); pk.rotation.x = -0.1; spine.add(pk);
      for (const sx of [-1, 1]) { const dc = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.18, 6), M.eyeWhite); dc.position.set(sx * 0.035, 0.2, torsoR(0.2) * TORSO_SZ + 0.014); chest.add(dc); }
    }
    if (opts.dress) {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.36, 0.75, 40, 1, true), shirtMat);
      d.material = shirtMat.clone(); d.material.side = THREE.DoubleSide; d.position.y = -0.15; pelvis.add(d);
    }
    if (opts.scarf) {
      const sm = mk(opts.scarf); sm.side = THREE.DoubleSide;
      // head-hugging cap, open oval at the front
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.118, 56, 36, Math.PI / 2 + 0.62, Math.PI * 2 - 1.24, 0, Math.PI * 0.80), sm);
      cap.scale.set(0.92, 1.12, 1.04); cap.position.set(0, 0.095, -0.012); H.head.add(cap);
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.105, 0.11, 36, 1, true), sm);
      wrap.position.set(0, -0.025, -0.012); wrap.scale.set(1, 1, 0.95); H.head.add(wrap);
      const cape = new THREE.Mesh(new THREE.SphereGeometry(0.17, 40, 20, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.2), sm);
      cape.visible = false;
      H.head.children.forEach(c => { if (c.material === M.hair) c.visible = false; });
    }
    if (opts.scale) root.scale.setScalar(opts.scale);
  }
  shadowAll(root);

  const human = {
    root, j, armor, setMouth: H.setMouth,
    // pose: { joint: [x,y,z] }, all others reset to rest
    setPose(p = {}) {
      for (const k of ['pelvis', 'spine', 'chest', 'neck', 'head', 'lSh', 'lEl', 'lWr', 'rSh', 'rEl', 'rWr', 'lHip', 'lKn', 'lAn', 'rHip', 'rKn', 'rAn']) {
        const v = p[k] || [0, 0, 0];
        j[k].rotation.set(v[0], v[1], v[2], 'YXZ');
      }
      j.pelvis.position.y = 0.95 + (p.drop || 0);
    },
  };
  human.setPose({});
  H.setMouth(0);
  return human;
}

// blend two pose objects
export function lerpPose(a, b, t) {
  const o = {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if (k === 'drop') { o.drop = (a.drop || 0) + ((b.drop || 0) - (a.drop || 0)) * t; continue; }
    const va = a[k] || [0, 0, 0], vb = b[k] || [0, 0, 0];
    o[k] = [0, 1, 2].map(i => va[i] + (vb[i] - va[i]) * t);
  }
  return o;
}

// standalone armor pieces for the stands in the last shot
export function standArmor(kind) {
  const M = materials();
  const g = new THREE.Group();
  let target;
  if (kind === 'plate') {
    const bp = new THREE.Mesh(torsoShell(-0.02, 0.52, (y) => 0.034 + 0.015 * Math.sin(Math.max(0, Math.min(1, (y - 0.02) / 0.45)) * Math.PI), { ridge: 0.022 }), M.steel);
    bp.material = M.steel.clone(); bp.material.side = THREE.DoubleSide;
    g.add(bp); target = bp;
    const r1 = rim(0.52, 0.036, 0.01, M.steel); g.add(r1);
    const r0 = rim(-0.02, 0.034, 0.012, M.steelDark); g.add(r0);
    for (let i = 0; i < 2; i++) {
      const y0 = -0.02 - i * 0.07;
      const f = new THREE.Mesh(torsoShell(y0 - 0.08, y0 + 0.01, 0.05 + i * 0.008, { rows: 6 }), M.steel);
      f.material = M.steel.clone(); f.material.side = THREE.DoubleSide; g.add(f);
      g.add(rim(y0 - 0.08, 0.05 + i * 0.008, 0.006, M.leather));
    }
    for (const s of [1, -1]) {
      const sh = new THREE.Group(); sh.position.set(s * 0.215, 0.46, 0); g.add(sh);
      for (let i = 0; i < 4; i++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.1 + i * 0.005, 40, 10, 0, Math.PI * 2, i * 0.34, 0.5), i % 2 ? M.steelDark : M.steel);
        p.material = p.material.clone(); p.material.side = THREE.DoubleSide;
        p.position.set(s * 0.012, 0, 0); p.scale.set(1.08, 0.95, 1.05); p.rotation.z = -s * 0.42; sh.add(p);
      }
    }
    // rivets
    for (let i = 0; i < 10; i++) {
      const a = (i / 9 - 0.5) * 2.0;
      const r = sph(0.007, M.steelDark, [Math.sin(a) * torsoR(0.5) * TORSO_SX * 1.12, 0.5, Math.cos(a) * torsoR(0.5) * TORSO_SZ * 1.25]);
      g.add(r);
    }
  } else {
    const cm = new THREE.Mesh(torsoShell(-0.26, 0.54, (y) => 0.028 + Math.max(0, (0.0 - y)) * 0.12), M.chainmail);
    cm.material = M.chainmail.clone(); cm.material.side = THREE.DoubleSide;
    g.add(cm); target = cm;
    for (const s of [1, -1]) {
      const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.24, 40, 1, true), cm.material);
      sl.position.set(s * 0.25, 0.36, 0); sl.rotation.z = s * 0.35; g.add(sl);
      g.add(sph(0.085, cm.material, [s * 0.215, 0.46, 0], [1, 0.9, 1]));
    }
  }
  shadowAll(g);
  return { group: g, target };
}
