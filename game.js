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
const renderer = new THREE.WebGLRenderer({ antialias: QUALITY === 'high', powerPreference: 'high-performance' });
let renderScale = QUALITY === 'high' ? Math.min(devicePixelRatio, 1.5) : SOFTWARE ? 0.5 : 0.75;
renderer.setPixelRatio(renderScale);
renderer.setSize(innerWidth, innerHeight);
const SHADOWS = QUALITY === 'high';
renderer.shadowMap.enabled = SHADOWS;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('game').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const SKY = 0xa9bccb;
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 50, 190);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 500);
camera.rotation.order = 'YXZ';
scene.add(camera);
scene.add(new THREE.HemisphereLight(0xdfeaf5, 0x4b4036, 0.78));
const sun = new THREE.DirectionalLight(0xffd8b0, 0.9);
sun.position.set(-45, 70, 30);
if (SHADOWS) {
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -62; sc.right = 62; sc.top = 62; sc.bottom = -62; sc.near = 5; sc.far = 200;
  sun.shadow.bias = -0.0006;
}
scene.add(sun); scene.add(sun.target);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---------------------------------------------------------------- textures
function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
}
function speckle(g, w, h, a, n) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); } }
const ribTex = canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(0,0,0,.17)'; g.fillRect(x, 0, 5, h); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x + 6, 0, 2, h); }
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 0, w, 7); g.fillRect(0, h - 7, w, 7);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(90,40,10,${Math.random() * .25})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 10, 1 + Math.random() * 6); }
  speckle(g, w, h, .25, 600);
});
const crateTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < h; y += 21) g.fillRect(0, y, w, 2);
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  g.beginPath(); g.moveTo(8, 8); g.lineTo(w - 8, h - 8); g.stroke(); speckle(g, w, h, .2, 300);
});
const concTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); speckle(g, w, h, .12, 5000);
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
});
const groundTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); speckle(g, w, h, .1, 9000);
  for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .06})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 20 + Math.random() * 60, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); g.fillRect(w / 2, 0, 2, h); g.fillRect(0, h / 2, w, 2);
}, 12, 10);

const KIND = {
  c1: [0x9c3d2c, ribTex], c2: [0x2c6a78, ribTex], c3: [0xc08f2a, ribTex], c4: [0x56657a, ribTex], c5: [0x5d6b3c, ribTex],
  cr: [0x9a7444, crateTex], jb: [0xb8bab4, concTex], wh: [0x7c858c, ribTex], crane: [0xe0aa1c, null], wall: [0x6c767e, concTex], deco: [0x4a5560, null]
};
const mats = {};
for (const k in KIND) mats[k] = new THREE.MeshLambertMaterial({ color: KIND[k][0], map: KIND[k][1] });

// ---------------------------------------------------------------- map: Hafen 04
const boxes = [];
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
function addBox(cx, cz, w, d, h, kind, y0 = 0, solid = true) {
  const m = new THREE.Mesh(boxGeo, mats[kind]);
  m.scale.set(w, h, d); m.position.set(cx, y0 + h / 2, cz);
  m.castShadow = m.receiveShadow = SHADOWS; scene.add(m);
  if (solid) boxes.push({ min: new THREE.Vector3(cx - w / 2, y0, cz - d / 2), max: new THREE.Vector3(cx + w / 2, y0 + h, cz + d / 2), kind });
}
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
const wallMat = new THREE.MeshLambertMaterial({ color: KIND.wall[0], map: canvasTex(256, 256, (g, w, h) => { g.drawImage(concTex.image, 0, 0); }, 20, 1) });
mats.wall = wallMat;
addBox(0, -40.5, 103, 1, 5, 'wall'); addBox(0, 40.5, 103, 1, 5, 'wall'); addBox(-51, 0, 1, 82, 5, 'wall'); addBox(51, 0, 1, 82, 5, 'wall');
// ground, water, markings
const ground = new THREE.Mesh(new THREE.PlaneGeometry(104, 84), new THREE.MeshLambertMaterial({ color: 0x9a9d98, map: groundTex }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = SHADOWS; scene.add(ground);
const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshLambertMaterial({ color: 0x2b4a5d }));
water.rotation.x = -Math.PI / 2; water.position.y = -0.6; scene.add(water);
function flat(x, z, w, d, color, op = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color, transparent: op < 1, opacity: op, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); scene.add(m);
}
flat(0, -20, 76, 0.25, 0xd8b23a); flat(0, 20, 76, 0.25, 0xd8b23a); flat(0, 0, 0.25, 30, 0xd8b23a);
flat(-45.5, 0, 9, 79, 0x3b7bff, 0.16); flat(45.5, 0, 9, 79, 0xff7a1a, 0.16);
// distant skyline (decor, nicht begehbar)
{
  let s = 7; const rr = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 46; i++) {
    const a = rr() * Math.PI * 2, dist = 110 + rr() * 120;
    const x = Math.cos(a) * dist, z = Math.sin(a) * dist;
    const w = 8 + rr() * 26, h = 6 + rr() * 34, d = 8 + rr() * 20;
    addBox(x, z, w, d, h, rr() < .3 ? 'c4' : 'deco', -0.6, false);
    if (rr() < .25) addBox(x, z, 1.2, 1.2, h + 14, 'crane', -0.6, false);
  }
}

