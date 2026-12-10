import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
const L = new GLTFLoader();
const cache = {};
export async function loadChar(name) {
  if (!cache[name]) cache[name] = await L.loadAsync('./assets/chars/' + name + '.glb');
  return cache[name];
}
export function spawn(gltf, o = {}) {
  const sk = o.skin || [1, 1, 1], hue = o.hue || null;
  const g = clone(gltf.scene);
  const FU = faceUniforms(g); g.userData.face = FU;
  g.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; c.frustumCulled = false;
    c.material = c.material.clone(); c.material.envMapIntensity = 0.9; { const key = 'rc' + JSON.stringify(o); c.material.customProgramCacheKey = () => key; }
    c.material.onBeforeCompile = sh => { Object.assign(sh.uniforms, FU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFP;\n' + FACE_DECL).replace('#include <map_fragment>', FACE_MAP);
      sh.fragmentShader = sh.fragmentShader.replace('//MFEND', `//MFEND
      { vec3 q = diffuseColor.rgb;
        float sk = smoothstep(0.015,0.05,q.r-q.b) * step(q.g, q.r) * step(q.b, q.g) * smoothstep(0.3,0.5,q.r);
        q = mix(q, q * vec3(${sk[0].toFixed(3)},${sk[1].toFixed(3)},${sk[2].toFixed(3)}), sk);
        ${hue ? `vec4 K = vec4(0.0, -1.0/3.0, 2.0/3.0, -1.0); vec4 p4 = mix(vec4(q.bg, K.wz), vec4(q.gb, K.xy), step(q.b, q.g)); vec4 q4 = mix(vec4(p4.xyw, q.r), vec4(q.r, p4.yzx), step(p4.x, q.r)); float d = q4.x - min(q4.w, q4.y); float hh = abs(q4.z + (q4.w - q4.y) / (6.0 * d + 1e-10)); float ss = d / (q4.x + 1e-10); float vv = q4.x;
        if (hh > ${hue.from[0].toFixed(3)} && hh < ${hue.from[1].toFixed(3)} && ss > 0.12) { hh = ${hue.to.toFixed(3)}; ss = ${(hue.s || 0.7).toFixed(3)}; vv = min(1.0, vv * ${(hue.v || 1.2).toFixed(3)}); vec3 pp = abs(fract(vec3(hh) + vec3(1.0, 2.0/3.0, 1.0/3.0)) * 6.0 - 3.0); q = vv * mix(vec3(1.0), clamp(pp - 1.0, 0.0, 1.0), ss); }` : ''}
        ${o.tint ? `q = mix(q * vec3(${o.tint[0]},${o.tint[1]},${o.tint[2]}), q, 1.0 - smoothstep(0.46, 0.56, q.r - q.b));` : ''}
        diffuseColor.rgb = q; }`); }; } });
  return g;
}
export const CH = { hero: await loadChar('hoodie-teen'), man: await loadChar('man-in-t-shirt'), hiker: await loadChar('hiker'), athlete: await loadChar('female-athlete'), girl: await loadChar('teen-girl'), woman: await loadChar('woman-in-sweater'), teacher: await loadChar('teacher') };

