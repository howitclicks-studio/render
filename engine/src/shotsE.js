// shotsE.js — scenes 2..10 of the episode (the hook, scenes 0..1, lives in shotsS/shots4).
// Look reference: the v14 sample (street set with stucco facades, paving, realPerson cast, weightlessPanic).
// Every shot here is code only, no renders have been made from this module yet.
import * as THREE from 'three';
import { lerp, smooth, easeOut, easeIn, easeInOut, range, clamp, V, cam, place, ikArm, shake } from './anim.js';
import * as W from './world.js';
import * as S from './sets.js';
import * as R from './rooms.js';
import { inst } from './propglb.js';
import { person, standP, floatP, rnd, camPath } from './scenes.js';
import { weightlessPanic } from './fable/weightlessPanic.js';

export const DURATION = 99;
export let CAPTIONS = [];
export const FADES = [];
const STG = { shadowSize: 14, sunDir: [-6, 9, 6], sun: 2.6 };
const D = (focus, ap = 0.0010, mb = 0.005) => ({ dof: { focus, aperture: ap, maxblur: mb }, bloom: 0.22 });
const PI = Math.PI;
const wp = (h, n) => h.j[n].getWorldPosition(new THREE.Vector3());

function smoothPose(fn, t, w = 0.05) { const acc = {}; const N = 5; for (let i = 0; i < N; i++) { const p = fn(t + (i / (N - 1) - 0.5) * 2 * w); for (const k in p) { if (!acc[k]) acc[k] = p[k].map(() => 0); p[k].forEach((v, j) => acc[k][j] += v / N); } } return acc; }
function panic(h, t, seed, k = 1) { const p = smoothPose(tt => weightlessPanic(tt, seed), t); const o = {}; for (const key in p) o[key] = p[key].map(v => v * k); h.setPose(o); }
function car(tint = 0xffffff) { const c = inst('car_beige-sedan-car', { w: 1.9 }); c.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.setHex(tint); } }); return c; }
function atmo(radius, color = 0x5fa8ff, power = 2.8, strength = 0.9) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uPower: { value: power }, uStrength: { value: strength } },
    vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vP = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uPower; uniform float uStrength; varying vec3 vN; varying vec3 vP; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vP))), uPower); gl_FragColor = vec4(uColor * f * uStrength, f * uStrength); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), m);
}
function spaceClean(scene) {
  if (scene.userData.sky) scene.userData.sky.visible = false;
  scene.traverse(o => { if (o.isMesh && o.material && (o.material.type === 'ShadowMaterial' || o.material.isShadowMaterial)) o.visible = false; });
}
function water(r = 0.055) { return new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), new THREE.MeshStandardMaterial({ color: 0xcfe8f6, transparent: true, opacity: 0.42, roughness: 0.05, metalness: 0.0 })); }
function dust(n = 14, color = 0xd8d2c4) { const g = new THREE.Group(); const parts = []; for (let i = 0; i < n; i++) { const m = W.ball(0.05 + (i % 3) * 0.02, color, [0, 0, 0], { roughness: 1, transparent: true, opacity: 0.5 }); g.add(m); parts.push(m); } g.userData.parts = parts; return g; }

// ---------------------------------------------------------------- scene 2: second zero, indoors
// the weight goes first: he is standing at his desk, the pen and the glass stay exactly where they are
function shE0({ makeStage }) {
  const scene = makeStage({ ...STG, sunDir: [-3, 7, 5], sun: 2.2 });
  R.study(scene, { w: 7, d: 6, h: 3.2, wall: 0xe8ddc8 });
  const gl = W.glass(); gl.position.set(0.10, 0.78, -1.45); scene.add(gl);
  const pen = W.box(0.012, 0.012, 0.16, 0x22262c, [0.40, 0.785, -1.52]); pen.rotation.y = 0.4; scene.add(pen);
  const paper = W.box(0.30, 0.004, 0.22, 0xf3efe2, [0.26, 0.782, -1.62]); paper.rotation.y = 0.2; scene.add(paper);
  const man = person('hero'); man.root.position.set(0.92, 0.15, -0.92); man.root.rotation.y = 0.42; scene.add(man.root);
  const c = cam(44);
  return { scene, camera: c, update(t) {
    const gone = smooth(range(t, 1.4, 2.6));
    // he is lifted off his heels a couple of centimetres and starts to rotate free of the floor
    man.root.position.set(0.92 + 0.05 * gone, 0.15 + 0.10 * gone + Math.sin(t * 1.3) * 0.012 * gone, -0.92 + 0.10 * gone);
    man.root.rotation.set(-0.06 * gone, 0.42 + 0.10 * gone, 0.05 * gone);
    standP(man, t, { lSh: [0.10 + 0.25 * gone, 0, 0.16 + 0.3 * gone], rSh: [0.10 + 0.25 * gone, 0, -0.16 - 0.3 * gone], lEl: [-0.3 - 0.5 * gone, 0, 0], rEl: [-0.3 - 0.5 * gone, 0, 0], head: [-0.10 * gone, 0.06 * gone, 0] });
    const r = smooth(range(t, 1.7, 2.5)); man.setFace(r * 0.7, 0.5 * r, r * 0.8);
    // the pen and the glass do not move at all — that is the point of the shot
    gl.position.y = 0.78 + Math.sin(t * 0.7) * 0.0008;
    camPath(c, t, 9, [2.10, 1.42, 1.45], [1.75, 1.34, 1.02], [0.15, 1.00, -1.40], [0.18, 1.04, -1.40]);
    return D(2.4);
  } };
}

