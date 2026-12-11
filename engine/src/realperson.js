import * as THREE from 'three';
import { makeHuman } from './human.js';
import { CH, spawn } from './realchar.js';
const Q = THREE.Quaternion, V3 = THREE.Vector3;
const MAP = { Hips: 'pelvis', Spine02: 'spine', Spine01: 'chest', neck: 'neck', Head: 'head',
  LeftArm: 'lSh', LeftForeArm: 'lEl', LeftHand: 'lWr', LeftUpLeg: 'lHip', LeftLeg: 'lKn', LeftFoot: 'lAn',
  RightArm: 'rSh', RightForeArm: 'rEl', RightHand: 'rWr', RightUpLeg: 'rHip', RightLeg: 'rKn', RightFoot: 'rAn' };
const DOWNISH = { LeftArm: [0.10, -1, 0], LeftForeArm: [0.06, -1, 0.0], RightArm: [-0.10, -1, 0], RightForeArm: [-0.06, -1, 0.0], LeftUpLeg: [0.03, -1, 0], LeftLeg: [0.0, -1, 0], RightUpLeg: [-0.03, -1, 0], RightLeg: [0.0, -1, 0] };
const CHILD = { LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', RightArm: 'RightForeArm', RightForeArm: 'RightHand', LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot' };

// proxy puppet (existing pose/IK code) drives a realistic GLB character
export function realPerson(glbName, opts = {}) {
  const h = makeHuman('casual', {});
  h.root.traverse(c => { if (c.isMesh) c.visible = false; });
  h.setPose({}); h.root.updateMatrixWorld(true);
  const model = spawn(CH[glbName], opts); h.root.add(model);
  const bones = {}; model.traverse(o => { if (o.isBone) bones[o.name] = o; });
  h.bones = bones;
  model.updateMatrixWorld(true);
  const hipsY = bones.Hips.getWorldPosition(new V3()).y;
  const ms = 0.95 / hipsY; model.scale.setScalar(ms); model.updateMatrixWorld(true);
  const rootQInv = () => h.root.getWorldQuaternion(new Q()).invert();
  const rel = o => rootQInv().multiply(o.getWorldQuaternion(new Q()));
  const pj = h.j, restP = {};
  for (const k of Object.values(MAP)) restP[k] = rel(pj[k]);
  // swap sides if the model's left is on the other side
  const lx = bones.LeftArm.getWorldPosition(new V3()).x, plx = pj.lSh.getWorldPosition(new V3()).x;
  const swap = Math.sign(lx) !== Math.sign(plx);
  const map = {}; for (const [b, k] of Object.entries(MAP)) map[b] = swap ? k.replace(/^l/, 'R').replace(/^r/, 'l').replace(/^R/, 'r') : k;
  const order = []; (function walk(o) { if (o.isBone) order.push(o); o.children.forEach(walk); })(bones.Hips);
  const rest = {};
  for (const b of order) {
    const wq = rel(b), corr = new Q();
    const t = DOWNISH[b.name];
    if (t && CHILD[b.name] && bones[CHILD[b.name]]) {
      const a = b.getWorldPosition(new V3()), c = bones[CHILD[b.name]].getWorldPosition(new V3());
      const dir = c.sub(a).normalize(); corr.setFromUnitVectors(dir, new V3(...t).normalize());
    }
    rest[b.name] = { rel: wq, corr, local: b.quaternion.clone() };
  }
  // hand follows forearm correction
  rest.LeftHand.corr.copy(rest.LeftForeArm.corr); rest.RightHand.corr.copy(rest.RightForeArm.corr);
  const baseUp = h.root.updateMatrixWorld.bind(h.root);
  let busy = false;
  function retarget() {
    if (busy) return; busy = true;
    const rq = rootQInv(); const cur = {};
    for (const b of order) {
      const key = map[b.name]; let R;
      const par = b.parent && b.parent.isBone ? cur[b.parent.name] : rel(b.parent);
      if (key) {
        const dq = rq.clone().multiply(pj[key].getWorldQuaternion(new Q())).multiply(restP[key].clone().invert());
        R = dq.multiply(rest[b.name].corr).multiply(rest[b.name].rel);
      } else R = par.clone().multiply(rest[b.name].local);
      b.quaternion.copy(par.clone().invert().multiply(R)); cur[b.name] = R;
    }
    // hips position follows the proxy pelvis
    const p = pj.pelvis.getWorldPosition(new V3()); const hp = bones.Hips.parent;
    hp.updateMatrixWorld(); bones.Hips.position.copy(hp.worldToLocal(p));
    busy = false;
  }
  if (opts.scarf != null) {
    const hb = bones.Head, he = bones.head_end;
    const hp = hb.getWorldPosition(new V3()), ep = he.getWorldPosition(new V3());
    const hs = (ep.y - hp.y) / 0.236 * 0.76, w = new THREE.Object3D();
    w.quaternion.copy(rest.Head.rel).invert(); w.scale.setScalar(1 / hb.getWorldScale(new V3()).x); hb.add(w);
    const cm = new THREE.MeshStandardMaterial({ color: opts.scarf, roughness: 0.92, side: THREE.DoubleSide });
    const cx = (hp.x + ep.x) / 2 - hp.x, cy = (ep.y - hp.y) * 0.46, cz = (hp.z + ep.z) / 2 - hp.z - 0.02;
    // rounded cap that follows the skull with clearance for the hair volume, then falls into the drape
    const dome = [[0.297, 0.008], [0.271, 0.088], [0.232, 0.122], [0.179, 0.142], [0.100, 0.154], [0.034, 0.160]];
    const prof = [...dome, [-0.032, 0.168], [-0.111, 0.184], [-0.190, 0.198], [-0.262, 0.206]].map(([y, r]) => new THREE.Vector2(r * hs, (y - 0.1) * hs));
    const sm = cm.clone();
    sm.customProgramCacheKey = () => 'hj'; sm.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;\nfloat hjRim = 1.0;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        { float yy = (vP.y - ${(-0.082 * hs).toFixed(4)}) / ${(0.104 * hs).toFixed(4)};
          float rx = ${(0.110 * hs).toFixed(4)} - ${(0.018 * hs).toFixed(4)} * clamp((yy + 1.0) * 0.5, 0.0, 1.0);
          float fx = vP.x / rx;
          if (vP.z > 0.0) { float dd = max(abs(fx), abs(yy)); hjRim = mix(0.80, 1.0, clamp((dd - 1.0) / 0.30, 0.0, 1.0));
            float ey = yy > 0.0 ? 1.5 : 2.6;
            if (pow(abs(fx), 2.0) + pow(abs(yy), ey) < 1.0) discard; } }`).replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= hjRim;
        { float hjA = atan(vP.x, vP.z);
          float hjF = 0.5 + 0.5 * sin(hjA * 7.0 + vP.y * 24.0 / ${(hs).toFixed(4)});
          diffuseColor.rgb *= mix(0.84, 1.10, hjF);
          float hjY = clamp((vP.y + 0.22) / 0.40, 0.0, 1.0);
          diffuseColor.rgb *= mix(0.80, 1.02, hjY); }`);
    };
    const lg = new THREE.LatheGeometry(prof, 96); { const P = lg.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); const an = Math.atan2(x, z); const fs = 1 - 0.65 * Math.max(0, Math.min(1, (-y / hs - 0.12) / 0.10)); const f = 1 + (0.045 * Math.sin(an * 7 + y * 9 / hs) * (y < -0.1 * hs ? 1 : 0.4) + 0.028 * Math.sin(an * 13 - y * 5 / hs)) * fs;
      // the drape is lifted and drawn in at the front so it wraps the neck under the chin, while the sides and back fall to the shoulders
      const t = Math.max(0, Math.min(1, (-y / hs - 0.05) / 0.22)), fr = Math.max(0, Math.min(1, z / (0.09 * hs))), k = t * fr;
      const drop = Math.max(0, Math.min(1, (-y / hs - 0.12) / 0.18)) * Math.max(0, Math.sin(an)) * 0.030 * hs;
      P.setXYZ(i, x * f * (1 - 0.20 * k), y + 0.022 * hs * k - drop, z * f * (1 - 0.20 * k)); } lg.computeVertexNormals(); }
    const m = new THREE.Mesh(lg, sm); m.position.set(cx, cy, cz); m.castShadow = true; w.add(m);
  }
  // child proportions: a scaled adult is still an adult, so the head goes up and the limbs come down
  if (opts.child) {
    const k = opts.child === true ? {} : opts.child;
    const headG = k.head ?? 1.34, legK = k.legs ?? 0.78, armK = k.arms ?? 0.86, torsoK = k.torso ?? 0.95;
    const bs = bones;
    if (bs.Head) bs.Head.scale.setScalar(headG);
    if (bs.Spine02) bs.Spine02.scale.set(1, torsoK, 1);
    for (const n of ['LeftUpLeg', 'RightUpLeg']) if (bs[n]) bs[n].scale.set(1, legK, 1);
    for (const n of ['LeftArm', 'RightArm']) if (bs[n]) bs[n].scale.set(1, armK, 1);
    // normalise the finished child to a real height, so proportions and size are set in one place
    model.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(model);
    const cur = bb.max.y - bb.min.y, want = k.height ?? 1.15;
    if (cur > 0.05 && want > 0) model.scale.multiplyScalar(want / cur);
    h.height = want;
  }
  h.root.updateMatrixWorld = function (f) { baseUp(f); retarget(); model.updateMatrixWorld(true); };
  h.model = model; h.bones = bones; h.face = model.userData.face; h.setFace = (b = 0, m = 0, e = 0) => h.face.uF.value.set(b, m, e, 0);
  return h;
}

