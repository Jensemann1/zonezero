'use strict';
// ZONE ZERO – Prototyp (Test 1). Eigenes Spiel, Three.js r128 + PeerJS.
(() => {
const $ = id => document.getElementById(id);
const TEAMS = [{ name: 'Nordwind', col: 0x3b7bff, css: '#4c8dff' }, { name: 'Glutsand', col: 0xff7a1a, css: '#ff8a33' }];
const CFG = { perTeam: 5, limit: 40, time: 480, respawn: 3, prot: 1.5, sendHz: 15, overTime: 8 };
const WEAPONS = [
  { id: 'vk7', name: 'VK-7', kind: 'Sturmgewehr', lvl: 1, dmg: 24, rate: 0.1, auto: true, mag: 30, reload: 1.9, range: 160, hip: 0.018, ads: 0.0025, moveSpread: 0.03, kick: 0.012, fov: 50, speed: 1, len: 1 },
  { id: 'wespe', name: 'Wespe', kind: 'Maschinenpistole', lvl: 2, dmg: 17, rate: 0.065, auto: true, mag: 35, reload: 1.6, range: 90, hip: 0.024, ads: 0.007, moveSpread: 0.012, kick: 0.008, fov: 58, speed: 1.1, len: 0.75 },
  { id: 'lanze', name: 'Lanze DM-3', kind: 'Präzisionsgewehr', lvl: 3, dmg: 55, rate: 0.32, auto: false, mag: 10, reload: 2.3, range: 220, hip: 0.045, ads: 0.0006, moveSpread: 0.05, kick: 0.03, fov: 30, speed: 0.95, len: 1.3 },
  { id: 'keiler', name: 'Keiler', kind: 'Schrotflinte', lvl: 5, dmg: 13, pellets: 8, rate: 0.8, auto: false, mag: 6, reload: 2.6, range: 35, hip: 0.06, ads: 0.045, moveSpread: 0.01, kick: 0.045, fov: 60, speed: 1, len: 0.9 },
  { id: 'bollwerk', name: 'Bollwerk', kind: 'Leichtes MG', lvl: 7, dmg: 22, rate: 0.085, auto: true, mag: 80, reload: 4.2, range: 170, hip: 0.035, ads: 0.005, moveSpread: 0.04, kick: 0.011, fov: 48, speed: 0.85, len: 1.2 }
];
const PERKS = [
  { id: 'none', name: 'Kein Zusatz', desc: 'Standard', lvl: 1 },
  { id: 'mag', name: 'Extra-Magazin', desc: '+30 % Schuss pro Magazin', lvl: 2 },
  { id: 'vest', name: 'Schutzweste', desc: '125 statt 100 Gesundheit', lvl: 4 },
  { id: 'boots', name: 'Leichte Stiefel', desc: '+8 % Tempo', lvl: 6 },
  { id: 'hands', name: 'Schnelle Hände', desc: 'Nachladen 35 % schneller', lvl: 8 }
];
const WPN = WEAPONS[0]; // Bots
const prog = Object.assign({ xp: 0, w: 'vk7', p: 'none' }, (() => { try { return JSON.parse(store.get('kf_prog') || '{}') || {}; } catch (e) { return {}; } })());
if (typeof prog.xp !== 'number' || !isFinite(prog.xp)) prog.xp = 0;
function levelOf(xp) { let l = 1, need = 500; while (xp >= need) { xp -= need; l++; need = 500 + (l - 1) * 250; } return { l, cur: xp, need }; }
const lvlNow = () => levelOf(prog.xp).l;
const wById = id => WEAPONS.find(w => w.id === id && w.lvl <= lvlNow()) || WEAPONS[0];
const pById = id => PERKS.find(p => p.id === id && p.lvl <= lvlNow()) || PERKS[0];
let W = wById(prog.w), PERK = pById(prog.p);
const maxHp = () => PERK.id === 'vest' ? 125 : 100;
const magSize = () => Math.round(W.mag * (PERK.id === 'mag' ? 1.3 : 1));
function saveProg() { store.set('kf_prog', JSON.stringify(prog)); }
const BOT_NAMES = ['Falke', 'Kiesel', 'Anker', 'Nebel', 'Funke', 'Rost', 'Kran', 'Möwe', 'Dock', 'Brecher', 'Lotse', 'Boje'];
const PR = 0.4, PH = 1.75, EYE = 1.6, GRAV = 22, JUMP = 7.5;
const isTouch = matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches;
const params = new URLSearchParams(location.search);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const r2 = v => Math.round(v * 100) / 100;
const rnd = (a, b) => a + Math.random() * (b - a);
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

// ---------------------------------------------------------------- renderer
// Grafik-Leistung erkennen: ohne Grafikkarte (Software-Rendering) stark vereinfachen
const GPU = (() => { try { const c = document.createElement('canvas'); const x = c.getContext('webgl'); const d = x && x.getExtension('WEBGL_debug_renderer_info'); return d ? String(x.getParameter(d.UNMASKED_RENDERER_WEBGL)) : ''; } catch (e) { return ''; } })();
const SOFTWARE = /Basic Render|SwiftShader|llvmpipe|Software/i.test(GPU);
const QUALITY = (params.get('q') || store.get('kf_q') || (SOFTWARE || isTouch ? 'low' : 'high'));
const HQ = QUALITY === 'high';
const renderer = new THREE.WebGLRenderer({ antialias: HQ && !(THREE.EffectComposer && THREE.Sky), powerPreference: 'high-performance' });
let renderScale = HQ ? Math.min(devicePixelRatio, 1.5) : SOFTWARE ? 0.5 : 0.75;
renderer.setPixelRatio(renderScale);
renderer.setSize(innerWidth, innerHeight);
const SHADOWS = HQ;
renderer.shadowMap.enabled = SHADOWS;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('game').appendChild(renderer.domElement);
// HQ: physikalische Materialien, lineares Licht, Nachbearbeitung (Glühen, Farbe, Vignette)
const FX = HQ && !!(THREE.EffectComposer && THREE.RenderPass && THREE.ShaderPass && THREE.UnrealBloomPass && THREE.Sky);
if (HQ) {
  if (FX) { renderer.toneMapping = THREE.NoToneMapping; renderer.outputEncoding = THREE.LinearEncoding; }
  else { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.outputEncoding = THREE.sRGBEncoding; }
}
const col = h => { const c = new THREE.Color(h); return HQ ? c.convertSRGBToLinear() : c; };
const scene = new THREE.Scene();
const SKY = HQ ? 0xc7b9a6 : 0xa9bccb;
scene.background = col(SKY);
scene.fog = HQ ? new THREE.FogExp2(col(SKY).getHex(), 0.0058) : new THREE.Fog(SKY, 50, 190);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 1500);
camera.rotation.order = 'YXZ';
scene.add(camera);
const SUN_DIR = HQ ? new THREE.Vector3(-0.62, 0.36, 0.7).normalize() : new THREE.Vector3(-45, 70, 30).normalize();
const hemi = new THREE.HemisphereLight(HQ ? col(0xd2d0cc) : 0xdfeaf5, HQ ? col(0x5a4a3a) : 0x4b4036, HQ ? 0.42 : 0.78);
scene.add(hemi);
const sun = new THREE.DirectionalLight(HQ ? col(0xffc58a) : 0xffd8b0, HQ ? 2.6 : 0.9);
sun.position.copy(SUN_DIR).multiplyScalar(90);
if (SHADOWS) {
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  const sc = sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 5; sc.far = 240;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
}
scene.add(sun); scene.add(sun.target);
// Himmel + Umgebungslicht (Spiegelungen) aus dem Himmel
let sky = null;
if (FX) {
  sky = new THREE.Sky(); sky.scale.setScalar(500);
  const u = sky.material.uniforms;
  u.turbidity.value = 6; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.006; u.mieDirectionalG.value = 0.86;
  u.sunPosition.value.copy(SUN_DIR);
  const pm = new THREE.PMREMGenerator(renderer);
  const tmp = new THREE.Scene(); tmp.add(sky);
  scene.environment = pm.fromScene(tmp).texture;
  pm.dispose(); scene.add(sky); scene.background = null;
}
// Nachbearbeitung
let composer = null, finalPass = null;
if (FX) {
  const gl2 = renderer.capabilities.isWebGL2;
  const fl = gl2 && renderer.extensions.has('EXT_color_buffer_float');
  const RT = gl2 && THREE.WebGLMultisampleRenderTarget ? THREE.WebGLMultisampleRenderTarget : THREE.WebGLRenderTarget;
  const rt = new RT(innerWidth * renderScale, innerHeight * renderScale, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: fl ? THREE.HalfFloatType : THREE.UnsignedByteType });
  if (rt.samples !== undefined) rt.samples = 4;
  composer = new THREE.EffectComposer(renderer, rt);
  composer.setPixelRatio(renderScale); composer.setSize(innerWidth, innerHeight);
  composer.addPass(new THREE.RenderPass(scene, camera));
  composer.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.2, 0.5, 1.15));
  finalPass = new THREE.ShaderPass({
    uniforms: { tDiffuse: { value: null }, time: { value: 0 }, exposure: { value: 0.88 }, hurt: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float time, exposure, hurt; varying vec2 vUv;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
      void main(){
        vec3 c = texture2D(tDiffuse, vUv).rgb * exposure;
        c = aces(c);
        c = pow(c, vec3(1.0/2.2));
        float l = dot(c, vec3(0.299,0.587,0.114));
        c = mix(vec3(l), c, 1.1 - hurt*0.8);
        c = mix(c, c*vec3(0.92,1.0,1.06), smoothstep(0.5,0.0,l)*0.6);
        c = mix(c, c*vec3(1.06,1.0,0.92), smoothstep(0.45,1.0,l)*0.5);
        vec2 q = vUv - 0.5; c *= 1.0 - dot(q,q)*0.7;
        float n = fract(sin(dot(vUv*vec2(1733.1,977.7)+time, vec2(12.9898,78.233)))*43758.5453);
        c += (n-0.5)*0.028;
        gl_FragColor = vec4(c,1.0);
      }`
  });
  composer.addPass(finalPass);
}
function resizeView() {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setPixelRatio(renderScale); renderer.setSize(innerWidth, innerHeight);
  if (composer) { composer.setPixelRatio(renderScale); composer.setSize(innerWidth, innerHeight); }
}
addEventListener('resize', resizeView);

// ---------------------------------------------------------------- textures
function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy(); if (HQ) t.encoding = THREE.sRGBEncoding; return t;
}
// Reliefkarte (Normal-Map) aus der Helligkeit einer Textur
function normalTex(src, s = 3) {
  if (!HQ) return null;
  const cv = src.image, w = cv.width, h = cv.height;
  const d = cv.getContext('2d').getImageData(0, 0, w, h).data;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), o = x.createImageData(w, h);
  const H = (i, j) => d[((((j + h) % h) * w) + ((i + w) % w)) * 4 + 1] / 255;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const dx = (H(i - 1, j) - H(i + 1, j)) * s, dy = (H(i, j + 1) - H(i, j - 1)) * s, l = Math.hypot(dx, dy, 1), k = (j * w + i) * 4;
    o.data[k] = (dx / l * 0.5 + 0.5) * 255; o.data[k + 1] = (dy / l * 0.5 + 0.5) * 255; o.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; o.data[k + 3] = 255;
  }
  x.putImageData(o, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.copy(src.repeat);
  t.anisotropy = src.anisotropy; return t;
}
function speckle(g, w, h, a, n) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); } }
function rust(g, w, h, n, a = 0.3) {
  for (let i = 0; i < n; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = 2 + Math.random() * 14;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(110,50,18,${Math.random() * a})`); gr.addColorStop(1, 'rgba(110,50,18,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
const ribTex = canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) {
    const gr = g.createLinearGradient(x, 0, x + 32, 0);
    gr.addColorStop(0, 'rgba(0,0,0,.22)'); gr.addColorStop(0.25, 'rgba(0,0,0,.05)'); gr.addColorStop(0.45, 'rgba(255,255,255,.35)'); gr.addColorStop(0.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.2)');
    g.fillStyle = gr; g.fillRect(x, 0, 32, h);
  }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, w, 12); g.fillRect(0, h - 12, w, 12);
  g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 12, w, 2); g.fillRect(0, h - 14, w, 2);
  rust(g, w, h, 22, 0.22); for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(60,30,10,${Math.random() * .25})`; g.fillRect(Math.random() * w, h - 14 - Math.random() * 40, 2 + Math.random() * 3, 10 + Math.random() * 40); }
  speckle(g, w, h, .25, 1400);
});
const crateTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 42) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y, w, 3); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(80,50,20,${Math.random() * .12})`; g.fillRect(0, y + 3 + Math.random() * 38, w, 1); } }
  g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 22; g.strokeRect(11, 11, w - 22, h - 22);
  g.beginPath(); g.moveTo(16, 16); g.lineTo(w - 16, h - 16); g.stroke();
  g.fillStyle = 'rgba(30,30,30,.55)'; g.font = 'bold 26px monospace'; g.fillText('ZZ-04', 80, 140); speckle(g, w, h, .2, 700);
});
const concTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); speckle(g, w, h, .14, 7000);
  for (let i = 0; i < 20; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .05})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 40, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, h - 30, w, 30);
});
const groundTex = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); speckle(g, w, h, .12, 30000);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .07})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 20 + Math.random() * 90, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1.5;
  for (let i = 0; i < 18; i++) { let x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += rnd(-30, 30); y += rnd(-30, 30); g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 0, w, 4); g.fillRect(0, 0, 4, h); g.fillRect(w / 2, 0, 3, h); g.fillRect(0, h / 2, w, 3);
}, 12, 10);
const ribN = normalTex(ribTex, 2.5), crateN = normalTex(crateTex, 3), concN = normalTex(concTex, 2), groundN = normalTex(groundTex, 2);

// Material-Fabrik: HQ = PBR (Licht/Spiegelung), sonst einfache Lambert-Materialien
function M(o) {
  if (!HQ) return new THREE.MeshLambertMaterial({ color: o.color, map: o.map || null, emissive: o.emissive || 0, transparent: !!o.transparent, opacity: o.opacity ?? 1 });
  const m = new THREE.MeshStandardMaterial({
    color: col(o.color), map: o.map || null, normalMap: o.nmap || null, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0,
    emissive: col(o.emissive || 0), emissiveIntensity: o.ei ?? 1, envMapIntensity: o.env ?? (o.metal ? 0.9 : 0.45), transparent: !!o.transparent, opacity: o.opacity ?? 1
  });
  if (o.nmap) m.normalScale.set(o.ns ?? 1, o.ns ?? 1);
  return m;
}
// Art: [Farbe, Textur, Normal, Kachel-Breite m, Kachel-Höhe m, Rauheit, Metall]
const KIND = {
  c1: [0x9a3b2a, ribTex, ribN, 4.8, 2.6, 0.55, 0.45], c2: [0x2a6574, ribTex, ribN, 4.8, 2.6, 0.55, 0.45], c3: [0xc28c28, ribTex, ribN, 4.8, 2.6, 0.55, 0.45],
  c4: [0x55647a, ribTex, ribN, 4.8, 2.6, 0.55, 0.45], c5: [0x5a6a3a, ribTex, ribN, 4.8, 2.6, 0.55, 0.45],
  cr: [0x9a7444, crateTex, crateN, 1.2, 1.2, 0.85, 0], jb: [HQ ? 0xa9a59b : 0xb8bab4, concTex, concN, 2, 1.1, 0.9, 0], wh: [0x7a848b, ribTex, ribN, 4.8, 5, 0.5, 0.5],
  crane: [0xe2a514, null, null, 1, 1, 0.45, 0.35], wall: [HQ ? 0x76797a : 0x6c767e, concTex, concN, 4, 5, 0.9, 0], deco: [0x4c5762, null, null, 1, 1, 0.9, 0]
};
const mats = {};
for (const k in KIND) { const v = KIND[k]; mats[k] = M({ color: v[0], map: v[1], nmap: v[2], rough: v[5], metal: v[6], ns: 0.8 }); }