// ---------------------------------------------------------------- scene 2b: insert, the glass that does not pour
function shE1({ makeStage }) {
  const scene = makeStage({ ...STG, sunDir: [-2, 6, 6], sun: 2.4 });
  R.study(scene, { w: 6, d: 5.4, h: 3.0, wall: 0xe8ddc8 });
  const gl = W.glass(); gl.position.set(0.10, 0.80, -1.50); scene.add(gl);
  const wbody = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.028, 0.062, 28), new THREE.MeshStandardMaterial({ color: 0x8fc7e8, transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.0 }));
  scene.add(wbody);
  const meniscus = new THREE.Mesh(new THREE.CylinderGeometry(0.0315, 0.0315, 0.003, 28), new THREE.MeshStandardMaterial({ color: 0xd8f0ff, transparent: true, opacity: 0.85, roughness: 0.02, metalness: 0.0, emissive: 0x2a5a78, emissiveIntensity: 0.35 }));
  scene.add(meniscus);
  const drop = water(0.030); scene.add(drop);
  const drop2 = water(0.024); scene.add(drop2);
  const pen = W.box(0.012, 0.012, 0.16, 0x22262c, [0.36, 0.79, -1.55]); pen.rotation.y = 0.5; scene.add(pen);
  const c = cam(58);
  return { scene, camera: c, update(t) {
    // the glass is tipped over and the water simply stays where it was, then a bead drifts out
    const tip = smooth(range(t, 0.6, 2.6));
    gl.rotation.z = -0.62 * tip;
    // the water keeps its surface level while the glass tips around it
    wbody.position.set(0.10 - 0.006 * tip, 0.795, -1.50);
    meniscus.position.set(0.10 - 0.006 * tip, 0.826, -1.50);
    wbody.rotation.z = 0; meniscus.rotation.z = 0;
    wbody.visible = tip > 0.02; meniscus.visible = tip > 0.02;
    const lift = smooth(range(t, 2.4, 5.2));
    drop.position.set(0.10 + 0.05 * lift, 0.86 + 0.08 * lift, -1.50 + 0.06 * lift);
    drop.scale.setScalar(1 + 0.15 * Math.sin(t * 2.1));
    drop2.position.set(0.06 - 0.02 * lift, 0.89 + 0.03 * lift, -1.46 + 0.10 * lift);
    camPath(c, t, 6, [0.36, 0.90, -1.14], [0.28, 0.89, -1.22], [0.10, 0.82, -1.50], [0.10, 0.84, -1.50]);
    return D(0.42, 0.0018, 0.008);
  } };
}