// ---------------------------------------------------------------- spawns & nav
const SPAWNS = [[], []];
for (let z = -20; z <= 30; z += 5) for (const x of [-46, -43]) { SPAWNS[0].push([x, z]); SPAWNS[1].push([-x, -z]); }
const tp = new THREE.Vector3();
function hitsBox(p, b, y) { return p.x + PR > b.min.x && p.x - PR < b.max.x && p.z + PR > b.min.z && p.z - PR < b.max.z && y + PH > b.min.y && y < b.max.y; }
function blockedAt(x, y, z) { tp.set(x, y, z); for (const b of boxes) if (hitsBox(tp, b, y)) return true; return false; }
const NAV = [];
for (let x = -46; x <= 46; x += 3) for (let z = -37; z <= 37; z += 3) {
  let ok = true;
  for (const b of boxes) if (b.min.y < 1.8 && x + 1 > b.min.x && x - 1 < b.max.x && z + 1 > b.min.z && z - 1 < b.max.z) { ok = false; break; }
  if (ok) NAV.push([x, z]);
}

// ---------------------------------------------------------------- physics & rays
function physics(e, dt) {
  e.vel.y = Math.max(e.vel.y - GRAV * dt, -30);
  const p = e.pos;
  if (e.vel.x) {
    let nx = p.x + e.vel.x * dt;
    for (const b of boxes) {
      tp.set(nx, p.y, p.z); if (!hitsBox(tp, b, p.y)) continue;
      const step = b.max.y - p.y;
      if (e.onGround && step > 0 && step <= 0.55 && !blockedAt(nx, b.max.y + 0.01, p.z)) { p.y = b.max.y + 0.001; continue; }
      nx = e.vel.x > 0 ? b.min.x - PR - 0.001 : b.max.x + PR + 0.001;
    }
    p.x = nx;
  }
  if (e.vel.z) {
    let nz = p.z + e.vel.z * dt;
    for (const b of boxes) {
      tp.set(p.x, p.y, nz); if (!hitsBox(tp, b, p.y)) continue;
      const step = b.max.y - p.y;
      if (e.onGround && step > 0 && step <= 0.55 && !blockedAt(p.x, b.max.y + 0.01, nz)) { p.y = b.max.y + 0.001; continue; }
      nz = e.vel.z > 0 ? b.min.z - PR - 0.001 : b.max.z + PR + 0.001;
    }
    p.z = nz;
  }
  let y = p.y + e.vel.y * dt; e.onGround = false;
  for (const b of boxes) {
    tp.set(p.x, y, p.z); if (!hitsBox(tp, b, y)) continue;
    if (e.vel.y <= 0) { y = b.max.y; e.vel.y = 0; e.onGround = true; } else { y = b.min.y - PH - 0.001; e.vel.y = 0; }
  }
  if (y <= 0) { y = 0; e.vel.y = 0; e.onGround = true; }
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
function worldRay(o, d, maxT) {
  let best = maxT;
  if (d.y < -1e-6) { const t = -o.y / d.y; if (t > 0 && t < best) best = t; }
  for (const b of boxes) { const t = rayBox(o, d, b.min, b.max, best); if (t >= 0 && t < best) best = t; }
  return best;
}
const bmin = new THREE.Vector3(), bmax = new THREE.Vector3();
function traceShot(o, d, shooter, range) {
  let best = worldRay(o, d, range), ent = null, hs = false;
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
const solMats = TEAMS.map((t, i) => ({
  uni: new THREE.MeshLambertMaterial({ color: i ? 0x8f7550 : 0x46566a }),
  vest: new THREE.MeshLambertMaterial({ color: t.col }),
  dark: new THREE.MeshLambertMaterial({ color: 0x24282c }),
  skin: new THREE.MeshLambertMaterial({ color: 0xc9a27e }),
  visor: new THREE.MeshLambertMaterial({ color: 0x111518, emissive: i ? 0x331500 : 0x001233 })
}));
function part(g, m, w, h, d, x, y, z) { const p = new THREE.Mesh(boxGeo, m); p.scale.set(w, h, d); p.position.set(x, y, z); p.castShadow = SHADOWS; g.add(p); return p; }
function makeSoldier(team, name, friendly) {
  const M = solMats[team], g = new THREE.Group();
  const legL = new THREE.Group(), legR = new THREE.Group();
  legL.position.set(-0.13, 0.85, 0); legR.position.set(0.13, 0.85, 0);
  part(legL, M.uni, 0.22, 0.85, 0.26, 0, -0.42, 0); part(legL, M.dark, 0.24, 0.14, 0.32, 0, -0.8, -0.03);
  part(legR, M.uni, 0.22, 0.85, 0.26, 0, -0.42, 0); part(legR, M.dark, 0.24, 0.14, 0.32, 0, -0.8, -0.03);
  g.add(legL, legR);
  part(g, M.uni, 0.56, 0.62, 0.32, 0, 1.15, 0);
  part(g, M.vest, 0.6, 0.42, 0.38, 0, 1.17, 0);
  part(g, M.skin, 0.28, 0.28, 0.28, 0, 1.6, 0);
  part(g, M.uni, 0.36, 0.15, 0.37, 0, 1.78, 0);
  part(g, M.visor, 0.3, 0.08, 0.05, 0, 1.63, -0.15);
  const arms = new THREE.Group(); arms.position.set(0, 1.35, 0);
  part(arms, M.uni, 0.14, 0.14, 0.5, 0.26, -0.08, -0.22); part(arms, M.uni, 0.14, 0.14, 0.45, -0.2, -0.08, -0.3);
  part(arms, M.dark, 0.09, 0.12, 0.8, 0.12, -0.04, -0.5); part(arms, M.dark, 0.05, 0.05, 0.3, 0.12, -0.02, -1.0);
  g.add(arms);
  if (friendly) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
    x.font = '600 34px "Saira Condensed",sans-serif'; x.textAlign = 'center'; x.fillStyle = TEAMS[team].css;
    x.shadowColor = '#000'; x.shadowBlur = 4; x.fillText('▼ ' + name, 128, 44);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
    s.scale.set(1.6, 0.4, 1); s.position.y = 2.25; s.renderOrder = 10; g.add(s);
  }
  g.rotation.order = 'YXZ';
  g.userData = { legL, legR, arms };
  scene.add(g); return g;
}

// ---------------------------------------------------------------- view model
const vm = new THREE.Group(); camera.add(vm);
{
  const dk = new THREE.MeshLambertMaterial({ color: 0x2a2f34 }), md = new THREE.MeshLambertMaterial({ color: 0x4a535b }), sk = new THREE.MeshLambertMaterial({ color: 0xb48a66 });
  const acc = new THREE.MeshLambertMaterial({ color: 0xff7a1a });
  const P = (m, w, h, d, x, y, z, rx = 0) => { const p = new THREE.Mesh(boxGeo, m); p.scale.set(w, h, d); p.position.set(x, y, z); p.rotation.x = rx; vm.add(p); };
  P(md, 0.07, 0.09, 0.42, 0, 0, -0.1); P(dk, 0.03, 0.03, 0.32, 0, 0.012, -0.46); P(dk, 0.055, 0.16, 0.08, 0, -0.1, -0.06, 0.25);
  P(dk, 0.06, 0.08, 0.22, 0, -0.012, 0.19); P(dk, 0.03, 0.045, 0.07, 0, 0.068, -0.04); P(acc, 0.072, 0.02, 0.16, 0, 0.03, -0.2);
  P(dk, 0.05, 0.06, 0.18, 0, -0.03, -0.3); P(sk, 0.07, 0.07, 0.12, 0.02, -0.08, 0.06); P(sk, 0.07, 0.06, 0.12, -0.03, -0.06, -0.3);
}
const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const flash = new THREE.Group();
for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), flashMat); p.rotation.z = i * 1.05; flash.add(p); }
const flash2 = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.06), flashMat); flash2.rotation.y = Math.PI / 2; flash.add(flash2);
flash.position.set(0, 0.012, -0.64); flash.visible = false; vm.add(flash);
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

