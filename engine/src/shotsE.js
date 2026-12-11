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
const Q = THREE.Quaternion, FLAT = new Q().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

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

// ---------------------------------------------------------------- ground contract
// Every shot declares where the floor is for the things that are supposed to be standing on it.
// The model's root origin sits at the contact point (feet, wheel contact, post base), so a root
// that is not on its floor is a build bug, and it fails the render instead of shipping a frame.
const G = { road: 0.0, pave: 0.15, floor: 0.0 };
function assertGround(shot, list) {
  for (const [o, y, label] of list) {
    const d = Math.abs(o.position.y - y);
    if (d > 0.02) throw new Error('[ground] ' + shot + ': ' + label + ' is at y=' + o.position.y.toFixed(3) + ', expected ' + y.toFixed(3));
  }
}
// The skinned mesh has to follow the rig: if a hand drifts off its joint the sleeve tears open.
function assertSkin(shot, p) {
  const b = p.bones; if (!b) return;
  const out = (window.__skin = window.__skin || []);
  for (const [name, key] of [['LeftHand', 'lWr'], ['RightHand', 'rWr'], ['LeftFoot', 'lAn'], ['RightFoot', 'rAn']]) {
    if (!b[name] || !p.j[key]) continue;
    const d = b[name].getWorldPosition(new THREE.Vector3()).distanceTo(p.j[key].getWorldPosition(new THREE.Vector3()));
    out.push({ shot, name, d: +d.toFixed(3) });
    console.log('[skin] ' + shot + ' ' + name + ' ' + d.toFixed(3) + ' m');
    if (!isFinite(d) || d > 0.40) throw new Error('[skin] ' + shot + ': the ' + name + ' mesh sits ' + d.toFixed(3) + ' m from its rig joint');
  }
}
// Two things that must not touch (the boy's hand and the hanging man's shoe) have to read as close.
function assertGap(shot, a, b, lo, hi, label) {
  const d = a.distanceTo(b);
  if (!isFinite(d) || d < lo || d > hi) throw new Error('[gap] ' + shot + ': ' + label + ' is ' + d.toFixed(3) + ' m, expected ' + lo + '-' + hi);
}
// Anything whose face matters has to be inside the frame. Project the head and fail the run if it is not.
function assertInFrame(shot, camera, obj, margin = 0.94) {
  camera.updateMatrixWorld(true);
  const v = (obj && obj.isVector3) ? obj.clone() : obj.getWorldPosition(new THREE.Vector3());
  const p = v.project(camera);
  // every projected point is logged so framing can be tuned from the build log, not by guessing
  console.log('[frame] ' + shot + ' ndc ' + p.x.toFixed(2) + ',' + p.y.toFixed(2));
  if (!isFinite(p.x) || Math.abs(p.x) > margin || Math.abs(p.y) > margin || p.z > 1) {
    throw new Error('[frame] ' + shot + ': point outside the frame at ndc ' + p.x.toFixed(2) + ',' + p.y.toFixed(2));
  }
}
// a plain drinking glass: thin tapered wall, water two thirds full with a flat top face
// cheap glass: no transmission passes at all, the read comes from tint, edges and a real foot
function glassCheap({ rTop = 0.042, rBot = 0.035, h = 0.115, fill = 0.66 } = {}) {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.13, roughness: 0.04, metalness: 0.0, envMapIntensity: 2.6, side: THREE.DoubleSide, depthWrite: false });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 56, 1, true), glassMat); g.add(wall);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(rTop - 0.001, 0.0024, 8, 56), glassMat); rim.rotation.x = Math.PI / 2; rim.position.y = h / 2; g.add(rim);
  const footMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.36, roughness: 0.03, metalness: 0.0, envMapIntensity: 2.6, side: THREE.DoubleSide, depthWrite: false });
  const footDisc = new THREE.Mesh(new THREE.CircleGeometry(rBot, 64), footMat); footDisc.rotation.x = -Math.PI / 2; footDisc.position.y = -h / 2 + 0.009; g.add(footDisc);
  const footDisc2 = new THREE.Mesh(new THREE.CircleGeometry(rBot, 64), footMat); footDisc2.rotation.x = Math.PI / 2; footDisc2.position.y = -h / 2; g.add(footDisc2);
  const footRing = new THREE.Mesh(new THREE.TorusGeometry(rBot - 0.0015, 0.0028, 8, 56), footMat); footRing.rotation.x = Math.PI / 2; footRing.position.y = -h / 2 + 0.002; g.add(footRing);
  const wh = h * fill, rw = rBot - 0.0006;
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x9ccbe4, transparent: true, opacity: 0.62, roughness: 0.12, metalness: 0.0, envMapIntensity: 1.4 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(rw, rw * 0.97, wh, 40), waterMat);
  body.position.y = -h / 2 + wh / 2 + 0.009; g.add(body);
  const top = new THREE.Mesh(new THREE.CircleGeometry(rw, 40), new THREE.MeshStandardMaterial({ color: 0xdff1fb, transparent: true, opacity: 0.55, roughness: 0.10, metalness: 0.0, envMapIntensity: 1.8 }));
  top.rotation.x = -Math.PI / 2; top.position.y = -h / 2 + wh + 0.009; g.add(top);
  g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  g.userData.water = { body, top };
  return g;
}
function glassWithWater({ rTop = 0.042, rBot = 0.035, h = 0.115, fill = 0.66 } = {}) {
  const g = new THREE.Group();
  const wallT = 0.0018;
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 1.0, transmission: 1.0, thickness: 0.0035, ior: 1.5, roughness: 0.02, metalness: 0.0, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2.2 });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 72, 1, true), glassMat);
  g.add(wall);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(rTop - wallT * 0.5, wallT * 0.85, 8, 72), glassMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = h / 2; g.add(rim);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(rBot, rBot, 0.008, 72), glassMat);
  base.position.y = -h / 2 + 0.004; g.add(base);
  const wh = h * fill, rw = rBot - wallT * 1.4;
  const waterMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, transmission: 0.9, thickness: 0.07, ior: 1.333, roughness: 0.0, metalness: 0.0, attenuationColor: new THREE.Color(0x9fd2ea), attenuationDistance: 0.045 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(rw, rw * 0.97, wh, 48), waterMat);
  body.position.y = -h / 2 + wh / 2 + 0.007;
  g.add(body);
  const top = new THREE.Mesh(new THREE.CircleGeometry(rw, 48), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, transmission: 0.8, thickness: 0.01, ior: 1.333, roughness: 0.005, metalness: 0.0, side: THREE.DoubleSide }));
  top.rotation.x = -Math.PI / 2; top.position.y = -h / 2 + wh + 0.007;
  g.add(top);
  top.visible = false;
  const men = new THREE.Mesh(new THREE.TorusGeometry(rw, 0.0011, 8, 64),
    new THREE.MeshPhysicalMaterial({ color: 0xdff0f8, roughness: 0.02, metalness: 0.0, transmission: 0.9, thickness: 0.002, ior: 1.33 }));
  men.rotation.x = Math.PI / 2; men.position.y = -h / 2 + wh + 0.007; g.add(men);
  g.userData.water = { body, top };
  return g;
}
function spaceClean(scene) {
  if (scene.userData.sky) scene.userData.sky.visible = false;
  scene.traverse(o => { if (o.isMesh && o.material && (o.material.type === 'ShadowMaterial' || o.material.isShadowMaterial)) o.visible = false; });
}
let RENDERER = null;
export function setRenderer(r) { RENDERER = r; }
const LENS_VERT = `uniform float uTime; varying vec3 vN; varying vec3 vP;
float wob(vec3 p){
  return sin(p.y * 13.0 + uTime * 1.7) * 0.075
       + sin(p.x * 10.0 - uTime * 1.25) * 0.060
       + sin(p.z * 15.0 + uTime * 2.1) * 0.045
       + sin((p.x + p.y + p.z) * 8.0 - uTime * 0.9) * 0.040;
}
void main(){
  vec3 p = position;
  p.y *= 1.20;                                   // a teardrop, not a marble
  p.y -= 0.18 * smoothstep(0.0, -1.0, p.y) * 0.6; // weight the mass downward
  p *= 1.0 + wob(position);
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vP = wp.xyz; vN = normalize(mat3(modelMatrix) * normalize(p));
  gl_Position = projectionMatrix * viewMatrix * wp; }`;