// ---------------------------------------------------------------- scene 3: the pole you cannot hold
function shE2({ makeStage }) {
  const scene = makeStage(STG); S.street(scene);
  const post = W.lampPost(4.4); post.position.set(1.1, 0.075, -4.55); scene.add(post);
  const hero = person('hero'); hero.root.position.set(1.15, 0.15, -4.15); hero.root.rotation.y = PI; scene.add(hero.root);
  const man = person('seller'); man.root.position.set(3.6, 0.15, -5.2); man.root.rotation.y = -0.7; scene.add(man.root);
  const cr = car(0x7aa6e8); cr.position.set(-9.0, 0, -1.1); cr.rotation.y = PI / 2; scene.add(cr);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const g = smooth(range(t, 1.2, 3.4));
    // he reaches back for the pole, and the harder he tries the further he drifts away from it
    hero.root.position.set(1.15 + 0.30 * g, 0.15 + 0.55 * g + Math.sin(t * 1.1) * 0.02 * g, -4.15 + 1.35 * g);
    hero.root.rotation.set(-0.18 * g, PI + 0.22 * g, 0.10 * g * Math.sin(t * 0.9));
    standP(hero, t, { chest: [-0.10 * g, 0, 0], neck: [-0.12 * g, 0, 0], head: [-0.15 * g, 0.1 * g, 0],
      lSh: [0.2, 0, 0.16], rSh: [0.2, 0, -0.16], lEl: [-0.35, 0, 0], rEl: [-0.35, 0, 0] });
    hero.setFace(g * 0.85, 0.7 * g, g);
    scene.updateMatrixWorld(true);
    // right hand on the pole until it slips, then both hands grab at nothing
    const grip = 1 - smooth(range(t, 2.2, 3.2));
    const hand = V(1.10 + 0.02 * Math.sin(t * 0.8), 1.55 + 0.10 * g, -4.45 + 0.05 * g);
    const air = V(1.35 + 0.30 * g, 1.55 + 0.55 * g, -3.6 + 1.2 * g);
    ikArm(hero, 'r', hand.clone().lerp(air, 1 - grip), V(1.9, 1.2, -3.6), V(0, 0, 1));
    ikArm(hero, 'l', V(1.55 + 0.28 * g, 1.35 + 0.5 * g, -3.9 + 1.1 * g), V(2.1, 1.1, -3.4), V(0, 0, 1));
    if (g > 0.05) panic(man, t, 3.3, smooth(g * 1.4)); else standP(man, t);
    man.root.position.set(3.6, 0.15 + 0.35 * g, -5.2 + 0.3 * g);
    man.setFace(g, 0.8 * g, g);
    // the car keeps its motion, it does not fly
    cr.position.x = -9.0 + t * 0.80;
    camPath(c, t, 10, [2.85, 1.58, 1.10], [2.30, 1.95, 0.35], [1.10, 1.45, -4.5], [1.30, 1.85, -4.5]);
    return D(3.2);
  } };
}

// ---------------------------------------------------------------- scene 3b: the water that will not pour
function shE3({ makeStage }) {
  const scene = makeStage({ ...STG, sunDir: [-3, 6, 5], sun: 2.2 });
  R.kitchen(scene, { w: 6.0, d: 5.4, h: 3.0, wall: 0xdfe6ea });
  const glass = W.glass(); glass.position.set(0.02, 1.22, -1.02); scene.add(glass);
  const drops = []; for (let i = 0; i < 11; i++) { const d = water(0.026 + (i % 3) * 0.012); scene.add(d); drops.push({ m: d, ph: i * 0.7, sp: 0.35 + (i % 4) * 0.12 }); }
  const man = person('hero'); man.root.position.set(0.0, 0.15, -1.95); man.root.rotation.y = 0.0; scene.add(man.root);
  const c = cam(52);
  return { scene, camera: c, update(t) {
    const g = smooth(range(t, 0.8, 2.4));
    standP(man, t, { neck: [0.16 * g, 0.06 * g, 0], head: [0.10 * g, 0.04 * g, 0], chest: [0.05 * g, 0, 0], lSh: [0.22, 0, 0.20], rSh: [0.22, 0, -0.20], lEl: [-0.55, 0, 0], rEl: [-0.55, 0, 0] });
    man.setFace(g * 0.9, 0.6 * g, g);
    glass.rotation.z = 1.20 * g; glass.rotation.x = 0.20 * g;
    glass.position.y = 1.22 + 0.04 * g;
    drops.forEach(({ m, ph, sp }) => {
      const k = smooth(range(t, 1.6 + ph * 0.10, 3.6 + ph * 0.10));
      m.position.set(0.02 + Math.sin(t * sp + ph) * 0.10, 1.20 + k * 0.16 + Math.sin(t * 0.9 + ph) * 0.02, -0.96 + Math.cos(t * sp * 0.8 + ph) * 0.10 + 0.06 * g);
      m.scale.setScalar(0.7 + 0.5 * k);
    });
    camPath(c, t, 8, [0.30, 1.32, -0.28], [0.16, 1.28, -0.42], [0.0, 1.24, -1.05], [0.0, 1.26, -1.05]);
    return D(0.95, 0.0016, 0.007);
  } };
}

