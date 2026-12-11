import * as THREE from 'three';
import { inst } from './propglb.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
export const mat = std;
function sh(m, cast = true, recv = true) { m.castShadow = cast; m.receiveShadow = recv; return m; }
export function box(w, h, d, color, pos = [0, 0, 0], o = {}) {
  const m = sh(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(0.018, Math.min(w, h, d) * 0.45)), o.material || std(color, o)));
  m.position.set(pos[0], pos[1] + h / 2, pos[2]); return m;
}
export function cyl(r, h, color, pos = [0, 0, 0], o = {}) {
  const m = sh(new THREE.Mesh(new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.seg || 32), o.material || std(color, (({ r2, seg, material, ...x }) => x)(o))));
  m.position.set(pos[0], pos[1] + h / 2, pos[2]); return m;
}
export function ball(r, color, pos = [0, 0, 0], o = {}) {
  const m = sh(new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), o.material || std(color, o)));
  m.position.set(...pos); return m;
}
export function floor(color, size = 80, y = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), std(color, { roughness: 0.95 }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; return m;
}
function canvasTex(w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep);
  t.anisotropy = 8; return t;
}
// ---------- textures ----------
let TX = null;
export function tex() {
  if (TX) return TX;
  TX = {
    melon: canvasTex(256, 128, (g, w, h) => {
      g.fillStyle = '#4c9a3a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#2d6e2a' : '#5fb147'; const x = i * w / 16; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 10, h * .3, x - 10, h * .7, x, h); g.lineTo(x + 8, h); g.bezierCurveTo(x - 2, h * .7, x + 18, h * .3, x + 8, 0); g.fill(); }
    }),
    tiles: canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#e9e4da'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b9b2a4'; g.lineWidth = 3;
      for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); }
    }, [10, 10]),
    wood: canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#a8764a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#9a6a42' : '#b4814f'; g.fillRect(0, i * h / 8, w, h / 8 - 2); }
      g.strokeStyle = 'rgba(70,40,20,.25)'; for (let i = 0; i < 60; i++) { const y = Math.random() * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (Math.random() - .5) * 8); g.stroke(); }
    }, [6, 6]),
    stripe: canvasTex(128, 128, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f5efe2' : '#d9402f'; g.fillRect(i * w / 8, 0, w / 8, h); } }, [3, 1]),
    stripe2: canvasTex(128, 128, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f5efe2' : '#1f7fb8'; g.fillRect(i * w / 8, 0, w / 8, h); } }, [3, 1]),
    brick: canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#d9b48a'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,80,50,.35)'; g.lineWidth = 2;
      for (let r = 0; r < 8; r++) { g.beginPath(); g.moveTo(0, r * 32); g.lineTo(w, r * 32); g.stroke(); for (let c = 0; c < 4; c++) { const x = (c * 64 + (r % 2) * 32); g.beginPath(); g.moveTo(x, r * 32); g.lineTo(x, r * 32 + 32); g.stroke(); } }
    }, [4, 3]),
    grass: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#6aa84f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { g.fillStyle = Math.random() > .5 ? '#5b9a42' : '#7bb85f'; g.fillRect(Math.random() * w, Math.random() * h, 2, 5); } }, [14, 14]),
    asphalt: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#5a5e66'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = Math.random() > .5 ? '#4f535b' : '#696d75'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, [12, 12]),
    sand: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#e2c38f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = Math.random() > .5 ? '#d6b57c' : '#edd0a0'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, [14, 14]),
    stucco: canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() > .5 ? 'rgba(206,197,182,0.45)' : 'rgba(255,255,255,0.40)'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, Math.random() * 11 + 2, 0, 7); g.fill(); }
      for (let i = 0; i < 110; i++) { const x = Math.random() * w, ww = Math.random() * 8 + 2, hh = Math.random() * h * 0.55 + 40; const gr = g.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, 'rgba(148,138,120,0.20)'); gr.addColorStop(1, 'rgba(148,138,120,0)'); g.fillStyle = gr; g.fillRect(x, 0, ww, hh); }
      const gb = g.createLinearGradient(0, h * 0.68, 0, h); gb.addColorStop(0, 'rgba(116,108,94,0)'); gb.addColorStop(1, 'rgba(116,108,94,0.38)'); g.fillStyle = gb; g.fillRect(0, h * 0.68, w, h * 0.32);
    }, [1, 1]),
    paving: canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#6f6b62'; g.fillRect(0, 0, w, h);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) { const t = 0.84 + ((r * 2 + c) % 3) * 0.07; g.fillStyle = 'rgb(' + Math.round(146 * t) + ',' + Math.round(140 * t) + ',' + Math.round(129 * t) + ')'; g.fillRect(c * w / 2 + 2, r * h / 2 + 2, w / 2 - 4, h / 2 - 4); }
      for (let i = 0; i < 1200; i++) { g.fillStyle = Math.random() > .5 ? 'rgba(104,100,92,0.40)' : 'rgba(186,182,172,0.30)'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    }, [1, 1]),
    cracks: canvasTex(256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 7.5; g.lineCap = 'round';
      const cx = w * 0.42, cy = h * 0.55;
      for (let i = 0; i < 14; i++) {
        const a = i * 0.45 + 0.2; let x = cx, y = cy;
        g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 5; k++) { const r = 12 + k * 16; x = cx + Math.cos(a + k * 0.22) * r; y = cy + Math.sin(a + k * 0.22) * r * 0.85; g.lineTo(x, y); }
        g.stroke();
      }
      g.strokeStyle = 'rgba(20,26,32,0.55)'; g.lineWidth = 2.4;
      for (let i = 0; i < 14; i++) { const a = i * 0.45 + 0.2; let x = cx, y = cy;
        g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 5; k++) { const r = 12 + k * 16; x = cx + Math.cos(a + k * 0.22) * r; y = cy + Math.sin(a + k * 0.22) * r * 0.85; g.lineTo(x, y); }
        g.stroke();
      }
      g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 5.0;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(cx, cy, 8 + i * 13, 0, 7); g.stroke(); }
      g.fillStyle = 'rgba(235,245,255,0.22)'; g.beginPath(); g.arc(cx, cy, 26, 0, 7); g.fill();
    }, [1, 1]),
    lock: canvasTex(180, 390, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, w * 0.6, h);
      sky.addColorStop(0, '#1b3b6b'); sky.addColorStop(0.45, '#2f6fa8'); sky.addColorStop(1, '#7fc3e0');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.10)';
      g.beginPath(); g.moveTo(0, h * 0.62); g.bezierCurveTo(w * 0.4, h * 0.5, w * 0.7, h * 0.72, w, h * 0.58); g.lineTo(w, h); g.lineTo(0, h); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.92)'; g.textAlign = 'center';
      g.font = 'bold 62px sans-serif'; g.fillText('7:00', w / 2, h * 0.30);
      g.font = '17px sans-serif'; g.fillText('Tuesday, 9 June', w / 2, h * 0.38);
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.font = '13px sans-serif'; g.fillText('\u25b2  1 new message', w / 2, h * 0.46);
      g.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < 4; i++) { const x = w * (0.18 + i * 0.215); g.beginPath(); g.arc(x, h * 0.80, 12, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(w * 0.36, h * 0.955, w * 0.28, 4);
    }),
  };
  return TX;
}
export function texFloor(key, size = 80, y = 0, rep) {
  const t = tex()[key].clone(); t.needsUpdate = true; if (rep) t.repeat.set(rep, rep);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; return m;
}
// ---------- props ----------
export function melon(r = 0.16) {
  const g = new THREE.Group();
  const m = sh(new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), new THREE.MeshStandardMaterial({ map: tex().melon, roughness: 0.55 })));
  m.scale.set(1.12, 0.95, 1); g.add(m); return g;
}
// bounce rig for anything that leaves the ground: a light under the object plus a ground-coloured
// hemisphere so the underside of a lifted car or a lifted person is never pure black.
export function bounceRig(scene, obj, { intensity = 3.0, distance = 6, color = 0xffe6c8, ground = 0.75 } = {}) {
  const key = new THREE.PointLight(color, intensity, distance, 2);
  key.position.set(0, -0.42, 0.10); obj.add(key);
  const fill = new THREE.PointLight(0xbcd4ff, intensity * 0.40, distance * 1.6, 2);
  fill.position.set(0, 0.50, 1.00); obj.add(fill);
  let hemi = scene.userData.bounceHemi;
  if (!hemi) { hemi = new THREE.HemisphereLight(0x93b4d6, color, ground); scene.add(hemi); scene.userData.bounceHemi = hemi; }
  return { key, fill, hemi };
}
export function phone() {
  const g = new THREE.Group();
  const b = sh(new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.156, 0.0086), std(0x1a1c21, { roughness: 0.32, metalness: 0.55 }))); g.add(b);
  // front glass: dark bezel plate, then the lit screen inset inside it
  const bez = new THREE.Mesh(new THREE.BoxGeometry(0.0745, 0.1545, 0.0012), std(0x08090c, { roughness: 0.22, metalness: 0.35 }));
  bez.position.z = 0.0044; g.add(bez);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.0665, 0.1435), new THREE.MeshStandardMaterial({ map: tex().lock, emissiveMap: tex().lock, emissive: 0xffffff, emissiveIntensity: 0.62, roughness: 0.14, metalness: 0.0 }));
  scr.position.z = 0.0052; g.add(scr);
  const notch = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.0042, 0.0014), std(0x040508, { roughness: 0.4 }));
  notch.position.set(0, 0.0625, 0.0053); g.add(notch);
  for (const [y, hh] of [[0.028, 0.020], [0.004, 0.014]]) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.0016, hh, 0.004), std(0x8e959e, { metalness: 0.9, roughness: 0.35 })); k.position.set(0.0388, y, 0); g.add(k); }
  const cam = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.0016, 16), std(0x05060a, { roughness: 0.15, metalness: 0.4 }));
  cam.rotation.x = Math.PI / 2; cam.position.set(0, 0.0665, -0.0048); g.add(cam);
  return g;
}
export function glass() {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.1, 28, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xcfe8ff, transmission: 0.0, transparent: true, opacity: 0.35, roughness: 0.05, side: THREE.DoubleSide }));
  const w = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.07, 28), std(0x55a9e6, { transparent: true, opacity: 0.8 }));
  w.position.y = -0.015; g.add(c, w); return g;
}
export function cup() {
  const g = new THREE.Group();
  const c = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.085, 28), std(0xf4efe6, { roughness: 0.3 }))); g.add(c);
  const h = sh(new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 8, 16, Math.PI), std(0xf4efe6, { roughness: 0.3 }))); h.rotation.z = -Math.PI / 2; h.position.x = 0.048; g.add(h);
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.004, 28), std(0x5a3418)); t.position.y = 0.04; g.add(t);
  return g;
}
export function football(r = 0.11) {
  const t = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#e9e6dc'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { g.fillStyle = Math.random() > .5 ? 'rgba(203,198,186,0.5)' : 'rgba(255,255,255,0.45)'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, Math.random() * 4 + 1, 0, 7); g.fill(); }
    g.fillStyle = '#24262b';
    for (let row = 0; row < 5; row++) for (let col = 0; col < 7; col++) {
      const cx0 = (col + (row % 2 ? 0.5 : 0)) * w / 7, cy0 = h * (row + 0.5) / 5, s = 9 + ((row * 5 + col * 3) % 5);
      g.beginPath();
      for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 5 + row * 0.4; const px = cx0 + Math.cos(a) * s, py = cy0 + Math.sin(a) * s; k ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(120,118,110,0.55)'; g.lineWidth = 1.6;
    for (let row = 0; row < 5; row++) { g.beginPath(); g.moveTo(0, h * (row + 1) / 5.6); g.bezierCurveTo(w * 0.35, h * (row + 0.75) / 5.6, w * 0.65, h * (row + 1.25) / 5.6, w, h * (row + 1) / 5.6); g.stroke(); }
  });
  return sh(new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), new THREE.MeshStandardMaterial({ map: t, roughness: 0.58 })));
}
export function book(color = 0x3a6ea5) { const g = new THREE.Group(); g.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 0.21), std(color)))); const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 0.2), std(0xf3efe2)); p.position.x = 0.006; g.add(p); return g; }
export function plate() { return sh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.02, 32), std(0xf2f2ee, { roughness: 0.3 }))); }
export function bag(color = 0x2a6fb0) { const g = new THREE.Group(); g.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.14), std(color)))); const s = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.03), std(0x1d4f7e)); s.position.set(0, -0.07, 0.085); g.add(s); return g; }
export function orange(r = 0.045) { return sh(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), std(0xf08a1c, { roughness: 0.6 }))); }
export function balloon(color = 0xe94b5b) { const g = new THREE.Group(); const b = sh(new THREE.Mesh(new THREE.SphereGeometry(0.16, 32, 24), std(color, { roughness: 0.25 }))); b.scale.y = 1.2; g.add(b); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.5, 6), std(0xdddddd)); t.position.y = -0.4; g.add(t); return g; }
export function pole(h = 3, color = 0x4d5560) { const g = new THREE.Group(); g.add(cyl(0.05, h, color)); g.add(cyl(0.12, 0.08, color)); return g; }

