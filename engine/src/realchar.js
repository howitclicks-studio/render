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
  g.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; c.frustumCulled = false;
    c.material = c.material.clone(); c.material.envMapIntensity = 0.9; { const key = 'rc' + JSON.stringify(o); c.material.customProgramCacheKey = () => key; }
    c.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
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