// ---------------------------------------------------------------- scene 4: the ocean planet and its air
function shE4({ makeStage }) {
  const scene = makeStage({ shadowSize: 6, sunDir: [6, 3, 5], sun: 3.4 });
  scene.background = new THREE.Color(0x03060f); spaceClean(scene);
  scene.add(W.stars(2200, 70, 11));
  const e = W.earth(1.35); scene.add(e);
  // the air: a thin shell that only reads at the limb
  scene.add(atmo(1.35 * 1.045, 0x8cc8ff, 3.6, 0.95));
  const sun = new THREE.DirectionalLight(0xfff0dc, 3.0); sun.position.set(5, 2.2, 3.4); scene.add(sun);
  const c = cam(38);
  return { scene, camera: c, update(t) {
    e.userData.body.rotation.y = 0.12 + t * 0.035;
    e.userData.cloud.rotation.y = 0.12 + t * 0.048;
    air.rotation.y = e.userData.body.rotation.y;
    camPath(c, t, 9, [0.35, 0.55, 4.15], [-0.55, 0.30, 3.85], [0, 0, 0], [0, 0.02, 0]);
    return D(3.9, 0.0006, 0.004);
  } };
}

// ---------------------------------------------------------------- scene 5: the ground is moving under you
function shE5({ makeStage }) {
  const scene = makeStage({ shadowSize: 6, sunDir: [5, 3, 5], sun: 3.0 });
  scene.background = new THREE.Color(0x04060e); spaceClean(scene);
  scene.add(W.stars(1600, 70, 7));
  const e = W.earth(1.25); scene.add(e);
  e.add(atmo(1.25 * 1.042, 0x8cc8ff, 3.6, 0.85));
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.8); sun.position.set(4.5, 2.0, 3.6); scene.add(sun);
  // a pin on the surface where he stands, and the arc the surface carries it along
  const pin = new THREE.Group();
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffd166 })); pin.add(dot);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.10, 10), new THREE.MeshBasicMaterial({ color: 0xffd166 })); stem.position.y = 0.05; pin.add(stem);
  pin.position.set(0.62, 0.90, 0.60); scene.add(pin);
  const dots = new THREE.Group();
  for (let i = 0; i < 22; i++) {
    const a = 0.35 + i * 0.045;
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.010, 10, 8), new THREE.MeshBasicMaterial({ color: 0x9fe0ff, transparent: true, opacity: 0.35 + 0.55 * (i / 21) }));
    m.position.set(Math.cos(a) * 1.252, 0, Math.sin(a) * 1.252); dots.add(m);
  }
  scene.add(dots);
  const c = cam(36);
  return { scene, camera: c, update(t) {
    e.userData.body.rotation.y = 0.4 + t * 0.10;
    e.userData.cloud.rotation.y = 0.4 + t * 0.13;
    dots.rotation.y = 0.4 + t * 0.10;
    pin.rotation.y = -t * 0.10;
    camPath(c, t, 10, [-2.45, 1.15, 3.05], [-1.75, 1.00, 3.45], [0, 0.10, 0], [0, 0.05, 0]);
    return D(3.4, 0.0008, 0.005);
  } };
}