// ---------- buildings ----------
const _tl = new THREE.TextureLoader();
const _wt = {};
async function wallSet(n) { const L = f => _tl.loadAsync('./tex/' + n + '_' + f + '_1k.jpg'); const [d, nr, r] = await Promise.all([L('diff'), L('nor_gl'), L('rough')]);
  for (const t of [d, nr, r]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; } d.colorSpace = THREE.SRGBColorSpace; return { d, nr, r }; }
_wt.a = await wallSet('beige_wall_001'); _wt.b = await wallSet('beige_wall_002');
const _glass = new THREE.MeshStandardMaterial({ color: 0x24394f, roughness: 0.12, metalness: 0.35 });
const _frame = std(0xf0e8d8), _dark = std(0x3d4650), _slab = std(0xd8d0c0), _door = std(0x4a3626), _tank = std(0x8a9199);
const _shut = [std(0x4f7a5a), std(0x7a4f36), std(0x3f6a8a)];
const _rn = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
export function building(w, h, d, color, pos, { windows = true, flat = true } = {}) {
  const g = new THREE.Group(); const rnd = _rn(Math.floor(Math.abs(pos[0] * 131 + pos[2] * 71 + h * 13)) + 7);
  const ws = rnd() < 0.5 ? _wt.a : _wt.b;
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.22), map: tex().stucco.clone(), normalMap: ws.nr.clone(), roughnessMap: ws.r.clone(), roughness: 1, normalScale: new THREE.Vector2(1.7, 1.7) });
  for (const k of ['map', 'normalMap', 'roughnessMap']) { m[k].needsUpdate = true; m[k].repeat.set(k === 'map' ? Math.max(1, w / 3.4) : Math.max(1, w / 2.4), k === 'map' ? Math.max(1, h / 3.4) : Math.max(1, h / 2.4)); }
  g.add(box(w, h, d, color, [0, 0, 0], { material: m }));
  g.add(box(w + 0.16, 0.14, d + 0.16, 0xe8dcc8, [0, h, 0]));
  g.add(box(w + 0.1, 0.5, 0.1, 0xe2d6c0, [0, h + 0.14, d / 2 - 0.05])); g.add(box(w + 0.1, 0.5, 0.1, 0xe2d6c0, [0, h + 0.14, -d / 2 + 0.05]));
  if (w > 3 && rnd() < 0.7) { g.add(cyl(0.45, 0.8, 0x8a9199, [rnd() * w * 0.4 - w * 0.2, h + 0.14, 0])); }
  if (windows) {
    const cols = Math.max(1, Math.floor(w / 1.2)), rows = Math.max(1, Math.floor((h - 1.2) / 1.5));
    for (let r = 0; r < rows; r++) {
      const wy = 1.35 + r * (h - 1.5) / rows;
      g.add(box(w + 0.06, 0.07, 0.06, 0xe6dcc6, [0, wy - 0.14, d / 2 + 0.02]));
      for (let c = 0; c < cols; c++) {
        const wx = -w / 2 + (c + 0.5) * w / cols, shut = rnd() < 0.55, bal = r > 0 && rnd() < 0.4;
        const gl = box(0.5, 0.78, 0.05, 0, [wx, wy, d / 2 - 0.035], { material: _glass }); gl.castShadow = false; g.add(gl);
        g.add(box(0.80, 0.09, 0.22, 0, [wx, wy - 0.09, d / 2 + 0.07], { material: _frame }));
        g.add(box(0.74, 0.09, 0.15, 0, [wx, wy + 0.82, d / 2 + 0.04], { material: _frame }));
        g.add(box(0.09, 0.94, 0.15, 0, [wx - 0.36, wy - 0.03, d / 2 + 0.04], { material: _frame }));
        g.add(box(0.09, 0.94, 0.15, 0, [wx + 0.36, wy - 0.03, d / 2 + 0.04], { material: _frame }));
        g.add(box(0.05, 0.84, 0.09, 0, [wx, wy - 0.03, d / 2 + 0.01], { material: _frame }));
        if (shut) { const sm = _shut[Math.floor(rnd() * 3)]; g.add(box(0.26, 0.84, 0.04, 0, [wx - 0.4, wy - 0.03, d / 2 + 0.02], { material: sm })); g.add(box(0.26, 0.84, 0.04, 0, [wx + 0.4, wy - 0.03, d / 2 + 0.02], { material: sm })); }
        if (bal) { g.add(box(0.98, 0.09, 0.46, 0, [wx, wy - 0.13, d / 2 + 0.22], { material: _slab })); g.add(box(0.98, 0.05, 0.04, 0, [wx, wy + 0.4, d / 2 + 0.42], { material: _dark })); for (let kk = -2; kk <= 2; kk++) g.add(box(0.03, 0.5, 0.03, 0, [wx + kk * 0.22, wy + 0.14, d / 2 + 0.42], { material: _dark })); }
        else if (rnd() < 0.12) g.add(box(0.5, 0.35, 0.3, 0xe9e9e4, [wx, wy + 0.95, d / 2 + 0.12]));
      }
    }
    const dc = Math.floor(rnd() * cols); g.add(box(0.8, 1.7, 0.08, 0, [-w / 2 + (dc + 0.5) * w / cols, 0, d / 2 + 0.01], { material: _door }));
  }
  g.position.set(...pos); return g;
}
// real apartment facade wall: front face at (pos along wall) facing direction rot (0 = faces +z). h = wall height in metres
const _fb = new THREE.Box3();
export function facade(h, x, z, rot = 0, flip = false) {
  const f = inst('modular_urban_apartments_facade', { h }); if (!f) return null;
  _fb.setFromObject(f); const d = _fb.max.z - _fb.min.z;
  const w = new THREE.Group(); f.position.z = -d / 2; if (flip) f.scale.x = -1; w.add(f); w.rotation.y = rot; w.position.set(x, 0, z); return w;
}
export function awning(w = 2.2, color = 'stripe') {
  const t = tex()[color].clone(); t.needsUpdate = true;
  const m = sh(new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 1.1), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })), true, false);
  m.rotation.x = 0.22; return m;
}
export function stall({ w = 2.2, awn = 'stripe', goods = 'melon', seed = 1 } = {}) {
  const g = new THREE.Group();
  g.add(box(w, 0.8, 0.9, 0x8a5a36));
  const top = box(w + 0.1, 0.06, 1.0, 0xa8764a, [0, 0.8, 0]); g.add(top);
  for (const s of [-1, 1]) { g.add(cyl(0.04, 2.3, 0x5b3d26, [s * (w / 2), 0, -0.45])); g.add(cyl(0.04, 2.0, 0x5b3d26, [s * (w / 2), 0, 0.45])); }
  const aw = awning(w + 0.3, awn); aw.position.set(0, 2.2, 0); g.add(aw);
  let r = seed; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 10; i++) {
    const m = goods === 'melon' ? melon(0.13) : goods === 'orange' ? orange(0.07) : melon(0.1);
    const row = Math.floor(i / 5), col = i % 5;
    m.position.set(-w / 2 + 0.3 + col * (w - 0.6) / 4, 0.86 + 0.13 + row * 0.2, -0.15 + row * 0.1 + (rnd() - .5) * 0.1);
    m.userData.fl = true; g.add(m);
  }
  g.userData.top = 0.86;
  return g;
}
export function tree(h = 2.4) {
  { const t = inst('jacaranda_tree', { h: h * 2.1, rot: (h * 97) % 6.28 }); if (t) return t; }
  const g = new THREE.Group();
  g.add(cyl(0.12, h * 0.5, 0x6b4a2e));
  for (const [r, y, x, z] of [[0.9, h * 0.62, 0, 0], [0.7, h * 0.8, 0.35, 0.1], [0.65, h * 0.78, -0.4, -0.1], [0.55, h * 0.95, 0.05, 0.1]]) g.add(ball(r, 0x3f9a4a, [x, y, z]));
  return g;
}
export function lampPost(h = 4) { { const t = inst('street_lamp_01', { h }); if (t) return t; } const g = new THREE.Group(); g.add(cyl(0.06, h, 0x3d4650)); g.add(ball(0.18, 0xfff2c0, [0, h + 0.1, 0], { emissive: 0xffe9a0, emissiveIntensity: 0.6 })); return g; }
// soft floating dust motes for "air" feel
export function bench() { const g = new THREE.Group(); g.add(box(1.6, 0.06, 0.45, 0xa8764a, [0, 0.45, 0])); g.add(box(1.6, 0.4, 0.05, 0xa8764a, [0, 0.52, -0.22])); for (const s of [-1, 1]) g.add(box(0.06, 0.45, 0.4, 0x3d4650, [s * 0.7, 0, 0])); return g; }