const LENS_FRAG = `uniform samplerCube envMap; varying vec3 vN; varying vec3 vP;
void main(){
  vec3 I = normalize(vP - cameraPosition);
  vec3 n = normalize(vN);
  vec3 r1 = refract(I, n, 1.0/1.333);
  vec3 r2 = refract(r1, -n, 1.333);
  if (dot(r2, r2) < 0.001) r2 = reflect(r1, -n);          // total internal reflection at the far side
  if (dot(r1, r1) < 0.001) r1 = I;
  // never look straight down into the void under the room
  r2 = normalize(vec3(r2.x, clamp(r2.y, -0.10, 1.0), r2.z));
  r1 = normalize(vec3(r1.x, clamp(r1.y, -0.10, 1.0), r1.z));
  vec3 col = textureCube(envMap, r2).rgb;
  col = mix(col, textureCube(envMap, r1).rgb, 0.35);
  col = mix(col, vec3(0.80, 0.88, 0.94), 0.10);
  col = mix(col, vec3(0.74, 0.84, 0.92), 0.12 * (1.0 - smoothstep(0.02, 0.30, dot(col, vec3(0.33)))));
  vec3 hA = normalize(vec3(sin(uTime * 0.70), 0.55, cos(uTime * 0.90)));
  vec3 hB = normalize(vec3(cos(uTime * 0.50 + 2.0), 0.42, sin(uTime * 0.60 + 1.0)));
  float sA = pow(max(dot(n, hA), 0.0), 60.0);
  float sB = pow(max(dot(n, hB), 0.0), 110.0);
  float sheen = pow(max(dot(n, normalize(vec3(-0.4, 0.75, 0.55))), 0.0), 6.0);
  col += vec3(1.0, 0.99, 0.96) * (sA * 2.2 + sB * 1.6) + vec3(0.55, 0.62, 0.70) * sheen * 0.35;
  float f = pow(1.0 - abs(dot(I, n)), 2.4);
  col = mix(col, vec3(0.88, 0.95, 1.0), pow(1.0 - abs(dot(I, n)), 1.55) * 0.55);
  gl_FragColor = vec4(col, 1.0);
}`;
// a hanging ball of water that really refracts the room behind it
function waterLens(r = 0.07) {
  const rt = new THREE.WebGLCubeRenderTarget(384, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cam = new THREE.CubeCamera(0.03, 24, rt);
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32),
    new THREE.ShaderMaterial({ uniforms: { envMap: { value: rt.texture }, uTime: { value: 0 } }, vertexShader: LENS_VERT, fragmentShader: LENS_FRAG }));
  mesh.userData.lens = { cam, rt };
  mesh.userData.refresh = (scene) => {
    if (!RENDERER) return;
    const fill = new THREE.PointLight(0xfff4e8, 6.0, 6.0, 2.0);
    fill.position.copy(mesh.position).add(new THREE.Vector3(-0.6, 0.7, 1.1));
    scene.add(fill);
    mesh.visible = false;
    cam.position.copy(mesh.position);
    cam.update(RENDERER, scene);
    mesh.visible = true;
    scene.remove(fill);
  };
  return mesh;
}
function water(r = 0.055) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1.0, thickness: r * 2.4, ior: 1.333, roughness: 0.0, metalness: 0.0,
    transparent: true, opacity: 1.0, envMapIntensity: 1.1, specularIntensity: 0.6,
    attenuationColor: new THREE.Color(0xe8f6ff), attenuationDistance: 0.6 });
  return new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), m);
}
function dust(n = 14, color = 0xd8d2c4) { const g = new THREE.Group(); const parts = []; for (let i = 0; i < n; i++) { const m = W.ball(0.05 + (i % 3) * 0.02, color, [0, 0, 0], { roughness: 1, transparent: true, opacity: 0.5 }); g.add(m); parts.push(m); } g.userData.parts = parts; return g; }