// ---------------------------------------------------------------- scene 6: the last seconds, holding on
function shE6({ makeStage }) {
  const scene = makeStage(STG); S.street(scene, { trees: false });
  const post = W.lampPost(4.4); post.position.set(0.40, 0.075, -5.20); scene.add(post);
  const hero = person('hero'); hero.root.position.set(0.40, 1.20, -4.82); hero.root.rotation.y = PI; scene.add(hero.root);
  const cr = car(0xd8d8d8); cr.position.set(2.35, 1.05, -4.55); cr.rotation.set(0.05, PI / 2 + 0.10, 0.10); scene.add(cr);
  W.bounceRig(scene, cr, { intensity: 3.4, distance: 6 });
  const man = person('seller'); man.root.position.set(2.35, 0.66, -3.25); man.root.rotation.y = PI * 0.5; scene.add(man.root);
  const kid = person('kid1'); kid.root.position.set(2.25, 0.30, -2.30); kid.root.rotation.y = -0.10; scene.add(kid.root);
  const c = cam(30);
  return { scene, camera: c, update(t) {
    // the hero has both arms round the pole and his feet off the ground
    hero.root.position.set(0.40 + Math.sin(t * 0.9) * 0.02, 1.20 + Math.sin(t * 0.7) * 0.03, -4.82);
    hero.root.rotation.set(0.10, PI, Math.sin(t * 0.6) * 0.05);
    hero.setPose({ chest: [0.12, 0, 0], neck: [-0.15, 0.1, 0], head: [-0.1, 0.1, 0], lSh: [1.25, 0, 0.42], rSh: [1.25, 0, -0.42], lEl: [-1.5, 0, 0], rEl: [-1.5, 0, 0],
      lHip: [0.25, 0, 0.16], rHip: [0.15, 0, -0.16], lKn: [0.55, 0, 0], rKn: [0.75, 0, 0] });
    hero.setFace(1, 0.9, 1);
    // the man hangs off the car door, the boy reaches up for him and cannot close the gap
    man.root.position.set(2.35 + Math.sin(t * 0.8) * 0.03, 0.66 + Math.sin(t * 0.6) * 0.04, -3.25);
    man.root.rotation.set(0.10, PI * 0.5, 0.10 * Math.sin(t * 0.7));
    man.setPose({ chest: [0.10, 0.06, 0], neck: [-0.20, 0, 0], head: [-0.15, 0.05, 0], lSh: [-0.10, 0, 2.45], rSh: [0.55, 0, -0.30], lEl: [-0.15, 0, 0], rEl: [-0.75, 0, 0], lHip: [0.35, 0, 0.10], rHip: [0.15, 0, -0.10], lKn: [0.85, 0, 0], rKn: [0.55, 0, 0] });
    man.setFace(1, 0.85, 1);
    const reach = smooth(range(t, 0.6, 3.0));
    kid.root.position.set(2.25, 0.30 + 0.14 * reach + Math.sin(t * 1.4) * 0.02, -2.30 - 0.08 * reach);
    kid.root.rotation.set(-0.12, -0.10 + 0.10 * reach, 0.05);
    kid.setPose({ chest: [-0.10, 0.05, 0], neck: [-0.25, 0, 0], head: [-0.20, 0, 0],
      lSh: [1.55 * reach, 0, 0.30], rSh: [1.55 * reach, 0, -0.30], lEl: [-0.35 - 0.2 * reach, 0, 0], rEl: [-0.35 - 0.2 * reach, 0, 0],
      lHip: [0.55, 0, 0.12], rHip: [0.35, 0, -0.12], lKn: [0.95, 0, 0], rKn: [1.15, 0, 0] });
    kid.setFace(1, 1, 1);
    scene.updateMatrixWorld(true);
    const S0 = wp(hero, 'lSh');
    ikArm(hero, 'l', V(0.32, 1.28, -5.16), V(0.80, 1.05, -4.65), V(0, 0, 1));
    ikArm(hero, 'r', V(0.48, 1.06, -5.16), V(0.90, 0.85, -4.75), V(0, 0, 1));
    camPath(c, t, 10, [2.60, 1.62, 2.60], [2.35, 1.55, 2.25], [1.55, 1.60, -4.20], [1.50, 1.52, -4.35]);
    return D(3.0, 0.0012, 0.006);
  } };
}