// ---------- Earth ----------
function vnoise(seed) {
  const P = new Float32Array(256 * 256); let r = seed;
  for (let i = 0; i < P.length; i++) { r = (r * 16807) % 2147483647; P[i] = r / 2147483647; }
  const at = (x, y) => P[((y & 255) << 8) | (x & 255)];
  const f = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v; };
  return (x, y) => { let s = 0, a = 0.5, fr = 1; for (let o = 0; o < 6; o++) { s += a * f(x * fr, y * fr); a *= 0.5; fr *= 2; } return s; };
}
let EARTH_TEX = null;
export function earthTextures() {
  if (EARTH_TEX) return EARTH_TEX;
  const w = 2048, h = 1024;
  const n = vnoise(7), n2 = vnoise(31);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); const id = g.createImageData(w, h);
  const bump = document.createElement('canvas'); bump.width = w; bump.height = h; const bg = bump.getContext('2d'); const bid = bg.createImageData(w, h);
  const cl = document.createElement('canvas'); cl.width = w; cl.height = h; const cg = cl.getContext('2d'); const cid = cg.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const lat = (y / h - 0.5) * Math.PI;
    const u = x / w * 6, v = y / h * 3;
    // tileable-ish: blend along seam using cos/sin mapping
    const a = x / w * Math.PI * 2;
    const nx = Math.cos(a) * 1.6 + 5, ny = Math.sin(a) * 1.6 + 5;
    const hgt = n(nx * 1.2 + y / h * 3.2, ny * 1.2 + y / h * 2.1) - 0.5 * Math.abs(Math.sin(lat)) * 0.15;
    const land = hgt > 0.5;
    const i = (y * w + x) * 4;
    const polar = Math.abs(lat) > 1.2;
    let col;
    if (polar) col = [240, 246, 250];
    else if (land) {
      const e = (hgt - 0.5) * 6, dry = n2(nx * 2 + 3, ny * 2 + y / h * 4) * (1 - Math.abs(lat) * 0.9);
      col = dry > 0.52 ? [196 + e * 10, 170 + e * 6, 108] : [64 + e * 25, 132 + e * 10, 70];
    } else { const d = Math.min(1, (0.5 - hgt) * 5); col = [18 + (1 - d) * 40, 70 + (1 - d) * 70, 150 + (1 - d) * 60]; }
    id.data[i] = col[0]; id.data[i + 1] = col[1]; id.data[i + 2] = col[2]; id.data[i + 3] = 255;
    const bv = land ? 120 + (hgt - 0.5) * 600 : 30; bid.data[i] = bid.data[i + 1] = bid.data[i + 2] = Math.max(0, Math.min(255, bv)); bid.data[i + 3] = 255;
    const cv = n2(nx * 1.6 + 11 + y / h * 3, ny * 1.6 + 7 + y / h * 3); const al = Math.max(0, Math.min(1, (cv - 0.56) * 3.2)) * 0.8;
    cid.data[i] = cid.data[i + 1] = cid.data[i + 2] = 255; cid.data[i + 3] = al * 235;
  }
  g.putImageData(id, 0, 0); bg.putImageData(bid, 0, 0); cg.putImageData(cid, 0, 0);
  const mk = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  EARTH_TEX = { color: mk(c, true), bump: mk(bump, false), cloud: mk(cl, true) };
  return EARTH_TEX;
}
const TL = new THREE.TextureLoader();
const lt = (u, srgb) => new Promise(res => TL.load(u, t => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t); }, undefined, () => res(null)));
const ETX = { day: await lt('./tex/earth_atmos_2048.jpg', true), nrm: await lt('./tex/earth_normal_2048.jpg'), spec: await lt('./tex/earth_specular_2048.jpg'), cloud: await lt('./tex/earth_clouds_1024.png', true) };
export function earth(r = 1) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(r, 128, 96), new THREE.MeshPhongMaterial({ map: ETX.day, normalMap: ETX.nrm, normalScale: new THREE.Vector2(0.8, 0.8), specularMap: ETX.spec, specular: new THREE.Color(0x335577), shininess: 22 }));
  body.castShadow = body.receiveShadow = true; g.add(body); g.userData.body = body;
  const cloud = new THREE.Mesh(new THREE.SphereGeometry(r * 1.008, 128, 96), new THREE.MeshLambertMaterial({ map: ETX.cloud, transparent: true, opacity: 0.85, depthWrite: false }));
  g.add(cloud); g.userData.cloud = cloud;
  const atm = new THREE.Mesh(new THREE.SphereGeometry(r * 1.06, 64, 48), new THREE.ShaderMaterial({
    transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN, vP; void main(){ vN = normalize(normalMatrix*normal); vP=(modelViewMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 vN, vP; void main(){ vec3 n = normalize(vN); vec3 v = normalize(-vP); float d = abs(dot(n, v)); float f = clamp(pow(clamp(0.62 - d, 0.0, 1.0), 3.0) * 2.2, 0.0, 1.0); if (f != f) f = 0.0; gl_FragColor = vec4(vec3(0.28,0.55,1.0)*f, 1.0); }',
  }));
  g.add(atm);
  return g;
}
export function stars(n = 1500, radius = 60, seed = 5) {
  const pos = new Float32Array(n * 3); let r = seed;
  const rn = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { const th = rn() * 6.283, ph = Math.acos(2 * rn() - 1); pos[i * 3] = radius * Math.sin(ph) * Math.cos(th); pos[i * 3 + 1] = radius * Math.cos(ph); pos[i * 3 + 2] = radius * Math.sin(ph) * Math.sin(th); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const cx = cv.getContext('2d'); const gr = cx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
  const tx = new THREE.CanvasTexture(cv);
  return new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 0.14, map: tx, transparent: true, depthWrite: false, alphaTest: 0.02, sizeAttenuation: true, toneMapped: false }));
}

export function clock7() {
  const g = new THREE.Group();
  const face = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); c.fillStyle = '#c0392b'; c.font = 'bold 120px sans-serif'; c.textAlign = 'center'; c.fillText('7:00', w / 2, h / 2 + 40); });
  const body = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 40), std(0xc8281e, { roughness: 0.4 }))); body.rotation.x = Math.PI / 2; g.add(body);
  const f = new THREE.Mesh(new THREE.CircleGeometry(0.085, 40), new THREE.MeshStandardMaterial({ map: face, emissive: 0xffffff, emissiveMap: face, emissiveIntensity: 0.25 })); f.position.z = 0.032; g.add(f);
  for (const s of [-1, 1]) { const b = sh(new THREE.Mesh(new THREE.SphereGeometry(0.04, 20, 12, 0, 6.283, 0, 1.5), std(0xd9d9d9, { metalness: 1, roughness: 0.3 }))); b.position.set(s * 0.075, 0.09, 0); b.rotation.z = -s * 0.6; g.add(b); }
  return g;
}