// ---------------------------------------------------------------- scene 2: second zero, indoors
// the weight goes first: he is standing at his desk, the pen and the glass stay exactly where they are
function shE0({ makeStage }) {
  const scene = makeStage({ ...STG, shadowSize: 8, sunDir: [4.6, 5.6, 3.4], sun: 4.6,
    keyColor: 0xffd9ac, shadowMap: 2048, shadowRadius: 2,
    env: 0.30, hemiI: 0.20, hemiSky: 0xcfe0f2, hemiGround: 0x2c3138,
    rim: 1.9, rimColor: 0x9dc2ff, rimDir: [-4.5, 3.4, -4.0] });
  R.study(scene, { w: 7, d: 6, h: 3.2, wall: 0xe8ddc8 });
  scene.traverse(o => { if (o.isMesh && o.material && o.material.color) { const hx = o.material.color.getHex(); if (hx === 0xe9a8a0 || hx === 0xd8b7a8) o.visible = false; } });
  const gl = W.glass(); gl.position.set(0.34, 0.83, -1.28); scene.add(gl);
  const pen = W.box(0.012, 0.012, 0.16, 0x22262c, [-0.22, 0.78, -1.34]); pen.rotation.y = 0.4; scene.add(pen);
  const paper = W.box(0.30, 0.004, 0.22, 0xf3efe2, [-0.02, 0.78, -1.42]); paper.rotation.y = 0.2; scene.add(paper);
  const man = person('hero'); man.root.position.set(0.10, G.floor, -2.35); man.root.rotation.y = 0.0; scene.add(man.root);
  const c = cam(54);
  return { scene, camera: c, update(t) {
    const gone = smooth(range(t, 1.4, 2.6));
    // he is lifted off his heels a couple of centimetres and starts to rotate free of the floor
    man.root.position.set(0.10 + 0.04 * gone, G.floor + 0.10 * gone + Math.sin(t * 1.3) * 0.012 * gone, -2.35 + 0.12 * gone);
    man.root.rotation.set(-0.06 * gone, 0.0 + 0.08 * gone, 0.05 * gone);
    standP(man, t, { lSh: [0.10 + 0.25 * gone, 0, 0.16 + 0.3 * gone], rSh: [0.10 + 0.25 * gone, 0, -0.16 - 0.3 * gone], lEl: [-0.3 - 0.5 * gone, 0, 0], rEl: [-0.3 - 0.5 * gone, 0, 0], head: [-0.10 * gone, 0.06 * gone, 0] });
    const r = smooth(range(t, 1.7, 2.5)); man.setFace(r * 0.7, 0.5 * r, r * 0.8);
    // the pen and the glass do not move at all — that is the point of the shot
    gl.position.y = 0.78 + Math.sin(t * 0.7) * 0.0008;
    // E0 lifts him off the floor on purpose, so the check is on the ground line he starts from
    if (gone < 0.05) assertGround('E0', [[man.root, G.floor, 'hero feet']]);
    camPath(c, t, 9, [0.52, 1.34, 0.62], [0.30, 1.28, 0.28], [0.10, 1.06, -1.70], [0.12, 1.09, -1.70]);
    assertInFrame('E0', c, wp(man, 'head'));
    assertSkin('E0', man);
    return D(2.4);
  } };
}