// ---------------------------------------------------------------- scene 7: gravity comes back
function shE7({ makeStage }) {
  const scene = makeStage(STG); S.street(scene, { trees: false });
  const post = W.lampPost(4.4); post.position.set(1.0, 0.075, -5.0); scene.add(post);
  const hero = person('hero'); hero.root.position.set(1.05, 0.15, -4.6); scene.add(hero.root);
  const cr = car(0x7aa6e8); cr.position.set(-1.6, 2.2, -2.2); cr.rotation.set(0.12, PI / 2, 0.18); scene.add(cr);
  W.bounceRig(scene, cr, { intensity: 3.6, distance: 7 });
  // the things that were floating: a chair, crates, a sign board, a kettle
  const floaters = [];
  const ch = S.chair(0x8a5a36); ch.position.set(3.2, 2.4, -4.2); ch.rotation.set(0.4, 0.6, 0.2); scene.add(ch); floaters.push({ o: ch, y0: 2.4, y1: 0.12, spin: 0.9 });
  for (let i = 0; i < 3; i++) { const bx = W.box(0.5, 0.36, 0.42, 0xa8764a, [2.2 + i * 0.5, 1.6 + i * 0.35, -4.6]); bx.rotation.set(0.3 * i, 0.4 * i, 0.2); scene.add(bx); floaters.push({ o: bx, y0: 1.6 + i * 0.35, y1: 0.12, spin: 0.6 + i * 0.2 }); }
  const sign = W.box(0.9, 0.55, 0.06, 0x2f6fb0, [-0.4, 2.9, -4.0]); scene.add(sign); floaters.push({ o: sign, y0: 2.9, y1: 0.14, spin: 1.3 });
  const man = person('seller'); man.root.position.set(2.7, 0.15, -3.5); man.root.rotation.y = -0.5; scene.add(man.root);
  const d = dust(16); d.position.set(2.4, 0.12, -4.3); d.visible = false; scene.add(d);
  const c = cam(32);
  return { scene, camera: c, update(t) {
    // the moment: everything that was up starts to come down, and it does not come down gently
    const fall = smooth(range(t, 1.0, 3.2));
    floaters.forEach(({ o, y0, y1, spin }, i) => {
      const k = Math.pow(clamp((t - 0.8 - i * 0.08) / 5.0), 1.7);
      o.position.y = lerp(y0, y1, k);
      o.rotation.x = 0.15 + spin * k * 2.4;
      o.rotation.z = 0.2 + spin * k * 1.9;
    });
    if (t > 5.6) { d.visible = true; const k = smooth(range(t, 5.6, 7.0)); d.userData.parts.forEach((m, i) => { const a = i * 0.4; m.position.set(Math.cos(a) * 0.35 * k, 0.06 + 0.25 * k * (1 - k) * 2, -4.3 + Math.sin(a) * 0.35 * k); m.material.opacity = 0.45 * (1 - k); m.scale.setScalar(0.6 + k); }); }
    // he is back on his feet and grabs the pole as it lands
    hero.root.position.set(1.05, 0.15 - 0.02 * (1 - fall), -4.6);
    hero.setPose({ chest: [0.30 * (1 - fall) + 0.05, 0, 0], neck: [-0.1, 0, 0], head: [-0.05, 0, 0],
      lSh: [1.15, 0, 0.35], rSh: [0.55 * (1 - fall), 0, -0.2], lEl: [-1.1, 0, 0], rEl: [-0.9, 0, 0],
      lHip: [0.35 * (1 - fall), 0, 0.12], rHip: [0.15, 0, -0.12], lKn: [0.85 * (1 - fall) + 0.1, 0, 0], rKn: [0.55, 0, 0] });
    hero.setFace(1, 0.9, 1);
    scene.updateMatrixWorld(true);
    ikArm(hero, 'l', V(1.02, 1.75, -4.9), V(1.6, 1.3, -4.4), V(0, 0, 1));
    // the car comes down last and lands hard
    const ck = smooth(range(t, 5.4, 7.6));
    cr.position.y = lerp(2.2, 0.0, ck);
    cr.rotation.z = 0.18 - 0.18 * ck;
    cr.rotation.x = 0.12 - 0.12 * ck;
    panic(man, t, 5.1, 0.55 * (1 - fall));
    man.root.position.set(2.7, 0.15, -3.5 + 0.1 * (1 - fall));
    man.setFace(1, 0.7, 1);
    const hit = smooth(range(t, 5.4, 6.4)) * (1 - smooth(range(t, 6.4, 7.6)));
    const sh2 = shake(t, 1.6 + 3.4 * hit, 3);
    place(c, [lerp(3.4, 2.6, smooth(clamp(t / 9))) + sh2[0] * 2.2, lerp(1.35, 1.30, smooth(clamp(t / 9))) + sh2[1] * 2.2, lerp(1.35, 0.75, smooth(clamp(t / 9)))], [1.55, lerp(1.60, 1.18, smooth(clamp(t / 9))), -4.4]);
    return D(3.2, 0.0012, 0.006);
  } };
}