// ---------- face animation: shader-side brow / eye / mouth control, calibrated from the model itself ----------
const FACE_DECL = `uniform vec3 uHA; uniform float uHL; uniform vec4 uF; uniform vec4 uLM; uniform vec4 uSl; uniform vec2 uM; uniform vec3 uSkin; uniform float uOn;`;
const FACE_MAP = `
vec2 uvW = vMapUv; vec3 fq = vec3(0.0);
#ifdef USE_MAP
vec4 sampledDiffuseColor = texture2D(map, uvW);
if (uOn > 0.5) {
  fq = (vFP - uHA) / uHL; float fr = smoothstep(uLM.w - 0.02, uLM.w + 0.04, fq.z);
  vec3 sk = uSkin; float wB = smoothstep(0.02, 0.25, uF.x) * fr; float wE = smoothstep(0.02, 0.25, uF.z) * fr;
  // erase the painted brows and eyes, draw moving ones
  float eb = (1.0 - smoothstep(0.26, 0.34, abs(fq.x))) * (1.0 - smoothstep(0.03, 0.06, abs(fq.y - uLM.x)));
  sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, sk, eb * wB);
  for (int e = 0; e < 2; e++) {
    float sg = e == 0 ? -1.0 : 1.0;
    // eyes
    vec2 c = vec2(sg * uLM.z, uLM.y); vec2 d = fq.xy - c;
    float ee = 1.0 - smoothstep(0.80, 1.0, length(d / vec2(0.105, 0.085)));
    sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, sk, ee * wE);
    float ry = 0.050 + 0.038 * uF.z; float ell = length(d / vec2(0.078, ry));
    float sclera = 1.0 - smoothstep(0.92, 1.0, ell);
    float lid = smoothstep(0.80, 0.94, ell) * (1.0 - smoothstep(0.94, 1.0, ell)) * step(0.0, d.y + 0.01);
    float ir = 1.0 - smoothstep(0.88, 1.0, length(d / 0.047));
    float pu = 1.0 - smoothstep(0.85, 1.0, length(d / (0.022 - 0.006 * uF.z)));
    float hl = 1.0 - smoothstep(0.7, 1.0, length((d - vec2(0.014, 0.016)) / 0.011));
    vec3 col = mix(vec3(0.96, 0.95, 0.93), vec3(0.17, 0.09, 0.05), ir); col = mix(col, vec3(0.01), pu); col = mix(col, vec3(1.0), hl);
    col = mix(col, vec3(0.05, 0.03, 0.03), lid);
    sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, col, sclera * wE);
    // brows
    float bxx = fq.x - sg * 0.165; float raise = 0.042 * uF.x; float arch = 0.014 + 0.022 * uF.x;
    float inn = clamp((sg * -fq.x + 0.165) / 0.15, 0.0, 1.0);
    float yc = uLM.x + raise + arch * (1.0 - pow(bxx / 0.14, 2.0)) - 0.03 * uF.x * (1.0 - inn) * 0.0 + (0.012 * uF.x) * (sg * bxx) / 0.14;
    float th = 0.022 * (1.0 - 0.45 * pow(abs(bxx) / 0.14, 2.0)) + 0.004;
    float br = (1.0 - smoothstep(th * 0.55, th, abs(fq.y - yc))) * (1.0 - smoothstep(0.115, 0.14, abs(bxx)));
    sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, vec3(0.03, 0.025, 0.025), br * wB);
  }
  float fr2 = fr; float open = uF.y; vec2 mq = vec2(fq.x / 0.105, (fq.y - uM.x) / (0.010 + 0.040 * open));
  float inside = (1.0 - smoothstep(0.82, 1.0, length(mq))) * smoothstep(0.03, 0.12, open) * fr2;
  float lipEdge = (1.0 - smoothstep(0.82, 1.0, length(mq * 0.9))) * smoothstep(0.03, 0.12, open) * fr2;
  sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, vec3(0.62, 0.30, 0.28), (lipEdge - inside) * 0.0);
  sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, vec3(0.12, 0.015, 0.02), inside);
  float tg = (1.0 - smoothstep(0.35, 0.8, length(vec2(mq.x * 0.9, mq.y + 0.60)))) * inside;
  sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, vec3(0.55, 0.14, 0.15), tg * 0.7);
}
if (uOn > 1.5) { vec3 qq = (vFP - uHA) / uHL; float ky = qq.y * 10.0; float kx = qq.x * 10.0;
  float ly = step(abs(fract(ky + 0.5) - 0.5), 0.05); float lx = step(abs(fract(kx + 0.5) - 0.5), 0.05);
  vec3 cy = 0.5 + 0.5 * cos(6.2831 * (floor(ky + 0.5) / 7.0 + vec3(0.0, 0.33, 0.67))); vec3 cx = vec3(0.2) + 0.8 * step(0.0, qq.x) * vec3(0.0, 0.0, 1.0);
  sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, cy, ly * 0.9); sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, cx, lx * 0.9); }
diffuseColor *= sampledDiffuseColor;
#endif
//MFEND
`;
function faceUniforms(g) {
  const V3 = THREE.Vector3;
  let sk = null; g.traverse(o => { if (o.isSkinnedMesh) sk = o; });
  const U = { uHA: { value: new V3() }, uHL: { value: 0.2 }, uF: { value: new THREE.Vector4(0, 0, 0, 0) }, uLM: { value: new THREE.Vector4(0.22, 0.1, 0.18, 0.2) }, uSl: { value: new THREE.Vector4(1, 1, 1, 1) }, uOn: { value: 0 }, uSkin: { value: new THREE.Vector3(0.93, 0.74, 0.60) }, uM: { value: new THREE.Vector2(0.18, 0.14) } };
  if (!sk) return U;
  const bi = sk.skeleton.boneInverses, names = sk.skeleton.bones.map(b => b.name);
  const rest = n => { const i = names.indexOf(n); if (i < 0) return null; return new V3().setFromMatrixPosition(bi[i].clone().invert()).applyMatrix4(sk.bindMatrixInverse); };
  const A = rest('Head'), E = rest('head_end'), F = rest('headfront');
  if (!A || !E) return U;
  const HL = E.distanceTo(A); U.uHA.value.copy(A); U.uHL.value = HL; U.uOn.value = 1;
  U.uLM.value.set(0.50, 0.41, 0.155, F ? (F.z - A.z) / HL * 0.55 : 0.05);
  // calibrate uv slopes (du per mesh unit in x, dv per mesh unit in y) from face-region vertices
  const P = sk.geometry.attributes.position, UV = sk.geometry.attributes.uv; const pts = [];
  for (let i = 0; i < P.count; i++) { const x = (P.getX(i) - A.x) / HL, y = (P.getY(i) - A.y) / HL, z = (P.getZ(i) - A.z) / HL; if (Math.abs(x) < 0.4 && y > 0.1 && y < 0.62 && z > U.uLM.value.w) pts.push([x * HL, y * HL, UV.getX(i), UV.getY(i)]); }
  const reg = (ai, bi2) => { let ma = 0, mb = 0; pts.forEach(p => { ma += p[ai]; mb += p[bi2]; }); ma /= pts.length; mb /= pts.length; let c = 0, v = 0; pts.forEach(p => { c += (p[ai] - ma) * (p[bi2] - mb); v += (p[ai] - ma) ** 2; }); return c / (v || 1); };
  if (pts.length > 20) U.uSl.value.set(reg(0, 2), 1, 1, reg(1, 3));
  try { const m = Array.isArray(sk.material) ? sk.material[0] : sk.material; const im = m.map && m.map.image; if (im) { const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0);
    let best = null, bd = 1e9; for (let i = 0; i < P.count; i++) { const x = (P.getX(i) - A.x) / HL, y = (P.getY(i) - A.y) / HL, z = (P.getZ(i) - A.z) / HL; const d = (x - 0.0) ** 2 + (y - 0.56) ** 2 + (z - U.uLM.value.w) ** 2 * 0.1; if (z > U.uLM.value.w && d < bd) { bd = d; best = i; } }
    if (best !== null) { const px = cx.getImageData(Math.round(UV.getX(best) * (im.width - 1)), Math.round((m.map.flipY ? 1 - UV.getY(best) : UV.getY(best)) * (im.height - 1)), 1, 1).data; U.uSkin.value.set(...[px[0], px[1], px[2]].map(v => Math.pow(v / 255, 2.2) * 0.97)); console.error('SKIN', px[0], px[1], px[2]); } } } catch (e) { console.error('skinfail', e.message); }
  U.pts = pts.length; return U;
}