// ---------------------------------------------------------------- Kartenwahl
const MAPID = window.ZZ_MAP && (window.ZZ_MAPID === 'alex' || window.ZZ_MAPID === 'bf') ? window.ZZ_MAPID : 'hafen';
const TOWN = MAPID !== 'hafen' ? window.ZZ_MAP : null;
if (MAPID === 'alex') { if (!HQ) scene.fog.far = 420; } else { camera.far = 600; camera.updateProjectionMatrix(); } // Fernsehturm soll von weitem zu sehen sein
// Echtes Gelände (DGM1, © GeoBasis-DE/LGB, dl-de/by-2-0): Höhenraster in Dezimetern, GH(x, z) = Bodenhöhe in m
const HG = (() => {
  const g = TOWN && TOWN.hg; if (!g) return null;
  const bin = atob(g.d), a = new Int16Array(bin.length / 2), dv = new DataView(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) dv.setUint8(i, bin.charCodeAt(i));
  for (let i = 0; i < a.length; i++) a[i] = dv.getInt16(i * 2, true);
  const h = new Float32Array(a.length); for (let i = 0; i < a.length; i++) h[i] = a[i] / 10;
  return { x0: g.x0, z0: g.z0, s: g.s, nx: g.nx, nz: g.nz, h };
})();
function GH(x, z) {
  if (!HG) return 0;
  let fx = (x - HG.x0) / HG.s, fz = (z - HG.z0) / HG.s;
  fx = fx < 0 ? 0 : fx > HG.nx - 1.001 ? HG.nx - 1.001 : fx; fz = fz < 0 ? 0 : fz > HG.nz - 1.001 ? HG.nz - 1.001 : fz;
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * HG.nx + i, H = HG.h;
  return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + HG.nx] * (1 - u) + H[k + HG.nx + 1] * u) * v;
}
const MAPNAME = MAPID === 'alex' ? 'Berlin Alexanderplatz' : TOWN ? 'Bad Freienwalde' : 'Hafen 04';
const MAPW = TOWN ? TOWN.hw * 2 + 2 : 102, MAPH = TOWN ? TOWN.hd * 2 + 2 : 82, MX0 = -MAPW / 2, MZ0 = -MAPH / 2;
// ---------------------------------------------------------------- map: Hafen 04
const boxes = [];
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const geoCache = new Map();
// Quader mit Textur-Koordinaten in Metern (keine verzerrten Texturen)
function sizedBox(w, h, d, tu, tv) {
  const key = [w, h, d, tu, tv].join('|'); let g = geoCache.get(key); if (g) return g;
  g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / tu, uv.getY(k) * dims[f][1] / tv); }
  geoCache.set(key, g); return g;
}
const detail = { post: [], rod: [] };
function addBox(cx, cz, w, d, h, kind, y0 = 0, solid = true) {
  const K = KIND[kind];
  const m = new THREE.Mesh(sizedBox(w, h, d, K[3], K[4]), mats[kind]);
  m.position.set(cx, y0 + h / 2, cz);
  m.castShadow = m.receiveShadow = SHADOWS; scene.add(m);
  if (solid) boxes.push({ min: new THREE.Vector3(cx - w / 2, y0, cz - d / 2), max: new THREE.Vector3(cx + w / 2, y0 + h, cz + d / 2), kind });
  if (HQ && solid && kind[0] === 'c' && kind.length === 2) {
    // Container: Eckpfosten und Türriegel
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) detail.post.push([cx + sx * (w / 2 - 0.06), y0 + h / 2, cz + sz * (d / 2 - 0.06), 0.16, h + 0.02, 0.16]);
    const long = w > d, L = long ? w : d, S = long ? d : w;
    for (let i = 0; i < 4; i++) {
      const o = (i - 1.5) * (S / 4.4);
      if (long) detail.rod.push([cx + L / 2 + 0.03, y0 + h / 2, cz + o, 0.05, h - 0.3, 0.05]); else detail.rod.push([cx + o, y0 + h / 2, cz + L / 2 + 0.03, 0.05, h - 0.3, 0.05]);
    }
  }
}
if (!TOWN) {
const HALF = [
  [-10, -12, 6, 2.5, 2.6, 'c1'], [-17, -3, 2.5, 6, 2.6, 'c2'],
  [-24, 11, 6, 2.5, 2.6, 'c3'], [-24, 11, 6, 2.5, 2.6, 'c4', 2.6],
  [-6, 24, 6, 2.5, 2.6, 'c5'], [-15, 30, 2.5, 6, 2.6, 'c1'], [-30, -14, 2.5, 6, 2.6, 'c4'],
  [-4, -30, 6, 2.5, 2.6, 'c2'], [-4, -30, 6, 2.5, 2.6, 'c3', 2.6], [-34, 26, 6, 2.5, 2.6, 'c5'],
  [-13.6, -12, 1.2, 1.2, 1.2, 'cr'], [-26, -3, 1.2, 1.2, 1.2, 'cr'], [-8, 7, 1.2, 1.2, 1.2, 'cr'], [-8, 8.2, 1.2, 1.2, 1.2, 'cr'],
  [-20.8, 13, 1.2, 1.2, 1.2, 'cr'], [-1, -26.6, 1.2, 1.2, 1.2, 'cr'],
  [-38, -8, 0.8, 6, 1.1, 'jb'], [-38, 8, 0.8, 6, 1.1, 'jb'], [-22, -22, 6, 0.8, 1.1, 'jb'], [-28, 20, 0.8, 5, 1.1, 'jb'], [-12, 16, 5, 0.8, 1.1, 'jb'],
  [-36, -30, 12, 10, 5, 'wh'],
  [-6, -37, 1, 1, 12, 'crane'], [6, -37, 1, 1, 12, 'crane'], [0, -37, 13, 1.2, 1.2, 'crane', 11]
];
for (const b of HALF) { addBox(...b); const m = b.slice(); m[0] = -b[0]; m[1] = -b[1]; addBox(...m); }
addBox(0, 0, 6, 2.5, 2.6, 'c3'); addBox(0, 0, 2.5, 6, 2.6, 'c1', 2.6);
addBox(3.6, 0, 1.2, 1.2, 1.2, 'cr'); addBox(-3.6, 0, 1.2, 1.2, 1.2, 'cr');
// walls
addBox(0, -40.5, 103, 1, 5, 'wall'); addBox(0, 40.5, 103, 1, 5, 'wall'); addBox(-51, 0, 1, 82, 5, 'wall'); addBox(51, 0, 1, 82, 5, 'wall');

}
// ---------------------------------------------------------------- props (Fässer, Paletten, Reifen, Lampen)
const propMats = {
  barrelR: M({ color: 0x8a2a1c, rough: 0.5, metal: 0.55, map: ribTex }), barrelB: M({ color: 0x24506a, rough: 0.5, metal: 0.55, map: ribTex }),
  wood: M({ color: 0x9b7b52, map: crateTex, nmap: crateN, rough: 0.9 }), tire: M({ color: 0x1d1f21, rough: 0.95 }),
  pole: M({ color: 0x5b6168, rough: 0.5, metal: 0.7 }), lamp: M({ color: 0xfff2d0, emissive: 0xffd9a0, ei: HQ ? 6 : 1, rough: 0.3 }),
  warn: M({ color: 0x400000, emissive: 0xff2a10, ei: HQ ? 10 : 1 }), dark: M({ color: 0x1e2226, rough: 0.6, metal: 0.4 })
};
const cylG = new THREE.CylinderGeometry(0.5, 0.5, 1, 18), torG = new THREE.TorusGeometry(0.32, 0.13, 8, 18);
function deco(geo, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = SHADOWS; scene.add(m); return m;
}
function solidOnly(cx, cz, w, d, h) { boxes.push({ min: new THREE.Vector3(cx - w / 2, 0, cz - d / 2), max: new THREE.Vector3(cx + w / 2, h, cz + d / 2), kind: 'prop' }); }
function barrels(x, z, n, red) {
  const off = [[-0.32, -0.3], [0.34, -0.25], [0, 0.32], [0.62, 0.38]];
  for (let i = 0; i < n; i++) { const [ox, oz] = off[i]; deco(cylG, red ? propMats.barrelR : propMats.barrelB, x + ox, 0.45, z + oz, 0.6, 0.9, 0.6, 0, i); }
  solidOnly(x + (n > 3 ? 0.15 : 0), z, n > 3 ? 1.6 : 1.3, 1.3, 0.9);
}
function pallets(x, z, n) {
  for (let i = 0; i < n; i++) { const y = 0.075 + i * 0.16; deco(boxGeo, propMats.wood, x, y, z, 1.2, 0.14, 1.0, 0, (i % 2) * 0.05); }
  deco(boxGeo, propMats.wood, x, n * 0.16 + 0.3, z, 1.0, 0.6, 0.8);
  solidOnly(x, z, 1.25, 1.05, n * 0.16 + 0.6);
}
function tires(x, z, n) { for (let i = 0; i < n; i++) deco(torG, propMats.tire, x, 0.13 + i * 0.25, z, 1, 1, 1.4, Math.PI / 2); solidOnly(x, z, 0.95, 0.95, n * 0.25); }
const lampLights = [];
function lightPole(x, z, face) {
  deco(cylG, propMats.pole, x, 4, z, 0.16, 8, 0.16);
  deco(boxGeo, propMats.pole, x + face * 0.6, 7.9, z, 1.3, 0.12, 0.12);
  deco(boxGeo, propMats.lamp, x + face * 1.15, 7.8, z, 0.5, 0.08, 0.3).castShadow = false;
  solidOnly(x, z, 0.3, 0.3, 8);
}
if (!TOWN) {
const PROPS = [['b', -20.5, -8.5, 3, 1], ['b', -33, 3, 4, 0], ['p', -11, 3, 3], ['p', -26, 28, 2], ['t', -18, 22, 4], ['t', -34, -20, 3],
  ['l', -20, -38.6, 1], ['l', -22, 38.6, 1], ['l', -48.5, -37, 1], ['l', -48.5, 37, 1]];
for (const p of PROPS) for (const s of [1, -1]) {
  const x = p[1] * s, z = p[2] * s;
  if (p[0] === 'b') barrels(x, z, p[3], (p[4] ^ (s < 0)) === 1); else if (p[0] === 'p') pallets(x, z, p[3]); else if (p[0] === 't') tires(x, z, p[3]); else lightPole(x, z, s);
}
// Warnlichter auf den Kränen
for (const s of [1, -1]) deco(new THREE.SphereGeometry(0.18, 10, 8), propMats.warn, 0, 12.4, -37 * s, 1, 1, 1).castShadow = false;
// Container-Details (instanziert = schnell)
function instanced(list, mat) {
  if (!list.length) return;
  const im = new THREE.InstancedMesh(boxGeo, mat, list.length), o = new THREE.Object3D();
  list.forEach((b, i) => { o.position.set(b[0], b[1], b[2]); o.scale.set(b[3], b[4], b[5]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  im.castShadow = im.receiveShadow = SHADOWS; scene.add(im);
}
instanced(detail.post, propMats.dark); instanced(detail.rod, M({ color: 0x8c9196, rough: 0.35, metal: 0.9 }));

}
let waterN = null;
// ground, water, markings
if (!TOWN) {
const ground = new THREE.Mesh(new THREE.PlaneGeometry(104, 84), M({ color: HQ ? 0x86837b : 0x9a9d98, map: groundTex, nmap: groundN, rough: 0.92, ns: 0.6 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = SHADOWS; scene.add(ground);
if (HQ) {
  waterN = normalTex(canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#888'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .25})`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 6 + Math.random() * 22, 2 + Math.random() * 5, 0, 0, 7); g.fill(); } }, 60, 60), 2.5);
}
const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), HQ ? M({ color: 0x1d3a48, nmap: waterN, rough: 0.12, metal: 0.2, env: 1.4, ns: 0.35 }) : new THREE.MeshLambertMaterial({ color: 0x2b4a5d }));
water.rotation.x = -Math.PI / 2; water.position.y = -0.6; scene.add(water);
// Kaimauer-Kante
addBox(0, -42.2, 120, 2.4, 1.2, 'jb', -1.2, false); addBox(0, 42.2, 120, 2.4, 1.2, 'jb', -1.2, false);
addBox(-52.7, 0, 2.4, 87, 1.2, 'jb', -1.2, false); addBox(52.7, 0, 2.4, 87, 1.2, 'jb', -1.2, false);
function flat(x, z, w, d, color, op = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: col(color), transparent: op < 1, opacity: op, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); scene.add(m); return m;
}
if (HQ) {
  // Markierungen mit Licht + Abnutzung
  const paint = canvasTex(256, 32, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) g.clearRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 6, 1 + Math.random() * 4); });
  const line = (x, z, w, d) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: col(0xd8ad2c), map: paint, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.015, z); m.receiveShadow = true; scene.add(m); };
  line(0, -20, 76, 0.25); line(0, 20, 76, 0.25); line(0, 0, 0.25, 30);
} else { flat(0, -20, 76, 0.25, 0xd8b23a); flat(0, 20, 76, 0.25, 0xd8b23a); flat(0, 0, 0.25, 30, 0xd8b23a); }
flat(-45.5, 0, 9, 79, 0x3b7bff, HQ ? 0.1 : 0.16); flat(45.5, 0, 9, 79, 0xff7a1a, HQ ? 0.1 : 0.16);
if (HQ) {
  // Pfützen (spiegeln den Himmel) und Ölflecken
  const blob = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { const x = 64 + rnd(-26, 26), y = 64 + rnd(-26, 26), r = rnd(14, 32); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, '#fff'); gr.addColorStop(0.7, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  blob.encoding = THREE.LinearEncoding;
  const pud = new THREE.MeshStandardMaterial({ color: col(0x1c1e1f), roughness: 0.06, metalness: 0.0, envMapIntensity: 0.75, opacity: 0.85, alphaMap: blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const oil = new THREE.MeshStandardMaterial({ color: col(0x141210), roughness: 0.35, alphaMap: blob, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  let s = 11; const rr = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 26; i++) {
    const x = -46 + rr() * 92, z = -36 + rr() * 72, sz = 1.5 + rr() * 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz * (0.6 + rr() * 0.6)), i % 3 ? pud : oil);
    m.rotation.set(-Math.PI / 2, 0, rr() * 6); m.position.set(x, 0.012, z); m.receiveShadow = true; scene.add(m);
  }
}
// distant skyline (decor, nicht begehbar)
{
  let s = 7; const rr = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 46; i++) {
    const a = rr() * Math.PI * 2, dist = 110 + rr() * 120;
    const x = Math.cos(a) * dist, z = Math.sin(a) * dist;
    const w = Math.round(8 + rr() * 26), h = Math.round(6 + rr() * 34), d = Math.round(8 + rr() * 20);
    addBox(x, z, w, d, h, rr() < .3 ? 'c4' : 'deco', -0.6, false);
    if (rr() < .25) { addBox(x, z, 1.2, 1.2, h + 14, 'crane', -0.6, false); if (HQ) deco(boxGeo, propMats.warn, x, h + 13.6, z, 0.5, 0.5, 0.5).castShadow = false; }
  }
}

}
// ---------------------------------------------------------------- Fototexturen (Poly Haven, CC0)
const TL = new THREE.TextureLoader();
function photo(name) {
  const ld = (suf, srgb) => { const t = TL.load('tex/' + name + '_' + suf + '.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); if (srgb && HQ) t.encoding = THREE.sRGBEncoding; return t; };
  return { map: ld('diff', true), nmap: HQ ? ld('nor') : null, arm: HQ ? ld('arm') : null };
}
function PM(name, o = {}) {
  const p = photo(name), m = M(Object.assign({ color: 0xffffff }, o, { map: p.map, nmap: p.nmap }));
  if (HQ && p.arm) { m.roughnessMap = p.arm; m.roughness = o.rough ?? 1; if (o.metal) { m.metalnessMap = p.arm; m.metalness = 1; } }
  return m;
}
// ---------------------------------------------------------------- Karte: Bad Freienwalde (OpenStreetMap)
function buildTown(T) {
  const HW = T.hw, HD = T.hd;
  const pts = (a, s) => { const o = []; for (let i = s; i + 1 < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
  // Boden: Gehwegpflaster überall, darüber Straßen, Grün, Plätze
  const paveTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 * 16; x < w; x += 32) { g.fillStyle = `rgba(0,0,0,${0.04 + Math.random() * 0.08})`; g.fillRect(x + 1, y + 1, 30, 30); }
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    speckle(g, w, h, .1, 2500);
  }, 1, 1);
  const asphTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); speckle(g, w, h, .16, 26000); for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .08})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 60, 0, 7); g.fill(); } });
  const grassTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '40,70,10' : '255,255,200'},${Math.random() * .18})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 2 + Math.random() * 3); } });
  const matPave = PM('concrete_pavers', { color: 0xd8d4cc });
  const matAsph = PM('asphalt_02', { color: 0xb0b0b0 });
  const matFoot = PM('concrete_pavers', { color: 0xa8a49c });
  const matPlaza = PM('cobblestone_square', { color: 0xf0ece4 });
  const matGrass = PM('leafy_grass', { color: 0xc8d8b0 });
  const matWood = PM('forest_ground_04', { color: 0xd0d0c0 });
  const matWater = M({ color: 0x24404a, rough: 0.08, metal: 0.2, env: 1.3 });
  for (const m of [matPave, matAsph, matFoot, matPlaza, matGrass, matWood, matWater]) { m.polygonOffset = true; }
  matPlaza.polygonOffsetFactor = -2;
  matPave.polygonOffsetFactor = 0; matGrass.polygonOffsetFactor = -1; matWood.polygonOffsetFactor = -1; matFoot.polygonOffsetFactor = -2; matAsph.polygonOffsetFactor = -3; matWater.polygonOffsetFactor = -3;
  if (HG) {
    const st = HQ ? 1 : 2, nx = Math.floor((HG.nx - 1) / st) + 1, nz = Math.floor((HG.nz - 1) / st) + 1;
    const p = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), idx = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = HG.x0 + i * st * HG.s, z = HG.z0 + j * st * HG.s;
      p[k * 3] = x; p[k * 3 + 1] = HG.h[j * st * HG.nx + i * st]; p[k * 3 + 2] = z; uv[k * 2] = x * 0.5; uv[k * 2 + 1] = -z * 0.5;
      if (i < nx - 1 && j < nz - 1) idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
    }
    // Luftbild (amtlich, 20 cm) als Grundboden, wo die Karte eins hat; aus der Nähe mit feiner Bodenstruktur
    const AIR = { bf: { f: 'tex/bf_luftbild.jpg', x0: -350, z0: -420, x1: 350, z1: 420 } }[MAPID];
    let gMat = matPave;
    if (AIR) {
      for (let k = 0; k < nx * nz; k++) { uv[k * 2] = (p[k * 3] - AIR.x0) / (AIR.x1 - AIR.x0); uv[k * 2 + 1] = 1 - (p[k * 3 + 2] - AIR.z0) / (AIR.z1 - AIR.z0); }
      const at = TL.load(AIR.f); at.anisotropy = renderer.capabilities.getMaxAnisotropy(); if (HQ) at.encoding = THREE.sRGBEncoding;
      gMat = M({ color: 0xffffff, map: at, rough: 0.95 }); gMat.polygonOffset = true; gMat.polygonOffsetFactor = 1;
      const dt = TL.load('tex/detail_ground.jpg'); dt.wrapS = dt.wrapT = THREE.RepeatWrapping;
      gMat.onBeforeCompile = sh => {
        sh.uniforms.detailMap = { value: dt };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vDUv;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvDUv = position.xz * 0.45;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D detailMap; varying vec2 vDUv;')
          .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 0.35 + 1.3 * texture2D(detailMap, vDUv).r * (0.75 + 0.25 * texture2D(detailMap, vDUv * 0.13).r);');
      };
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const ground = new THREE.Mesh(g, gMat); ground.receiveShadow = SHADOWS; scene.add(ground);
    // weit außen flacher Rand auf mittlerer Randhöhe, damit der Horizont nicht leer ist
    const rim = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), AIR ? M({ color: 0x6f7560, rough: 1 }) : matPave); rim.rotation.x = -Math.PI / 2; let mn = 1e9; for (const v of HG.h) if (v < mn) mn = v; rim.position.y = mn - 0.5; scene.add(rim);
  } else {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), matPave);
    const gu = ground.geometry.attributes.uv; for (let i = 0; i < gu.count; i++) gu.setXY(i, gu.getX(i) * 800, gu.getY(i) * 800);
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = SHADOWS; scene.add(ground);
  }
  // lange Dreiecke so lange teilen, bis jede Kante kürzer als 2 m ist (folgt dann dem Gelände)
  function drape(pos, uv) {
    if (!HG) return [pos, uv];
    const P = [], U = [], L2 = 4;
    const rec = (a, b, c, d) => {
      const e = [[a, b], [b, c], [c, a]].map(([m, n]) => (m[0] - n[0]) ** 2 + (m[1] - n[1]) ** 2);
      const k = e.indexOf(Math.max(...e));
      if (e[k] <= L2 || d > 14) { for (const v of [a, b, c]) { P.push(v[0], v[1]); U.push(v[2], v[3]); } return; }
      const [m, n, o] = k === 0 ? [a, b, c] : k === 1 ? [b, c, a] : [c, a, b], mid = [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2, (m[2] + n[2]) / 2, (m[3] + n[3]) / 2];
      if (k === 0) { rec(a, mid, c, d + 1); rec(mid, b, c, d + 1); } else if (k === 1) { rec(a, b, mid, d + 1); rec(a, mid, c, d + 1); } else { rec(a, b, mid, d + 1); rec(mid, b, c, d + 1); }
    };
    for (let i = 0; i < pos.length; i += 6) rec([pos[i], pos[i + 1], uv[i], uv[i + 1]], [pos[i + 2], pos[i + 3], uv[i + 2], uv[i + 3]], [pos[i + 4], pos[i + 5], uv[i + 4], uv[i + 5]], 0);
    return [P, U];
  }
  function flatMesh(pos, uv, mat, y) {
    if (!pos.length) return;
    [pos, uv] = drape(pos, uv); if (HG) y += 0.06;
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(pos.length / 2 * 3); for (let i = 0, j = 0; i < pos.length; i += 2, j += 3) { p[j] = pos[i]; p[j + 1] = y + GH(pos[i], pos[i + 1]); p[j + 2] = pos[i + 1]; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = SHADOWS; scene.add(m);
  }
  // Flächen (Rasen, Wald, Plätze, Wasser)
  const areaBuf = { k: [[], [], matGrass, 0.02], g: [[], [], matGrass, 0.02], w: [[], [], matWood, 0.02], p: [[], [], matPlaza, 0.03], water: [[], [], matWater, 0.03] };
  for (const a of T.a) {
    const B = areaBuf[a[0]]; if (!B) continue;
    const P = pts(a, 1).map(p => new THREE.Vector2(p[0], p[1]));
    if (P.length > 2 && P[0].equals(P[P.length - 1])) P.pop();
    if (P.length < 3) continue;
    const tri = THREE.ShapeUtils.triangulateShape(P, []), sc = a[0] === 'p' ? 0.3 : 0.25;
    for (const t of tri) { const tt = THREE.ShapeUtils.isClockWise([P[t[0]], P[t[1]], P[t[2]]]) ? t : [t[0], t[2], t[1]]; for (const k of [tt[0], tt[2], tt[1]]) { B[0].push(P[k].x, P[k].y); B[1].push(P[k].x * sc, P[k].y * sc); } }
  }
  // Straßen und Wege als Bänder mit runden Ecken
  const roadBuf = { 1: [[], [], matAsph, 0.04], 0: [[], [], matFoot, 0.035], 2: [[], [], matWater, 0.04] };
  for (const r of T.r) {
    const B = roadBuf[r[1]], hw = r[0] / 2, P = pts(r, 2), sc = r[1] === 1 ? 0.22 : 0.35;
    const push = (x, z) => { B[0].push(x, z); B[1].push(x * sc, z * sc); };
    for (let i = 0; i + 1 < P.length; i++) {
      const [x0, z0] = P[i], [x1, z1] = P[i + 1], dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * hw, nz = dx / l * hw;
      push(x0 + nx, z0 + nz); push(x1 + nx, z1 + nz); push(x1 - nx, z1 - nz);
      push(x0 + nx, z0 + nz); push(x1 - nx, z1 - nz); push(x0 - nx, z0 - nz);
    }
    if (r[1] !== 2) for (const [x, z] of P) for (let k = 0; k < 10; k++) { const a0 = k / 10 * Math.PI * 2, a1 = (k + 1) / 10 * Math.PI * 2; push(x, z); push(x + Math.cos(a1) * hw, z + Math.sin(a1) * hw); push(x + Math.cos(a0) * hw, z + Math.sin(a0) * hw); }
  }
  for (const B of [...Object.values(areaBuf), ...Object.values(roadBuf)]) flatMesh(B[0], B[1], B[2], B[3]);
  // Bordsteine entlang der Fahrbahnen sind zu teuer – stattdessen dunkle Fahrbahnkante über Normal-Map
  // ---------------- Häuser: Fassaden mit Fenstern, Satteldächer
  // Fassade: echter Putz (Foto) + Fenster mit Laibung, Sims und Sprossen
  const WX0 = 0.3, WX1 = 0.7, WY0 = 0.2, WY1 = 0.8; // Fensterbereich (Anteil der Kachel)
  function drawFacade(g, w, h, img) {
    if (img) g.drawImage(img, 0, 0, w, h); else { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); speckle(g, w, h, .08, 4000); }
    const x0 = WX0 * w, x1 = WX1 * w, y0 = WY0 * h, y1 = WY1 * h;
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x0 - 14, y0 - 14, x1 - x0 + 28, y1 - y0 + 28);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x0 - 14, y1 + 8, x1 - x0 + 28, 14);
    g.fillStyle = '#d8d4cc'; g.fillRect(x0 - 18, y1 + 2, x1 - x0 + 36, 12);
    g.fillStyle = '#2b2f33'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#a8bccc'); gr.addColorStop(0.45, '#3c4a58'); gr.addColorStop(1, '#161c22');
    g.fillStyle = gr; g.fillRect(x0 + 8, y0 + 8, x1 - x0 - 16, y1 - y0 - 16);
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x0 + 8, y0 + 8, x1 - x0 - 16, 14); g.fillRect(x0 + 8, y0 + 8, 10, y1 - y0 - 16);
    g.fillStyle = '#f2efe8'; g.fillRect((x0 + x1) / 2 - 4, y0 + 8, 8, y1 - y0 - 16); g.fillRect(x0 + 8, y0 + (y1 - y0) * 0.36, x1 - x0 - 16, 8);
    g.strokeStyle = '#f2efe8'; g.lineWidth = 6; g.strokeRect(x0 + 5, y0 + 5, x1 - x0 - 10, y1 - y0 - 10);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, h - 4, w, 4);
  }
  const facTex = canvasTex(512, 512, (g, w, h) => drawFacade(g, w, h, null));
  const facNorC = document.createElement('canvas'); facNorC.width = facNorC.height = 512;
  const facRoughC = document.createElement('canvas'); facRoughC.width = facRoughC.height = 512;
  function drawFacMaps(nImg, aImg) {
    const n = facNorC.getContext('2d'), r = facRoughC.getContext('2d'), w = 512, h = 512, x0 = WX0 * w, x1 = WX1 * w, y0 = WY0 * h, y1 = WY1 * h;
    if (nImg) n.drawImage(nImg, 0, 0, w, h); else { n.fillStyle = 'rgb(128,128,255)'; n.fillRect(0, 0, w, h); }
    n.fillStyle = 'rgb(128,128,255)'; n.fillRect(x0 - 14, y0 - 14, x1 - x0 + 28, y1 - y0 + 28);
    n.fillStyle = 'rgb(40,128,200)'; n.fillRect(x0 - 2, y0, 10, y1 - y0); n.fillStyle = 'rgb(216,128,200)'; n.fillRect(x1 - 8, y0, 10, y1 - y0);
    n.fillStyle = 'rgb(128,216,200)'; n.fillRect(x0, y0 - 2, x1 - x0, 10); n.fillStyle = 'rgb(128,40,200)'; n.fillRect(x0, y1 - 8, x1 - x0, 10);
    if (aImg) { r.drawImage(aImg, 0, 0, w, h); } else { r.fillStyle = '#e0e0e0'; r.fillRect(0, 0, w, h); }
    r.fillStyle = 'rgb(0,10,0)'; r.fillRect(x0 + 8, y0 + 8, x1 - x0 - 16, y1 - y0 - 16);
  }
  drawFacMaps(null, null);
  const facNor = new THREE.CanvasTexture(facNorC), facRough = new THREE.CanvasTexture(facRoughC);
  for (const t of [facNor, facRough]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); }
  {
    const ld = (f, cb) => { const im = new Image(); im.onload = () => cb(im); im.src = 'tex/' + f; };
    ld('beige_wall_001_diff.jpg', im => { drawFacade(facTex.image.getContext('2d'), 512, 512, im); facTex.needsUpdate = true; });
    if (HQ) { let ni = null, ai = null; const go = () => { if (ni && ai) { drawFacMaps(ni, ai); facNor.needsUpdate = facRough.needsUpdate = true; } };
      ld('beige_wall_001_nor.jpg', im => { ni = im; go(); }); ld('beige_wall_001_arm.jpg', im => { ai = im; go(); }); }
  }
  const shopTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); speckle(g, w, h, .08, 2500);
    g.fillStyle = '#2a2e33'; g.fillRect(20, 60, 216, 196);
    const gr = g.createLinearGradient(0, 64, 0, 256); gr.addColorStop(0, '#8aa0b0'); gr.addColorStop(1, '#1c242c'); g.fillStyle = gr; g.fillRect(28, 68, 200, 188);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 30, w, 22);
  });
  const roofTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y, w, 3); for (let x = (y / 16 % 2) * 10; x < w; x += 20) { g.fillStyle = `rgba(0,0,0,${Math.random() * .15})`; g.fillRect(x, y + 3, 19, 13); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(x, y + 3, 1, 13); } }
    speckle(g, w, h, .2, 1500);
  });
  const flatRoofTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); speckle(g, w, h, .2, 9000); });
  const wallMatT = M({ color: 0xffffff, map: facTex, rough: 0.85 }), shopMat = M({ color: 0xffffff, map: shopTex, rough: 0.6 });
  if (HQ) { wallMatT.roughnessMap = facRough; wallMatT.roughness = 1; wallMatT.metalness = 0; wallMatT.envMapIntensity = 0.9; wallMatT.normalMap = facNor; }
  wallMatT.vertexColors = true; shopMat.vertexColors = true;
  const roofMat = PM('clay_roof_tiles_02'); roofMat.vertexColors = true;
  const flatMat = M({ color: 0x55585a, map: flatRoofTex, rough: 0.95 });
  const PLASTER = [0xfff4e0, 0xf4e2c0, 0xe4e8e0, 0xffe2c4, 0xe0d0b8, 0xfffaf0, 0xd8bfa4, 0xf0e8d0];
  const ROOFC = [0xffffff, 0xf0e0d8, 0xd8c8c0, 0x8a8890, 0xffe8e0];
  const W = { p: [], u: [], c: [] }, S = { p: [], u: [], c: [] }, Rf = { p: [], u: [], c: [] }, F = { p: [], u: [] };
  // Fassaden-Baukasten: 0 Altbau (Putz), 1 Plattenbau (Betonplatten), 2 Glas/Büro – Stil steckt in b[1] >> 3
  const WP = { p: [], u: [], c: [] }, WG = { p: [], u: [], c: [] }, WS = [W, WP, WG];
  const plattTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#c9c4b8'; g.fillRect(0, 0, w, h); speckle(g, w, h, .12, 9000);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(60,50,40,${Math.random() * .06})`; g.fillRect(Math.random() * w, 0, 2 + Math.random() * 6, h); } // Regenspuren
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, w, 5); g.fillRect(0, 0, 5, h); // Plattenfugen
    const x0 = 0.22 * w, x1 = 0.78 * w, y0 = 0.3 * h, y1 = 0.78 * h;
    g.fillStyle = '#5a5850'; g.fillRect(x0 - 8, y0 - 8, x1 - x0 + 16, y1 - y0 + 16);
    const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#9fb2c0'); gr.addColorStop(0.5, '#3a4652'); gr.addColorStop(1, '#141a20');
    g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = '#e8e6e0'; g.fillRect(x0 + (x1 - x0) * 0.62, y0, 7, y1 - y0); g.fillRect(x0, y0, x1 - x0, 6); g.fillRect(x0, y1 - 6, x1 - x0, 6);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x0 - 10, y1 + 8, x1 - x0 + 20, 10);
  });
  const glasTex = canvasTex(512, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#8ea6b8'); gr.addColorStop(0.5, '#3e5466'); gr.addColorStop(1, '#22323e');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a3036'; g.fillRect(0, h * 0.8, w, h * 0.2); // Brüstungsband
    g.fillStyle = '#b8bec4'; for (let x = 0; x <= w; x += w / 2) g.fillRect(x - 5, 0, 10, h); g.fillRect(0, h * 0.8 - 5, w, 10); g.fillRect(0, 0, w, 6);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(0, h * 0.8); g.lineTo(w * 0.35, 0); g.lineTo(w * 0.55, 0); g.lineTo(w * 0.2, h * 0.8); g.fill();
  });
  const plattMat = M({ color: 0xffffff, map: plattTex, rough: 0.9 }), glasMat = M({ color: 0xffffff, map: glasTex, rough: 0.15, metal: 0.4, env: 1.2 });
  plattMat.vertexColors = true; glasMat.vertexColors = true;
  const PLATTC = [0xffffff, 0xf0ece0, 0xe4e8ec, 0xfff0dc, 0xdcd8d0, 0xf4f4f4, 0xe8dcc8, 0xd8dce0], GLASC = [0xffffff, 0xe0ecf4, 0xd8e4e0, 0xf0f0f8, 0xe8e8e8, 0xd0dcec, 0xf0e8e0, 0xe4f0f4];
  const tmpC = new THREE.Color();
  function quad(Bf, a, b, c, d, ua, ub, uc, ud, colr) { for (const [v, u] of [[a, ua], [b, ub], [c, uc], [a, ua], [c, uc], [d, ud]]) { Bf.p.push(v[0], v[1], v[2]); Bf.u.push(u[0], u[1]); if (Bf.c) Bf.c.push(colr.r, colr.g, colr.b); } }
  function tri3(Bf, a, b, c, ua, ub, uc, colr) { for (const [v, u] of [[a, ua], [b, ub], [c, uc]]) { Bf.p.push(v[0], v[1], v[2]); Bf.u.push(u[0], u[1]); if (Bf.c) Bf.c.push(colr.r, colr.g, colr.b); } }
  function obb(P) {
    let best = null;
    for (let i = 0; i < P.length; i++) {
      const [ax, az] = P[i], [bx, bz] = P[(i + 1) % P.length], l = Math.hypot(bx - ax, bz - az); if (l < 0.5) continue;
      const ux = (bx - ax) / l, uz = (bz - az) / l; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
      for (const [x, z] of P) { const s = x * ux + z * uz, t = -x * uz + z * ux; a0 = Math.min(a0, s); a1 = Math.max(a1, s); b0 = Math.min(b0, t); b1 = Math.max(b1, t); }
      const ar = (a1 - a0) * (b1 - b0); if (!best || ar < best.ar) best = { ar, ux, uz, a0, a1, b0, b1 };
    }
    return best;
  }
  const polyArea = P => { let s = 0; for (let i = 0; i < P.length; i++) { const [x0, z0] = P[i], [x1, z1] = P[(i + 1) % P.length]; s += x0 * z1 - x1 * z0; } return s / 2; };
  for (let bi = 0; bi < T.b.length; bi++) {
    const b = T.b[bi], kind = b[2]; let P = pts(b, 3); if (P.length < 3) continue;
    const [lo, hi] = T.bz ? T.bz[bi] : [0, 0], h = b[0] + hi; // Wände ab Geländetiefstpunkt lo, Erdgeschoss auf hi
    if (polyArea(P) < 0) P = P.reverse();
    const sty = Math.min(2, b[1] >> 3), Wb = WS[sty];
    const wc = tmpC.set((sty === 1 ? PLATTC : sty === 2 ? GLASC : PLASTER)[b[1] & 7]); if (HQ) wc.convertSRGBToLinear(); const wcol = wc.clone();
    const big = Math.abs(polyArea(P)) > 400, onStreet = !big && h > 6 && sty === 0;
    if (kind !== 1 && kind !== 3) {
      let perim = 0;
      for (let i = 0; i < P.length; i++) {
        const [x0, z0] = P[i], [x1, z1] = P[(i + 1) % P.length], l = Math.hypot(x1 - x0, z1 - z0);
        const u0 = perim / 3.2, u1 = (perim + l) / 3.2; perim += l;
        const gH = onStreet ? hi + 3.4 : lo;
        if (onStreet) { quad(S, [x0, hi, z0], [x1, hi, z1], [x1, gH, z1], [x0, gH, z0], [u0, 0], [u1, 0], [u1, 1], [u0, 1], wcol); if (hi - lo > 0.05) quad(W, [x0, lo, z0], [x1, lo, z1], [x1, hi, z1], [x0, hi, z0], [u0, 0.02], [u1, 0.02], [u1, 0.08], [u0, 0.08], wcol); }
        quad(Wb, [x0, gH, z0], [x1, gH, z1], [x1, h, z1], [x0, h, z0], [u0, (gH - hi) / 3.2], [u1, (gH - hi) / 3.2], [u1, (h - hi) / 3.2], [u0, (h - hi) / 3.2], wcol);
      }
    }
    // Dach: Satteldach bei rechteckigen Häusern, sonst flach
    const o = obb(P), rc = tmpC.set(ROOFC[(b[1] * 7 + P.length) % ROOFC.length]); if (HQ) rc.convertSRGBToLinear(); const rcol = rc.clone();
    const rect = o && Math.abs(polyArea(P)) / o.ar > 0.82 && (o.b1 - o.b0) < 16 && kind !== 1 && b[0] < 16 && sty === 0;
    if (rect) {
      const L = o.a1 - o.a0, Wd = o.b1 - o.b0, alongA = L >= Wd;
      const toW = (s, t, y) => [s * o.ux - t * o.uz, y, s * o.uz + t * o.ux];
      const rh = Math.min(Wd, L) * (kind === 2 ? 0.9 : 0.5), ov = 0.35;
      if (alongA) {
        const s0 = o.a0 - ov, s1 = o.a1 + ov, t0 = o.b0 - ov, t1 = o.b1 + ov, tm = (o.b0 + o.b1) / 2, sl = Math.hypot(tm - t0, rh) / 2.5;
        quad(Rf, toW(s0, t0, h - 0.25), toW(s1, t0, h - 0.25), toW(s1, tm, h + rh), toW(s0, tm, h + rh), [0, 0], [L / 2.5, 0], [L / 2.5, sl], [0, sl], rcol);
        quad(Rf, toW(s1, t1, h - 0.25), toW(s0, t1, h - 0.25), toW(s0, tm, h + rh), toW(s1, tm, h + rh), [0, 0], [L / 2.5, 0], [L / 2.5, sl], [0, sl], rcol);
        tri3(W, toW(o.a0, o.b1, h), toW(o.a0, o.b0, h), toW(o.a0, tm, h + rh), [0, h / 3.2], [Wd / 3.2, h / 3.2], [Wd / 6.4, (h + rh) / 3.2], wcol);
        tri3(W, toW(o.a1, o.b0, h), toW(o.a1, o.b1, h), toW(o.a1, tm, h + rh), [0, h / 3.2], [Wd / 3.2, h / 3.2], [Wd / 6.4, (h + rh) / 3.2], wcol);
      } else {
        const s0 = o.a0 - ov, s1 = o.a1 + ov, t0 = o.b0 - ov, t1 = o.b1 + ov, sm = (o.a0 + o.a1) / 2, sl = Math.hypot(sm - s0, rh) / 2.5;
        quad(Rf, toW(s1, t0, h - 0.25), toW(s1, t1, h - 0.25), toW(sm, t1, h + rh), toW(sm, t0, h + rh), [0, 0], [Wd / 2.5, 0], [Wd / 2.5, sl], [0, sl], rcol);
        quad(Rf, toW(s0, t1, h - 0.25), toW(s0, t0, h - 0.25), toW(sm, t0, h + rh), toW(sm, t1, h + rh), [0, 0], [Wd / 2.5, 0], [Wd / 2.5, sl], [0, sl], rcol);
        tri3(W, toW(o.a0, o.b0, h), toW(o.a1, o.b0, h), toW(sm, o.b0, h + rh), [0, h / 3.2], [L / 3.2, h / 3.2], [L / 6.4, (h + rh) / 3.2], wcol);
        tri3(W, toW(o.a1, o.b1, h), toW(o.a0, o.b1, h), toW(sm, o.b1, h + rh), [0, h / 3.2], [L / 3.2, h / 3.2], [L / 6.4, (h + rh) / 3.2], wcol);
      }
    } else {
      const V = P.map(p => new THREE.Vector2(p[0], p[1]));
      for (const t of THREE.ShapeUtils.triangulateShape(V, [])) {
        const tt = THREE.ShapeUtils.isClockWise([V[t[0]], V[t[1]], V[t[2]]]) ? t : [t[0], t[2], t[1]];
        for (const k of [tt[0], tt[2], tt[1]]) { F.p.push(V[k].x, h, V[k].y); F.u.push(V[k].x / 4, V[k].y / 4); }
      }
      // Attika-Rand
      if (kind !== 1) for (let i = 0; i < P.length; i++) { const [x0, z0] = P[i], [x1, z1] = P[(i + 1) % P.length]; quad(W, [x0, h, z0], [x1, h, z1], [x1, h + 0.5, z1], [x0, h + 0.5, z0], [0, 0.95], [0.1, 0.95], [0.1, 0.99], [0, 0.99], wcol); }
    }
  }
  function mk(Bf, mat, cast = true) {
    if (!Bf.p.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Bf.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Bf.u, 2));
    if (Bf.c) g.setAttribute('color', new THREE.Float32BufferAttribute(Bf.c, 3));
    g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = cast && SHADOWS; m.receiveShadow = SHADOWS; scene.add(m);
  }
  wallMatT.side = THREE.DoubleSide; roofMat.side = THREE.DoubleSide; flatMat.side = THREE.DoubleSide; shopMat.side = THREE.DoubleSide;
  plattMat.side = glasMat.side = THREE.DoubleSide;
  mk(W, wallMatT); mk(WP, plattMat); mk(WG, glasMat); mk(S, shopMat); mk(Rf, roofMat); mk(F, flatMat);
  // ---------------- Bäume (instanziert)
  const trunkG = new THREE.CylinderGeometry(0.16, 0.24, 1, 7), crownG = new THREE.IcosahedronGeometry(1, 1);
  const leafTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,${Math.random() < .5 ? 40 : 0},0,${Math.random() * .35})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 0, 7); g.fill(); } });
  const trunkM = PM('bark_brown_02');
  // Laubkrone aus Blatt-Karten (Alpha), Normalen kugelförmig nach außen = weiches Licht wie echtes Laub
  const leafCards = canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      const x = w / 2 + (Math.random() - 0.5) * w * 0.9 * Math.sqrt(Math.random()) * 1.1, y = h / 2 + (Math.random() - 0.5) * h * 0.9 * Math.sqrt(Math.random()) * 1.1;
      if (Math.hypot(x - w / 2, y - h / 2) > w * 0.46) continue;
      const l = 10 + Math.random() * 12, a = Math.random() * 7, sh = Math.random();
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = `rgb(${40 + sh * 50 | 0},${70 + sh * 70 | 0},${20 + sh * 25 | 0})`;
      g.beginPath(); g.ellipse(0, 0, l, l * 0.42, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(20,35,10,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke();
      g.restore();
    }
    g.strokeStyle = 'rgba(60,45,30,.9)'; g.lineWidth = 3; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(w / 2, h / 2); const a = i * 0.9; g.lineTo(w / 2 + Math.cos(a) * w * 0.3, h / 2 + Math.sin(a) * h * 0.3); g.stroke(); }
  });
  if (HQ) leafCards.encoding = THREE.sRGBEncoding;
  const crownM = HQ ? new THREE.MeshStandardMaterial({ map: leafCards, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, metalness: 0, envMapIntensity: 0.35, color: 0xffffff })
    : new THREE.MeshLambertMaterial({ map: leafCards, alphaTest: 0.45, side: THREE.DoubleSide, color: 0xc8d4b0 });
  {
    const P = [], N = [], U = [], I = []; let rs = 7;
    const rr = () => { rs = (rs * 16807) % 2147483647; return rs / 2147483647; };
    for (let k = 0; k < 16; k++) {
      const c = new THREE.Vector3(rr() - 0.5, rr() - 0.5, rr() - 0.5).multiplyScalar(1.1), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rr() * 6.3, rr() * 6.3, rr() * 6.3)), sz = 0.75 + rr() * 0.35, b = P.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = new THREE.Vector3(u * sz, v * sz, 0).applyQuaternion(q).add(c); P.push(p.x, p.y, p.z);
        const n = p.clone().normalize(); N.push(n.x, n.y + 0.3, n.z); U.push((u + 1) / 2, (v + 1) / 2);
      }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    g.attributes.normal.array.forEach((v, i, a) => { if (i % 3 === 2) { const l = Math.hypot(a[i - 2], a[i - 1], a[i]); a[i - 2] /= l; a[i - 1] /= l; a[i] /= l; } });
    crownG.dispose(); var cardG = g;
  }
  const nT = T.t.length, it = new THREE.InstancedMesh(trunkG, trunkM, nT), ic = new THREE.InstancedMesh(cardG, crownM, nT * 3), o3 = new THREE.Object3D();
  if (SHADOWS) ic.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafCards, alphaTest: 0.45 });
  T.t.forEach(([x, z], i) => {
    const r = ((Math.sin(x * 12.9 + z * 78.2) * 43758.5) % 1 + 1) % 1, th = 3 + r * 2.5, cr = 2.2 + r * 1.6;
    const gy = GH(x, z) - 0.2; o3.position.set(x, gy + th / 2, z); o3.scale.set(1, th, 1); o3.rotation.set(0, 0, 0); o3.updateMatrix(); it.setMatrixAt(i, o3.matrix);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + r * 6;
      o3.position.set(x + Math.cos(a) * cr * 0.35, gy + th + cr * (0.55 + k * 0.25), z + Math.sin(a) * cr * 0.35); o3.scale.setScalar(cr * 0.85 * (1 - k * 0.15)); o3.rotation.set(r, a, 0); o3.updateMatrix(); ic.setMatrixAt(i * 3 + k, o3.matrix); if (ic.setColorAt) ic.setColorAt(i * 3 + k, tmpC.setHSL(0.17 + r * 0.1, 0.35, 0.68 + ((r * 7.3) % 1) * 0.2));
    }
  });
  it.castShadow = ic.castShadow = SHADOWS; it.receiveShadow = ic.receiveShadow = SHADOWS; scene.add(it, ic);
  // ---------------- Hecken / Mauern
  const hedgeM = M({ color: 0x3d5a26, map: leafTex, rough: 1 }), murM = M({ color: 0x8a8070, map: concTex, rough: 0.95 });
  for (const br of T.bar) {
    const P = pts(br, 1), mat = br[0] === 'h' ? hedgeM : murM, hh = br[0] === 'h' ? 1.4 : br[0] === 'f' ? 1.3 : 1.2;
    for (let i = 0; i + 1 < P.length; i++) {
      const [x0, z0] = P[i], [x1, z1] = P[i + 1], l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.2) continue;
      const m = new THREE.Mesh(boxGeo, mat); m.scale.set(br[0] === 'h' ? 0.9 : 0.3, hh, l); const gy = Math.min(GH(x0, z0), GH(x1, z1)); m.scale.y = hh + Math.abs(GH(x0, z0) - GH(x1, z1)); m.position.set((x0 + x1) / 2, gy + m.scale.y / 2, (z0 + z1) / 2); m.rotation.y = Math.atan2(x1 - x0, z1 - z0);
      m.castShadow = m.receiveShadow = SHADOWS; scene.add(m);
    }
  }
  // ---------------- Wahrzeichen: Fernsehturm
  for (const lm of T.lm || []) {
    if (lm[0] !== 'tv') continue;
    const [, x, z, H] = lm, gy = GH(x, z), cm = M({ color: 0xd8d6d0, map: concTex, rough: 0.8 }), km = M({ color: 0x9aa0a6, rough: 0.25, metal: 0.8, env: 1.4 });
    const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, gy + y, z); m.castShadow = m.receiveShadow = SHADOWS; scene.add(m); return m; };
    add(new THREE.CylinderGeometry(4.5, 16, 200, 32, 1, true), cm, 100);           // Schaft
    add(new THREE.CylinderGeometry(5, 5, 8, 24), cm, 194);                          // Hals
    add(new THREE.SphereGeometry(16, 40, 28), km, 212);                              // Kugel
    add(new THREE.CylinderGeometry(15.4, 15.4, 4, 40), M({ color: 0x24282c, rough: 0.2, metal: 0.3 }), 214); // Fensterband
    add(new THREE.CylinderGeometry(3.2, 3.6, 22, 16), cm, 238);                     // Antennenfuß
    const ant = add(new THREE.CylinderGeometry(1.2, 2, H - 249, 10), M({ color: 0xe8e0d8, rough: 0.6 }), 249 + (H - 249) / 2);
    for (let k = 0; k < 6; k++) add(new THREE.CylinderGeometry(1.35, 1.35, 6, 10), M({ color: 0xc83a2a, rough: 0.6 }), 260 + k * 18);
    const r = new THREE.PointLight(0xff2010, 2, 60); r.position.set(x, gy + H, z); scene.add(r);
    boxes.push({ min: new THREE.Vector3(x - 11, gy - 2, z - 11), max: new THREE.Vector3(x + 11, gy + 200, z + 11), kind: 'bld' });
  }
  // ---------------- Kollision aus dem Raster (unsichtbar)
  T.rects.forEach((q, i) => { const z = T.rz ? T.rz[i] : [0, q[4]]; boxes.push({ min: new THREE.Vector3(q[0], z[0], q[1]), max: new THREE.Vector3(q[2], z[1], q[3]), kind: 'bld' }); });
  // ---------------- Sperrzone: Bauzäune am Rand
  const fenceTex = canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#ddd'; g.lineWidth = 2; for (let i = -w; i < w * 2; i += 12) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); } g.lineWidth = 8; g.strokeRect(0, 0, w, h); });
  const fenceM = HQ ? new THREE.MeshStandardMaterial({ map: fenceTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.5, color: col(0xb8bcc0) }) : new THREE.MeshLambertMaterial({ map: fenceTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide });
  const footM = M({ color: 0xc23a22, rough: 0.7 });
  const edge = (x0, z0, x1, z1) => {
    const l = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(l / 3.5);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, ry = Math.atan2(x1 - x0, z1 - z0);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(l / n, 2), fenceM); p.position.set(x, GH(x, z) + 1.1, z); p.rotation.y = ry + Math.PI / 2; p.castShadow = SHADOWS; scene.add(p);
      const f = new THREE.Mesh(boxGeo, footM); f.scale.set(0.25, 0.15, 0.6); f.position.set(x0 + (x1 - x0) * i / n, GH(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n) + 0.075, z0 + (z1 - z0) * i / n); f.rotation.y = ry + Math.PI / 2; scene.add(f);
    }
    boxes.push({ min: new THREE.Vector3(Math.min(x0, x1) - 0.3, -50, Math.min(z0, z1) - 0.3), max: new THREE.Vector3(Math.max(x0, x1) + 0.3, 200, Math.max(z0, z1) + 0.3), kind: 'wall' });
  };
  edge(-HW, -HD, HW, -HD); edge(-HW, HD, HW, HD); edge(-HW, -HD, -HW, HD); edge(HW, -HD, HW, HD);
}
if (TOWN) buildTown(TOWN);
// ---------------------------------------------------------------- begehbare Häuser: gedrehte Quader (OBB)
const OBBS = [];
function buildInteriors(list) {
  const plankTex = canvasTex(256, 256, (g, w, h) => {
    for (let i = 0; i < 8; i++) { const v = 120 + ((i * 53) % 40); g.fillStyle = `rgb(${v},${v * 0.72 | 0},${v * 0.48 | 0})`; g.fillRect(0, i * 32, w, 32); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, i * 32, w, 2); const o = (i * 97) % w; g.fillRect(o, i * 32, 2, 32); }
    for (let k = 0; k < 400; k++) { g.fillStyle = `rgba(60,35,15,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 30 + Math.random() * 60, 1); }
  });
  if (HQ) plankTex.encoding = THREE.sRGBEncoding;
  const mats = [PM('beige_wall_001', { color: 0xffffff, ns: 1.6 }), M({ color: 0xffffff, map: plankTex, rough: 0.75 }), PM('concrete_wall_008', { color: 0xb0aca4 })];
  const buf = [[], [], []].map(() => ({ p: [], n: [], u: [], i: [], c: [] }));
  // Putzfarbe je Haus (Haus = begehbares Gebäude, in dessen Grundriss der Quader liegt)
  const HOUSES = [], TINT = [0xf2e6d0, 0xe8d4b4, 0xdfe2da, 0xf0d6bc, 0xd8c8b0, 0xf4efe4, 0xcfb79c, 0xe6dcc4, 0xc9cfc8, 0xe9c9a8];
  if (TOWN && TOWN.b) TOWN.b.forEach((b, i) => { if (b[2] !== 3) return; const P = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 3; k + 1 < b.length; k += 2) { P.push([b[k], b[k + 1]]); x0 = Math.min(x0, b[k]); x1 = Math.max(x1, b[k]); z0 = Math.min(z0, b[k + 1]); z1 = Math.max(z1, b[k + 1]); } HOUSES.push({ i, P, x0: x0 - 1, x1: x1 + 1, z0: z0 - 1, z1: z1 + 1 }); });
  const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  const owner = (x, z) => { let best = -1; for (const h of HOUSES) { if (x < h.x0 || x > h.x1 || z < h.z0 || z > h.z1) continue; best = h.i; if (inPoly(h.P, x, z)) return h.i; } return best; };
  const tc = new THREE.Color();
  // Fensteröffnungen erkennen: gleiche Wandsäule, Lücke zwischen Brüstung und Sturz
  const cols = new Map(), WINS = [];
  for (const q of list) {
    const [cx, cz, hx, hz, ux, uz, y0, y1, m] = q; if (m !== 0) continue;
    const k = cx.toFixed(2) + ',' + cz.toFixed(2) + ',' + hx.toFixed(2) + ',' + hz.toFixed(2); let a = cols.get(k); if (!a) cols.set(k, a = []); a.push(q);
  }
  for (const a of cols.values()) {
    a.sort((p, q) => p[6] - q[6]);
    const [cx, cz, hx, hz, ux, uz] = a[0], alongU = hz <= 0.2 && hx > hz, hw = alongU ? hx : hz, th = alongU ? hz : hx;
    if (th > 0.2 || hw < 0.35 || hw > 0.95) continue;
    const dx = alongU ? ux : -uz, dz = alongU ? uz : ux;
    for (let i = 0; i + 1 < a.length; i++) { const g0 = a[i][7], g1 = a[i + 1][6]; if (g1 - g0 > 0.9 && g1 - g0 < 2.2) WINS.push([cx, cz, dx, dz, hw, g0, g1, th]); }
  }
  if (TOWN && !(TOWN.gl && TOWN.gl.length) && WINS.length) TOWN.gl = WINS.map(w => [w[0], w[1], w[2], w[3], w[4], w[5], w[6], owner(w[0], w[1])]); // Karten ohne Scheiben bekommen welche
  if (WINS.length) {
    const fr = new THREE.InstancedMesh(boxGeo, M({ color: 0xece9e2, rough: 0.45, env: 0.6 }), WINS.length * 6), si = new THREE.InstancedMesh(boxGeo, PM('concrete_wall_008', { color: 0xc8c4bc }), WINS.length), o = new THREE.Object3D();
    let n = 0;
    const bx = (w, a, y, ax, ay, az, mesh, idx) => { o.position.set(w[0] + w[2] * a, y, w[1] + w[3] * a); o.rotation.set(0, Math.atan2(-w[3], w[2]), 0); o.scale.set(ax, ay, az); o.updateMatrix(); mesh.setMatrixAt(idx, o.matrix); };
    WINS.forEach((w, i) => {
      const [, , , , hw, y0, y1, th] = w, h = y1 - y0, ym = (y0 + y1) / 2;
      bx(w, -hw + 0.035, ym, 0.07, h, 0.12, fr, n++); bx(w, hw - 0.035, ym, 0.07, h, 0.12, fr, n++);
      bx(w, 0, y1 - 0.035, hw * 2, 0.07, 0.12, fr, n++); bx(w, 0, y0 + 0.035, hw * 2, 0.07, 0.12, fr, n++);
      bx(w, 0, ym, 0.05, h, 0.08, fr, n++); bx(w, 0, y0 + h * 0.7, hw * 2, 0.05, 0.08, fr, n++);
      bx(w, 0, y0 - 0.02, hw * 2 + 0.14, 0.05, th * 2 + 0.16, si, i);
    });
    fr.receiveShadow = si.receiveShadow = SHADOWS; si.castShadow = SHADOWS; scene.add(fr, si);
  }
  for (const q of list) {
    const [cx, cz, hx, hz, ux, uz, y0, y1, m] = q;
    const vx = -uz, vz = ux; // lokale z-Achse
    const ob = { o: 1, cx, cz, hx, hz, ux, uz, min: new THREE.Vector3(), max: new THREE.Vector3(), kind: 'ob', st: 0 };
    const ex = Math.abs(ux) * hx + Math.abs(vx) * hz, ez = Math.abs(uz) * hx + Math.abs(vz) * hz;
    ob.min.set(cx - ex, y0, cz - ez); ob.max.set(cx + ex, y1, cz + ez); OBBS.push(ob);
    const B = buf[m] || buf[0], W = (a, b, y) => [cx + a * ux + b * vx, y, cz + a * uz + b * vz];
    const face = (c0, c1, c2, c3, nx, ny, nz, uw, vh) => {
      const s = B.p.length / 3; for (const c of [c0, c1, c2, c3]) B.p.push(c[0], c[1], c[2]);
      for (let k = 0; k < 4; k++) B.n.push(nx, ny, nz);
      for (const c of [c0, c1, c2, c3]) { const d = ny === 0 ? 0.8 + 0.2 * Math.min(1, Math.max(0, (c[1] - gy0) / 3)) : 1; B.c.push(tc.r * d, tc.g * d, tc.b * d); }
      B.u.push(uw[0], vh[0], uw[1], vh[0], uw[1], vh[1], uw[0], vh[1]); B.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
    };
    const T = m === 1 ? 2.5 : 2.2; // Texturgröße in m
    const gy0 = GH(cx, cz);
    if (m === 0) { const ow = owner(cx, cz); tc.set(TINT[((ow < 0 ? 0 : ow) * 7) % TINT.length]); if (HQ) tc.convertSRGBToLinear(); } else tc.setRGB(1, 1, 1);
    const ua = q => q / T;
    // Seiten +x/-x (lokal), +z/-z, oben, unten
    const cv = cx * vx + cz * vz; // weltfeste Texturlage, damit benachbarte Wandstücke nahtlos sind
    face(W(hx, hz, y0), W(hx, -hz, y0), W(hx, -hz, y1), W(hx, hz, y1), ux, 0, uz, [ua(-cv - hz), ua(-cv + hz)], [ua(y0), ua(y1)]);
    face(W(-hx, -hz, y0), W(-hx, hz, y0), W(-hx, hz, y1), W(-hx, -hz, y1), -ux, 0, -uz, [ua(cv - hz), ua(cv + hz)], [ua(y0), ua(y1)]);
    face(W(-hx, hz, y0), W(hx, hz, y0), W(hx, hz, y1), W(-hx, hz, y1), vx, 0, vz, [ua(cx * ux + cz * uz - hx), ua(cx * ux + cz * uz + hx)], [ua(y0), ua(y1)]);
    face(W(hx, -hz, y0), W(-hx, -hz, y0), W(-hx, -hz, y1), W(hx, -hz, y1), -vx, 0, -vz, [ua(cx * ux + cz * uz - hx), ua(cx * ux + cz * uz + hx)], [ua(y0), ua(y1)]);
    face(W(-hx, hz, y1), W(hx, hz, y1), W(hx, -hz, y1), W(-hx, -hz, y1), 0, 1, 0, [ua(-hx), ua(hx)], [ua(-hz), ua(hz)]);
    if (y0 > 0.01) face(W(-hx, -hz, y0), W(hx, -hz, y0), W(hx, hz, y0), W(-hx, hz, y0), 0, -1, 0, [ua(-hx), ua(hx)], [ua(-hz), ua(hz)]);
  }
  buf.forEach((B, k) => {
    if (!B.i.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); g.setIndex(B.i);
    if (k === 0) { g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3)); mats[0].vertexColors = true; }
    if (HQ) g.setAttribute('uv2', g.attributes.uv);
    const mesh = new THREE.Mesh(g, mats[k]); mesh.castShadow = mesh.receiveShadow = SHADOWS; scene.add(mesh);
  });
}
if (TOWN && TOWN.ob) buildInteriors(TOWN.ob);
// ---------------------------------------------------------------- Fensterscheiben: durchsichtig, zerbrechen bei Schuss oder Durchspringen
const GLS = [], GLG = new Map(), GLC = 6; let glassMesh = null;
const shards = [];
if (TOWN && TOWN.gl && TOWN.gl.length) {
  const mat = HQ ? new THREE.MeshStandardMaterial({ color: col(0xcfe4ee), roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.22, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false })
    : new THREE.MeshLambertMaterial({ color: 0xbfd8e4, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
  glassMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, TOWN.gl.length);
  const o3 = new THREE.Object3D();
  TOWN.gl.forEach((q, i) => {
    const [x, z, dx, dz, hw, y0, y1] = q;
    GLS.push({ x, z, dx, dz, hw, y0, y1, ok: true });
    o3.position.set(x, (y0 + y1) / 2, z); o3.rotation.set(0, Math.atan2(-dz, dx), 0); o3.scale.set(hw * 2, y1 - y0, 1); o3.updateMatrix(); glassMesh.setMatrixAt(i, o3.matrix);
    const k = Math.floor(x / GLC) * 4096 + Math.floor(z / GLC); let a = GLG.get(k); if (!a) GLG.set(k, a = []); a.push(i);
  });
  glassMesh.renderOrder = 2; scene.add(glassMesh);
  const shG = new THREE.PlaneGeometry(0.12, 0.09), shM = new THREE.MeshBasicMaterial({ color: 0xdcecf4, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false });
  for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(shG, shM); m.visible = false; scene.add(m); shards.push({ m, v: new THREE.Vector3(), r: new THREE.Vector3(), life: 0 }); }
}
let shardI = 0;
function sGlass(vol) {
  if (!AC || vol < 0.03) return; const t = AC.currentTime;
  const n = AC.createBufferSource(); n.buffer = noiseBuf; const f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500;
  const g = AC.createGain(); g.gain.setValueAtTime(0.7 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + 0.3);               // Bruch
  for (let i = 0; i < 26; i++) {                                                            // klirrende Scherben
    const tt = t + 0.02 + Math.pow(Math.random(), 1.6) * 0.75, o = AC.createOscillator(), gg = AC.createGain();
    o.type = 'sine'; o.frequency.value = 2200 + Math.random() * 5200;
    gg.gain.setValueAtTime(0.0001, t); gg.gain.setValueAtTime(0.1 * vol * (0.4 + Math.random()), tt); gg.gain.exponentialRampToValueAtTime(0.0005, tt + 0.03 + Math.random() * 0.09);
    o.connect(gg); gg.connect(master); o.start(tt); o.stop(tt + 0.14);
  }
  const n2 = AC.createBufferSource(); n2.buffer = noiseBuf; const f2 = AC.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 5200; f2.Q.value = 1.2;
  const g2 = AC.createGain(); g2.gain.setValueAtTime(0.0001, t); g2.gain.linearRampToValueAtTime(0.25 * vol, t + 0.08); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
  n2.connect(f2); f2.connect(g2); g2.connect(master); n2.start(t); n2.stop(t + 0.4);       // Rieseln
}
function breakGlass(i, local) {
  const q = GLS[i]; if (!q || !q.ok) return;
  q.ok = false; tmpM4.makeScale(0, 0, 0); glassMesh.setMatrixAt(i, tmpM4); glassMesh.instanceMatrix.needsUpdate = true;
  const d = Math.hypot(q.x - camera.position.x, q.z - camera.position.z); sGlass(clamp(1 - d / 60, 0, 1));
  for (let k = 0; k < 14; k++) {
    const sh = shards[shardI++ % shards.length]; if (!sh) break; const a = (Math.random() - 0.5) * 2 * q.hw;
    sh.m.position.set(q.x + q.dx * a, q.y0 + Math.random() * (q.y1 - q.y0), q.z + q.dz * a); sh.m.visible = true; sh.life = 1.6;
    const s = (Math.random() - 0.5) * 5; sh.v.set(-q.dz * s + (Math.random() - .5), Math.random() * 2, q.dx * s + (Math.random() - .5)); sh.r.set(Math.random() * 9, Math.random() * 9, Math.random() * 9);
  }
  if (local) pushEvent({ ty: 'gl', n: i });
}
const tmpM4 = new THREE.Matrix4();
function updateShards(dt) {
  for (const s of shards) if (s.life > 0) {
    s.life -= dt; s.v.y -= GRAV * dt; s.m.position.addScaledVector(s.v, dt);
    const gy = GH(s.m.position.x, s.m.position.z) + 0.02; if (s.m.position.y < gy) { s.m.position.y = gy; s.v.set(0, 0, 0); s.r.set(0, 0, 0); }
    s.m.rotation.x += s.r.x * dt; s.m.rotation.y += s.r.y * dt; if (s.life <= 0) s.m.visible = false;
  }
}
// Schuss durch Scheiben: alle getroffenen Scheiben bis zur Entfernung t zerbrechen (Kugel fliegt weiter)
function glassRay(o, d, maxT) {
  if (!GLS.length) return;
  const ex = o.x + d.x * maxT, ez = o.z + d.z * maxT, n = Math.ceil(maxT / GLC) + 1;
  const seenC = new Set();
  for (let k = 0; k <= n; k++) {
    const x = o.x + (ex - o.x) * k / n, z = o.z + (ez - o.z) * k / n;
    for (let ax = -1; ax <= 1; ax++) for (let az = -1; az <= 1; az++) {
      const key = (Math.floor(x / GLC) + ax) * 4096 + Math.floor(z / GLC) + az; if (seenC.has(key)) continue; seenC.add(key);
      const a = GLG.get(key); if (!a) continue;
      for (const i of a) {
        const q = GLS[i]; if (!q.ok) continue;
        const nx = -q.dz, nz = q.dx, den = d.x * nx + d.z * nz; if (Math.abs(den) < 1e-6) continue;
        const t = ((q.x - o.x) * nx + (q.z - o.z) * nz) / den; if (t <= 0 || t > maxT) continue;
        const hx = o.x + d.x * t - q.x, hz = o.z + d.z * t - q.z, hy = o.y + d.y * t;
        if (Math.abs(hx * q.dx + hz * q.dz) <= q.hw && hy >= q.y0 && hy <= q.y1) breakGlass(i, true);
      }
    }
  }
}
// Körper berührt Scheibe (rein- oder rausspringen)
function glassBody(e) {
  if (!GLS.length) return;
  const p = e.pos, cx = Math.floor(p.x / GLC), cz = Math.floor(p.z / GLC);
  for (let ax = -1; ax <= 1; ax++) for (let az = -1; az <= 1; az++) {
    const a = GLG.get((cx + ax) * 4096 + cz + az); if (!a) continue;
    for (const i of a) {
      const q = GLS[i]; if (!q.ok) continue;
      const rx = p.x - q.x, rz = p.z - q.z;
      if (Math.abs(rx * -q.dz + rz * q.dx) < PR + 0.05 && Math.abs(rx * q.dx + rz * q.dz) < q.hw + PR * 0.5 && p.y + PH > q.y0 && p.y < q.y1) breakGlass(i, true);
    }
  }
}

// ---------------------------------------------------------------- spawns & nav
const SPAWNS = [[], []];
if (TOWN) { SPAWNS[0] = TOWN.sp[0]; SPAWNS[1] = TOWN.sp[1]; }
else for (let z = -20; z <= 30; z += 5) for (const x of [-46, -43]) { SPAWNS[0].push([x, z]); SPAWNS[1].push([-x, -z]); }
// Raster-Index für schnelle Kollision (viele Hausteile auf der Stadtkarte)
const GC = 6, GRID = new Map(); let gStamp = 1;
for (const b of boxes.concat(OBBS)) {
  b.st = 0;
  for (let cx = Math.floor(b.min.x / GC); cx <= Math.floor(b.max.x / GC); cx++) for (let cz = Math.floor(b.min.z / GC); cz <= Math.floor(b.max.z / GC); cz++) {
    const k = cx * 4096 + cz; let a = GRID.get(k); if (!a) GRID.set(k, a = []); a.push(b);
  }
}
const nearOut = [];
function near(x0, z0, x1, z1) {
  nearOut.length = 0; gStamp++;
  for (let cx = Math.floor(x0 / GC); cx <= Math.floor(x1 / GC); cx++) for (let cz = Math.floor(z0 / GC); cz <= Math.floor(z1 / GC); cz++) {
    const a = GRID.get(cx * 4096 + cz); if (!a) continue;
    for (const b of a) if (b.st !== gStamp) { b.st = gStamp; nearOut.push(b); }
  }
  return nearOut;
}
const tp = new THREE.Vector3();
function obLocal(b, x, z) { const dx = x - b.cx, dz = z - b.cz; obL.x = dx * b.ux + dz * b.uz; obL.z = -dx * b.uz + dz * b.ux; return obL; }
const obL = { x: 0, z: 0 };
function hitsBox(p, b, y) {
  if (b.o) { if (!(y + PH > b.min.y && y < b.max.y)) return false; const l = obLocal(b, p.x, p.z); return Math.abs(l.x) < b.hx + PR && Math.abs(l.z) < b.hz + PR; }
  return p.x + PR > b.min.x && p.x - PR < b.max.x && p.z + PR > b.min.z && p.z - PR < b.max.z && y + PH > b.min.y && y < b.max.y; }
function blockedAt(x, y, z) { tp.set(x, y, z); for (const b of near(x - 1, z - 1, x + 1, z + 1)) if (hitsBox(tp, b, y)) return true; return false; }
const NAV = TOWN ? TOWN.nav : [];
if (!TOWN) for (let x = -46; x <= 46; x += 3) for (let z = -37; z <= 37; z += 3) {
  let ok = true;
  for (const b of boxes) if (b.min.y < 1.8 && x + 1 > b.min.x && x - 1 < b.max.x && z + 1 > b.min.z && z - 1 < b.max.z) { ok = false; break; }
  if (ok) NAV.push([x, z]);
}

// ---------------------------------------------------------------- physics & rays
function physics(e, dt) {
  if (OBBS.length) {
    const n = Math.ceil(Math.max(Math.hypot(e.vel.x, e.vel.z), Math.abs(e.vel.y)) * dt / 0.12);
    if (n > 1) { for (let i = 0; i < Math.min(n, 8); i++) physics1(e, dt / Math.min(n, 8)); glassBody(e); return; }
  }
  physics1(e, dt);
  glassBody(e);
}
function physics1(e, dt) {
  e.vel.y = Math.max(e.vel.y - GRAV * dt, -30);
  const p = e.pos;
  if (e.vel.x) {
    let nx = p.x + e.vel.x * dt;
    for (const b of near(Math.min(p.x, nx) - 1, p.z - 1, Math.max(p.x, nx) + 1, p.z + 1).slice()) {
      if (b.o) continue; tp.set(nx, p.y, p.z); if (!hitsBox(tp, b, p.y)) continue;
      const step = b.max.y - p.y;
      if (e.onGround && step > 0 && step <= 0.55 && !blockedAt(nx, b.max.y + 0.01, p.z)) { p.y = b.max.y + 0.001; continue; }
      nx = e.vel.x > 0 ? b.min.x - PR - 0.001 : b.max.x + PR + 0.001;
    }
    p.x = nx;
  }
  if (e.vel.z) {
    let nz = p.z + e.vel.z * dt;
    for (const b of near(p.x - 1, Math.min(p.z, nz) - 1, p.x + 1, Math.max(p.z, nz) + 1).slice()) {
      if (b.o) continue; tp.set(p.x, p.y, nz); if (!hitsBox(tp, b, p.y)) continue;
      const step = b.max.y - p.y;
      if (e.onGround && step > 0 && step <= 0.55 && !blockedAt(p.x, b.max.y + 0.01, nz)) { p.y = b.max.y + 0.001; continue; }
      nz = e.vel.z > 0 ? b.min.z - PR - 0.001 : b.max.z + PR + 0.001;
    }
    p.z = nz;
  }
  if (OBBS.length) for (const b of near(p.x - 1, p.z - 1, p.x + 1, p.z + 1).slice()) {
    if (!b.o || !hitsBox(p, b, p.y)) continue;
    const step = b.max.y - p.y;
    if (e.onGround && step > 0 && step <= 0.55 && !blockedAt(p.x, b.max.y + 0.01, p.z)) { p.y = b.max.y + 0.001; continue; }
    const l = obLocal(b, p.x, p.z); let lx = l.x, lz = l.z;
    const px = b.hx + PR - Math.abs(lx), pz = b.hz + PR - Math.abs(lz);
    if (px < pz) lx = Math.sign(lx || 1) * (b.hx + PR + 0.001); else lz = Math.sign(lz || 1) * (b.hz + PR + 0.001);
    p.x = b.cx + lx * b.ux - lz * b.uz; p.z = b.cz + lx * b.uz + lz * b.ux;
  }
  let y = p.y + e.vel.y * dt; e.onGround = false;
  for (const b of near(p.x - 1, p.z - 1, p.x + 1, p.z + 1)) {
    tp.set(p.x, y, p.z); if (!hitsBox(tp, b, y)) continue;
    if (e.vel.y <= 0) { y = b.max.y; e.vel.y = 0; e.onGround = true; } else { y = b.min.y - PH - 0.001; e.vel.y = 0; }
  }
  const gy = GH(p.x, p.z);
  if (y <= gy) { y = gy; e.vel.y = 0; e.onGround = true; }
  else if (HG && e.vel.y <= 0 && e.wasGround && y - gy < 0.45) { y = gy; e.vel.y = 0; e.onGround = true; } // bergab am Boden bleiben
  e.wasGround = e.onGround;
  p.y = y;
}
function rayBox(o, d, min, max, maxT) {
  let t0 = 0, t1 = maxT;
  for (const a of ['x', 'y', 'z']) {
    if (Math.abs(d[a]) < 1e-9) { if (o[a] < min[a] || o[a] > max[a]) return -1; continue; }
    const inv = 1 / d[a]; let ta = (min[a] - o[a]) * inv, tb = (max[a] - o[a]) * inv;
    if (ta > tb) { const t = ta; ta = tb; tb = t; }
    if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t1 < t0) return -1;
  }
  return t0;
}
const roO = new THREE.Vector3(), roD = new THREE.Vector3(), roMin = new THREE.Vector3(), roMax = new THREE.Vector3();
function rayOb(o, d, b, maxT) {
  const dx = o.x - b.cx, dz = o.z - b.cz;
  roO.set(dx * b.ux + dz * b.uz, o.y, -dx * b.uz + dz * b.ux); roD.set(d.x * b.ux + d.z * b.uz, d.y, -d.x * b.uz + d.z * b.ux);
  roMin.set(-b.hx, b.min.y, -b.hz); roMax.set(b.hx, b.max.y, b.hz);
  return rayBox(roO, roD, roMin, roMax, maxT);
}
function worldRay(o, d, maxT) {
  let best = maxT;
  if (!HG) { if (d.y < -1e-6) { const t = -o.y / d.y; if (t > 0 && t < best) best = t; } }
  else { // Gelände in 1-m-Schritten abtasten, Treffer per Halbierung verfeinern
    let tp = 0, inAir = o.y - GH(o.x, o.z);
    for (let t = 1; t <= best + 1 && inAir > 0; t += 1) {
      const tt = Math.min(t, best), y = o.y + d.y * tt - GH(o.x + d.x * tt, o.z + d.z * tt);
      if (y <= 0) { let a = tp, b = tt; for (let k = 0; k < 8; k++) { const m = (a + b) / 2; if (o.y + d.y * m - GH(o.x + d.x * m, o.z + d.z * m) > 0) a = m; else b = m; } best = b; break; }
      tp = tt; if (tt >= best) break;
    }
  }
  // Zellen entlang des Strahls ablaufen (2D-DDA), früh abbrechen
  gStamp++;
  let cx = Math.floor(o.x / GC), cz = Math.floor(o.z / GC);
  const sx = d.x > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1;
  const tdx = Math.abs(d.x) > 1e-9 ? GC / Math.abs(d.x) : 1e9, tdz = Math.abs(d.z) > 1e-9 ? GC / Math.abs(d.z) : 1e9;
  let tmx = Math.abs(d.x) > 1e-9 ? ((d.x > 0 ? (cx + 1) * GC - o.x : o.x - cx * GC) / Math.abs(d.x)) : 1e9;
  let tmz = Math.abs(d.z) > 1e-9 ? ((d.z > 0 ? (cz + 1) * GC - o.z : o.z - cz * GC) / Math.abs(d.z)) : 1e9;
  let tcur = 0;
  for (let n = 0; n < 400 && tcur <= best; n++) {
    const a = GRID.get(cx * 4096 + cz);
    if (a) for (const b of a) { if (b.st === gStamp) continue; b.st = gStamp; const t = b.o ? rayOb(o, d, b, best) : rayBox(o, d, b.min, b.max, best); if (t >= 0 && t < best) best = t; }
    if (tmx < tmz) { tcur = tmx; tmx += tdx; cx += sx; } else { tcur = tmz; tmz += tdz; cz += sz; }
  }
  return best;
}
const bmin = new THREE.Vector3(), bmax = new THREE.Vector3();
function traceShot(o, d, shooter, range) {
  let best = worldRay(o, d, range), ent = null, hs = false;
  glassRay(o, d, best);
  for (const e of ents.values()) {
    if (e === shooter || !e.alive || e.team === shooter.team) continue;
    const p = e.rpos;
    bmin.set(p.x - 0.24, p.y + 1.42, p.z - 0.24); bmax.set(p.x + 0.24, p.y + 1.84, p.z + 0.24);
    let t = rayBox(o, d, bmin, bmax, best); if (t >= 0 && t < best) { best = t; ent = e; hs = true; }
    bmin.set(p.x - 0.42, p.y, p.z - 0.42); bmax.set(p.x + 0.42, p.y + 1.42, p.z + 0.42);
    t = rayBox(o, d, bmin, bmax, best); if (t >= 0 && t < best) { best = t; ent = e; hs = false; }
  }
  return { t: best, ent, hs };
}
function dirFrom(yaw, pitch, spread, out) {
  const y = yaw + (Math.random() - .5) * 2 * spread, p = pitch + (Math.random() - .5) * 2 * spread;
  return out.set(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p));
}

// ---------------------------------------------------------------- soldier models
function camoTex(base, spots) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (const [c, n, r] of spots) for (let i = 0; i < n; i++) { g.fillStyle = c; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, r * (0.5 + Math.random()), r * (0.3 + Math.random() * 0.5), Math.random() * 3, 0, 7); g.fill(); }
    speckle(g, w, h, .15, 400);
  });
}
const CAMO = HQ ? [camoTex('#5b6670', [['#3f4952', 18, 12], ['#78838a', 14, 9], ['#2b3238', 10, 6]]), camoTex('#a08a66', [['#7c6648', 18, 12], ['#c2ad86', 14, 9], ['#5a4a34', 10, 6]])] : [null, null];
const solMats = TEAMS.map((t, i) => ({
  uni: M({ color: HQ ? 0xffffff : (i ? 0x8f7550 : 0x46566a), map: CAMO[i], rough: 0.95 }),
  vest: M({ color: i ? 0x6b5a40 : 0x343e48, rough: 0.85 }),
  team: M({ color: t.col, emissive: HQ ? t.col : 0, ei: 0.25, rough: 0.6 }),
  dark: M({ color: 0x24282c, rough: 0.7 }),
  metal: M({ color: 0x2a2e32, rough: 0.4, metal: 0.7 }),
  skin: M({ color: 0xc9a27e, rough: 0.7 }),
  helm: M({ color: i ? 0x80704f : 0x48525a, rough: 0.7 }),
  visor: M({ color: 0x111518, emissive: HQ ? 0 : (i ? 0x331500 : 0x001233), rough: 0.15, metal: 0.5 })
}));
const sphG = new THREE.SphereGeometry(0.5, 16, 12), helmG = new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
function part(g, m, w, h, d, x, y, z, geo = boxGeo, rx = 0) { const p = new THREE.Mesh(geo, m); p.scale.set(w, h, d); p.position.set(x, y, z); p.rotation.x = rx; p.castShadow = SHADOWS; g.add(p); return p; }
function makeSoldier(team, name, friendly) {
  if (SOLDIER) return makeSoldierModel(team, name, friendly);
  const M = solMats[team], g = new THREE.Group();
  const legL = new THREE.Group(), legR = new THREE.Group();
  legL.position.set(-0.13, 0.85, 0); legR.position.set(0.13, 0.85, 0);
  for (const L of [legL, legR]) {
    part(L, M.uni, 0.24, 0.48, 0.26, 0, -0.22, 0, cylG); part(L, M.uni, 0.2, 0.42, 0.21, 0, -0.6, 0.01, cylG);
    part(L, M.dark, 0.16, 0.14, 0.08, 0, -0.45, -0.12); part(L, M.dark, 0.22, 0.13, 0.32, 0, -0.8, -0.04);
  }
  g.add(legL, legR);
  part(g, M.uni, 0.5, 0.62, 0.32, 0, 1.15, 0, cylG);
  part(g, M.vest, 0.56, 0.44, 0.36, 0, 1.19, 0);
  for (const x of [-0.17, 0, 0.17]) part(g, M.vest, 0.14, 0.16, 0.08, x, 1.06, -0.21);
  part(g, M.dark, 0.38, 0.44, 0.18, 0, 1.2, 0.26);
  part(g, M.dark, 0.5, 0.08, 0.34, 0, 0.88, 0);
  part(g, M.skin, 0.25, 0.28, 0.26, 0, 1.6, 0, sphG);
  part(g, M.dark, 0.26, 0.14, 0.27, 0, 1.53, 0, sphG);
  part(g, M.helm, 0.36, 0.32, 0.38, 0, 1.65, 0.01, helmG);
  part(g, M.team, 0.37, 0.035, 0.39, 0, 1.68, 0.01, cylG);
  part(g, M.visor, 0.24, 0.07, 0.05, 0, 1.62, -0.13);
  part(g, M.metal, 0.06, 0.06, 0.06, 0, 1.75, -0.16);
  const arms = new THREE.Group(); arms.position.set(0, 1.35, 0);
  part(arms, M.uni, 0.13, 0.4, 0.13, 0.27, -0.08, -0.12, cylG, Math.PI / 2 - 0.3); part(arms, M.uni, 0.12, 0.38, 0.12, -0.24, -0.08, -0.22, cylG, Math.PI / 2 - 0.2);
  part(arms, M.team, 0.14, 0.07, 0.14, 0.27, -0.03, -0.02, cylG, Math.PI / 2 - 0.3);
  part(arms, M.dark, 0.09, 0.09, 0.09, 0.12, -0.12, -0.32, sphG); part(arms, M.dark, 0.09, 0.09, 0.09, -0.08, -0.1, -0.5, sphG);
  part(arms, M.metal, 0.08, 0.11, 0.62, 0.08, -0.04, -0.5); part(arms, M.metal, 0.035, 0.035, 0.32, 0.08, -0.02, -0.96, cylG, Math.PI / 2);
  part(arms, M.dark, 0.05, 0.14, 0.08, 0.08, -0.15, -0.5); part(arms, M.dark, 0.06, 0.05, 0.12, 0.08, 0.04, -0.42);
  g.add(arms);
  if (friendly) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
    x.font = '600 34px "Saira Condensed",sans-serif'; x.textAlign = 'center'; x.fillStyle = TEAMS[team].css;
    x.shadowColor = '#000'; x.shadowBlur = 4; x.fillText('▼ ' + name, 128, 44);
    const tx = new THREE.CanvasTexture(c); if (HQ) tx.encoding = THREE.sRGBEncoding;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true, fog: false }));
    s.scale.set(1.6, 0.4, 1); s.position.y = 2.25; s.renderOrder = 10; g.add(s);
  }
  g.rotation.order = 'YXZ';
  g.userData = { legL, legR, arms };
  scene.add(g); return g;
}

// ---------------------------------------------------------------- realistische Figur (animiertes Modell)
let SOLDIER = null; const soldierMats = [null, null];
const helmG2 = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
const gearMats = [[0x4b5034, 0x5a5c40, 0x2a2c26], [0xa48f6c, 0x8e7a58, 0x3b3a34]].map(([v, p, d]) => ({ vest: M({ color: v, rough: 0.92 }), pouch: M({ color: p, rough: 0.95 }), helm: M({ color: v, rough: 0.8 }), dark: M({ color: d, rough: 0.7 }) }));
const ARM_POSE = {};
function loadSoldier() {
  if (!THREE.GLTFLoader || !THREE.SkeletonUtils) return;
  new THREE.GLTFLoader().load('models/soldier.glb', gl => {
    SOLDIER = gl;
    gl.scene.traverse(o => { if (o.isMesh) { o.castShadow = SHADOWS; o.receiveShadow = false; o.frustumCulled = false; } });
    for (let t = 0; t < 2; t++) {
      soldierMats[t] = {};
      gl.scene.traverse(o => {
        if (!o.isMesh || soldierMats[t][o.material.name]) return;
        const m = o.material.clone();
        if (/Body/.test(m.name)) {
          const tx = TL.load('tex/soldier_' + (t ? 'desert' : 'wood') + '.jpg'); tx.flipY = false; if (HQ) tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4;
          m.map = tx; m.color = new THREE.Color(0xffffff); m.metalness = 0; m.roughness = 0.9; m.envMapIntensity = 0.45;
        }
        if (/Visor/.test(m.name)) { m.color = new THREE.Color(0x15171a); m.metalness = 0.2; m.roughness = 0.35; }
        soldierMats[t][o.material.name] = m;
      });
    }
    for (const e of ents.values()) e.meshTeam = -1;
  }, undefined, () => { SOLDIER = null; });
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
function makeSoldierModel(team, name, friendly) {
  const g = new THREE.Group(), inner = THREE.SkeletonUtils.clone(SOLDIER.scene);
  inner.rotation.y = Math.PI; g.add(inner);
  const bones = {};
  inner.traverse(o => { if (o.isMesh) o.material = soldierMats[team][o.material.name] || o.material; if (o.isBone) bones[o.name.replace('mixamorig', '').replace(':', '')] = o; });
  const mixer = new THREE.AnimationMixer(inner), act = {};
  for (const c of SOLDIER.animations) act[c.name] = mixer.clipAction(c);
  act.Idle.play(); act.Walk.play(); act.Run.play();
  act.Walk.setEffectiveWeight(0); act.Run.setEffectiveWeight(0);
  mixer.update(Math.random());
  // Gewehr in der rechten Hand
  const MS = solMats[team], gun = new THREE.Group();
  part(gun, MS.metal, 0.07, 0.1, 0.62, 0, 0, 0); part(gun, MS.metal, 0.03, 0.03, 0.34, 0, 0.02, -0.46, cylG, Math.PI / 2);
  part(gun, MS.dark, 0.05, 0.16, 0.08, 0, -0.11, -0.05); part(gun, MS.dark, 0.05, 0.08, 0.24, 0, -0.02, 0.38); part(gun, MS.dark, 0.05, 0.06, 0.1, 0, 0.08, 0.02);
  g.add(gun);
  // Ausrüstung: Gefechtshelm, Plattenträger mit Taschen, Funkgerät, Rucksack, Knieschoner
  const GM = gearMats[team], add = (bone, geo, m, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => { if (!bone) return null; const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, -z); o.rotation.set(-rx, ry, rz); o.castShadow = SHADOWS; bone.add(o); return o; };
  const hd = bones.Head, sp = bones.Spine2 ? new THREE.Group() : null; if (sp) { sp.scale.setScalar(0.74); sp.position.y = -4; bones.Spine2.add(sp); }
  add(hd, helmG2, GM.helm, 17.5, 15, 19, 0, 10, 0.5);
  add(hd, boxGeo, GM.dark, 4, 4, 2.5, 0, 17, 17.5, -0.35);
  add(hd, boxGeo, GM.dark, 2, 3, 6, 16.5, 12, 2); add(hd, boxGeo, GM.dark, 2, 3, 6, -16.5, 12, 2);
  add(sp, boxGeo, GM.vest, 36, 32, 8, 0, 4, 14); add(sp, boxGeo, GM.vest, 36, 34, 7, 0, 4, -13);
  add(sp, boxGeo, GM.vest, 9, 30, 26, 17.5, 2, 0.5); add(sp, boxGeo, GM.vest, 9, 30, 26, -17.5, 2, 0.5);
  for (let i = -1; i <= 1; i++) add(sp, boxGeo, GM.pouch, 9.5, 13, 6, i * 10.5, -4, 20);
  add(sp, boxGeo, GM.pouch, 9, 9, 5, 12, 14, 19); add(sp, boxGeo, GM.dark, 6, 8, 4, -11, 15, 19);
  add(sp, boxGeo, GM.pouch, 28, 32, 12, 0, 4, -21); add(sp, boxGeo, GM.dark, 9, 15, 6, -11, 22, -19);
  add(sp, cylG, GM.dark, 0.8, 48, 0.8, -12, 50, -19);
  add(bones.LeftLeg, boxGeo, GM.dark, 11, 12, 5, 0, 5, 7); add(bones.RightLeg, boxGeo, GM.dark, 11, 12, 5, 0, 5, 7);
  add(bones.Hips, boxGeo, GM.pouch, 9, 11, 6, 16, -6, 6); add(bones.Hips, boxGeo, GM.pouch, 9, 11, 6, -16, -6, 6);
  // Teamfarbe: Armbinde + Helmband
  const band = new THREE.Mesh(cylG, MS.team); band.scale.set(13, 7, 13); band.position.set(0, 12, 0); if (bones.LeftArm) bones.LeftArm.add(band);
  const hb = new THREE.Mesh(cylG, MS.team); hb.scale.set(21, 3, 21); hb.position.set(0, 14, 1); if (bones.Head) bones.Head.add(hb);
  if (friendly) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
    x.font = '600 34px "Saira Condensed",sans-serif'; x.textAlign = 'center'; x.fillStyle = TEAMS[team].css;
    x.shadowColor = '#000'; x.shadowBlur = 4; x.fillText('▼ ' + name, 128, 44);
    const tx = new THREE.CanvasTexture(c); if (HQ) tx.encoding = THREE.sRGBEncoding;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true, fog: false }));
    s.scale.set(1.6, 0.4, 1); s.position.y = 2.2; s.renderOrder = 10; g.add(s);
  }
  g.rotation.order = 'YXZ';
  g.userData = { model: true, mixer, act, bones, gun, w: [1, 0, 0] };
  scene.add(g); return g;
}
// Waffenhaltung per Zwei-Knochen-IK: Hände greifen das Gewehr, Gewehr folgt der Blickrichtung
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
function aimBone(bone, child, target) {
  bone.getWorldPosition(_v); child.getWorldPosition(_v2);
  const d0 = _v2.sub(_v).normalize(), d1 = _v3.copy(target).sub(_v).normalize();
  _q1.setFromUnitVectors(d0, d1);
  bone.getWorldQuaternion(_q2); _q2.premultiply(_q1);
  bone.parent.getWorldQuaternion(_q1); bone.quaternion.copy(_q1.invert().multiply(_q2));
  bone.updateMatrixWorld(true);
}
function ik2(up, lo, hand, target, pole) {
  const S = up.getWorldPosition(new THREE.Vector3()), E0 = lo.getWorldPosition(new THREE.Vector3()), H0 = hand.getWorldPosition(new THREE.Vector3());
  const a = S.distanceTo(E0), b = E0.distanceTo(H0);
  const dir = target.clone().sub(S); let d = dir.length(); d = Math.min(d, a + b - 0.002); dir.normalize();
  const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
  const pp = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
  const E = S.clone().addScaledVector(dir, x).addScaledVector(pp, h);
  aimBone(up, lo, E); aimBone(lo, hand, S.clone().addScaledVector(dir, d));
}
function animateModel(e, m, sp, dt) {
  const u = m.userData, run = sp > 5.2 ? 1 : 0, walk = sp > 0.6 && !run ? 1 : 0, idle = !run && !walk ? 1 : 0;
  const k = Math.min(1, dt * 8);
  u.w[0] += (idle - u.w[0]) * k; u.w[1] += (walk - u.w[1]) * k; u.w[2] += (run - u.w[2]) * k;
  u.act.Idle.setEffectiveWeight(u.w[0]); u.act.Walk.setEffectiveWeight(u.w[1]); u.act.Run.setEffectiveWeight(u.w[2]);
  u.act.Walk.timeScale = clamp(sp / 2.2, 0.6, 1.6); u.act.Run.timeScale = clamp(sp / 6, 0.7, 1.3);
  u.mixer.update(e.alive ? dt : 0);
  const B = u.bones; if (!B.RightArm || !B.LeftArm) return;
  // Gewehr vor der Brust, nach Blickrichtung geneigt
  const p = e.alive ? clamp(e.pitch, -1, 1) : 0, cp = Math.cos(p), spn = Math.sin(p);
  const piv = _v.set(0.13, 1.36, -0.12);
  u.gun.position.set(piv.x, piv.y + spn * 0.38, piv.z - cp * 0.38); u.gun.rotation.set(p, 0, 0);
  m.updateMatrixWorld(true);
  const grip = m.localToWorld(new THREE.Vector3(piv.x, piv.y - 0.08 + spn * 0.14, piv.z - cp * 0.14));
  const fore = m.localToWorld(new THREE.Vector3(piv.x - 0.01, piv.y - 0.03 + spn * 0.55, piv.z - cp * 0.55));
  const wq = m.getWorldQuaternion(new THREE.Quaternion());
  ik2(B.RightArm, B.RightForeArm, B.RightHand, grip, new THREE.Vector3(0.7, -1, 0.3).applyQuaternion(wq));
  ik2(B.LeftArm, B.LeftForeArm, B.LeftHand, fore, new THREE.Vector3(-0.6, -1, 0).applyQuaternion(wq));
}
// ---------------------------------------------------------------- Foto-Himmel (HDRI, Poly Haven CC0)
function loadSkyHDR() {
  if (!FX || !THREE.RGBELoader) return;
  new THREE.RGBELoader().load('tex/sky.hdr', tex => {
    // hellsten Punkt finden = Sonnenrichtung
    const im = tex.image, d = im.data, W = im.width, H = im.height; let best = -1, bi = 0;
    for (let y = 0; y < H / 2; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, l = (d[i] + d[i + 1] + d[i + 2]) * Math.pow(2, d[i + 3] - 136);
      if (l > best) { best = l; bi = y * W + x; }
    }
    const u = (bi % W) / W, v = 1 - Math.floor(bi / W) / H, phi = (v - 0.5) * Math.PI, a = (u - 0.5) * Math.PI * 2;
    SUN_DIR.set(Math.cos(a) * Math.cos(phi), Math.sin(phi), Math.sin(a) * Math.cos(phi)).normalize();
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(tex).texture;
    const cube = new THREE.WebGLCubeRenderTarget(1024).fromEquirectangularTexture(renderer, tex);
    scene.background = cube.texture; if (sky) sky.visible = false;
    pm.dispose();
    sun.color.copy(col(0xfff0dc)); sun.intensity = 3.0; hemi.intensity = 0.3;
    scene.fog.color.copy(col(0xc4ccd4)); scene.fog.density = MAPID === 'alex' ? 0.0013 : TOWN ? 0.0024 : 0.005;
  });
}
// ---------------------------------------------------------------- Straßenmöbel und Autos (Poly Haven CC0, instanziert)
function loadProps(T) {
  if (!T.pr || !THREE.GLTFLoader) return;
  const byKind = {}; for (const p of T.pr) (byKind[p[0]] = byKind[p[0]] || []).push(p);
  const o3 = new THREE.Object3D(), tmp = new THREE.Matrix4();
  // eigene Straßenlaterne (leicht)
  if (byKind.lamp) {
    const n = byKind.lamp.length, pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.11, 6, 8), M({ color: 0x3c4246, rough: 0.5, metal: 0.7 }), n);
    const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.16, 0.32), M({ color: 0x2c3034, rough: 0.5, metal: 0.6 }), n);
    const bulb = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.04, 0.22), M({ color: 0xfff4dc, emissive: 0xffe0b0, ei: HQ ? 5 : 1 }), n);
    byKind.lamp.forEach((p, i) => {
      const yaw = -p[3];
      const gy = GH(p[1], p[2]); o3.rotation.set(0, yaw, 0); o3.position.set(p[1], gy + 3, p[2]); o3.scale.set(1, 1, 1); o3.updateMatrix(); pole.setMatrixAt(i, o3.matrix);
      const fx = Math.cos(yaw) * 0.35, fz = -Math.sin(yaw) * 0.35;
      o3.position.set(p[1] + fx, gy + 6, p[2] + fz); o3.updateMatrix(); head.setMatrixAt(i, o3.matrix);
      o3.position.set(p[1] + fx, gy + 5.9, p[2] + fz); o3.updateMatrix(); bulb.setMatrixAt(i, o3.matrix);
    });
    pole.castShadow = head.castShadow = SHADOWS; scene.add(pole, head, bulb);
  }
  const FILES = { car: 'covered_car', bin: 'metal_trash_can', box: 'utility_box_01', bench: 'painted_wooden_bench', barrels: 'Barrel_01', crates: 'wooden_crate_01' };
  const CLUSTER = { barrels: [[-0.4, -0.35, 0], [0.4, -0.3, 1], [0, 0.4, 2]], crates: [[-0.4, 0, 0.2], [0.45, 0.1, -0.3]] };
  const loader = new THREE.GLTFLoader();
  for (const k in FILES) {
    const list = byKind[k]; if (!list) continue;
    loader.load('models/ph/' + FILES[k] + '/' + FILES[k] + '.gltf', gl => {
      const root = gl.scene; root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3());
      const turn = (k === 'car' || k === 'bench' || k === 'box') && size.z > size.x ? Math.PI / 2 : 0;
      const meshes = []; root.traverse(m => { if (m.isMesh) meshes.push(m); });
      const place = [];
      for (const p of list) for (const c of (CLUSTER[k] || [[0, 0, 0]])) place.push([p[1] + c[0], p[2] + c[1], -p[3] + c[2] + turn]);
      for (const m of meshes) {
        const mat = m.material; if (!HQ) { const l = new THREE.MeshLambertMaterial({ map: mat.map || null, color: mat.color }); m.material = l; }
        else { mat.envMapIntensity = 0.8; }
        const im = new THREE.InstancedMesh(m.geometry, m.material, place.length);
        place.forEach((q, i) => {
          o3.position.set(q[0], GH(q[0], q[1]) - box.min.y, q[1]); o3.rotation.set(0, q[2], 0); o3.scale.set(1, 1, 1); o3.updateMatrix();
          tmp.multiplyMatrices(o3.matrix, m.matrixWorld); im.setMatrixAt(i, tmp);
        });
        im.castShadow = SHADOWS; im.receiveShadow = SHADOWS; scene.add(im);
      }
    });
  }
}

// ---------------------------------------------------------------- view model
const vm = new THREE.Group(); camera.add(vm);
{
  const dk = M({ color: 0x16191b, rough: 0.5, metal: 0.6, env: 0.3 }), md = M({ color: 0x2c3135, rough: 0.6, metal: 0.3, env: 0.3 }), poly = M({ color: 0x4f4838, rough: 0.8, env: 0.3 });
  const glove = M({ color: 0x2e2b27, rough: 0.95, env: 0.3 }), sleeve = M({ color: HQ ? 0xd8d8d8 : 0x55606a, map: HQ ? (() => { const t = CAMO[0].clone(); t.needsUpdate = true; t.repeat.set(3, 2); return t; })() : null, rough: 0.95, env: 0.3 });
  const glass = HQ ? new THREE.MeshStandardMaterial({ color: col(0x88aacc), roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.1, envMapIntensity: 1.5 }) : new THREE.MeshBasicMaterial({ color: 0x88aacc, transparent: true, opacity: 0.12 });
  const P = (m, w, h, d, x, y, z, rx = 0, geo = boxGeo) => { const p = new THREE.Mesh(geo, m); p.scale.set(w, h, d); p.position.set(x, y, z); p.rotation.x = rx; vm.add(p); return p; };
  const up = new THREE.Vector3(0, 1, 0);
  const limb = (m, a, b, r) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), p = new THREE.Mesh(cylG, m); p.scale.set(r, d.length(), r); p.position.copy(A).add(B).multiplyScalar(0.5); p.quaternion.setFromUnitVectors(up, d.normalize()); vm.add(p); };
  // Gewehr aus echten Umrissen (extrudierte Profile mit Fase) statt Klötzen
  const noiseT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); speckle(g, w, h, .25, 3000); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .2})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 1); } }, 1, 1);
  const nN = normalTex(noiseT, 1.2);
  const ano = M({ color: 0x232425, rough: 0.42, metal: 0.35, env: 0.45 }), blk = M({ color: 0x121314, rough: 0.5, metal: 0.4, env: 0.4 });
  const fde = M({ color: 0x6e604a, rough: 0.8, env: 0.3 }), rub = M({ color: 0x1a1a1a, rough: 0.95, env: 0.2 }), steel = M({ color: 0x3a3c3e, rough: 0.3, metal: 0.9, env: 1 });
  if (HQ) for (const m of [ano, fde, rub, blk]) { m.normalMap = nN; m.normalScale.set(0.35, 0.35); }
  const add = (geo, m, x = 0, y = 0, z = 0) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); vm.add(p); return p; };
  // Profil in (vorwärts = -z, oben = y), Breite w quer
  const ext = (pts, w, m, holes = [], bv = 0.003) => {
    const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y)));
    for (const hp of holes) sh.holes.push(new THREE.Path(hp.map(([z, y]) => new THREE.Vector2(-z, y))));
    const g = new THREE.ExtrudeGeometry(sh, { depth: w - 2 * bv, bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv, bevelSegments: 2, curveSegments: 6 });
    g.translate(0, 0, -(w - 2 * bv) / 2); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return add(g, m);
  };
  const tube = (r, z0, z1, y, m, seg = 20, x = 0) => { const g = new THREE.CylinderGeometry(r, r, Math.abs(z1 - z0), seg); g.rotateX(Math.PI / 2); return add(g, m, x, y, (z0 + z1) / 2); };
  // Oberes Gehäuse mit Hülsenauswurf und Schließhilfe
  ext([[0.09, -0.018], [-0.2, -0.018], [-0.2, 0.03], [0.09, 0.03]], 0.054, ano);
  add(new THREE.BoxGeometry(0.004, 0.022, 0.07), blk, 0.028, 0.004, -0.06);
  tube(0.009, 0.0, 0.03, 0.022, ano, 10, 0.03);
  // Unteres Gehäuse, Magazinschacht, Abzugsbügel, Pistolengriff
  ext([[0.085, -0.018], [-0.15, -0.018], [-0.15, -0.075], [-0.07, -0.082], [-0.055, -0.05], [0.085, -0.05]], 0.05, ano);
  ext([[0.012, -0.05], [-0.06, -0.05], [-0.06, -0.09], [0.012, -0.09]], 0.008, ano, [[[0.004, -0.056], [-0.052, -0.056], [-0.052, -0.083], [0.004, -0.083]]], 0.002);
  add(new THREE.BoxGeometry(0.006, 0.026, 0.008), steel, 0, -0.062, -0.022).rotation.x = 0.25;
  ext([[0.03, -0.045], [0.075, -0.045], [0.105, -0.17], [0.1, -0.18], [0.06, -0.182], [0.052, -0.16], [0.045, -0.13], [0.05, -0.105], [0.035, -0.08]], 0.042, fde, [], 0.006);
  // Magazin (leicht gebogen, gerippt)
  ext([[-0.072, -0.07], [-0.142, -0.07], [-0.158, -0.16], [-0.175, -0.25], [-0.105, -0.262], [-0.092, -0.17]], 0.03, fde, [], 0.004);
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.032, 0.006, 0.06), fde, 0, -0.205 - i * 0.012, -0.135 - i * 0.003);
  add(new THREE.BoxGeometry(0.034, 0.012, 0.078), rub, 0, -0.262, -0.14).rotation.x = 0.17;
  // Handschutz (achteckig) mit Schlitzen, Schiene oben
  { const g = new THREE.CylinderGeometry(0.036, 0.036, 0.37, 8); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI / 8); add(g, ano, 0, 0.006, -0.385); }
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.004, 0.012, 0.04), blk, s * 0.0335, 0.004, -0.25 - i * 0.065);
  for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.014, 0.004, 0.04), blk, 0, -0.03, -0.25 - i * 0.065);
  // Lauf, Gasblock, Mündungsbremse mit Öffnungen
  tube(0.0105, -0.56, -0.69, 0.012, steel, 16);
  tube(0.019, -0.69, -0.76, 0.012, blk, 16);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.008, 0.01, 0.009), M({ color: 0x050505, rough: 1 }), s * 0.016, 0.012, -0.705 - i * 0.02);
  // Picatinny-Schiene mit Querrillen (instanziert)
  add(new THREE.BoxGeometry(0.022, 0.01, 0.64), ano, 0, 0.037, -0.235);
  { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.026, 0.006, 0.0055), ano, 62), o = new THREE.Object3D(); for (let i = 0; i < 62; i++) { o.position.set(0, 0.044, 0.07 - i * 0.0103); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } vm.add(im); }
  // Ladehebel, Pufferrohr, Schaft (skelettiert), Schaftkappe
  add(new THREE.BoxGeometry(0.06, 0.008, 0.014), ano, 0, 0.033, 0.085);
  tube(0.0165, 0.085, 0.29, -0.005, ano, 18);
  ext([[0.11, 0.022], [0.3, 0.03], [0.33, 0.03], [0.335, -0.1], [0.3, -0.1], [0.2, -0.045], [0.12, -0.03]], 0.038, fde, [[[0.2, 0.01], [0.29, 0.012], [0.29, -0.06], [0.24, -0.035]]], 0.005);
  add(new THREE.BoxGeometry(0.042, 0.135, 0.014), rub, 0, -0.035, 0.338);
  // Rotpunkt-Visier: offene Röhre, Ziellinie genau auf y = 0.125 (ADS)
  ext([[-0.03, 0.044], [-0.11, 0.044], [-0.105, 0.085], [-0.035, 0.085]], 0.028, blk, [], 0.003);
  { const g = new THREE.CylinderGeometry(0.031, 0.031, 0.085, 32, 1, true); g.rotateX(Math.PI / 2); const t = add(g, blk, 0, 0.125, -0.07); t.material = blk.clone(); t.material.side = THREE.DoubleSide; }
  for (const z of [-0.028, -0.112]) add(new THREE.TorusGeometry(0.031, 0.004, 8, 32), blk, 0, 0.125, z);
  add(new THREE.BoxGeometry(0.014, 0.014, 0.02), blk, 0.034, 0.125, -0.07); add(new THREE.BoxGeometry(0.014, 0.012, 0.02), blk, 0, 0.16, -0.07);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.029, 24), glass); lens.position.set(0, 0.125, -0.11); vm.add(lens);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0016, 12), new THREE.MeshBasicMaterial({ color: HQ ? new THREE.Color(8, 0.3, 0.2) : 0xff2010 })); dot.position.set(0, 0.125, -0.109); vm.add(dot);
  // Handschuhe mit Fingern, Ärmel mit Bündchen
  const fin = (m, a, b, r) => { limb(m, a, b, r); const s = new THREE.Mesh(sphG, m); s.scale.setScalar(r); s.position.set(...b); vm.add(s); };
  // rechte Hand am Griff, Zeigefinger am Abzug
  P(glove, 0.07, 0.09, 0.1, 0.018, -0.105, 0.075, 0.35, sphG);
  for (let k = 0; k < 3; k++) fin(glove, [0.03, -0.1 - k * 0.022, 0.05], [-0.022, -0.1 - k * 0.022, 0.035 + k * 0.006], 0.019);
  fin(glove, [0.03, -0.062, 0.03], [0.006, -0.064, -0.015], 0.017);
  fin(glove, [-0.006, -0.06, 0.06], [-0.032, -0.035, 0.01], 0.019);
  limb(glove, [0.03, -0.13, 0.11], [0.06, -0.17, 0.2], 0.075);
  limb(sleeve, [0.06, -0.17, 0.2], [0.13, -0.3, 0.44], 0.105); P(M({ color: 0x2a2c26, rough: 0.95 }), 0.115, 0.115, 0.03, 0.062, -0.172, 0.205, -0.5, cylG);
  // linke Hand umfasst den Handschutz von unten
  P(glove, 0.075, 0.06, 0.11, -0.025, -0.045, -0.42, 0, sphG);
  for (let k = 0; k < 4; k++) fin(glove, [-0.035, -0.048, -0.385 - k * 0.022], [0.034, -0.012, -0.39 - k * 0.022], 0.017);
  fin(glove, [-0.03, -0.04, -0.37], [-0.036, 0.02, -0.44], 0.018);
  limb(glove, [-0.04, -0.06, -0.37], [-0.09, -0.14, -0.26], 0.068);
  limb(sleeve, [-0.09, -0.14, -0.26], [-0.21, -0.3, 0.05], 0.1);
}
const RIFLE_PARTS = vm.children.slice();
const vmPistol = new THREE.Group(); vm.add(vmPistol); vmPistol.visible = false;
{
  const dk = M({ color: 0x1a1c1e, rough: 0.45, metal: 0.6, env: 0.3 }), poly = M({ color: 0x2a2c2e, rough: 0.8, env: 0.3 }), glove = M({ color: 0x2e2b27, rough: 0.95, env: 0.3 });
  const P = (m, w, h, d, x, y, z, rx = 0, geo = boxGeo) => { const p = new THREE.Mesh(geo, m); p.scale.set(w, h, d); p.position.set(x, y, z); p.rotation.x = rx; vmPistol.add(p); return p; };
  P(dk, 0.032, 0.036, 0.2, 0, 0.1, -0.12); P(poly, 0.03, 0.03, 0.17, 0, 0.072, -0.11); P(poly, 0.03, 0.11, 0.045, 0, 0.02, -0.04, 0.25);
  P(dk, 0.006, 0.012, 0.01, 0, 0.123, -0.21); P(dk, 0.01, 0.012, 0.01, 0, 0.123, -0.03);
  P(glove, 0.05, 0.075, 0.065, 0.012, 0.09, -0.02, 0.25, sphG); P(glove, 0.045, 0.065, 0.065, -0.02, 0.085, -0.042, 0.25, sphG);
  // echtes Pistolen-Modell (Poly Haven, CC0) ersetzt die Klötze, sobald geladen
  const box = vmPistol.children.slice(0, 5);
  if (THREE.GLTFLoader) new THREE.GLTFLoader().load('models/ph/service_pistol/service_pistol.gltf', gl => {
    const r = gl.scene;
    r.traverse(o => { if (o.name && (/_b$|magazine|bullet/.test(o.name))) o.visible = false; if (o.isMesh) { o.material.envMapIntensity = 0.8; if (!HQ) o.material = new THREE.MeshLambertMaterial({ map: o.material.map }); } });
    r.rotation.y = Math.PI / 2; r.position.set(0, 0.093, -0.04); vmPistol.add(r);
    for (const b of box) b.visible = false;
  });
}
function setVmWeapon(pistol) { for (const c of RIFLE_PARTS) c.visible = !pistol; vmPistol.visible = pistol; flash.position.z = pistol ? -0.24 : -0.8; flash.position.y = pistol ? 0.113 : 0.012; }
const flashMat = new THREE.MeshBasicMaterial({ color: HQ ? new THREE.Color(6, 3.6, 1.4) : 0xffd27a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const flash = new THREE.Group();
for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), flashMat); p.rotation.z = i * 1.05; flash.add(p); }
const flash2 = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.06), flashMat); flash2.rotation.y = Math.PI / 2; flash.add(flash2);
flash.position.set(0, 0.012, -0.8); flash.visible = false; vm.add(flash);
const flashLight = new THREE.PointLight(0xffc070, 0, 8); flashLight.position.set(0, 0, -0.8); camera.add(flashLight);
const VM_HIP = new THREE.Vector3(0.17, -0.17, -0.36), VM_ADS = new THREE.Vector3(0, -0.1, -0.3);
vm.scale.setScalar(0.8); vm.position.copy(VM_HIP);

// ---------------------------------------------------------------- effects
const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.85, depthWrite: false });
const tracers = [];
for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(boxGeo, tracerMat); m.visible = false; scene.add(m); tracers.push({ m, life: 0 }); }
let tracerI = 0;
function tracer(a, b) {
  const t = tracers[tracerI++ % tracers.length]; const len = a.distanceTo(b); if (len < 0.5) return;
  t.m.position.copy(a).lerp(b, 0.5); t.m.lookAt(b); t.m.scale.set(0.025, 0.025, len); t.m.visible = true; t.life = 0.06;
}
const puffs = [];
const puffMats = { dust: new THREE.SpriteMaterial({ color: 0xc8c2b6, transparent: true }), hit: new THREE.SpriteMaterial({ color: 0xc02020, transparent: true }) };
for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(puffMats.dust.clone()); s.visible = false; scene.add(s); puffs.push({ s, life: 0 }); }
let puffI = 0;
function puff(p, kind) {
  const q = puffs[puffI++ % puffs.length]; q.s.material.color.copy(puffMats[kind].color); q.s.position.copy(p); q.s.scale.setScalar(0.15); q.s.visible = true; q.life = 0.35;
}
function updateFx(dt) {
  for (const t of tracers) if (t.life > 0) { t.life -= dt; if (t.life <= 0) t.m.visible = false; }
  for (const q of puffs) if (q.life > 0) { q.life -= dt; q.s.scale.setScalar(0.15 + (0.35 - q.life) * 1.6); q.s.material.opacity = Math.max(0, q.life / 0.35); if (q.life <= 0) q.s.visible = false; }
}

// ---------------------------------------------------------------- audio (echte Aufnahmen, 3D-Ton, Hall)
let AC = null, noiseBuf = null, master = null, sfxBus = null, roomVerb = null, cityVerb = null, roomSend = null, citySend = null;
const SND = {}, SND_LIST = {
  vk7_near: ['vk7_near1', 'vk7_near2'], vk7_mid: ['vk7_mid1', 'vk7_mid2'],
  wespe_near: ['wespe_near1', 'wespe_near2', 'wespe_near3'], wespe_mid: ['wespe_mid1'],
  lanze_near: ['lanze_near1', 'lanze_near2'], lanze_mid: ['lanze_mid1'],
  keiler_near: ['keiler_near1', 'keiler_near2'], keiler_mid: ['keiler_mid1'],
  bollwerk_near: ['bollwerk_near1', 'bollwerk_near2', 'bollwerk_near3'], bollwerk_mid: ['bollwerk_mid1'],
  p9_near: ['spatz_near1', 'spatz_near2', 'spatz_near3'], p9_mid: ['spatz_mid1'],
  step_concrete: [0, 1, 2, 3, 4].map(i => 'step_concrete' + i), step_wood: [0, 1, 2, 3, 4].map(i => 'step_wood' + i), step_grass: [0, 1, 2, 3, 4].map(i => 'step_grass' + i),
  hit: [0, 1, 2, 3, 4].map(i => 'hit_gen' + i), hit_wood: [0, 1, 2, 3, 4].map(i => 'hit_wood' + i), hit_metal: [0, 1, 2, 3, 4].map(i => 'hit_metal' + i),
  glass: [0, 1, 2, 3, 4].map(i => 'glass_m' + i), boom: ['boom_low0', 'boom_low1']
};
// künstliche Raumantwort: dichtes Rauschen mit Abklingen, draußen mit Echos von Hauswänden
function makeIR(len, decay, echoes) {
  const sr = AC.sampleRate, n = Math.floor(sr * len), b = AC.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let lp = 0;
    for (let i = 0; i < n; i++) { const t = i / sr; lp = lp * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = lp * Math.pow(1 - i / n, decay) * (t < 0.004 ? t / 0.004 : 1); }
    for (const [t, a] of echoes) { const i0 = Math.floor((t + (c ? 0.011 : 0)) * sr); for (let k = 0; k < sr * 0.03 && i0 + k < n; k++) d[i0 + k] += (Math.random() * 2 - 1) * a * Math.exp(-k / (sr * 0.006)); }
  }
  return b;
}
function initAudio() {
  if (AC) return;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.7;
    const comp = AC.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.2;
    master.connect(comp); comp.connect(AC.destination);
    sfxBus = AC.createGain(); sfxBus.connect(master);
    roomVerb = AC.createConvolver(); roomVerb.buffer = makeIR(0.9, 3.2, [[0.012, 0.5], [0.023, 0.35], [0.037, 0.25]]);
    cityVerb = AC.createConvolver(); cityVerb.buffer = makeIR(2.4, 4.5, [[0.06, 0.25], [0.13, 0.18], [0.24, 0.12], [0.41, 0.08]]);
    roomSend = AC.createGain(); citySend = AC.createGain(); roomSend.gain.value = 0; citySend.gain.value = 0.35;
    const rf = AC.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 5000;
    roomSend.connect(rf); rf.connect(roomVerb); roomVerb.connect(master);
    const cf = AC.createBiquadFilter(); cf.type = 'lowpass'; cf.frequency.value = 2500;
    citySend.connect(cf); cf.connect(cityVerb); cityVerb.connect(master);
    noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const list of Object.values(SND_LIST)) for (const n of list) if (!SND[n]) {
      SND[n] = null;
      fetch('snd/' + n + '.mp3').then(r => r.arrayBuffer()).then(a => new Promise((ok, no) => AC.decodeAudioData(a, ok, no))).then(b => { SND[n] = b; }).catch(() => {});
    }
    startAmbience();
  } catch (e) { AC = null; }
}
let indoorMix = 0;
function audioFrame(dt) {
  if (!AC) return;
  const L = AC.listener, p = camera.position, f = camVec.set(0, 0, -1).applyQuaternion(camera.quaternion);
  if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
  else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
  // drinnen? Decke über dem Kopf und Wände ringsum
  const ind = isIndoor(p) ? 1 : 0; indoorMix += (ind - indoorMix) * Math.min(1, dt * 4);
  roomSend.gain.value = 1.8 * indoorMix; citySend.gain.value = 1.0 * (1 - indoorMix);
  if (ambWind) ambWind.gain.value = 0.05 * (1 - indoorMix * 0.7);
  ambienceTick(dt);
}
const camVec = new THREE.Vector3(), upDir = new THREE.Vector3(0, 1, 0);
function isIndoor(p) { return OBBS.length > 0 && worldRay(p, upDir, 5) < 5 && p.y - GH(p.x, p.z) < 14; }
// Ein Geräusch an einer Stelle abspielen: Richtung (HRTF), Entfernung, Schallverzögerung, Luftdämpfung
function playAt(name, pos, vol = 1, opt = {}) {
  if (!AC) return;
  const list = SND_LIST[name] || [name], key = list[(Math.random() * list.length) | 0], buf = SND[key];
  if (!buf) return;
  const d = pos ? pos.distanceTo(camera.position) : 0;
  const t = AC.currentTime + (pos && !opt.noDelay ? d / 343 : 0);
  const src = AC.createBufferSource(); src.buffer = buf; src.playbackRate.value = (opt.rate || 1) * (1 + (Math.random() - .5) * (opt.vary ?? 0.06));
  const g = AC.createGain(); g.gain.value = vol * (pos ? 1 / (1 + d / (opt.ref || 12)) : 1);
  let node = src;
  if (pos && d > 8) { const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(900, 18000 * Math.exp(-d / 90)); node.connect(lp); node = lp; }
  // Wand zwischen uns: dumpfer
  if (pos && d > 2 && opt.occl !== false) { tmpDir.copy(pos).sub(camera.position).normalize(); if (worldRay(camera.position, tmpDir, d) < d - 0.6) { const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; node.connect(lp); node = lp; g.gain.value *= 0.55; } }
  node.connect(g);
  if (pos && d > 0.8) {
    const pn = AC.createPanner(); pn.panningModel = 'HRTF'; pn.distanceModel = 'linear'; pn.refDistance = 1; pn.maxDistance = 1e5; pn.rolloffFactor = 0;
    if (pn.positionX) { pn.positionX.value = pos.x; pn.positionY.value = pos.y; pn.positionZ.value = pos.z; } else pn.setPosition(pos.x, pos.y, pos.z);
    g.connect(pn); pn.connect(sfxBus); if (opt.verb !== false) { pn.connect(roomSend); pn.connect(citySend); }
  } else { g.connect(sfxBus); if (opt.verb !== false) { g.connect(roomSend); g.connect(citySend); } }
  src.start(t);
}
const tmpDir = new THREE.Vector3();
function sGun(vol, wid) { if (!AC) return; playAt((wid || W.id) + '_near', null, 0.9 * vol); }
function sBeep(freq, dur, vol, type = 'square') {
  if (!AC) return; const t = AC.currentTime; const o = AC.createOscillator(); o.type = type; o.frequency.value = freq;
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.01);
}
function sShotAt(pos, wid = 'vk7') {
  if (!AC) return; const d = pos.distanceTo(camera.position);
  if (d < 30) playAt(wid + '_near', pos, 0.95, { ref: 10 });
  else playAt(wid + '_mid', pos, 1.3, { ref: 25 });
}
function sStep(e, surf) { const d = e.pos.distanceTo(camera.position); if (d > 30) return; playAt('step_' + surf, e === me ? null : tmpStep.set(e.pos.x, e.pos.y + 0.05, e.pos.z), e === me ? 0.22 : 0.55, { ref: 4, vary: 0.12, verb: true }); }
const tmpStep = new THREE.Vector3();
// Untergrund: Holz drinnen, Gras in Parks, sonst Pflaster
let surfCv = null;
function surfaceAt(e) {
  if (OBBS.length && (e.pos.y > GH(e.pos.x, e.pos.z) + 0.08 || isIndoor(tmpStep.set(e.pos.x, e.pos.y + 1, e.pos.z)))) return 'wood';
  if (!TOWN) return 'concrete';
  if (!surfCv) {
    const c = document.createElement('canvas'); c.width = Math.ceil(MAPW / 2); c.height = Math.ceil(MAPH / 2); const x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#0f0';
    for (const a of TOWN.a) if (a[0] === 'g' || a[0] === 'k' || a[0] === 'w') { x.beginPath(); for (let i = 1; i + 1 < a.length; i += 2) { const px = (a[i] - MX0) / 2, pz = (a[i + 1] - MZ0) / 2; i === 1 ? x.moveTo(px, pz) : x.lineTo(px, pz); } x.fill(); }
    x.strokeStyle = '#000'; for (const r of TOWN.r) { x.lineWidth = Math.max(1, r[0] / 2); x.beginPath(); for (let i = 2; i + 1 < r.length; i += 2) { const px = (r[i] - MX0) / 2, pz = (r[i + 1] - MZ0) / 2; i === 2 ? x.moveTo(px, pz) : x.lineTo(px, pz); } x.stroke(); }
    surfCv = { d: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
  }
  const ix = Math.floor((e.pos.x - MX0) / 2), iz = Math.floor((e.pos.z - MZ0) / 2);
  if (ix < 0 || iz < 0 || ix >= surfCv.w || iz >= surfCv.h) return 'concrete';
  return surfCv.d[(iz * surfCv.w + ix) * 4 + 1] > 128 ? 'grass' : 'concrete';
}
function footsteps(e, dt) {
  if (!AC || !e.alive || dt <= 0) return;
  const p = e === me ? e.pos : (e.rpos || e.pos);
  if (!e.lastR) { e.lastR = p.clone(); return; }
  const v = Math.hypot(p.x - e.lastR.x, p.z - e.lastR.z) / dt, air = Math.abs(p.y - e.lastR.y) / dt > 2.5 && !(e === me && me.onGround);
  e.lastR.copy(p);
  if (v < 1.2 || v > 15 || air) { e.stepAcc = 1.2; return; }
  e.stepAcc = (e.stepAcc || 0) + v * dt;
  if (e.stepAcc >= (v > 6 ? 1.9 : 1.5)) { e.stepAcc = 0; tmpEnt.pos = p; sStep(e === me ? me : tmpEnt, surfaceAt(tmpEnt)); }
}
const tmpEnt = { pos: null };
// Umgebung: Wind und fernes Gefecht
let ambWind = null, ambT = 8;
function startAmbience() {
  const n = AC.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6;
  const lfo = AC.createOscillator(); lfo.frequency.value = 0.07; const lg = AC.createGain(); lg.gain.value = 220; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
  ambWind = AC.createGain(); ambWind.gain.value = 0.05; n.connect(f); f.connect(ambWind); ambWind.connect(master); n.start();
}
function ambienceTick(dt) {
  if (!started) return;
  ambT -= dt; if (ambT > 0) return; ambT = 6 + Math.random() * 14;
  const a = Math.random() * Math.PI * 2, r = 180 + Math.random() * 250, ids = ['vk7', 'bollwerk', 'lanze', 'wespe'], wid = ids[(Math.random() * ids.length) | 0];
  const pos = new THREE.Vector3(camera.position.x + Math.cos(a) * r, camera.position.y, camera.position.z + Math.sin(a) * r), n = wid === 'lanze' ? 1 : 2 + (Math.random() * 5 | 0);
  for (let i = 0; i < n; i++) setTimeout(() => playAt(wid + '_mid', pos, 0.6, { ref: 25, noDelay: true, occl: false }), i * (wid === 'bollwerk' ? 95 : 130) + Math.random() * 30);
}

// ---------------------------------------------------------------- entities
const ents = new Map();
const me = {
  id: 'h', name: 'Rekrut', team: 0, local: true, bot: false,
  pos: new THREE.Vector3(), rpos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0,
  hp: 100, alive: false, k: 0, d: 0, shot: 0, onGround: false, prot: 0, deadT: 0, killer: '', ammo: WPN.mag, reloadT: 0, fireCd: 0
};
me.rpos = me.pos;
function newEnt(id, o) {
  const e = Object.assign({
    id, name: '?', team: 0, local: false, bot: false, pos: new THREE.Vector3(), rpos: new THREE.Vector3(), vel: new THREE.Vector3(),
    yaw: 0, pitch: 0, hp: 100, alive: true, k: 0, d: 0, shot: 0, onGround: false, prot: 0, mesh: null, seen: performance.now(), walk: 0, fall: 0
  }, o);
  ents.set(id, e); return e;
}
function setMesh(e) {
  if (e.mesh) scene.remove(e.mesh);
  e.mesh = makeSoldier(e.team, e.name, e.team === me.team);
  e.meshTeam = e.team; e.meshName = e.name; e.meshMine = me.team;
}
function removeEnt(id) { const e = ents.get(id); if (!e) return; if (e.mesh) scene.remove(e.mesh); ents.delete(id); }
function nameOf(id) { if (id === me.id) return me.name; const e = ents.get(id); return e ? e.name : '?'; }
function spawnEnt(e) {
  const list = SPAWNS[e.team]; let best = null, bestD = -1;
  for (let i = 0; i < 6; i++) {
    const s = list[(Math.random() * list.length) | 0]; let md = 1e9;
    for (const o of allEnts()) if (o.alive && o.team !== e.team) md = Math.min(md, Math.hypot(o.rpos.x - s[0], o.rpos.z - s[1]));
    if (md > bestD) { bestD = md; best = s; }
  }
  { const sx = best[0] + rnd(-1, 1), sz = best[1] + rnd(-1, 1); e.pos.set(sx, GH(sx, sz), sz); } e.vel.set(0, 0, 0);
  e.yaw = e.team === 0 ? -Math.PI / 2 : Math.PI / 2; e.pitch = 0;
  e.hp = 100; e.alive = true; e.prot = CFG.prot;
  if (e.rpos !== e.pos) e.rpos.copy(e.pos);
  if (e.local) { W = wById(prog.w); PERK = pById(prog.p); e.hp = maxHp(); e.ammo = magSize(); e.reloadT = 0; vm.scale.set(0.8, 0.8, 0.8 * W.len); $('ammo').lastChild.textContent = W.name + ' · ' + W.kind; if (typeof resetKit === 'function') resetKit(); }
}
function* allEnts() { yield me; yield* ents.values(); }

// ---------------------------------------------------------------- game state & events
const g = { sc: [0, 0], r: 1, tl: CFG.time, ph: 'play', w: -1 };
let localRound = 1;
const myEvents = []; const seen = new Set(), seenQ = [];
const evPrefix = Math.random().toString(36).slice(2, 6); let evSeq = 0;
function pushEvent(o) { o.i = evPrefix + (++evSeq); myEvents.push({ o, exp: performance.now() + 3000 }); handleEvent(o); }
function handleEvent(ev) {
  if (!ev || typeof ev.i !== 'string' || seen.has(ev.i)) return;
  seen.add(ev.i); seenQ.push(ev.i); if (seenQ.length > 3000) seen.delete(seenQ.shift());
  if (ev.ty === 'hit') {
    const dmg = clamp(+ev.dmg || 0, 0, 100);
    const wn = String(ev.wn || '').slice(0, 24);
    if (ev.to === me.id) applyDamage(me, dmg, String(ev.by), !!ev.hs, wn);
    else if (net.isHost) { const t = ents.get(ev.to); if (t && t.bot) applyDamage(t, dmg, String(ev.by), !!ev.hs, wn); }
  } else if (ev.ty === 'gl') { if (Number.isInteger(ev.n)) breakGlass(ev.n, false);
  } else if (ev.ty === 'gr' && Array.isArray(ev.p) && Array.isArray(ev.v)) { spawnNade(ev);
  } else if (ev.ty === 'kill') {
    addFeed(String(ev.bn || '?'), String(ev.vn || '?'), ev.bt === 0 || ev.bt === 1 ? ev.bt : 0, !!ev.hs);
    if (ev.by === me.id) { me.k++; hitMarker(true); sBeep(880, 0.12, 0.15, 'triangle'); addXP(ev.hs ? 150 : 100, ev.hs ? 'Kopfschuss' : 'Abschuss'); dailyProgress('k'); if (ev.hs) dailyProgress('hs'); if (ev.wn === 'Granate') dailyProgress('gr'); if (ev.wn === 'Messer') dailyProgress('kn'); if (ev.wn === 'P-9 Spatz') dailyProgress('p9'); }
    if (net.isHost) {
      const k = ents.get(ev.by); if (k && k.bot) k.k++;
      if (g.ph === 'play' && (ev.bt === 0 || ev.bt === 1)) g.sc[ev.bt]++;
    }
  }
}
function applyDamage(e, dmg, by, hs, wn) {
  if (!e.alive || e.prot > 0 || g.ph !== 'play') return;
  e.hp -= dmg;
  if (e.local) { hurtT = 0.5; sBeep(120, 0.15, 0.2, 'sawtooth'); }
  if (e.hp <= 0) {
    e.hp = 0; e.alive = false; e.d++;
    if (e.bot && e.sim) e.sim.rt = CFG.respawn;
    if (e.local) {
      e.deadT = CFG.respawn + 1.5; e.killer = nameOf(by);
      const k = ents.get(by);
      killcam = { id: by, name: nameOf(by), wn: wn || '?', hs, dist: k ? Math.round(k.rpos.distanceTo(e.pos)) : 0, hp: k ? Math.max(0, Math.ceil(k.hp)) : 0, team: k ? k.team : 1 - e.team, at: e.pos.clone() };
      showKillcam();
    }
    pushEvent({ ty: 'kill', v: e.id, vn: e.name, by, bn: nameOf(by), bt: 1 - e.team, hs: hs ? 1 : 0, wn: String(wn || '').slice(0, 24) });
  }
}
function hostGameTick(dt) {
  g.tl -= dt;
  if (g.ph === 'play') {
    if (g.tl <= 0 || g.sc[0] >= CFG.limit || g.sc[1] >= CFG.limit) { g.ph = 'over'; g.w = g.sc[0] > g.sc[1] ? 0 : g.sc[1] > g.sc[0] ? 1 : -1; g.tl = CFG.overTime; }
  } else if (g.tl <= 0) {
    g.r++; g.sc = [0, 0]; g.tl = CFG.time; g.ph = 'play'; g.w = -1;
    for (const e of ents.values()) if (e.bot) { e.k = 0; e.d = 0; spawnEnt(e); }
  }
}
let lastPh = 'play', xpT = 0;
function addXP(n, why) {
  const before = lvlNow(); prog.xp += n; saveProg();
  const x = $('xp'); x.textContent = '+' + n + ' EP ' + why; xpT = 1.6;
  const after = lvlNow();
  if (after > before) {
    const un = [...WEAPONS, ...PERKS].filter(o => o.lvl > before && o.lvl <= after).map(o => o.name);
    showLevelUp('Stufe ' + after + (un.length ? ' · Neu: ' + un.join(', ') : ''));
  }
}
function showLevelUp(t) { const e = $('lvup'); e.textContent = t; e.style.display = 'block'; clearTimeout(showLevelUp.t); showLevelUp.t = setTimeout(() => { e.style.display = 'none'; }, 4500); renderLoadouts(); }
function checkRound() {
  if (g.ph !== lastPh) { if (g.ph === 'over' && started) { addXP(g.w === me.team ? 700 : 200, g.w === me.team ? 'Sieg' : 'Runde gespielt'); dailyProgress('play'); if (g.w === me.team) dailyProgress('win'); } lastPh = g.ph; }
  if (g.r !== localRound) { localRound = g.r; me.k = 0; me.d = 0; if (started) spawnEnt(me); }
}

// ---------------------------------------------------------------- bots (host only)
let botTimer = 0;
function manageBots() {
  const humans = [0, 0];
  if (started) humans[me.team]++;
  for (const e of ents.values()) if (!e.bot) humans[e.team]++;
  for (let t = 0; t < 2; t++) {
    const want = Math.max(0, CFG.perTeam - humans[t]);
    const mine = [...ents.values()].filter(e => e.bot && e.team === t);
    for (let i = mine.length; i < want; i++) {
      let n = 1; while (ents.has('b' + t + '_' + n)) n++;
      const e = newEnt('b' + t + '_' + n, { bot: true, team: t, name: BOT_NAMES[(t * 6 + n - 1) % BOT_NAMES.length] });
      e.rpos = e.pos; initSim(e); spawnEnt(e); setMesh(e);
    }
    for (let i = want; i < mine.length; i++) removeEnt(mine[i].id);
  }
}
function initSim(e) { e.rpos = e.pos; e.sim = { tgt: null, scan: 0, react: 0.5, cd: 0, burst: 4, st: 0, sd: 1, adv: 0, goal: null, sc: 1.2, lp: e.pos.clone(), rt: 0 }; }
function findTarget(b) {
  let best = null, bd = 70; const o = new THREE.Vector3(b.pos.x, b.pos.y + EYE, b.pos.z), d = new THREE.Vector3();
  const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
  for (const e of allEnts()) {
    if (!e.alive || e.team === b.team || (e.local && !started)) continue;
    const dx = e.rpos.x - b.pos.x, dz = e.rpos.z - b.pos.z, dist = Math.hypot(dx, dz);
    if (dist > bd) continue;
    if (dist > 14 && (dx * fx + dz * fz) / dist < 0.35) continue; // Sichtfeld
    d.set(e.rpos.x - o.x, e.rpos.y + 1.3 - o.y, e.rpos.z - o.z); const len = d.length(); d.divideScalar(len);
    if (worldRay(o, d, len) < len - 0.3) continue;
    if (smokes.length && smokeBlocks(o, new THREE.Vector3(e.rpos.x, e.rpos.y + 1.3, e.rpos.z))) continue;
    best = e; bd = dist;
  }
  return best;
}
function pickGoal(b) {
  if (TOWN) {
    // Große Stadtkarte: Bots suchen den Kampf statt ziellos zu wandern
    const foes = [...allEnts()].filter(e => e.alive && e.team !== b.team && !(e.local && !started));
    const f = foes.length && Math.random() < 0.7 ? foes[(Math.random() * foes.length) | 0] : null;
    const cx = f ? f.rpos.x : 0, cz = f ? f.rpos.z : -100, rad = f ? 35 : 110;
    for (let i = 0; i < 30; i++) { const p = NAV[(Math.random() * NAV.length) | 0]; if (Math.hypot(p[0] - cx, p[1] - cz) < rad) return p; }
  }
  for (let i = 0; i < 8; i++) {
    const p = NAV[(Math.random() * NAV.length) | 0];
    const enemySide = b.team === 0 ? p[0] > -MAPW * 0.1 : p[0] < MAPW * 0.1;
    if (Math.random() < 0.65 ? enemySide : true) return p;
  }
  return NAV[(Math.random() * NAV.length) | 0];
}
const bo = new THREE.Vector3(), bd = new THREE.Vector3(), bend = new THREE.Vector3();
function botFire(b, dist) {
  b.shot++; b.lastShotT = performance.now();
  bo.set(b.pos.x, b.pos.y + EYE - 0.1, b.pos.z);
  dirFrom(b.yaw, b.pitch, 0.03 + (dist > 30 ? 0.02 : 0) + (b.vel.lengthSq() > 4 ? 0.015 : 0), bd);
  const r = traceShot(bo, bd, b, WPN.range);
  bend.copy(bo).addScaledVector(bd, r.t);
  tracer(bo.clone().addScaledVector(bd, 0.9), bend); sShotAt(bo, 'vk7');
  if (r.ent) pushEvent({ ty: 'hit', to: r.ent.id, by: b.id, dmg: r.hs ? 34 : 17, hs: r.hs ? 1 : 0, wn: 'VK-7' });
  else if (r.t < WPN.range) { puff(bend, 'dust'); if (bend.distanceTo(camera.position) < 25) playAt('hit', bend, 0.45, { ref: 5 }); }
}
function botUpdate(b, dt) {
  const s = b.sim;
  if (!b.alive) { s.rt -= dt; if (s.rt <= 0 && g.ph === 'play') spawnEnt(b); b.vel.x = b.vel.z = 0; return; }
  if (b.prot > 0) b.prot -= dt;
  s.scan -= dt;
  if (s.scan <= 0) { s.scan = 0.2 + Math.random() * 0.15; const t = findTarget(b); if (t !== s.tgt) { s.tgt = t; s.react = 0.35 + Math.random() * 0.45; } }
  let wx = 0, wz = 0, speed = 4.6;
  const t = s.tgt;
  if (t && t.alive && g.ph === 'play') {
    const dx = t.rpos.x - b.pos.x, dz = t.rpos.z - b.pos.z, dist = Math.hypot(dx, dz);
    const wantYaw = Math.atan2(-dx, -dz), wantPitch = Math.atan2(t.rpos.y + 1.2 - (b.pos.y + EYE), dist);
    const dy = angDiff(b.yaw, wantYaw); b.yaw += clamp(dy, -5 * dt, 5 * dt);
    b.pitch += clamp(wantPitch - b.pitch, -3 * dt, 3 * dt);
    s.react -= dt; s.cd -= dt;
    if (s.react <= 0 && Math.abs(dy) < 0.15 && s.cd <= 0) {
      botFire(b, dist); s.burst--;
      if (s.burst <= 0) { s.burst = 3 + ((Math.random() * 4) | 0); s.cd = 0.45 + Math.random() * 0.5; } else s.cd = 0.11;
    }
    s.st -= dt; if (s.st <= 0) { s.st = 0.6 + Math.random() * 1.2; s.sd = Math.random() < 0.5 ? -1 : 1; s.adv = dist > 28 ? 1 : dist < 8 ? -1 : 0; }
    const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw);
    wx = rx * s.sd * 0.8 + fx * s.adv; wz = rz * s.sd * 0.8 + fz * s.adv; speed = 3.2;
  } else {
    if (!s.goal || Math.hypot(s.goal[0] - b.pos.x, s.goal[1] - b.pos.z) < 2) s.goal = pickGoal(b);
    const dx = s.goal[0] - b.pos.x, dz = s.goal[1] - b.pos.z, l = Math.hypot(dx, dz) || 1;
    wx = dx / l; wz = dz / l;
    b.yaw += clamp(angDiff(b.yaw, Math.atan2(-dx, -dz)), -5 * dt, 5 * dt); b.pitch *= 0.9;
  }
  s.sc -= dt;
  if (s.sc <= 0) { s.sc = 1.2; if (s.lp.distanceTo(b.pos) < 0.7) { s.goal = pickGoal(b); if (b.onGround) b.vel.y = JUMP; } s.lp.copy(b.pos); }
  const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; }
  const a = Math.min(1, (b.onGround ? 10 : 2) * dt);
  b.vel.x += (wx * speed - b.vel.x) * a; b.vel.z += (wz * speed - b.vel.z) * a;
  physics(b, dt);
}

// ---------------------------------------------------------------- input
const keys = {};
const inp = { mx: 0, mz: 0, fire: false, ads: false, sprint: false, jump: false };
let mouseFire = false, mouseAds = false, locked = false, started = false, paused = false;
let sens = +(store.get('kf_sens3') || 1);
for (const id of ['sens1', 'sens2']) {
  $(id).value = sens;
  $(id).addEventListener('input', e => { sens = +e.target.value; store.set('kf_sens3', sens); for (const o of ['sens1', 'sens2']) $(o).value = sens; });
}
addEventListener('keydown', e => {
  if (!started || e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (e.code === 'Tab') { e.preventDefault(); $('board').style.display = 'flex'; renderBoard(); }
  if (e.code === 'KeyR') startReload();
  if (e.code === 'KeyM') toggleMap();
  if (e.code === 'Digit1') switchSlot(0);
  if (e.code === 'Digit2') switchSlot(1);
  if (e.code === 'KeyV' || e.code === 'KeyF') knife();
  if (e.code === 'KeyG') throwNade('f');
  if (e.code === 'KeyT') throwNade('s');
  if (e.code === 'Space') { e.preventDefault(); inp.jump = true; }
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Tab') $('board').style.display = 'none'; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseFire = mouseAds = false; });
const cv = renderer.domElement;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('mousedown', e => {
  if (!started) return;
  if (!locked) requestLock();
  if (e.button === 0) mouseFire = true; if (e.button === 2) mouseAds = true;
});
addEventListener('wheel', e => { if (started && me.alive) switchSlot(kit.slot ? 0 : 1); }, { passive: true });
addEventListener('mouseup', e => { if (e.button === 0) mouseFire = false; if (e.button === 2) mouseAds = false; });
addEventListener('mousemove', e => {
  if (!started || !me.alive) return;
  if (locked || (e.buttons & 1)) look(clamp(e.movementX, -150, 150) * 0.0004 * sens, clamp(e.movementY, -150, 150) * 0.0004 * sens);
});
function look(dx, dy) { const z = inp.ads ? 0.6 : 1; me.yaw -= dx * z; me.pitch = clamp(me.pitch - dy * z, -1.45, 1.45); }
function requestLock() {
  // unadjustedMovement: rohe Mausdaten ohne Windows-Zeigerbeschleunigung
  try { const p = cv.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => { try { const q = cv.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (e) {} }); }
  catch (e) { try { cv.requestPointerLock(); } catch (e2) {} }
}
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === cv;
  if (started && !isTouch) setPause(!locked);
});
function setPause(on) { paused = on; $('pause').style.display = on ? 'flex' : 'none'; if (on) { mouseFire = mouseAds = false; } }
$('resume').addEventListener('click', () => { setPause(false); requestLock(); });
function pollPad(dt) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; let p = null;
  for (const x of pads) if (x && x.connected) { p = x; break; }
  if (!p) return { fire: false, ads: false, sprint: false };
  const dz = v => Math.abs(v) < 0.15 ? 0 : (v - Math.sign(v) * 0.15) / 0.85;
  const lx = dz(p.axes[0] || 0), ly = dz(p.axes[1] || 0), rx = dz(p.axes[2] || 0), ry = dz(p.axes[3] || 0);
  inp.mx += lx; inp.mz -= ly;
  const curve = v => Math.sign(v) * v * v;
  if (me.alive && started) look(curve(rx) * 3.4 * dt / 0.0022 * 0.0022, curve(ry) * 2.6 * dt);
  const b = i => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.4));
  if (b(0) && !pollPad.a) inp.jump = true; pollPad.a = b(0);
  if (b(2)) startReload();
  if (b(8) && !pollPad.m) toggleMap(); pollPad.m = b(8);
  if (b(9) && !pollPad.s) { if (paused) { setPause(false); } else if (started) setPause(true); } pollPad.s = b(9);
  return { fire: b(7), ads: b(6), sprint: b(10) };
}
function gatherInput(dt) {
  inp.mx = 0; inp.mz = 0;
  if (keys.KeyW || keys.ArrowUp) inp.mz += 1; if (keys.KeyS || keys.ArrowDown) inp.mz -= 1;
  if (keys.KeyA || keys.ArrowLeft) inp.mx -= 1; if (keys.KeyD || keys.ArrowRight) inp.mx += 1;
  const pad = pollPad(dt);
  inp.fire = (mouseFire && (locked || isTouch || true)) || pad.fire;
  inp.ads = mouseAds || pad.ads;
  inp.sprint = keys.ShiftLeft || keys.ShiftRight || pad.sprint;
  if (paused) { inp.fire = false; inp.mx = inp.mz = 0; }
}

// ---------------------------------------------------------------- local player
const fireO = new THREE.Vector3(), fireD = new THREE.Vector3(), fireEnd = new THREE.Vector3(), muzzle = new THREE.Vector3();
let killcam = null, lobbyOpen = false;
let recoil = 0, vmKick = 0, flashT = 0, hurtT = 0, hmT = 0, bob = 0, adsK = 0;
function startReload() { if (me.alive && me.reloadT <= 0 && me.ammo < magSize()) { me.reloadT = W.reload * (PERK.id === 'hands' ? 0.65 : 1); sBeep(300, 0.05, 0.08); } }
function fire() {
  if (me.ammo <= 0) { startReload(); return; }
  me.ammo--; me.shot++; me.fireCd = W.rate;
  const moving = Math.hypot(me.vel.x, me.vel.z) > 1 || !me.onGround;
  const spread = (inp.ads ? W.ads : W.hip) + (moving ? W.moveSpread * (inp.ads ? 0.3 : 1) : 0) + recoil * 0.02;
  camera.getWorldPosition(fireO);
  flash.getWorldPosition(muzzle);
  const dmgBy = new Map(); let anyHs = false;
  for (let i = 0; i < (W.pellets || 1); i++) {
    dirFrom(me.yaw, me.pitch, spread, fireD);
    const r = traceShot(fireO, fireD, me, W.range);
    fireEnd.copy(fireO).addScaledVector(fireD, r.t);
    tracer(muzzle, fireEnd);
    if (r.ent) { const d = r.hs ? W.dmg * 2 : W.dmg; dmgBy.set(r.ent.id, (dmgBy.get(r.ent.id) || 0) + d); if (r.hs) anyHs = true; puff(fireEnd, 'hit'); }
    else if (r.t < W.range) { puff(fireEnd, 'dust'); if (i === 0) playAt(fireEnd.y > GH(fireEnd.x, fireEnd.z) + 0.15 && OBBS.length && isIndoor(fireEnd) ? 'hit_wood' : 'hit', fireEnd, 0.5, { ref: 5 }); }
  }
  for (const [to, dmg] of dmgBy) pushEvent({ ty: 'hit', to, by: me.id, dmg: Math.min(100, dmg), hs: anyHs ? 1 : 0, wn: W.name });
  if (dmgBy.size) { hitMarker(false); sBeep(1400, 0.04, 0.06); }
  me.pitch = clamp(me.pitch + W.kick + Math.random() * W.kick * 0.5, -1.45, 1.45); me.yaw += (Math.random() - .5) * W.kick * 0.5;
  recoil = Math.min(recoil + 0.35, 2); vmKick = 1; flashT = 0.045; flash.rotation.z = Math.random() * 3;
  sGun(1, W.id);
}
let prevFire = false;
function playerUpdate(dt) {
  if (!me.alive) {
    me.deadT -= dt;
    if (me.deadT <= 0 && g.ph === 'play') { spawnEnt(me); killcam = null; $('kc').style.display = 'none'; camera.rotation.order = 'YXZ'; }
    return;
  }
  if (me.prot > 0) me.prot -= dt;
  const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw), rx = Math.cos(me.yaw), rz = -Math.sin(me.yaw);
  let wx = rx * inp.mx + fx * inp.mz, wz = rz * inp.mx + fz * inp.mz; const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; }
  const sprinting = inp.sprint && inp.mz > 0.3 && !inp.ads && !inp.fire;
  const sp = (inp.ads ? 2.8 : sprinting ? 7.4 : 5.2) * W.speed * (PERK.id === 'boots' ? 1.08 : 1);
  const a = Math.min(1, (me.onGround ? 14 : 3) * dt);
  me.vel.x += (wx * sp - me.vel.x) * a; me.vel.z += (wz * sp - me.vel.z) * a;
  if (inp.jump && me.onGround) { me.vel.y = JUMP; me.onGround = false; }
  physics(me, dt);
  me.fireCd -= dt;
  if (me.reloadT > 0) { me.reloadT -= dt; if (me.reloadT <= 0) { me.ammo = magSize(); sBeep(500, 0.05, 0.08); } }
  else if (inp.fire && (W.auto || !prevFire) && me.fireCd <= 0 && g.ph === 'play' && !sprinting && kit.swapT <= 0 && kit.knifeT <= 0) fire();
  kit.swapT = Math.max(0, kit.swapT - dt); kit.knifeCd = Math.max(0, kit.knifeCd - dt); kit.knifeT = Math.max(0, kit.knifeT - dt);
  prevFire = inp.fire;
  recoil = Math.max(0, recoil - dt * 3);
  bob += Math.hypot(me.vel.x, me.vel.z) * dt * (me.onGround ? 1.6 : 0);
}

// ---------------------------------------------------------------- Test 3: Pistole, Messer, Granaten, Rauch
const SIDEARM = { id: 'p9', name: 'P-9 Spatz', kind: 'Pistole', lvl: 1, dmg: 27, rate: 0.13, auto: false, mag: 12, reload: 1.4, range: 70, hip: 0.02, ads: 0.006, moveSpread: 0.015, kick: 0.022, fov: 62, speed: 1.06, len: 0.55 };
const kit = { slot: 0, ammo: [0, 0], swapT: 0, frag: 2, smoke: 1, knifeCd: 0, knifeT: 0 };
function resetKit() { setVmWeapon(false); kit.slot = 0; kit.ammo = [magSize(), SIDEARM.mag]; kit.swapT = 0; kit.frag = 2; kit.smoke = 1; kit.knifeCd = 0; }
function switchSlot(s) {
  if (!me.alive || s === kit.slot || kit.swapT > 0) return;
  kit.ammo[kit.slot] = me.ammo; kit.slot = s;
  W = s === 0 ? wById(prog.w) : SIDEARM; me.ammo = kit.ammo[s]; me.reloadT = 0; kit.swapT = 0.4;
  vm.scale.set(0.8, 0.8, 0.8 * (s ? 1 : W.len)); setVmWeapon(s === 1); $('ammo').lastChild.textContent = W.name + ' · ' + W.kind; sBeep(260, 0.04, 0.05);
}
function knife() {
  if (!me.alive || kit.knifeCd > 0 || g.ph !== 'play') return;
  kit.knifeCd = 0.8; kit.knifeT = 0.3;
  camera.getWorldPosition(fireO); dirFrom(me.yaw, me.pitch, 0, fireD);
  const r = traceShot(fireO, fireD, me, 2.2);
  if (r.ent) { pushEvent({ ty: 'hit', to: r.ent.id, by: me.id, dmg: 100, hs: 0, wn: 'Messer' }); hitMarker(false); puff(fireO.clone().addScaledVector(fireD, r.t), 'hit'); }
  sBeep(180, 0.06, 0.08, 'triangle');
}
// Granaten (für alle sichtbar, Schaden rechnet nur der Werfer)
const nades = [], smokes = [];
const nadeGeo = new THREE.SphereGeometry(0.06, 10, 8), nadeMat = M({ color: 0x3c4a2c, rough: 0.6, metal: 0.3 }), smokeNadeMat = M({ color: 0x8a8a80, rough: 0.6, metal: 0.3 });
const smokeTex = canvasTex(128, 128, (g2, w, h) => { const gr = g2.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, w, h); });
const boomTex = canvasTex(128, 128, (g2, w, h) => { const gr = g2.createRadialGradient(64, 64, 2, 64, 64, 62); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.3, 'rgba(255,170,60,.9)'); gr.addColorStop(1, 'rgba(120,40,0,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, w, h); });
const boomLight = new THREE.PointLight(0xffa040, 0, 18); scene.add(boomLight);
function throwNade(kind) {
  if (!me.alive || g.ph !== 'play' || kit.swapT > 0) return;
  if (kind === 'f' ? kit.frag <= 0 : kit.smoke <= 0) return;
  if (kind === 'f') kit.frag--; else kit.smoke--;
  camera.getWorldPosition(fireO); dirFrom(me.yaw, me.pitch + 0.12, 0, fireD);
  const p = fireO.clone().addScaledVector(fireD, 0.5), v = fireD.clone().multiplyScalar(17); v.x += me.vel.x * 0.5; v.z += me.vel.z * 0.5;
  pushEvent({ ty: 'gr', k: kind, by: me.id, t: me.team, p: [r2(p.x), r2(p.y), r2(p.z)], v: [r2(v.x), r2(v.y), r2(v.z)] });
  kit.knifeT = 0.25; sBeep(320, 0.05, 0.06, 'triangle');
}
function spawnNade(ev) {
  const p = new THREE.Vector3(+ev.p[0] || 0, +ev.p[1] || 1, +ev.p[2] || 0), v = new THREE.Vector3(clamp(+ev.v[0] || 0, -30, 30), clamp(+ev.v[1] || 0, -30, 30), clamp(+ev.v[2] || 0, -30, 30));
  const m = new THREE.Mesh(nadeGeo, ev.k === 's' ? smokeNadeMat : nadeMat); m.position.copy(p); m.castShadow = SHADOWS; scene.add(m);
  nades.push({ m, p, v, t: ev.k === 's' ? 1.6 : 2.4, k: ev.k, mine: ev.by === me.id, by: String(ev.by), team: ev.t });
}
function solidAt(p) { for (const b of near(p.x - 0.2, p.z - 0.2, p.x + 0.2, p.z + 0.2)) if (b.o ? (p.y > b.min.y && p.y < b.max.y && (obLocal(b, p.x, p.z), Math.abs(obL.x) < b.hx && Math.abs(obL.z) < b.hz)) : (p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z && p.y > b.min.y && p.y < b.max.y)) return true; return false; }
function updateNades(dt) {
  for (let i = nades.length - 1; i >= 0; i--) {
    const n = nades[i]; n.t -= dt; n.v.y -= GRAV * dt;
    for (const ax of ['x', 'y', 'z']) {
      const old = n.p[ax]; n.p[ax] += n.v[ax] * dt;
      const ng = GH(n.p.x, n.p.z) + 0.06;
      if (n.p.y < ng) { if (ax !== 'y' && HG) { n.p[ax] = old; n.v[ax] *= -0.3; continue; } n.p.y = ng; if (ax === 'y') { n.v.y *= -0.35; n.v.x *= 0.7; n.v.z *= 0.7; } }
      else if (solidAt(n.p)) { n.p[ax] = old; n.v[ax] *= -0.4; }
    }
    if (n.p.y <= GH(n.p.x, n.p.z) + 0.061) { const f = Math.max(0, 1 - 4 * dt); n.v.x *= f; n.v.z *= f; }
    n.m.position.copy(n.p);
    if (n.t <= 0) { scene.remove(n.m); nades.splice(i, 1); detonate(n); }
  }
  for (let i = smokes.length - 1; i >= 0; i--) {
    const s = smokes[i]; s.t -= dt; const a = s.t < 3 ? s.t / 3 : 1, grow = Math.min(1, (14 - s.t) / 2);
    s.r = 5.5 * grow;
    for (const sp of s.sp) { sp.s.material.opacity = 0.85 * a; sp.s.scale.setScalar(sp.sz * (0.4 + 0.6 * grow)); sp.s.position.y += dt * 0.05; }
    if (s.t <= 0) { for (const sp of s.sp) scene.remove(sp.s); smokes.splice(i, 1); }
  }
  boomLight.intensity = Math.max(0, boomLight.intensity - dt * 40);
}
function detonate(n) {
  if (n.k === 's') {
    const sp = [];
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.SpriteMaterial({ map: smokeTex, color: col(0xc8c8c4), transparent: true, depthWrite: false, opacity: 0 });
      const s = new THREE.Sprite(mat); const a = Math.random() * 6.28, r = Math.random() * 3.2;
      s.position.set(n.p.x + Math.cos(a) * r, 0.8 + Math.random() * 2.4, n.p.z + Math.sin(a) * r); scene.add(s);
      sp.push({ s, sz: 4 + Math.random() * 3 });
    }
    smokes.push({ c: n.p.clone().setY(1.5), r: 0, t: 14, sp });
    sBeep(90, 0.4, 0.12, 'sawtooth'); return;
  }
  // Splittergranate
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: boomTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: HQ ? new THREE.Color(4, 3, 2) : 0xffffff }));
  s.position.copy(n.p).setY(n.p.y + 0.6); s.scale.setScalar(5); scene.add(s);
  let life = 0.35; const fade = () => { life -= 0.016; s.material.opacity = Math.max(0, life / 0.35); s.scale.setScalar(5 + (0.35 - life) * 12); if (life > 0) requestAnimationFrame(fade); else scene.remove(s); }; fade();
  boomLight.position.copy(n.p).setY(1.2); boomLight.intensity = 12;
  for (let i = 0; i < 6; i++) puff(n.p.clone().add(new THREE.Vector3(rnd(-1.5, 1.5), rnd(0.2, 1.5), rnd(-1.5, 1.5))), 'dust');
  sBoom(n.p);
  if (!n.mine) return;
  const o = n.p.clone().setY(n.p.y + 0.3), d = new THREE.Vector3();
  for (const e of allEnts()) {
    if (!e.alive || (e.team === me.team && e !== me)) continue;
    const c = (e.rpos || e.pos), dist = Math.hypot(c.x - o.x, c.y + 1 - o.y, c.z - o.z);
    if (dist > 7.5) continue;
    d.set(c.x - o.x, c.y + 1 - o.y, c.z - o.z).normalize();
    if (worldRay(o, d, dist) < dist - 0.4) continue;
    const dmg = Math.round(clamp(130 * (1 - dist / 7.5), 0, 100) * (e === me ? 0.5 : 1));
    if (dmg > 0) pushEvent({ ty: 'hit', to: e.id, by: me.id, dmg, hs: 0, wn: 'Granate' });
  }
}
function sBoom(p) {
  if (!AC) return; const dist = camera.position.distanceTo(p);
  playAt('boom', p, 2.2, { ref: 20, vary: 0.1 });
  const t = AC.currentTime + dist / 343, vol = 1.4 / (1 + dist / 15);
  const b = AC.createBuffer(1, AC.sampleRate * 1.2, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4) * (i < 200 ? 1.6 : 1);
  const s = AC.createBufferSource(); s.buffer = b; const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(700, 6000 * Math.exp(-dist / 60));
  const gn = AC.createGain(); gn.gain.value = vol; s.connect(f); f.connect(gn); gn.connect(sfxBus); gn.connect(roomSend); gn.connect(citySend); s.start(t);
}
// Rauch versperrt Bots die Sicht
function smokeBlocks(a, b) {
  for (const s of smokes) {
    if (s.r < 1) continue;
    const ab = b.clone().sub(a), t = clamp(s.c.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1), q = a.clone().addScaledVector(ab, t);
    if (q.distanceTo(s.c) < s.r) return true;
  }
  return false;
}
// ---------------------------------------------------------------- Tägliche Aufträge
const DAILY_T = [
  { id: 'k', txt: n => `${n} Abschüsse`, n: [10, 15, 20], xp: 400 },
  { id: 'hs', txt: n => `${n} Kopfschüsse`, n: [3, 5], xp: 450 },
  { id: 'gr', txt: n => `${n} Abschuss mit Granate`, n: [1, 2], xp: 500 },
  { id: 'kn', txt: n => `${n} Abschuss mit dem Messer`, n: [1], xp: 500 },
  { id: 'p9', txt: n => `${n} Abschüsse mit der Pistole`, n: [3, 5], xp: 450 },
  { id: 'win', txt: n => `${n} Runde gewinnen`, n: [1], xp: 600 },
  { id: 'play', txt: n => `${n} Runden spielen`, n: [2, 3], xp: 350 }
];
function today() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
let daily = (() => { try { return JSON.parse(store.get('kf_daily') || 'null'); } catch (e) { return null; } })();
function ensureDaily() {
  if (daily && daily.d === today() && Array.isArray(daily.q)) return;
  let s = 0; for (const c of today()) s = (s * 31 + c.charCodeAt(0)) % 100000;
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280, pool = DAILY_T.slice(), q = [];
  while (q.length < 3) { const t = pool.splice((r() * pool.length) | 0, 1)[0]; q.push({ id: t.id, n: t.n[(r() * t.n.length) | 0], c: 0, done: false }); }
  daily = { d: today(), q }; store.set('kf_daily', JSON.stringify(daily));
}
function dailyProgress(id, add = 1) {
  ensureDaily();
  for (const q of daily.q) if (q.id === id && !q.done) {
    q.c = Math.min(q.n, q.c + add);
    if (q.c >= q.n) { q.done = true; const t = DAILY_T.find(x => x.id === id); addXP(t.xp, 'Auftrag: ' + t.txt(q.n)); }
  }
  store.set('kf_daily', JSON.stringify(daily)); renderDaily();
}
function renderDaily() {
  ensureDaily();
  for (const id of ['daily1', 'daily2']) {
    const el = $(id); if (!el) continue; el.textContent = '';
    const h = document.createElement('h4'); h.textContent = 'Tägliche Aufträge'; el.append(h);
    for (const q of daily.q) {
      const t = DAILY_T.find(x => x.id === q.id), row = document.createElement('div'); row.className = 'dq' + (q.done ? ' done' : '');
      const a = document.createElement('span'); a.textContent = (q.done ? '✓ ' : '') + t.txt(q.n);
      const b = document.createElement('span'); b.textContent = `${q.c}/${q.n} · ${t.xp} EP`;
      const bar = document.createElement('i'); bar.style.width = (q.c / q.n * 100) + '%';
      row.append(a, b, bar); el.append(row);
    }
  }
}

// ---------------------------------------------------------------- networking (PeerJS, Host = Ersteller)
const net = { mode: 'solo', isHost: true, peer: null, conns: new Map(), hostConn: null, latest: new Map(), code: null, seq: 0, gotWorld: false, sendT: 0 };
function peerOpts() {
  const o = { debug: 1 };
  if (params.get('peerhost')) { o.host = params.get('peerhost'); o.port = +(params.get('peerport') || 9000); o.path = '/'; o.secure = false; }
  return o;
}
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function randCode() { let s = ''; for (let i = 0; i < 4; i++) s += CODE_CHARS[(Math.random() * CODE_CHARS.length) | 0]; return s; }
function inviteLink() { return location.origin + location.pathname + '?map=' + MAPID + '#' + net.code; }
function hostOnline(tries = 0) {
  if (!window.Peer) { setNet('Offline-Training (Mehrspieler nicht verfügbar)'); return; }
  net.code = randCode();
  const peer = new Peer('zonezero-' + net.code, peerOpts()); net.peer = peer;
  setNet('Raum wird geöffnet…');
  peer.on('open', () => {
    net.mode = 'host'; setNet(); $('invite').style.display = 'block'; $('invlink').value = inviteLink(); if (lobbyOpen) renderLobby();
    try { history.replaceState(null, '', '#' + net.code); } catch (e) {}
  });
  peer.on('connection', c => {
    const id = 'p' + (++net.seq);
    c.on('open', () => {
      if (net.conns.size >= CFG.perTeam * 2 - 1) { c.send({ t: 'full' }); setTimeout(() => c.close(), 300); return; }
      net.conns.set(id, c); c.send({ t: 'hi', id });
    });
    c.on('data', m => { if (m && m.t === 'p' && m.d && typeof m.d === 'object') { net.latest.set(id, m.d); onPeerState(id, m.d); } });
    c.on('close', () => { net.conns.delete(id); net.latest.delete(id); removeEnt(id); setNet(); });
    c.on('error', () => {});
  });
  peer.on('error', e => {
    if (e.type === 'unavailable-id' && tries < 4) { peer.destroy(); hostOnline(tries + 1); return; }
    if (net.mode !== 'host') setNet('Offline-Training (kein Mehrspieler-Dienst erreichbar)');
  });
  peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
}
function joinOnline(code, onReady, onFail) {
  if (!window.Peer) { onFail('Mehrspieler-Bibliothek nicht geladen.'); return; }
  net.isHost = false; net.code = code;
  const peer = new Peer(peerOpts()); net.peer = peer;
  let done = false;
  const fail = msg => { if (done) return; done = true; try { peer.destroy(); } catch (e) {} net.isHost = true; onFail(msg); };
  const to = setTimeout(() => fail('Keine Antwort vom Raum ' + code + '. Stimmt der Code?'), 15000);
  peer.on('open', () => {
    const c = peer.connect('zonezero-' + code, { reliable: true, serialization: 'json' }); net.hostConn = c;
    c.on('data', m => { try { onHostMsg(m); } catch (err) { console.error('net', err); } });
    const onHostMsg = m => {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'full') { clearTimeout(to); fail('Der Raum ist voll (10 Spieler).'); return; }
      if (m.t === 'hi') { me.id = String(m.id); }
      if (m.t === 'w' && m.ps && typeof m.ps === 'object') {
        const present = new Set(Object.keys(m.ps));
        for (const id of present) if (id !== me.id) onPeerState(id, m.ps[id]);
        for (const e of [...ents.values()]) if (!e.bot && !present.has(e.id)) removeEnt(e.id);
        if (!net.gotWorld) { net.gotWorld = true; net.mode = 'client'; clearTimeout(to); done = true; onReady(); }
      }
    };
    c.on('close', () => { if (started) { setNet('Verbindung zum Host verloren'); $('msg').textContent = 'Der Host hat das Spiel verlassen. Seite neu laden, um ein eigenes Spiel zu starten.'; } });
    c.on('error', () => {});
  });
  peer.on('error', e => { if (e.type === 'peer-unavailable') { clearTimeout(to); fail('Raum ' + code + ' nicht gefunden.'); } else if (!net.gotWorld) { clearTimeout(to); fail('Verbindung fehlgeschlagen (' + e.type + ').'); } });
}
function buildPresence() {
  const now = performance.now();
  while (myEvents.length && myEvents[0].exp < now) myEvents.shift();
  const o = {
    v: 1, n: me.name, t: me.team, p: [r2(me.pos.x), r2(me.pos.y), r2(me.pos.z)], y: r2(me.yaw), x: r2(me.pitch),
    h: Math.ceil(me.hp), a: me.alive && started ? 1 : 0, k: me.k, d: me.d, s: me.shot, ev: myEvents.map(e => e.o), lb: started ? 0 : 1, pf: platform(), wi: W.id
  };
  if (net.isHost) {
    o.g = { sc: g.sc, r: g.r, tl: Math.round(g.tl), ph: g.ph, w: g.w, m: MAPID };
    o.b = [...ents.values()].filter(e => e.bot).map(e => [e.id, e.name, e.team, r2(e.pos.x), r2(e.pos.y), r2(e.pos.z), r2(e.yaw), r2(e.pitch), Math.ceil(e.hp), e.alive ? 1 : 0, e.k, e.d, e.shot]);
  }
  return o;
}
function netTick(dt) {
  net.sendT -= dt; if (net.sendT > 0) return; net.sendT = 1 / CFG.sendHz;
  const mine = buildPresence();
  if (net.mode === 'host') {
    const ps = { [me.id]: mine };
    for (const [id, p] of net.latest) ps[id] = p;
    const msg = { t: 'w', ps };
    for (const c of net.conns.values()) { try { if (c.open) c.send(msg); } catch (e) {} }
  } else if (net.mode === 'client' && net.hostConn && net.hostConn.open) {
    try { net.hostConn.send({ t: 'p', d: mine }); } catch (e) {}
  }
}
const num = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
function updateRemote(e, x, y, z, yaw, pitch, hp, alive, k, d, shot) {
  const wasAlive = e.alive;
  e.pos.set(clamp(num(x), MX0, -MX0), clamp(num(y), -1, 200), clamp(num(z), MZ0, -MZ0));
  e.yaw = num(yaw); e.pitch = num(pitch); e.hp = num(hp, 100); e.alive = !!alive; e.k = num(k); e.d = num(d);
  if ((!wasAlive && e.alive) || e.rpos.distanceTo(e.pos) > 6) e.rpos.copy(e.pos);
  const s = num(shot);
  if (e.initd && s > e.shot && e.alive) remoteShot(e, Math.min(s - e.shot, 3));
  e.shot = s; e.initd = true; e.seen = performance.now();
}
function onPeerState(id, P) {
  if (!P || P.v !== 1 || id === me.id) return;
  let e = ents.get(id);
  const team = P.t === 1 ? 1 : 0, name = String(P.n || 'Spieler').slice(0, 16);
  if (!e) e = newEnt(id, { team, name });
  e.team = team; e.name = name; e.lobby = !!P.lb; e.pf = ['pc', 'mobile', 'pad'].includes(P.pf) ? P.pf : 'pc';
  const p = Array.isArray(P.p) ? P.p : [0, 0, 0];
  e.wi = typeof P.wi === 'string' && SND_LIST[P.wi + '_near'] ? P.wi : 'vk7';
  updateRemote(e, p[0], p[1], p[2], P.y, P.x, P.h, P.a, P.k, P.d, P.s);
  if (Array.isArray(P.ev)) for (const ev of P.ev.slice(0, 40)) handleEvent(ev);
  if (!net.isHost && P.g && typeof P.g === 'object') {
    const G = P.g;
    if ((G.m === 'bf' || G.m === 'alex' || G.m === 'hafen') && G.m !== MAPID && !window.__mapSwitch) { window.__mapSwitch = 1; location.replace(location.pathname + '?map=' + G.m + '#' + net.code); return; }
    if (Array.isArray(G.sc)) g.sc = [num(G.sc[0]), num(G.sc[1])];
    g.r = num(G.r, 1); g.tl = num(G.tl); g.ph = G.ph === 'over' ? 'over' : 'play'; g.w = num(G.w, -1);
  }
  if (!net.isHost && Array.isArray(P.b)) {
    const ids = new Set();
    for (const B of P.b.slice(0, 12)) {
      if (!Array.isArray(B)) continue; const bid = String(B[0]); if (!/^b[01]_\d+$/.test(bid)) continue; ids.add(bid);
      let b = ents.get(bid); if (!b) b = newEnt(bid, { bot: true });
      b.team = B[2] === 1 ? 1 : 0; b.name = String(B[1] || 'Bot').slice(0, 16);
      updateRemote(b, B[3], B[4], B[5], B[6], B[7], B[8], B[9], B[10], B[11], B[12]);
    }
    for (const b of [...ents.values()]) if (b.bot && !ids.has(b.id)) removeEnt(b.id);
  }
}
const rso = new THREE.Vector3(), rsd = new THREE.Vector3(), rse = new THREE.Vector3();
function remoteShot(e, n) {
  e.lastShotT = performance.now();
  for (let i = 0; i < n; i++) {
    rso.set(e.rpos.x, e.rpos.y + EYE - 0.15, e.rpos.z);
    dirFrom(e.yaw, e.pitch, 0.01, rsd);
    const t = worldRay(rso, rsd, WPN.range); rse.copy(rso).addScaledVector(rsd, t);
    tracer(rso.clone().addScaledVector(rsd, 1), rse);
  }
  sShotAt(rso, e.wi || 'vk7');
}

// ---------------------------------------------------------------- HUD
const feed = $('feed');
function addFeed(killer, victim, team, hs) {
  const d = document.createElement('div');
  const a = document.createElement('b'); a.textContent = killer; a.style.color = TEAMS[team].css;
  const v = document.createElement('b'); v.textContent = victim; v.style.color = TEAMS[1 - team].css;
  d.append(a, document.createTextNode(hs ? '  ✛ Kopfschuss  ' : '  ▸  '), v);
  feed.prepend(d); while (feed.children.length > 5) feed.lastChild.remove();
  setTimeout(() => d.remove(), 6000);
}
function hitMarker(kill) { const h = $('hm'); h.className = kill ? 'kill' : ''; hmT = kill ? 0.35 : 0.15; }
function setNet(text) {
  if (text) { $('net').textContent = text; return; }
  const n = 1 + (net.mode === 'host' ? net.conns.size : [...ents.values()].filter(e => !e.bot).length);
  $('net').textContent = net.mode === 'host' ? `Raum ${net.code} · ${n} Spieler · Esc für Einladungslink` : net.mode === 'client' ? `Raum ${net.code} · ${n} Spieler` : 'Offline-Training';
}
function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function renderBoard() {
  for (let t = 0; t < 2; t++) {
    const tb = $('b' + t); tb.textContent = '';
    const list = [...allEnts()].filter(e => e.team === t && (!e.local || started) && !e.lobby).sort((a, b) => b.k - a.k || a.d - b.d);
    const hr = tb.insertRow(); for (const h of ['Name', 'K', 'T']) { const c = hr.insertCell(); c.textContent = h; c.style.opacity = .6; }
    for (const e of list) {
      const r = tb.insertRow(); if (e.local) r.className = 'me';
      const c0 = r.insertCell(); c0.append(rowEl(e, false)); r.insertCell().textContent = e.k; r.insertCell().textContent = e.d;
    }
  }
}
let hudT = 0;
// ---------------------------------------------------------------- Minikarte, Kompass, Trupp

function makeBase(k) {
  const c0 = document.createElement('canvas'); c0.width = MAPW * k; c0.height = MAPH * k; const c = c0.getContext('2d');
  c.fillStyle = 'rgba(20,30,40,.9)'; c.fillRect(0, 0, c0.width, c0.height);
  if (TOWN) {
    const P = (a, s) => { c.beginPath(); for (let i = s; i + 1 < a.length; i += 2) { const x = (a[i] - MX0) * k, y = (a[i + 1] - MZ0) * k; i === s ? c.moveTo(x, y) : c.lineTo(x, y); } };
    c.lineCap = c.lineJoin = 'round';
    for (const a of TOWN.a) { c.fillStyle = a[0] === 'g' || a[0] === 'w' || a[0] === 'k' ? 'rgba(70,110,60,.8)' : a[0] === 'water' ? 'rgba(50,90,150,.9)' : 'rgba(60,66,72,.9)'; P(a, 1); c.fill(); }
    for (const r of TOWN.r) { c.strokeStyle = r[1] === 1 ? '#56606a' : r[1] === 2 ? '#3a64a0' : 'rgba(80,88,96,.8)'; c.lineWidth = Math.max(1, r[0] * k); P(r, 2); c.stroke(); }
    for (const b of TOWN.b) { c.fillStyle = b[0] > 3 ? '#c7cfd6' : '#9aa6b0'; P(b, 3); c.closePath(); c.fill(); }
    c.fillStyle = 'rgba(59,123,255,.3)'; c.fillRect(0, 0, 10 * k, c0.height);
    c.fillStyle = 'rgba(255,122,26,.3)'; c.fillRect(c0.width - 10 * k, 0, 10 * k, c0.height);
    c.strokeStyle = 'rgba(255,80,60,.8)'; c.lineWidth = Math.max(1, k * 0.6); c.strokeRect(k, k, c0.width - 2 * k, c0.height - 2 * k);
    return c0;
  }
  c.fillStyle = 'rgba(59,123,255,.25)'; c.fillRect((-50 - MX0) * k, 0, 9 * k, c0.height);
  c.fillStyle = 'rgba(255,122,26,.25)'; c.fillRect((41 - MX0) * k, 0, 9 * k, c0.height);
  c.fillStyle = 'rgba(216,178,58,.6)'; c.fillRect((-38 - MX0) * k, (-20 - MZ0) * k, 76 * k, Math.max(1, 0.25 * k)); c.fillRect((-38 - MX0) * k, (20 - MZ0) * k, 76 * k, Math.max(1, 0.25 * k));
  for (const b of boxes) {
    if (b.max.y < 0.5) continue;
    c.fillStyle = b.kind === 'wall' ? '#8a96a0' : b.kind === 'crane' ? '#c9a02a' : b.max.y > 3 ? '#c7cfd6' : '#9aa6b0';
    c.fillRect((b.min.x - MX0) * k, (b.min.z - MZ0) * k, (b.max.x - b.min.x) * k, (b.max.z - b.min.z) * k);
  }
  return c0;
}
const MAPS = { mini: { k: TOWN ? 1.5 : 2, base: null, ctx: $('mini').getContext('2d') }, big: { k: TOWN ? Math.min(816 / MAPW, 656 / MAPH) : 8, base: null, ctx: $('bigmap').getContext('2d') } };
MAPS.mini.base = makeBase(MAPS.mini.k); MAPS.big.base = makeBase(MAPS.big.k);
function drawMap(M) {
  const c = M.ctx, k = M.k, cw = c.canvas.width, ch = c.canvas.height, bw = M.base.width, bh = M.base.height;
  // Große Karten: Ausschnitt um den Spieler (Minikarte) bzw. zentriert (große Karte)
  let ox = 0, oy = 0;
  if (bw > cw) ox = clamp((me.pos.x - MX0) * k - cw / 2, 0, bw - cw); else ox = -(cw - bw) / 2;
  if (bh > ch) oy = clamp((me.pos.z - MZ0) * k - ch / 2, 0, bh - ch); else oy = -(ch - bh) / 2;
  c.fillStyle = '#141c24'; c.fillRect(0, 0, cw, ch);
  c.drawImage(M.base, -ox, -oy);
  const now = performance.now(), pos = p => [(p.x - MX0) * k - ox, (p.z - MZ0) * k - oy];
  c.font = '600 ' + Math.max(11, k * 1.8) + 'px "Saira Condensed",sans-serif'; c.textAlign = 'center';
  for (const e of ents.values()) {
    if (e.lobby || !e.alive) continue;
    const friend = e.team === me.team;
    if (!friend && !(e.lastShotT && now - e.lastShotT < 1500)) continue;
    const [x, y] = pos(e.rpos);
    c.fillStyle = friend ? TEAMS[e.team].css : '#ff3b30';
    c.beginPath(); c.arc(x, y, (friend ? 1.75 : 2) * Math.max(2, k * 0.6), 0, 7); c.fill();
    if (k > 4 && friend) { c.fillStyle = '#fff'; c.fillText(e.name, x, y - k * 1.3); }
  }
  const [x, y] = pos(me.pos), a = Math.max(1, k / 2);
  c.save(); c.translate(x, y); c.rotate(-me.yaw);
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -7 * a); c.lineTo(5 * a, 5 * a); c.lineTo(0, 2 * a); c.lineTo(-5 * a, 5 * a); c.closePath(); c.fill();
  c.restore();
}
let bigOpen = false;
function toggleMap(on) { bigOpen = on === undefined ? !bigOpen : on; $('bigwrap').style.display = bigOpen ? 'flex' : 'none'; if (bigOpen) drawMap(MAPS.big); }
function drawMini() { drawMap(MAPS.mini); if (bigOpen) drawMap(MAPS.big); }
const cpC = $('compass').getContext('2d');
const CP_LABELS = { 0: 'N', 45: 'NO', 90: 'O', 135: 'SO', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
function drawCompass() {
  const w = 480, h = 30, ppd = 4; cpC.clearRect(0, 0, w, h);
  cpC.fillStyle = 'rgba(10,18,26,.55)'; cpC.fillRect(0, 0, w, h);
  const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
  const head = (Math.atan2(fx, -fz) * 180 / Math.PI + 360) % 360;
  cpC.textAlign = 'center'; cpC.font = '600 14px "Saira Condensed",sans-serif';
  for (let d = Math.floor((head - 62) / 5) * 5; d <= head + 62; d += 5) {
    const x = w / 2 + (d - head) * ppd, dd = ((d % 360) + 360) % 360;
    if (CP_LABELS[dd] !== undefined) { cpC.fillStyle = dd === 0 ? '#ffd27a' : '#fff'; cpC.fillText(CP_LABELS[dd], x, 20); }
    else if (dd % 15 === 0) { cpC.fillStyle = 'rgba(255,255,255,.75)'; cpC.font = '500 11px "Saira Condensed",sans-serif'; cpC.fillText(String(dd), x, 19); cpC.font = '600 14px "Saira Condensed",sans-serif'; }
    else { cpC.fillStyle = 'rgba(255,255,255,.4)'; cpC.fillRect(x, 22, 1, 6); }
  }
  // Teamkameraden als Punkte auf dem Kompass
  for (const e of ents.values()) {
    if (e.lobby || !e.alive || e.team !== me.team) continue;
    const a = (Math.atan2(e.rpos.x - me.pos.x, -(e.rpos.z - me.pos.z)) * 180 / Math.PI + 360) % 360;
    let d = a - head; if (d > 180) d -= 360; if (d < -180) d += 360;
    if (Math.abs(d) > 60) continue;
    cpC.fillStyle = TEAMS[me.team].css; cpC.fillRect(w / 2 + d * ppd - 3, 2, 6, 4);
  }
  cpC.fillStyle = '#ffd27a'; cpC.beginPath(); cpC.moveTo(w / 2 - 5, h); cpC.lineTo(w / 2 + 5, h); cpC.lineTo(w / 2, h - 6); cpC.fill();
}
const PF_ICON = {
  pc: '<svg viewBox="0 0 16 16" width="14" height="14"><rect x="1" y="2" width="14" height="9" rx="1" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 14h6M8 11v3" stroke="currentColor" stroke-width="1.6"/></svg>',
  mobile: '<svg viewBox="0 0 16 16" width="14" height="14"><rect x="4" y="1" width="8" height="14" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="12.5" r="1" fill="currentColor"/></svg>',
  pad: '<svg viewBox="0 0 16 16" width="14" height="14"><path d="M3 5h10a2 2 0 0 1 2 2l.5 5a1.5 1.5 0 0 1-2.6 1L11 11H5l-1.9 2A1.5 1.5 0 0 1 .5 12L1 7a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  bot: '<svg viewBox="0 0 16 16" width="14" height="14"><rect x="3" y="5" width="10" height="8" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="6" cy="9" r="1" fill="currentColor"/><circle cx="10" cy="9" r="1" fill="currentColor"/><path d="M8 2v3" stroke="currentColor" stroke-width="1.5"/></svg>'
};
function platform() {
  try { for (const p of navigator.getGamepads ? navigator.getGamepads() : []) if (p && p.connected && p.mapping === 'standard') return 'pad'; } catch (e) {}
  return isTouch ? 'mobile' : 'pc';
}
function rowEl(e, withHp) {
  const r = document.createElement('div'); r.className = 'sq' + (e.local ? ' me' : '') + (e.alive || !started ? '' : ' dead');
  const ic = document.createElement('span'); ic.className = 'pf'; ic.innerHTML = PF_ICON[e.bot ? 'bot' : e.local ? platform() : (e.pf || 'pc')];
  const nm = document.createElement('span'); nm.className = 'n'; nm.textContent = e.name; nm.style.color = TEAMS[e.team].css;
  r.append(ic, nm);
  if (withHp) { const b = document.createElement('i'); b.className = 'hb'; const f = document.createElement('b'); f.style.width = Math.max(0, Math.min(100, e.hp / (e.local ? maxHp() : 100) * 100)) + '%'; b.append(f); r.append(b); }
  return r;
}
function drawSquad() {
  const el = $('squad'); el.textContent = '';
  for (const e of allEnts()) if (e.team === me.team && !e.lobby) el.append(rowEl(e, true));
}
function showKillcam() {
  const k = killcam; if (!k) return;
  $('kcN').textContent = k.name; $('kcN').style.color = TEAMS[k.team].css;
  $('kcW').textContent = `${k.wn}${k.hs ? ' · Kopfschuss' : ''} · ${k.dist} m · hatte noch ${k.hp} Leben`;
  $('kc').style.display = 'block';
}
function updateHud(dt) {
  drawCompass();
  if (Math.random() < 0.5) drawMini();
  hmT -= dt; $('hm').style.opacity = hmT > 0 ? 1 : 0;
  hurtT = Math.max(0, hurtT - dt); $('vig').style.opacity = me.alive ? Math.max(hurtT * 1.6, (1 - me.hp / maxHp()) * 0.55) : 0.6;
  xpT -= dt; $('xp').style.opacity = xpT > 0 ? Math.min(1, xpT * 2) : 0;
  const spread = me.alive ? ((inp.ads ? 0 : 6) + Math.hypot(me.vel.x, me.vel.z) * 1.4 + recoil * 6) : 6;
  $('xl').style.left = (-9 - spread) + 'px'; $('xr').style.left = spread + 'px'; $('xu').style.top = (-9 - spread) + 'px'; $('xd').style.top = spread + 'px';
  $('xh').style.opacity = !me.alive || adsK > 0.5 ? 0 : 1; $('dot').style.opacity = adsK > 0.7 && me.alive ? 1 : 0;
  hudT -= dt; if (hudT > 0) return; hudT = 0.1;
  $('s0').textContent = g.sc[0]; $('s1').textContent = g.sc[1]; $('timer').textContent = fmtTime(g.tl);
  $('tag').textContent = `Du spielst für ${TEAMS[me.team].name} · Ziel: ${CFG.limit} Abschüsse`;
  $('hp').firstChild.nodeValue = Math.ceil(me.hp);
  $('hpbar').firstChild.style.width = (me.hp / maxHp() * 100) + '%';
  $('ammo').firstChild.nodeValue = (me.reloadT > 0 ? '··' : me.ammo) + ' '; $('ammo').children[0].textContent = '/ ' + magSize(); $('nades').textContent = `Granate G ×${kit.frag} · Rauch T ×${kit.smoke} · 1/2 Waffe · V Messer`;
  let msg = '';
  if (g.ph === 'over') {
    $('banner').style.display = 'block';
    $('banner').innerHTML = '';
    $('banner').append(g.w < 0 ? 'Unentschieden' : TEAMS[g.w].name + ' gewinnt');
    const sm = document.createElement('small'); sm.textContent = `${g.sc[0]} : ${g.sc[1]} · neue Runde in ${Math.ceil(g.tl)} s`; $('banner').append(sm);
    if (g.w >= 0) $('banner').style.color = TEAMS[g.w].css;
  } else { $('banner').style.display = 'none'; }
  if (!me.alive && started && g.ph === 'play') { msg = ''; $('kcT').textContent = `Zurück in ${Math.max(0, Math.ceil(me.deadT))} s`; }
  else if (me.ammo === 0 && me.reloadT <= 0) msg = 'R zum Nachladen';
  if (net.mode === 'client' && net.hostConn && !net.hostConn.open) msg = 'Verbindung zum Host verloren';
  $('msg').textContent = msg;
  if ($('board').style.display === 'flex') renderBoard();
  if (Math.random() < 0.1) setNet();
  drawSquad();
}

// ---------------------------------------------------------------- render
let menuT = 0;
function renderEnts(dt) {
  const k = 1 - Math.exp(-14 * dt);
  for (const e of ents.values()) {
    if (!e.mesh || e.meshTeam !== e.team || e.meshName !== e.name || e.meshMine !== me.team) setMesh(e);
    const before = e.mesh.position.clone();
    if (!e.sim) e.rpos.lerp(e.pos, k);
    const m = e.mesh; m.visible = !e.lobby; m.position.copy(e.rpos);
    let dy = angDiff(m.rotation.y, e.yaw); m.rotation.y += dy * Math.min(1, 18 * dt);
    e.fall += ((e.alive ? 0 : 1) - e.fall) * Math.min(1, 6 * dt);
    m.rotation.x = -e.fall * 1.45; m.position.y += e.fall * 0.25;
    const sp = before.distanceTo(m.position) / Math.max(dt, 1e-3);
    e.walk += sp * dt * 2.2; const sw = Math.min(sp / 5, 1) * Math.sin(e.walk) * 0.6;
    if (m.userData.model) animateModel(e, m, sp, dt);
    else { m.userData.legL.rotation.x = sw; m.userData.legR.rotation.x = -sw; m.userData.arms.rotation.x = e.pitch * 0.8; }
  }
}
function updateCamera(dt) {
  if (!started) {
    menuT += dt * 0.06;
    camera.position.set(Math.cos(menuT) * 38, 14, Math.sin(menuT) * 30); camera.lookAt(0, 2, 0);
    vm.visible = false; return;
  }
  adsK += ((inp.ads && me.alive ? 1 : 0) - adsK) * Math.min(1, 14 * dt);
  const fov = 75 - adsK * (75 - W.fov); if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (me.alive) {
    camera.position.set(me.pos.x, me.pos.y + EYE, me.pos.z);
    camera.rotation.set(me.pitch, me.yaw, 0);
    vm.visible = true;
  } else {
    const k = killcam && ents.get(killcam.id);
    if (k) {
      // Abschusskamera: vom eigenen Todespunkt erhöht auf den Gegner schauen, langsam heranzoomen
      const tgt = new THREE.Vector3(k.rpos.x, k.rpos.y + 1.4, k.rpos.z);
      const from = killcam.at.clone(); from.y += 2.2;
      const t = Math.min(1, (CFG.respawn + 1.5 - me.deadT) / 2.5);
      camera.position.copy(from.lerp(tgt, 0.55 * t));
      camera.lookAt(tgt);
    } else {
      camera.position.set(me.pos.x, me.pos.y + 0.5 + Math.min(2.5, (CFG.respawn - me.deadT) * 2), me.pos.z);
      camera.rotation.set(-0.6, me.yaw, 0.2);
    }
    vm.visible = false;
  }
  vmKick = Math.max(0, vmKick - dt * 12);
  vm.position.lerpVectors(VM_HIP, VM_ADS, adsK);
  const bobA = (1 - adsK * 0.85);
  vm.position.x += Math.sin(bob * 2) * 0.012 * bobA; vm.position.y += Math.abs(Math.cos(bob * 2)) * 0.012 * bobA - (me.reloadT > 0 ? 0.12 : 0);
  vm.position.z += vmKick * 0.05; vm.rotation.x = vmKick * 0.06 + (me.reloadT > 0 ? -0.5 : 0);
  if (kit.swapT > 0) vm.position.y -= kit.swapT * 0.5;
  vm.rotation.z = kit.knifeT > 0 ? Math.sin(kit.knifeT / 0.3 * Math.PI) * 0.9 : 0; if (kit.knifeT > 0) vm.position.x -= Math.sin(kit.knifeT / 0.3 * Math.PI) * 0.12;
  flashT -= dt; flash.visible = flashT > 0; flashLight.intensity = flashT > 0 ? 2.2 : 0;
  { const gy = HG ? GH(camera.position.x, camera.position.z) : 0; sun.position.set(camera.position.x + SUN_DIR.x * 90, gy + SUN_DIR.y * 90, camera.position.z + SUN_DIR.z * 90); sun.target.position.set(camera.position.x, gy, camera.position.z); }
}

let last = performance.now();
let fpsT = 0, fpsN = 0;
function adaptQuality(dt) {
  fpsT += dt; fpsN++;
  if (fpsT < 3) return;
  const fps = fpsN / fpsT; fpsT = 0; fpsN = 0;
  if (fps < 40 && renderScale > 0.45) { renderScale = Math.max(0.45, renderScale - 0.15); resizeView(); }
}
function step(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!started && net.mode !== 'solo') { netTick(dt); if (lobbyOpen && Math.random() < 0.1) renderLobby(); }
  if (started) {
    gatherInput(dt);
    const n = Math.ceil(dt / 0.034), sd = dt / n;
    for (let i = 0; i < n; i++) {
      playerUpdate(sd);
      inp.jump = false;
      if (net.isHost) {
        hostGameTick(sd);
        for (const e of ents.values()) if (e.bot && e.sim) botUpdate(e, sd);
      }
    }
    if (net.isHost) { botTimer -= dt; if (botTimer <= 0) { botTimer = 1; manageBots(); } }
    else {
      g.tl -= dt;
      const nowMs = performance.now();
      for (const e of [...ents.values()]) if (!e.bot && nowMs - e.seen > 8000) removeEnt(e.id);
    }
    if (!document.hidden) adaptQuality(dt);
    checkRound();
    netTick(dt);
    updateHud(dt);
  }
  return dt;
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = step(now);
  renderEnts(dt);
  updateFx(dt); updateNades(dt); updateShards(dt);
  updateCamera(dt);
  if (AC && started) { audioFrame(dt); for (const e of ents.values()) footsteps(e, dt); }
  if (composer) { finalPass.uniforms.time.value = (now % 10000) * 0.001; finalPass.uniforms.hurt.value = started && me.alive ? clamp(1 - me.hp / maxHp(), 0, 1) * 0.6 : 0; composer.render(dt); }
  else renderer.render(scene, camera);
  if (waterN) { waterN.offset.x += dt * 0.012; waterN.offset.y += dt * 0.007; }
}
loadSoldier(); loadSkyHDR(); if (TOWN) loadProps(TOWN);
requestAnimationFrame(frame);
// Im Hintergrund-Tab pausiert requestAnimationFrame: Spiel (v. a. als Host) trotzdem weiterlaufen lassen.
setInterval(() => { if (document.hidden) { const n = performance.now(); let left = (n - last) / 1000; while (left > 0.001) { const d = Math.min(0.05, left); step(last + d * 1000); left -= d; } } }, 100);

// ---------------------------------------------------------------- menu
const nm = $('nm');
$(HQ ? 'qHi' : 'qLo').classList.add('on');
$({ bf: 'mBf', alex: 'mAx', hafen: 'mHf' }[MAPID]).classList.add('on'); $('mapName').textContent = 'Karte: ' + MAPNAME + (TOWN ? ' · ' + (TOWN.attr || '').replace('Kartendaten © ', '© ') : ''); $('mapSub').textContent = 'Karte: ' + MAPNAME;
for (const [id, m] of [['mBf', 'bf'], ['mAx', 'alex'], ['mHf', 'hafen']]) $(id).onclick = () => { if (m !== MAPID) { store.set('kf_map', m); location.replace(location.pathname); } };
for (const [id, q] of [['qHi', 'high'], ['qLo', 'low']]) $(id).onclick = () => { if (q !== QUALITY) { store.set('kf_q', q); location.replace(location.pathname); } };
if (SOFTWARE) $('status').textContent = 'Hinweis: Dein Browser nutzt gerade keine Grafikkarte, deshalb läuft das Spiel in niedriger Grafik. Für flüssiges Spiel in Chrome unter Einstellungen > System „Grafikbeschleunigung verwenden“ einschalten und Chrome neu starten.';
nm.value = store.get('kf_name') || ('Rekrut' + ((Math.random() * 90 + 10) | 0));
const hashCode = (location.hash || '').replace('#', '').toUpperCase();
if (/^[A-Z0-9]{4}$/.test(hashCode)) { $('code').value = hashCode; $('status').textContent = 'Du wurdest eingeladen: Raum ' + hashCode + '. Klicke auf Beitreten.'; $('join').classList.add('main'); $('host').classList.remove('main'); }
function readName() { const n = nm.value.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || 'Rekrut'; store.set('kf_name', n); me.name = n; }
function startGame() {
  lobbyOpen = false; $('lobby').style.display = 'none';
  started = true; document.body.classList.add('playing'); $('menu').style.display = 'none';
  spawnEnt(me); localRound = g.r; setNet();
  if (!isTouch) requestLock();
}
function openLobby() {
  lobbyOpen = true; $('menu').style.display = 'none'; $('lobby').style.display = 'flex';
  renderLobby();
}
function renderLobby() {
  $('lbCode').textContent = net.code ? 'Raum ' + net.code : 'Raum wird geöffnet…';
  $('lbLink').value = net.code ? inviteLink() : '';
  for (const t of [0, 1]) {
    const col = $('lbT' + t); col.textContent = '';
    const h = document.createElement('h3'); h.textContent = TEAMS[t].name; h.style.color = TEAMS[t].css; col.append(h);
    const list = [...allEnts()].filter(e => e.team === t && !e.bot);
    for (const e of list) col.append(rowEl(e, false));
    const free = CFG.perTeam - list.length;
    if (free > 0) { const f = document.createElement('div'); f.className = 'free'; f.textContent = `+ ${free} Bot${free > 1 ? 's' : ''} füllen auf`; col.append(f); }
  }
  const host = net.isHost ? null : ents.get('h');
  const waiting = !net.isHost && host && host.lobby;
  $('lbGo').disabled = !!waiting;
  $('lbGo').textContent = net.isHost ? 'Spiel starten' : waiting ? 'Warte auf den Host…' : 'Einsteigen';
}
$('lbSwap').addEventListener('click', () => { me.team = 1 - me.team; renderLobby(); });
$('lbGo').addEventListener('click', () => { if (net.isHost) manageBots(); startGame(); });
$('lbCopy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(inviteLink()); $('lbCopy').textContent = 'Kopiert'; } catch (e) { $('lbLink').select(); $('lbCopy').textContent = 'Strg+C drücken'; }
  setTimeout(() => { $('lbCopy').textContent = 'Link kopieren'; }, 2000);
});
$('host').addEventListener('click', () => {
  initAudio(); readName();
  net.isHost = true; me.id = 'h'; me.team = 0;
  hostOnline(); openLobby();
});
$('solo').addEventListener('click', () => {
  initAudio(); readName();
  net.isHost = true; me.id = 'h'; me.team = 0; manageBots(); startGame();
});
$('join').addEventListener('click', () => {
  const code = $('code').value.trim().toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(code)) { $('status').textContent = 'Bitte den 4-stelligen Raumcode eingeben.'; return; }
  initAudio(); readName();
  $('status').textContent = 'Verbinde mit Raum ' + code + '…'; $('join').disabled = true; $('host').disabled = true;
  joinOnline(code, () => {
    const humans = [0, 0]; for (const e of ents.values()) if (!e.bot) humans[e.team]++;
    me.team = humans[0] <= humans[1] ? 0 : 1;
    openLobby();
  }, msg => { $('status').textContent = msg; $('join').disabled = false; $('host').disabled = false; });
});
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') $('join').click(); });
async function copyInvite() {
  try { await navigator.clipboard.writeText(inviteLink()); $('copy2').textContent = 'Kopiert'; }
  catch (e) { $('invlink').select(); $('copy2').textContent = 'Strg+C drücken'; }
  setTimeout(() => { $('copy2').textContent = 'Kopieren'; }, 2000);
}
$('copy2').addEventListener('click', copyInvite);
function renderLoadouts() {
  const lv = levelOf(prog.xp);
  for (const n of ['1', '2']) {
    const L = $('lvl' + n); L.textContent = '';
    const t = document.createElement('div'); t.textContent = `Stufe ${lv.l} · ${lv.cur} / ${lv.need} EP bis Stufe ${lv.l + 1}`;
    const bar = document.createElement('div'); bar.className = 'bar'; const i = document.createElement('i'); i.style.width = (lv.cur / lv.need * 100) + '%'; bar.append(i);
    L.append(t, bar);
    const el = $('lo' + n); el.textContent = '';
    const head = txt => { const h = document.createElement('h4'); h.textContent = txt; el.append(h); };
    const card = (o, on, sub, pick) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = on ? 'on' : '';
      const locked = o.lvl > lv.l; b.disabled = locked; b.textContent = o.name;
      const sm = document.createElement('small'); sm.textContent = locked ? `ab Stufe ${o.lvl}` : sub; b.append(sm);
      b.addEventListener('click', () => { pick(); saveProg(); renderLoadouts(); if (started && n === '2') $('msg').textContent = 'Neue Ausrüstung ab dem nächsten Einstieg'; });
      el.append(b);
    };
    head('Waffe');
    for (const w of WEAPONS) card(w, prog.w === w.id, w.kind, () => { prog.w = w.id; });
    head('Zusatz');
    for (const p of PERKS) card(p, prog.p === p.id, p.desc, () => { prog.p = p.id; });
  }
}
renderLoadouts(); renderDaily();
window.__kf = { audio: () => ({ AC, SND, master, indoorMix, playAt, sShotAt }), me, ents, g, net, prog, nades, smokes, kit, gh: GH, GLS, glassRay, glassBody, dmg: (n, by) => applyDamage(me, n, by, false, 'VK-7') }; // für Tests
})();