// ---------------------------------------------------------------- scene 8: after the minute
function shE8({ makeStage }) {
  const scene = makeStage(STG); S.street(scene);
  const cr = car(0xd8d8d8); cr.position.set(-1.2, 0, -2.4); cr.rotation.set(0.02, PI / 2 + 0.35, 0.04); scene.add(cr);
  W.bounceRig(scene, cr, { intensity: 1.6, distance: 5 });
  const cr2 = car(0x9ab0c8); cr2.position.set(2.4, 0, -2.9); cr2.rotation.set(0, PI / 2 - 0.12, 0); scene.add(cr2);
  // debris and things that came down
  const r = rnd(9);
  for (let i = 0; i < 9; i++) { const b = W.box(0.4 + r() * 0.5, 0.12 + r() * 0.3, 0.3 + r() * 0.4, [0xa8764a, 0x9aa0a4, 0xcfc8b8][i % 3], [-3.4 + i * 0.95, 0.12, -4.15 - r() * 0.5]); b.rotation.set(r() * 0.4, r() * 3, r() * 0.3); scene.add(b); }
  const sign = W.box(1.1, 0.7, 0.07, 0x2f6fb0, [1.9, 0.12, -5.05]); sign.rotation.set(-1.45, 0.3, 0.2); scene.add(sign);
  const ch = S.chair(0x8a5a36); ch.position.set(-0.6, 0.1, -5.45); ch.rotation.set(0.5, 0.9, 0.3); scene.add(ch);
  const fallen = W.lampPost(4.2); fallen.position.set(1.1, 0.10, -3.6); fallen.rotation.set(0, 0.35, 1.50); scene.add(fallen);
  const crack = W.tex().cracks.clone(); crack.needsUpdate = true;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), new THREE.MeshStandardMaterial({ map: crack, transparent: true, opacity: 0.85, roughness: 0.4, metalness: 0.1, side: THREE.DoubleSide }));
  pane.position.set(-2.2, 1.55, -7.9); scene.add(pane);
  const cw = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.5), new THREE.MeshStandardMaterial({ map: crack, transparent: true, opacity: 0.75, roughness: 0.2, metalness: 0.2, side: THREE.DoubleSide }));
  cw.position.set(-2.35, 1.02, -2.4); cw.rotation.set(-0.35, PI / 2, 0); scene.add(cw);
  for (let i = 0; i < 7; i++) { const b = W.box(0.22, 0.16, 0.2, 0xa8764a, [-1.9 + i * 0.42, 0.10, -3.9 - (i % 3) * 0.3]); b.rotation.set(0.2 * i, i * 0.7, 0.15 * i); scene.add(b); }
  const stall = W.stall({ w: 1.8, awn: 'stripe2', goods: 'orange', seed: 7 }); stall.position.set(-2.6, 0.10, -4.3); stall.rotation.set(0.25, 0.6, 1.30); scene.add(stall);
  for (let i = 0; i < 10; i++) { const o = i % 2 ? W.orange(0.06) : W.box(0.3, 0.2, 0.25, 0xb08a5c, [0, 0, 0]); o.position.set(-2.0 + r() * 2.6, 0.10 + r() * 0.12, -3.2 - r() * 1.4); scene.add(o); }
  const P = [['hero', 0.2, -6.1, 0.3], ['seller', 2.9, -6.0, -0.4], ['woman1', -1.6, -6.2, 0.5], ['bro', 1.6, -5.0, -1.2]].map(([n, x, z, ry]) => { const p = person(n); p.root.position.set(x, 0.15, z); p.root.rotation.y = ry; scene.add(p.root); return { p, x, z, ry }; });
  const c = cam(40);
  return { scene, camera: c, update(t) {
    const up = smooth(range(t, 0.6, 4.0));
    P.forEach(({ p, x, z, ry }, i) => {
      const k = smooth(range(t, 0.4 + i * 0.5, 2.4 + i * 0.5));
      p.root.position.set(x, 0.15 + 0.10 * (1 - k), z);
      p.root.rotation.set(-0.35 * (1 - k), ry, 0.10 * (1 - k) * Math.sin(i + t));
      const crouch = i === 3 ? 1 : 0;
      standP(p, t + i, { chest: [-0.2 * (1 - k) - 0.55 * crouch, 0, 0], neck: [-0.1 * (1 - k) + 0.30 * crouch, 0, 0], head: [0.10 * crouch, 0, 0],
        lSh: [0.4 * (1 - k) + 0.85 * crouch, 0, 0.2], rSh: [0.4 * (1 - k) + 0.85 * crouch, 0, -0.2], lEl: [-0.5 * (1 - k) - 0.7 * crouch, 0, 0], rEl: [-0.5 * (1 - k) - 0.7 * crouch, 0, 0],
        lHip: [1.15 * crouch, 0, 0.16 * crouch], rHip: [1.15 * crouch, 0, -0.16 * crouch], lKn: [1.55 * crouch, 0, 0], rKn: [1.55 * crouch, 0, 0] });
      if (crouch) p.root.position.set(1.6, -0.18, -5.0);
      p.setFace(0.4 * (1 - up) + 0.1, 0.3, 0.2);
    });
    camPath(c, t, 9, [3.9, 2.35, 3.4], [3.3, 2.15, 2.7], [0.2, 0.75, -4.6], [0.0, 0.70, -4.7]);
    return D(6.5, 0.0009, 0.005);
  } };
}

