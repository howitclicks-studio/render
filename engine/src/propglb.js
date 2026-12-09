import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const L = new GLTFLoader();
const NAMES = ['jacaranda_tree', 'Sofa_01', 'SchoolDesk_01', 'SchoolChair_01', 'street_lamp_01', 'modular_urban_apartments_facade', 'dining_table', 'dining_chair_02', 'electric_stove', 'vintage_electric_kettle', 'modular_chainlink_fence', 'CoffeeTable_01', 'Shelf_01', 'shrub_03', 'wooden_crate_01'];
const C = {};
for (const n of NAMES) { try { C[n] = (await L.loadAsync('./assets/props/' + n + '.glb')).scene; } catch (e) { console.warn('prop missing', n); } }
const box = new THREE.Box3();
// returns a clone scaled so its height (or width/depth if given) matches, base on y=0, centered on x/z
export function inst(name, o = {}) {
  const src = C[name]; if (!src) return null;
  const g = src.clone(true);
  g.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
  box.setFromObject(g); const sz = box.getSize(new THREE.Vector3());
  const s = o.h ? o.h / sz.y : o.w ? o.w / sz.x : o.d ? o.d / sz.z : 1;
  g.scale.setScalar(s); box.setFromObject(g);
  const c = box.getCenter(new THREE.Vector3());
  g.position.set(-c.x, -box.min.y, -c.z);
  const w = new THREE.Group(); w.add(g); if (o.rot) w.rotation.y = o.rot; return w;
}
export const has = n => !!C[n];