// ---------------------------------------------------------------- scene 2b: insert, the glass that does not pour
function shE1({ makeStage }) {
  const scene = makeStage({ ...STG, shadowSize: 6, sunDir: [4.4, 5.4, 3.6], sun: 4.4,
    keyColor: 0xffd9ac, shadowMap: 2048, shadowRadius: 2,
    env: 0.30, hemiI: 0.20, hemiSky: 0xcfe0f2, hemiGround: 0x2c3138,
    rim: 1.8, rimColor: 0x9dc2ff, rimDir: [-4.5, 3.2, -4.0] });
  R.study(scene, { w: 6, d: 5.4, h: 3.0, wall: 0xe8ddc8 });
  scene.traverse(o => { if (o.isMesh && o.material && o.material.color) { const hx = o.material.color.getHex(); if (hx === 0xe9a8a0 || hx === 0xd8b7a8) o.visible = false; } });
  const gl = glassWithWater({ fill: 0.78 }); gl.position.set(0.10, 0.835, -1.50); scene.add(gl);
  // the water rides with the glass and is cut by a world-horizontal plane, so it always fits
  // inside the tilted wall and its surface stays level: a wedge of water, not a floating cylinder
  if (RENDERER) RENDERER.localClippingEnabled = true;
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const w = gl.userData.water;
  w.body.material.clippingPlanes = [clip];
  w.top.material.clippingPlanes = [clip];
  w.top.visible = true;
  // the water has to be seen: a tint with depth, a filled glossy surface, a caustic, and a real base
  const wm = gl.userData.water.body.material;
  wm.attenuationColor = new THREE.Color(0x8fc9e6);
  wm.attenuationDistance = 0.045;
  // the surface is a filled, slightly glossy disc rather than a transmission pass: cheap and it reads
  const topm = gl.userData.water.top.material;
  topm.transmission = 0.0; topm.transparent = true; topm.opacity = 0.55;
  topm.color = new THREE.Color(0xdff1fb); topm.roughness = 0.12; topm.metalness = 0.0; topm.envMapIntensity = 1.6;
  const caust = new THREE.Mesh(new THREE.CircleGeometry(0.075, 40), new THREE.MeshBasicMaterial({ color: 0xbfe0f2, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
  caust.rotation.x = -Math.PI / 2; caust.position.set(0.10, 0.7808, -1.50); scene.add(caust);
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.0035, 10, 48),
    new THREE.MeshStandardMaterial({ color: 0xf2fbff, roughness: 0.15, metalness: 0.0, transparent: true, opacity: 0.55, emissive: 0x6f8a99, emissiveIntensity: 0.3 }));
  baseRing.rotation.x = Math.PI / 2; baseRing.position.set(0.10, 0.7835, -1.50); scene.add(baseRing);
  // the pen lies flat on the table beside the glass, in contact, with its own contact shadow
  const pen = W.box(0.014, 0.014, 0.26, 0x22262c, [0.31, 0.787, -1.36]); pen.rotation.y = 0.55; scene.add(pen);
  const psh = new THREE.Mesh(new THREE.CircleGeometry(0.070, 40), new THREE.MeshBasicMaterial({ color: 0x2a2118, transparent: true, opacity: 0.30, depthWrite: false }));
  psh.rotation.x = -Math.PI / 2; psh.scale.set(0.24, 1.7, 1); psh.rotation.z = 0.55; psh.position.set(0.31, 0.7805, -1.36); scene.add(psh);
  scene.add(W.box(6.0, 0.11, 0.03, 0xf2ece0, [0, 0.055, -1.665]));
  const c = cam(44);
  const LVL = new THREE.Vector3(0, 0.0392, 0);
  return { scene, camera: c, update(t) {
    const tip = smooth(range(t, 0.3, 2.2));
    gl.rotation.z = -0.42 * tip;
    gl.updateMatrixWorld(true);
    const qinv = gl.getWorldQuaternion(new Q()).invert();
    w.body.quaternion.identity();
    w.body.position.set(0, -0.0057, 0);
    const lvl = gl.localToWorld(LVL.clone());
    clip.constant = lvl.y;                       // keep the water below the level
    w.top.quaternion.copy(qinv).multiply(FLAT);
    w.top.position.copy(gl.worldToLocal(lvl.clone()));
    assertGround('E1', [[{ position: { y: gl.position.y - 0.055 } }, 0.78, 'glass base']]);
    camPath(c, t, 6, [0.36, 0.915, -1.02], [0.32, 0.920, -1.10], [0.10, 0.862, -1.50], [0.10, 0.864, -1.50]);
    return D(0.34, 0.0018, 0.008);
  } };
}
function shE2({ makeStage }) {
  const scene = makeStage(STG); S.street(scene);
  const post = W.lampPost(4.4); post.position.set(1.1, G.pave, -4.55); scene.add(post);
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
    assertGround('E2', [[post, G.pave, 'lamp post base']]);
    camPath(c, t, 10, [2.85, 1.58, 1.10], [2.30, 1.95, 0.35], [1.10, 1.45, -4.5], [1.30, 1.85, -4.5]);
    return D(3.2);
  } };
}