export const CAST2 = {
  hero: ['hero', { hue: { from: [0.17, 0.5], to: 0.0, s: 0.85, v: 1.5 }, skin: [0.88, 0.70, 0.55] }, 1.03],
  mom: ['woman', { scarf: 0x8a5aa8, skin: [0.90, 0.74, 0.60] }, 0.96],
  momHome: ['woman', { skin: [0.90, 0.74, 0.60] }, 0.96],
  bro: ['girl', { skin: [0.88, 0.70, 0.55], child: { height: 1.26 } }, 1],
  seller: ['man', { skin: [0.90, 0.74, 0.60] }, 1.02],
  kid1: ['hero', { hue: { from: [0.17, 0.5], to: 0.12, s: 0.85, v: 1.8 }, skin: [0.86, 0.66, 0.50], child: { height: 1.12 } }, 1],
  kid2: ['girl', { hue: { from: [0.17, 0.5], to: 0.55, s: 0.7, v: 1.5 }, skin: [0.86, 0.66, 0.50], child: { height: 1.05 } }, 1],
  woman1: ['woman', { scarf: 0xb0a086, skin: [0.96, 0.86, 0.76] }, 0.97],
  boy: ['hero', { hue: { from: [0.17, 0.5], to: 0.07, s: 0.85, v: 1.6 }, skin: [0.90, 0.72, 0.56], child: { height: 1.20 } }, 1],
  friend: ['hiker', { hue: { from: [0.95, 1.01], to: 0.6 }, skin: [0.78, 0.66, 0.56] }, 1.0],
};
export function person2(name) { const [g, o, sc] = CAST2[name]; const h = realPerson(g, o); h.root.scale.setScalar(sc); h.root.userData.name = name; return h; }