// ---------------------------------------------------------------- audio
let AC = null, noiseBuf = null, master = null;
function initAudio() {
  if (AC) return;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.6; master.connect(AC.destination);
    noiseBuf = AC.createBuffer(1, AC.sampleRate * 0.4, AC.sampleRate); const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { AC = null; }
}
function sGun(vol) {
  if (!AC || vol < 0.03) return; const t = AC.currentTime;
  const n = AC.createBufferSource(); n.buffer = noiseBuf;
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(3200 * Math.max(.35, vol), t); f.frequency.exponentialRampToValueAtTime(250, t + 0.16);
  const g = AC.createGain(); g.gain.setValueAtTime(0.55 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + 0.22);
  const o = AC.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.1);
  const g2 = AC.createGain(); g2.gain.setValueAtTime(0.5 * vol, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  o.connect(g2); g2.connect(master); o.start(t); o.stop(t + 0.13);
}
function sBeep(freq, dur, vol, type = 'square') {
  if (!AC) return; const t = AC.currentTime; const o = AC.createOscillator(); o.type = type; o.frequency.value = freq;
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.01);
}
function sShotAt(pos) { const d = pos.distanceTo(camera.position); sGun(clamp(1 - d / 70, 0, 1) * 0.7); }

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
  e.pos.set(best[0] + rnd(-1, 1), 0, best[1] + rnd(-1, 1)); e.vel.set(0, 0, 0);
  e.yaw = e.team === 0 ? -Math.PI / 2 : Math.PI / 2; e.pitch = 0;
  e.hp = 100; e.alive = true; e.prot = CFG.prot;
  if (e.rpos !== e.pos) e.rpos.copy(e.pos);
  if (e.local) { W = wById(prog.w); PERK = pById(prog.p); e.hp = maxHp(); e.ammo = magSize(); e.reloadT = 0; vm.scale.set(0.8, 0.8, 0.8 * W.len); $('ammo').lastChild.textContent = W.name + ' · ' + W.kind; }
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
  } else if (ev.ty === 'kill') {
    addFeed(String(ev.bn || '?'), String(ev.vn || '?'), ev.bt === 0 || ev.bt === 1 ? ev.bt : 0, !!ev.hs);
    if (ev.by === me.id) { me.k++; hitMarker(true); sBeep(880, 0.12, 0.15, 'triangle'); addXP(ev.hs ? 150 : 100, ev.hs ? 'Kopfschuss' : 'Abschuss'); }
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
    pushEvent({ ty: 'kill', v: e.id, vn: e.name, by, bn: nameOf(by), bt: 1 - e.team, hs: hs ? 1 : 0 });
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
  if (g.ph !== lastPh) { if (g.ph === 'over' && started) { addXP(g.w === me.team ? 700 : 200, g.w === me.team ? 'Sieg' : 'Runde gespielt'); } lastPh = g.ph; }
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
    best = e; bd = dist;
  }
  return best;
}
function pickGoal(b) {
  for (let i = 0; i < 8; i++) {
    const p = NAV[(Math.random() * NAV.length) | 0];
    const enemySide = b.team === 0 ? p[0] > -10 : p[0] < 10;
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
  tracer(bo.clone().addScaledVector(bd, 0.9), bend); sShotAt(bo);
  if (r.ent) pushEvent({ ty: 'hit', to: r.ent.id, by: b.id, dmg: r.hs ? 34 : 17, hs: r.hs ? 1 : 0, wn: 'VK-7' });
  else if (r.t < WPN.range) puff(bend, 'dust');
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
    else if (r.t < W.range) puff(fireEnd, 'dust');
  }
  for (const [to, dmg] of dmgBy) pushEvent({ ty: 'hit', to, by: me.id, dmg: Math.min(100, dmg), hs: anyHs ? 1 : 0, wn: W.name });
  if (dmgBy.size) { hitMarker(false); sBeep(1400, 0.04, 0.06); }
  me.pitch = clamp(me.pitch + W.kick + Math.random() * W.kick * 0.5, -1.45, 1.45); me.yaw += (Math.random() - .5) * W.kick * 0.5;
  recoil = Math.min(recoil + 0.35, 2); vmKick = 1; flashT = 0.045; flash.rotation.z = Math.random() * 3;
  sGun(W.pellets ? 1.2 : 1);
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
  else if (inp.fire && (W.auto || !prevFire) && me.fireCd <= 0 && g.ph === 'play' && !sprinting) fire();
  prevFire = inp.fire;
  recoil = Math.max(0, recoil - dt * 3);
  bob += Math.hypot(me.vel.x, me.vel.z) * dt * (me.onGround ? 1.6 : 0);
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
function inviteLink() { return location.origin + location.pathname + location.search + '#' + net.code; }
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
    h: Math.ceil(me.hp), a: me.alive && started ? 1 : 0, k: me.k, d: me.d, s: me.shot, ev: myEvents.map(e => e.o), lb: started ? 0 : 1, pf: platform()
  };
  if (net.isHost) {
    o.g = { sc: g.sc, r: g.r, tl: Math.round(g.tl), ph: g.ph, w: g.w };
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
  e.pos.set(clamp(num(x), -60, 60), clamp(num(y), -1, 20), clamp(num(z), -60, 60));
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
  updateRemote(e, p[0], p[1], p[2], P.y, P.x, P.h, P.a, P.k, P.d, P.s);
  if (Array.isArray(P.ev)) for (const ev of P.ev.slice(0, 40)) handleEvent(ev);
  if (!net.isHost && P.g && typeof P.g === 'object') {
    const G = P.g; if (Array.isArray(G.sc)) g.sc = [num(G.sc[0]), num(G.sc[1])];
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
  sShotAt(rso);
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
const MAPW = 102, MAPH = 82, MX0 = -51, MZ0 = -41;
function makeBase(k) {
  const c0 = document.createElement('canvas'); c0.width = MAPW * k; c0.height = MAPH * k; const c = c0.getContext('2d');
  c.fillStyle = 'rgba(20,30,40,.9)'; c.fillRect(0, 0, c0.width, c0.height);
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
const MAPS = { mini: { k: 2, base: null, ctx: $('mini').getContext('2d') }, big: { k: 8, base: null, ctx: $('bigmap').getContext('2d') } };
MAPS.mini.base = makeBase(2); MAPS.big.base = makeBase(8);
function drawMap(M) {
  const c = M.ctx, k = M.k; c.drawImage(M.base, 0, 0);
  const now = performance.now(), pos = p => [(p.x - MX0) * k, (p.z - MZ0) * k];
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
  $('ammo').firstChild.nodeValue = (me.reloadT > 0 ? '··' : me.ammo) + ' '; $('ammo').children[0].textContent = '/ ' + magSize();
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
    m.userData.legL.rotation.x = sw; m.userData.legR.rotation.x = -sw; m.userData.arms.rotation.x = e.pitch * 0.8;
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
  flashT -= dt; flash.visible = flashT > 0; flashLight.intensity = flashT > 0 ? 2.2 : 0;
  sun.position.set(camera.position.x - 45, 70, camera.position.z + 30); sun.target.position.set(camera.position.x, 0, camera.position.z);
}

let last = performance.now();
let fpsT = 0, fpsN = 0;
function adaptQuality(dt) {
  fpsT += dt; fpsN++;
  if (fpsT < 3) return;
  const fps = fpsN / fpsT; fpsT = 0; fpsN = 0;
  if (fps < 40 && renderScale > 0.45) { renderScale = Math.max(0.45, renderScale - 0.15); renderer.setPixelRatio(renderScale); renderer.setSize(innerWidth, innerHeight); }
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
  updateFx(dt);
  updateCamera(dt);
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
// Im Hintergrund-Tab pausiert requestAnimationFrame: Spiel (v. a. als Host) trotzdem weiterlaufen lassen.
setInterval(() => { if (document.hidden) { const n = performance.now(); let left = (n - last) / 1000; while (left > 0.001) { const d = Math.min(0.05, left); step(last + d * 1000); left -= d; } } }, 100);

// ---------------------------------------------------------------- menu
const nm = $('nm');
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
renderLoadouts();
window.__kf = { me, ents, g, net, prog, dmg: (n, by) => applyDamage(me, n, by, false, 'VK-7') }; // für Tests
})();