// ---------------------------------------------------------------- scene 3b: the water that will not pour
function shE3({ makeStage }) {
  // Main 15:16: no free-floating mass. The water stays in the glass, held upside down.
  const scene = makeStage({ ...STG, shadowSize: 7, sunDir: [6.0, 4.2, 0.8], sun: 6.4,
    keyColor: 0xffd7a4, shadowMap: 2048, shadowRadius: 2,
    env: 0.26, hemiI: 0.16, hemiSky: 0xcfe0f2, hemiGround: 0x2c3138,
    rim: 2.3, rimColor: 0x9dc2ff, rimDir: [-4.5, 3.2, -4.5] });
  S.room(scene, { w: 6.0, d: 5.4, h: 3.0, wall: 0xe3d7c2, floorKey: 'tiles', window: false });
  // one counter run, and three things on it that belong in a kitchen
  scene.add(W.box(3.8, 0.86, 0.60, 0x2e4a46, [-0.70, 0, -2.39]));
  scene.add(W.box(3.9, 0.06, 0.64, 0x24262b, [-0.70, 0.86, -2.39]));
  scene.add(W.box(3.8, 0.62, 0.02, 0x6f8794, [-0.70, 1.22, -2.07]));
  for (let i = 0; i < 5; i++) scene.add(W.box(0.02, 0.72, 0.01, 0x24403c, [-2.2 + i * 0.75, 0.06, -2.08]));
  const mug = W.cup(); mug.position.set(-1.02, 0.92, -2.28); scene.add(mug);
  const board = W.box(0.36, 0.02, 0.26, 0x8a5f38, [-2.42, 0.92, -2.33]); board.rotation.y = 0.22; scene.add(board);
  // the window the key comes through, on the right wall
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.55), new THREE.MeshBasicMaterial({ color: 0xffe3b8 }));
  glow.rotation.y = -Math.PI / 2; glow.position.set(2.98, 1.42, -1.20); scene.add(glow);
  scene.add(W.box(0.05, 1.66, 0.06, 0xf7f2e8, [2.96, 1.42, -1.20]));
  scene.add(W.box(0.05, 0.06, 1.36, 0xf7f2e8, [2.96, 1.42, -1.20]));
  scene.add(W.box(0.14, 0.07, 1.42, 0xf7f2e8, [2.94, 0.62, -1.20]));
  // he holds the glass upside down and stares at it: the water stays in
  const man = person('hero'); man.root.position.set(-0.62, G.floor, -1.30); man.root.rotation.y = 0.50; scene.add(man.root);
  const glass = glassCheap({ fill: 0.92 }); scene.add(glass);
  // a slight bulge of water at the open mouth, which is the bottom of an inverted glass
  const bulge = new THREE.Mesh(new THREE.SphereGeometry(0.030, 32, 20), new THREE.MeshStandardMaterial({ color: 0xa9d5ec, transparent: true, opacity: 0.55, roughness: 0.08, envMapIntensity: 1.6 }));
  bulge.scale.set(1, 0.38, 1); bulge.position.y = 0.0560; glass.add(bulge);
  // two or three small irregular droplets hanging close to the lens, in front of his face
  const drops = [[-0.030, 0.026, 0.000, 0.0125], [0.034, -0.014, -0.018, 0.0095]]
    .map(([dx, dy, dz, r], i) => { const m = water(r); m.scale.set(1.0 + i * 0.10, 0.78 + i * 0.06, 1.06); scene.add(m); return { m, dx, dy, dz, ph: i * 2.1 }; });
  const c = cam(42);
  const CAM = [-0.56, 1.44, 0.32];
  return { scene, camera: c, update(t) {
    const g = smooth(range(t, 0.8, 2.4));
    standP(man, t, { rSh: [0.10, 0, -0.16], rEl: [-0.24, 0, 0], lSh: [0.10, 0, 0.16], lEl: [-0.22, 0, 0],
      neck: [0.06 * g, 0.16 * g, 0], head: [0.04 * g, 0.14 * g, 0], chest: [0.02 * g, 0.06 * g, 0] });
    man.setFace(g * 0.95, 0.75 * g, g);
    scene.updateMatrixWorld(true);
    glass.position.set(-0.26, 1.26 + 0.006 * Math.sin(t * 0.9), -0.60);
    glass.rotation.set(0.08, 0.40, Math.PI + 0.10 + 0.03 * Math.sin(t * 0.7));
    glass.updateMatrixWorld(true);
    // the water rides with the glass and keeps its flat surface at the open mouth, which is now below
    const w = glass.userData.water; w.top.visible = true;
    // droplets: fixed in space in front of his face, drifting a hair
    drops.forEach(({ m, dx, dy, dz, ph }) => {
      m.position.set(CAM[0] + 0.10 + dx + Math.sin(t * 0.6 + ph) * 0.003, CAM[1] - 0.06 + dy + Math.sin(t * 0.8 + ph) * 0.003, CAM[2] - 0.34 + dz + Math.cos(t * 0.5 + ph) * 0.003);
    });
    assertGround('E3', [[man.root, G.floor, 'hero feet']]);
    assertSkin('E3', man);
    camPath(c, t, 8, [-0.56, 1.46, 0.46], [-0.53, 1.45, 0.40], [-0.30, 1.36, -1.00], [-0.31, 1.37, -0.98]);
    assertInFrame('E3', c, wp(man, 'head'));
    assertInFrame('E3', c, glass.position.clone(), 0.90);
    return D(0.98, 0.0042, 0.013);
  } };
}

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
// built from the ground up: one ground height per surface, everything that stands is planted,
// then the hang, then the reach, then the camera.
function shE6({ makeStage }) {
  const scene = makeStage(STG); S.street(scene, { trees: false });
  const post = W.lampPost(4.4); post.position.set(0.40, G.pave, -2.00); scene.add(post);
  const cr = car(0xd8d8d8); cr.position.set(2.55, 2.32, -3.45); cr.rotation.set(0.03, PI / 2 + 0.06, 0.05); scene.add(cr);
  W.bounceRig(scene, cr, { intensity: 2.6, distance: 6 });
  const hero = person('hero'); hero.root.position.set(0.62, 0.92, -1.72); hero.root.rotation.y = PI; scene.add(hero.root);
  const man = person('seller'); man.root.position.set(2.55, 1.64, -2.40); man.root.rotation.y = PI; scene.add(man.root);
  const kid = person('kid1'); kid.root.position.set(2.45, G.road, -2.15); kid.root.rotation.y = 0.06; scene.add(kid.root);
  const c = cam(44);
  return { scene, camera: c, update(t) {
    // 1. the hero hangs on the post, feet off the ground
    hero.root.position.set(0.62 + Math.sin(t * 0.9) * 0.02, 0.92 + Math.sin(t * 0.7) * 0.03, -1.72);
    hero.root.rotation.set(0.10, PI, Math.sin(t * 0.6) * 0.05);
    hero.setPose({ chest: [0.12, 0, 0], neck: [-0.15, 0.1, 0], head: [-0.1, 0.1, 0], lSh: [1.25, 0, 0.42], rSh: [1.25, 0, -0.42], lEl: [-1.5, 0, 0], rEl: [-1.5, 0, 0],
      lHip: [0.25, 0, 0.16], rHip: [0.15, 0, -0.16], lKn: [0.55, 0, 0], rKn: [0.75, 0, 0] });
    hero.setFace(1, 0.9, 1);
    // 2. the man hangs off the far door of the car, one hand on it, the other stretched down to the boy
    man.root.position.set(2.55, 1.64 + Math.sin(t * 0.6) * 0.03, -2.40 + Math.sin(t * 0.8) * 0.02);
    man.root.rotation.set(0.03, PI, 0.07 * Math.sin(t * 0.7));
    man.setPose({ chest: [0.04, -0.05, 0], neck: [-0.24, -0.06, 0], head: [-0.16, -0.04, 0],
      lSh: [2.62, 0, 0.30], rSh: [2.62, 0, -0.30], lEl: [-0.06, 0, 0], rEl: [-0.06, 0, 0],
      lHip: [0.10, 0, 0.09], rHip: [0.06, 0, -0.09], lKn: [0.22, 0, 0], rKn: [0.14, 0, 0] });
    man.setFace(1, 0.85, 1);
    // 3. the boy is planted on the pavement and reaching up; the gap never closes
    const reach = smooth(range(t, 0.5, 2.6));
    kid.root.position.set(2.45, G.road, -2.15);
    kid.root.rotation.set(-0.16, 0.06, 0.03);
    kid.setPose({ chest: [-0.10, 0.05, 0], neck: [-0.34, 0, 0], head: [-0.30, 0, 0],
      lSh: [2.45 * reach, 0, 0.20], rSh: [2.45 * reach, 0, -0.20], lEl: [-0.10, 0, 0], rEl: [-0.10, 0, 0],
      lHip: [0.06, 0, 0.09], rHip: [0.04, 0, -0.09], lKn: [0.06, 0, 0], rKn: [0.10, 0, 0] });
    kid.setFace(1, 1, 1);
    scene.updateMatrixWorld(true);
    // 4. hands where they belong
    ikArm(hero, 'l', V(0.54, 0.99, -1.82), V(1.05, 0.78, -1.56), V(0, 0, 1));
    ikArm(hero, 'r', V(0.70, 0.80, -1.82), V(1.15, 0.62, -1.62), V(0, 0, 1));
    ikArm(man, 'l', V(2.40, 3.82, -2.66), V(1.98, 3.50, -2.52), V(0, 0, 1));
    ikArm(man, 'r', V(2.70, 3.82, -2.66), V(3.12, 3.50, -2.52), V(0, 0, 1));
    man.j.lWr.rotation.set(-0.55, 0, 0); man.j.rWr.rotation.set(-0.55, 0, 0);
    man.root.updateMatrixWorld(true);
    // the boy's hands stop short of the shoes: the gap is the point of the shot, so assert it
    ikArm(kid, 'l', V(2.50, 1.44, -2.34), V(2.26, 1.10, -2.44), V(0, 0, 1));
    ikArm(kid, 'r', V(2.60, 1.40, -2.28), V(2.36, 1.06, -2.38), V(0, 0, 1));
    // 5. the ground contract, so a floating foot fails the run instead of shipping
    // the camera has to be placed before anything is projected through it
    camPath(c, t, 10, [1.30, 0.55, 3.55], [1.70, 0.60, 3.05], [2.40, 1.98, -2.60], [2.34, 2.06, -2.66]);
    // the car is deliberately off the ground in this beat (the anomaly lifts it); the boy and the post are not
    assertGround('E6', [[kid.root, G.road, 'boy feet'], [post, G.pave, 'lamp post base']]);
    assertInFrame('E6', c, wp(man, 'head'));
    assertInFrame('E6', c, wp(man, 'lAn'));
    assertInFrame('E6', c, wp(kid, 'head'));
    assertInFrame('E6', c, wp(kid, 'lWr'));
    assertInFrame('E6', c, wp(hero, 'head'));
    assertGap('E6', wp(kid, 'lWr'), wp(man, 'lAn'), 0.14, 0.42, 'boy fingertips to the man\'s shoe');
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
  // the ground itself splits: a wide dark crack across the paving, a slab heaved up on one edge, rubble
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 5.6),
    new THREE.MeshStandardMaterial({ map: crack.clone(), transparent: true, opacity: 0.95, roughness: 0.85, metalness: 0.0, depthWrite: false }));
  ground.material.map.needsUpdate = true; ground.rotation.set(-PI / 2, 0.25, 0); ground.position.set(0.4, 0.152, -3.5); scene.add(ground);
  const slab = W.box(2.3, 0.20, 1.45, 0x8d8d88, [-0.55, 0.30, -4.30]); slab.rotation.set(0.17, 0.42, 0.11); scene.add(slab);
  const rubble = [];
  for (let i = 0; i < 9; i++) {
    const w = 0.10 + r() * 0.16, h = 0.06 + r() * 0.10;
    const b = W.box(w, h, w * (0.7 + r() * 0.6), 0x9a9a92, [-1.3 + r() * 2.9, 0.15 + h / 2, -4.6 + r() * 1.9]);
    b.rotation.set(r() * 0.5, r() * 3.1, r() * 0.5); scene.add(b); rubble.push([b, G.pave + h / 2, 'rubble ' + i]);
  }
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
    assertGround('E8', [[cr, G.road, 'car wheels'], [cr2, G.road, 'car wheels 2']].concat(rubble));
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
    man.root.position.set(0.52, G.floor - 0.01 * down, -1.15);
    man.setFace(0.15, 0.1, 0.05);
    scene.updateMatrixWorld(true);
    // the hand goes to the cup and lifts it a few centimetres — it has weight again
    const grip = smooth(range(t, 2.2, 4.4));
    const cupTarget = V(0.55, 0.52 + 0.12 * grip, -1.62);
    ikArm(man, 'r', cupTarget, V(0.9, 0.5, -1.2), V(0, 0, 1));
    cup.position.set(cupTarget.x, cupTarget.y - 0.02, cupTarget.z);
    cup.rotation.z = 0.05 * grip;
    assertGround('E9', [[man.root, G.floor, 'hero feet']]);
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