// ---------------------------------------------------------------- scene 9: the ordinary things
function shE9({ makeStage }) {
  const scene = makeStage({ ...STG, sunDir: [-2, 6, 6], sun: 2.0 });
  R.bedroom(scene, { w: 6.4, d: 5.6, h: 3.1, wall: 0xf0e2c8 });
  const cup = W.cup(); cup.position.set(0.55, 0.49, -1.65); scene.add(cup);
  const ch = S.chair(0x8a5a36); ch.position.set(2.0, 0, -0.9); ch.rotation.y = -0.7; scene.add(ch);
  const man = person('hero'); man.root.position.set(0.05, 0.62, -1.1); man.root.rotation.y = 1.9; scene.add(man.root);
  const c = cam(42);
  return { scene, camera: c, update(t) {
    // he sits on the edge of the bed, one foot pressing down on the floor: the whole idea of the scene
    const down = smooth(range(t, 0.8, 3.2));
    standP(man, t, { chest: [0.10, -0.08, 0], neck: [-0.16, -0.06, 0], head: [-0.10, -0.04, 0],
      lHip: [0.10, 0, 0.10], rHip: [0.06, 0, -0.10], lKn: [0.06, 0, 0], rKn: [0.06, 0, 0],
      lSh: [0.12, 0, 0.16], rSh: [0.15 + 0.35 * down, 0, -0.16], lEl: [-0.35, 0, 0], rEl: [-0.35 - 0.55 * down, 0, 0] });
    man.root.position.set(0.52, 0.15 - 0.01 * down, -1.15);
    man.setFace(0.15, 0.1, 0.05);
    scene.updateMatrixWorld(true);
    // the hand goes to the cup and lifts it a few centimetres — it has weight again
    const grip = smooth(range(t, 2.2, 4.4));
    const cupTarget = V(0.55, 0.52 + 0.12 * grip, -1.62);
    ikArm(man, 'r', cupTarget, V(0.9, 0.5, -1.2), V(0, 0, 1));
    cup.position.set(cupTarget.x, cupTarget.y - 0.02, cupTarget.z);
    cup.rotation.z = 0.05 * grip;
    camPath(c, t, 9, [1.95, 1.20, 1.45], [1.55, 1.12, 1.05], [0.25, 0.78, -1.35], [0.22, 0.74, -1.35]);
    return D(2.0, 0.0012, 0.006);
  } };
}

// ---------------------------------------------------------------- scene 10: the question, from space
function shE10({ makeStage }) {
  const scene = makeStage({ shadowSize: 6, sunDir: [7, 2, 4], sun: 3.2 });
  scene.background = new THREE.Color(0x02040a); spaceClean(scene);
  scene.add(W.stars(2400, 75, 3));
  const e = W.earth(1.3); e.position.set(-0.25, -0.35, 0); scene.add(e);
  const rim = new THREE.DirectionalLight(0xffd9a8, 3.6); rim.position.set(4.2, 0.6, -2.6); scene.add(rim);
  e.add(atmo(1.3 * 1.045, 0x8cc8ff, 3.6, 0.9));
  const c = cam(36);
  return { scene, camera: c, update(t) {
    e.userData.body.rotation.y = 0.9 + t * 0.02;
    e.userData.cloud.rotation.y = 0.9 + t * 0.03;
    camPath(c, t, 10, [0.55, 0.75, 3.30], [0.10, 0.95, 4.75], [-0.25, -0.30, 0], [-0.25, -0.20, 0], easeOut);
    return D(4.4, 0.0006, 0.004);
  } };
}

const ALL = [shE0, shE1, shE2, shE3, shE4, shE5, shE6, shE7, shE8, shE9, shE10];
// provisional boundaries: the narration timing pass replaces these numbers, the shots do not change
const ST = [0, 9, 15, 25, 33, 42, 52, 62, 71, 80, 89];
export const SHOTS = ALL.map((b, i) => ({ start: ST[i], end: i + 1 < ST.length ? ST[i + 1] : DURATION, build: b }));
