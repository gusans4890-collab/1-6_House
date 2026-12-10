import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildHouse, ROOMS, FL1, FL2, PLAN_SCALE } from './house.js';

const params = new URLSearchParams(location.search);
const isMobile = matchMedia('(pointer: coarse)').matches || innerWidth < 860;
const $ = (s) => document.querySelector(s);

/* ---------------- renderer / scene ---------------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('shot') });
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.75 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('#stage').appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer({ element: $('#labels') });
labelRenderer.setSize(innerWidth, innerHeight);

const scene = new THREE.Scene();
// daytime sky: blue gradient dome with soft clouds
const BG = new THREE.Color('#d6e9f7');
{
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, c.height);
  gr.addColorStop(0, '#3f86d6'); gr.addColorStop(0.35, '#7db6ea'); gr.addColorStop(0.5, '#d6e9f7'); gr.addColorStop(1, '#e9eef0');
  g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * c.width, y = 70 + Math.random() * 150, r = 18 + Math.random() * 34;
    g.fillStyle = 'rgba(255,255,255,0.55)';
    for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + (k - 3) * r * 0.7, y + Math.sin(k) * r * 0.25, r * 1.1, r * 0.55, 0, 0, Math.PI * 2); g.fill(); }
  }
  const sky = new THREE.CanvasTexture(c); sky.mapping = THREE.EquirectangularReflectionMapping; sky.colorSpace = THREE.SRGBColorSpace;
  scene.background = sky;
}
scene.fog = new THREE.Fog(BG, 80, 170);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;

const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 400);

// lights: sky/ground bounce + warm sun with soft shadows + cool fill
scene.add(new THREE.HemisphereLight('#cfe6ff', '#cfc6b2', 0.9));   // daylight sky / ground bounce
const sun = new THREE.DirectionalLight('#fff8ec', 2.6);
sun.position.set(13, 24, 15);
sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 2048 : 4096, isMobile ? 2048 : 4096);
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 110 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#dfe7ff', 0.45);
fill.position.set(-14, 9, -10);
scene.add(fill);

// infinite floor that fades into the background
const floor = new THREE.Mesh(new THREE.CircleGeometry(160, 64), new THREE.MeshStandardMaterial({ color: '#cfd6c4', roughness: 1 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.7;
floor.receiveShadow = true;
scene.add(floor);

/* ---------------- post-processing (GTAO) ---------------- */
let composer = null;
if (!params.has('noao') && !isMobile) {
  try {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
    gtao.blendIntensity = 0.9;
    gtao.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.4, thickness: 1.0, scale: 1.0, samples: 16 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
    composer.addPass(gtao);
    composer.addPass(new OutputPass());
  } catch (e) { console.warn('GTAO disabled', e); composer = null; }
}

/* ---------------- controls ---------------- */
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.rotateSpeed = 0.7;
controls.zoomSpeed = 0.9;
controls.panSpeed = 0.8;
controls.screenSpacePanning = true;
controls.minDistance = 3;
controls.maxDistance = 85;
controls.maxPolarAngle = THREE.MathUtils.degToRad(86);
controls.autoRotateSpeed = 0.7;
controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

/* ---------------- model ---------------- */
let root, parts = {}, ceilings = [], houseBox = new THREE.Box3();
// garden dog: wanders between garden spots (plan coords), wags its tail when it stops
let shiro = null; const SH = { wp: [[-4.1, 1.45], [-5.2, 2.2], [-4.4, 3.2], [-4.0, 4.1], [-5.0, 3.8], [-6.8, 2.3], [-5.5, 0.9]], i: 0, wait: 1, t: 0, parts: {} };
function animateShiro(dt) {
  if (!shiro) return;
  const P = SH.parts; SH.t += dt;
  if (SH.wait > 0) {                                                               // standing: wag + look around
    SH.wait -= dt;
    if (P.tail) P.tail.rotation.z = Math.sin(SH.t * 14) * 0.4;
    if (P.head) P.head.rotation.y = Math.sin(SH.t * 0.9) * 0.35;
    for (const l of P.legs) l.rotation.x *= 0.8;
    return;
  }
  const [tx, tz] = SH.wp[SH.i], dx = tx - shiro.position.x, dz = tz - shiro.position.z, L = Math.hypot(dx, dz);
  if (L < 0.04) { SH.i = (SH.i + 1) % SH.wp.length; SH.wait = 1.2 + Math.random() * 3.5; return; }
  const st = Math.min(L, 0.42 * dt); shiro.position.x += (dx / L) * st; shiro.position.z += (dz / L) * st;
  let dy = Math.atan2(dx, dz) - shiro.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); shiro.rotation.y += dy * Math.min(1, dt * 6);
  const ph = SH.t * 11, sw = Math.sin(ph) * 0.55;
  if (P.legs.length === 4) { P.legs[0].rotation.x = sw; P.legs[3].rotation.x = sw; P.legs[1].rotation.x = -sw; P.legs[2].rotation.x = -sw; }
  if (P.body) P.body.position.y = Math.abs(Math.sin(ph)) * 0.015;
  if (P.tail) P.tail.rotation.z = Math.sin(SH.t * 9) * 0.35;
  if (P.head) P.head.rotation.y *= 0.9;
}

// doors: every group with userData.door (hinged leaves, front door, gate, sliding fusuma / grid doors, accordion)
// click / tap toggles; closed doors block walking
let doors = [], doorMeshes = [];
const pickRay = new THREE.Raycaster(), tmpV = new THREE.Vector3();
function doorOf(o) { for (let p = o; p; p = p.parent) if (p.userData && p.userData.door) return p; return null; }
function toggleDoor(g) { if (g) g.userData.door.isOpen = !g.userData.door.isOpen; }
function closedDoorMeshes() { const out = []; for (const g of doors) if (!g.userData.door.isOpen) out.push(...g.userData.meshes); return out; }
function animateDoors(dt) {
  const k = Math.min(1, dt * 6);
  for (const g of doors) {
    const d = g.userData.door;
    if (d.kind === 'rot') g.rotation.y += ((d.isOpen ? d.opened : d.closed) - g.rotation.y) * k;
    else if (d.kind === 'move') g.position.x += ((d.isOpen ? d.opened : d.closed) - g.position.x) * k;
    else if (d.kind === 'scale') g.scale.x += ((d.isOpen ? d.opened : d.closed) - g.scale.x) * k;
    else if (d.kind === 'moveX') g.position.x += ((d.isOpen ? d.d : 0) - g.position.x) * k;
    else if (d.kind === 'moveZ') g.position.z += ((d.isOpen ? d.d : 0) - g.position.z) * k;
    else if (d.kind === 'vis') d.target.visible = d.isOpen;
    else if (d.kind === 'rotZ') g.rotation.z += ((d.isOpen ? d.opened : d.closed) - g.rotation.z) * k;
    else if (d.kind === 'rotX') g.rotation.x += ((d.isOpen ? d.opened : d.closed) - g.rotation.x) * k;
    else if (d.kind === 'tuck') { const ax = d.dx ? 'x' : 'z', dd = d.dx || d.dz; if (d.base === undefined) d.base = g.position[ax]; g.position[ax] += ((d.isOpen ? d.base + dd : d.base) - g.position[ax]) * k; }
    else if (d.kind === 'acc') for (const p of d.parts) { const s = d.isOpen ? p.O : p.C; p.m.position.x += (s.x - p.m.position.x) * k; p.m.rotation.y += (s.r - p.m.rotation.y) * k; }
  }
}
function pick(cx, cy, objs) {
  const r = renderer.domElement.getBoundingClientRect();
  pickRay.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
  return pickRay.intersectObjects(objs, false)[0] || null;
}
const labels = [];

async function loadModel() {
  // Prefer an edited Blender export at models/house.glb, fall back to the procedural model.
  try {
    const head = await fetch('./models/house.glb', { method: 'HEAD' });
    if (head.ok) {
      const gltf = await new GLTFLoader().loadAsync('./models/house.glb');
      gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      gltf.scene.name = 'House';
      return gltf.scene;
    }
  } catch (_) { /* no GLB → procedural */ }
  return buildHouse();
}

function makeLabels() {
  for (const r of ROOMS) {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = `<span>${r.ko}</span><small>${r.en}</small>`;
    const o = new CSS2DObject(el);
    o.position.set(r.p[0] * PLAN_SCALE, (r.y ?? (r.floor === 1 ? FL1 : FL2)) + 0.05, r.p[1] * PLAN_SCALE);
    o.userData.floor = r.floor;
    o.visible = false;
    scene.add(o);
    labels.push(o);
  }
}

/* ---------------- state & views ---------------- */
const state = { floor: 'all', roofHidden: false, auto: false, view: 'overview' };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const VIEWS = {
  overview: { t: V(0.0, 2.0, 0.0), p: V(24, 17, 30) },
  front:    { t: V(0.4, 2.4, 0), p: V(0.4, 3.2, 25) },
  back:     { t: V(0.4, 2.4, 0), p: V(0.4, 3.6, -25) },
  left:     { t: V(0.2, 2.4, 0), p: V(-25, 3.6, 0.2) },
  right:    { t: V(0.2, 2.4, 0), p: V(25, 3.6, 0.2) },
  top:      { t: V(0.0, 0, 0.2), p: V(0.0, 42, 0.22) },
  interior: { t: V(0.4, 1.6, -0.6), p: V(11, 17, 15) },
  f1:       { t: V(0.0, 0.4, -0.3), p: V(9.5, 15.5, 13.5) },
  f2:       { t: V(0.8, 3.5, -0.7), p: V(8.5, 16, 12) },
};
const VIEW_NAMES = { overview: '외관 전체', front: '정면', back: '후면', left: '좌측면', right: '우측면', top: '평면 (위)', interior: '내부 투시', f1: '1층 평면', f2: '2층 평면' };
const FLOOR_NAMES = { all: '전체 층', 1: '1층', 2: '2층' };

function framing() { const a = camera.aspect; return a < 1.25 ? Math.min(2.3, 1.3 / a) : 1; }

const tween = { active: false };
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
function flyTo(pos, target, dur = 1.5) {
  const s0 = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  const s1 = new THREE.Spherical().setFromVector3(pos.clone().sub(target));
  s1.phi = THREE.MathUtils.clamp(s1.phi, 0.01, controls.maxPolarAngle);
  let dT = s1.theta - s0.theta;
  dT = ((dT + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  Object.assign(tween, { active: true, t0: performance.now(), dur: dur * 1000, s0, s1, dT, a: controls.target.clone(), b: target.clone() });
}
function stepTween(now) {
  if (!tween.active) return;
  const k = Math.min(1, (now - tween.t0) / tween.dur), e = ease(k);
  const { s0, s1 } = tween;
  const sp = new THREE.Spherical(
    THREE.MathUtils.lerp(s0.radius, s1.radius, e),
    THREE.MathUtils.lerp(s0.phi, s1.phi, e),
    s0.theta + tween.dT * e);
  controls.target.lerpVectors(tween.a, tween.b, e);
  camera.position.setFromSpherical(sp).add(controls.target);
  camera.lookAt(controls.target);
  if (k >= 1) tween.active = false;
}

function goView(name, dur) {
  const v = VIEWS[name];
  const t = v.t.clone();
  if (['front', 'back', 'left', 'right'].includes(name)) t.y = state.floor === '1' ? 1.3 : state.floor === '2' ? 4.2 : 2.4;
  const p = t.clone().add(v.p.clone().sub(v.t).multiplyScalar(framing()));
  state.view = name;
  flyTo(p, t, dur);
  syncUI();
}

function applyVisibility() {
  const f = state.floor;
  parts.f1 && (parts.f1.visible = f !== '2');
  parts.f2 && (parts.f2.visible = f !== '1');
  const roof = f === 'all' && !state.roofHidden;
  parts.r1 && (parts.r1.visible = roof);
  parts.r2 && (parts.r2.visible = roof);
  for (const c of ceilings) c.visible = roof;   // room ceilings: shown with the roof / in walk mode, hidden for cut-away & plan views
  for (const l of labels) {
    const fl = l.userData.floor;
    l.visible = f === String(fl) || (f === 'all' && state.roofHidden && fl === 2);
  }
  controls.minDistance = roof ? 6 : 2.5;
}

function setFloor(f) {
  state.floor = f;
  applyVisibility();
  goView(f === '1' ? 'f1' : f === '2' ? 'f2' : state.roofHidden ? 'interior' : 'overview');
}
function setRoof(hidden) {
  state.roofHidden = hidden;
  applyVisibility();
  if (state.floor === 'all') goView(hidden ? 'interior' : 'overview');
  else syncUI();
}
function setAuto(on) { state.auto = on; controls.autoRotate = on; syncUI(); }
function reset() {
  state.floor = 'all'; state.roofHidden = false; setAuto(false);
  applyVisibility(); goView('overview');
}

function syncUI() {
  document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === state.view));
  document.querySelectorAll('[data-floor]').forEach((b) => b.classList.toggle('on', b.dataset.floor === state.floor));
  $('#btnRoof').classList.toggle('on', state.roofHidden || state.floor !== 'all');
  $('#btnRoof').textContent = state.roofHidden ? '지붕 보이기' : '지붕 숨기기';
  $('#btnAuto').classList.toggle('on', state.auto);
  $('#capView').textContent = VIEW_NAMES[state.view] || '';
  $('#capFloor').textContent = FLOOR_NAMES[state.floor] + (state.roofHidden && state.floor === 'all' ? ' · 지붕 숨김' : '');
}

/* ---------------- UI wiring ---------------- */
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.view === 'overview') { state.floor = 'all'; state.roofHidden = false; applyVisibility(); }
  goView(b.dataset.view);
}));
document.querySelectorAll('[data-floor]').forEach((b) => b.addEventListener('click', () => setFloor(b.dataset.floor)));
$('#btnRoof').addEventListener('click', () => {
  if (state.floor !== 'all') { state.floor = 'all'; setRoof(true); return; }
  setRoof(!state.roofHidden);
});
$('#btnAuto').addEventListener('click', () => setAuto(!state.auto));
$('#btnReset').addEventListener('click', reset);
$('#btnExport').addEventListener('click', exportGLB);
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || walk.on) return;
  const k = e.key.toLowerCase();
  if (k === '1') setFloor('1'); else if (k === '2') setFloor('2'); else if (k === '0') setFloor('all');
  else if (k === 'r') reset(); else if (k === ' ') { e.preventDefault(); setAuto(!state.auto); }
  else if (k === 'h') $('#btnRoof').click();
});
controls.addEventListener('start', () => { tween.active = false; });

// double click / double tap → focus that point
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function isShown(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
function focusAt(cx, cy) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObject(root, true).find((h) => h.object.isMesh && isShown(h.object) && !h.object.material.transparent);
  if (!hit) return;
  const dir = camera.position.clone().sub(controls.target).normalize();
  const dist = Math.min(camera.position.distanceTo(controls.target), 12);
  flyTo(hit.point.clone().add(dir.multiplyScalar(dist)), hit.point.clone(), 1.1);
}
renderer.domElement.addEventListener('dblclick', (e) => { if (!walk.on) focusAt(e.clientX, e.clientY); });
let lastTap = 0, tapStart = null;
renderer.domElement.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') tapStart = { x: e.clientX, y: e.clientY, t: performance.now() }; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (e.pointerType !== 'touch' || !tapStart) return;
  const now = performance.now();
  if (Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) < 10 && now - tapStart.t < 300) {
    if (now - lastTap < 320) { focusAt(e.clientX, e.clientY); lastTap = 0; } else lastTap = now;
  }
});
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

function exportGLB() {
  const btn = $('#btnExport');
  btn.textContent = '…';
  new GLTFExporter().parse(root, (buf) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([buf], { type: 'model/gltf-binary' }));
    a.download = 'nohara-house.glb';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    btn.textContent = 'GLB';
  }, (err) => { console.error(err); btn.textContent = 'GLB'; }, { binary: true });
}


/* ---------------- walk-through mode (first person, like a model-house site) ---------------- */
const walk = { pos: new THREE.Vector3(), mode: 1, jumpH: 0, jumpV: 0, target: null, on: false, yaw: 0, pitch: -0.05, feet: 0, eye: 0.95,   // eye level of a 105.9 cm five-year-old
  keys: {}, colliders: [], floors: [], saved: null, joy: { x: 0, y: 0 }, drag: null };
const SPOTS = {
  gate:    { p: [2.35, 7.3], yaw: 0 },
  genkan:  { p: [2.1, 2.95], yaw: 0 },
  living:  { p: [1.0, 0.75], yaw: Math.PI * 0.78 },
  tatami:  { p: [-2.7, -1.9], yaw: Math.PI / 2 },
  kitchen: { p: [0.2, -0.3], yaw: 0 },
  f2:      { p: [1.4, -0.9], yaw: Math.PI * 0.5, f: 2 },
  garden:  { p: [-5.2, 4.7], yaw: Math.PI * 0.85 },
};
const wRay = new THREE.Raycaster();
function collectColliders() {
  walk.colliders = []; walk.floors = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    let skip = false, ground = false;
    for (let p = o; p; p = p.parent) { if (/^(Roof|Gutters|Antenna)/.test(p.name)) skip = true; if (p.name === 'Site_Ground') ground = true; }
    if (skip || o.name === 'CarportRoof') return;
    if (o.userData.pass) return;            // doors: neither floor nor wall
    walk.floors.push(o);
    if (!ground && !o.userData.step) walk.colliders.push(o);   // stair treads: floor only (steep Japanese stair)
  });
}
function groundAt(x, z, fromY) {
  wRay.set(new THREE.Vector3(x, fromY, z), new THREE.Vector3(0, -1, 0)); wRay.far = 6;
  const h = wRay.intersectObjects(walk.floors, false)[0];
  return h ? h.point.y : null;
}
function blocked(x, z, dx, dz) {
  const len = Math.hypot(dx, dz); if (len < 1e-6) return false;
  const dir = new THREE.Vector3(dx / len, 0, dz / len);
  for (const hgt of [0.35, 0.85]) {                                                    // child-height body
    wRay.set(new THREE.Vector3(x, walk.feet + hgt, z), dir); wRay.far = len + 0.24;
    if (wRay.intersectObjects(walk.colliders, false).length) return true;
    if (wRay.intersectObjects(closedDoorMeshes(), false).length) return true;
  }
  const g = groundAt(x + dx, z + dz, walk.feet + 0.5);   // too high a step = wall
  return g !== null && g - walk.feet > 0.42;
}
function placeAt(name) {
  const s = SPOTS[name];
  const y0 = s.f === 2 ? FL2 + 1.0 : 2.6, px = s.p[0] * PLAN_SCALE, pz = s.p[1] * PLAN_SCALE;
  walk.pos.set(px, 0, pz);
  const g = groundAt(px, pz, y0); walk.feet = g ?? 0;
  walk.yaw = s.yaw; walk.pitch = -0.05;
}
function setWalk(on) {
  if (on === walk.on) return;
  walk.on = on;
  document.body.classList.toggle('walking', on);
  $('#walkUI').hidden = !on;
  if (on) {
    walk.saved = { p: camera.position.clone(), t: controls.target.clone(), fov: camera.fov, state: { ...state } };
    tween.active = false; controls.enabled = false; controls.autoRotate = false;
    state.floor = 'all'; state.roofHidden = false; applyVisibility();
    for (const l of labels) l.visible = false;
    if (!walk.colliders.length) collectColliders();
    camera.fov = 78; camera.near = 0.05; camera.updateProjectionMatrix();
    placeAt('gate');
    if (!avatar) avatar = makeAvatar();
    setView(walk.mode);
  } else {
    walk.target = null; marker.visible = false; if (avatar) avatar.visible = false;
    controls.enabled = true;
    camera.fov = walk.saved.fov; camera.near = 0.1; camera.updateProjectionMatrix();
    camera.rotation.set(0, 0, 0);
    Object.assign(state, walk.saved.state); state.auto = false; controls.autoRotate = false;
    camera.position.copy(walk.saved.p); controls.target.copy(walk.saved.t); camera.lookAt(controls.target);
    applyVisibility(); syncUI();
  }
}
function updateWalk(dt) {
  const k = walk.keys, run = k.shift ? 2.0 : 1.0, sp = 1.5 * run * dt;   // child walking pace
  let f = (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0) - walk.joy.y;
  let r = (k.d ? 1 : 0) - (k.a ? 1 : 0) + walk.joy.x;
  if (k.arrowleft) walk.yaw += 1.8 * dt;
  if (k.arrowright) walk.yaw -= 1.8 * dt;
  const n = Math.hypot(f, r); if (n > 1) { f /= n; r /= n; }
  const sy = Math.sin(walk.yaw), cy = Math.cos(walk.yaw);
  let dx = (-sy * f + cy * r) * sp, dz = (-cy * f - sy * r) * sp;
  const p = walk.pos;
  if (n > 0.01) { walk.target = null; marker.visible = false; }
  else if (walk.target) {                                                         // click-to-move
    const tx = walk.target.x - p.x, tz = walk.target.z - p.z, L = Math.hypot(tx, tz);
    if (L < 0.15) { walk.target = null; marker.visible = false; }
    else {
      const s2 = Math.min(L, 2.2 * dt); dx = (tx / L) * s2; dz = (tz / L) * s2;
      let dy = Math.atan2(-tx, -tz) - walk.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); walk.yaw += dy * Math.min(1, dt * 3);
    }
  }
  const bx = blocked(p.x, p.z, dx, 0), bz = blocked(p.x, p.z, 0, dz);
  if (!bx) p.x += dx;
  if (!bz) p.z += dz;
  if (walk.target && bx && bz) { walk.target = null; marker.visible = false; }
  const g = groundAt(p.x, p.z, walk.feet + 0.5);
  if (g !== null) walk.feet += (g - walk.feet) * Math.min(1, dt * (g < walk.feet ? 9 : 14));
  if (walk.jumpV !== 0 || walk.jumpH > 0) {                                       // jump arc (gravity)
    walk.jumpV -= 9.8 * dt; walk.jumpH += walk.jumpV * dt;
    if (walk.jumpH <= 0) { walk.jumpH = 0; walk.jumpV = 0; }
  }
  const fy = walk.feet + walk.jumpH;
  const moving = n > 0.01 || !!walk.target;
  if (avatar) {                                                                    // avatar follows the walker
    avatar.position.set(p.x, fy, p.z); avatar.rotation.y = walk.yaw + Math.PI;
    walk.step = (walk.step || 0) + (moving ? dt * 9 * run : 0);
    const sw = moving ? Math.sin(walk.step) * 0.6 : 0, A = avatar.userData;
    A.legL.rotation.x = sw; A.legR.rotation.x = -sw; A.armL.rotation.x = -sw * 0.8; A.armR.rotation.x = sw * 0.8;
  }
  if (walk.mode === 1) {                                                           // 1st person: eyes of a 105.9 cm child
    camera.position.set(p.x, fy + walk.eye, p.z);
    camera.rotation.order = 'YXZ'; camera.rotation.set(walk.pitch, walk.yaw, 0);
  } else {                                                                         // 3rd person: behind and above the avatar, pulled in by walls
    const head = new THREE.Vector3(p.x, fy + 0.9, p.z), cp = Math.cos(walk.pitch);
    const back = new THREE.Vector3(Math.sin(walk.yaw) * cp, -Math.sin(walk.pitch) + 0.35, Math.cos(walk.yaw) * cp).normalize();
    let dist = 2.4; wRay.set(head, back); wRay.far = dist;
    const hit = wRay.intersectObjects(walk.colliders, false)[0]; if (hit) dist = Math.max(0.4, hit.distance - 0.2);
    camera.position.copy(head).addScaledVector(back, dist);
    camera.lookAt(head.x - Math.sin(walk.yaw) * 1.2, head.y + Math.sin(walk.pitch) * 1.2, head.z - Math.cos(walk.yaw) * 1.2);
  }
}
// 3rd-person avatar: an original kid design (not a licensed character) — 105.9 cm tall
let avatar = null;
function makeAvatar() {
  const g = new THREE.Group(), S = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const skin = S('#f2c9a5'), shirt = S('#e0302a'), shorts = S('#f2cf2e'), cap = S('#2f6fc4'), shoe = S('#f4f4f2'), hair = S('#4a3527');   // red tee + yellow shorts, original face
  const add = (geo, mat, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const limb = (x, y, mat, len, r) => { const piv = new THREE.Group(); piv.position.set(x, y, 0); g.add(piv); add(new THREE.CylinderGeometry(r, r * 0.9, len, 10), mat, 0, -len / 2, 0, piv); return piv; };
  const legL = limb(-0.07, 0.44, shorts, 0.42, 0.055), legR = limb(0.07, 0.44, shorts, 0.42, 0.055);
  for (const L of [legL, legR]) { add(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 10), skin, 0, -0.27, 0, L); add(new THREE.BoxGeometry(0.1, 0.06, 0.17), shoe, 0, -0.41, 0.03, L); }
  add(new THREE.BoxGeometry(0.32, 0.32, 0.2), shirt, 0, 0.6, 0);                  // torso (sturdy 5-year-old build)
  const armL = limb(-0.17, 0.74, shirt, 0.28, 0.04), armR = limb(0.17, 0.74, shirt, 0.28, 0.04);
  for (const A of [armL, armR]) add(new THREE.SphereGeometry(0.04, 10, 8), skin, 0, -0.31, 0, A);
  add(new THREE.SphereGeometry(0.135, 20, 16), skin, 0, 0.9, 0);                   // head (top ≈ 1.04 m) + cap ≈ 1.06 m
  const hr = add(new THREE.SphereGeometry(0.14, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.9, -0.005); hr.scale.set(1, 1, 1);
  add(new THREE.SphereGeometry(0.142, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), cap, 0, 0.915, 0);
  add(new THREE.BoxGeometry(0.2, 0.015, 0.12), cap, 0, 0.965, 0.15);               // cap brim
  for (const sx of [-1, 1]) add(new THREE.SphereGeometry(0.015, 8, 6), S('#222222'), sx * 0.045, 0.91, 0.125);
  g.userData = { legL, legR, armL, armR }; g.visible = false; scene.add(g); return g;
}
function setView(mode) {
  walk.mode = mode; if (avatar) avatar.visible = walk.on && mode === 3;
  const b = document.getElementById('btnView'); if (b) b.textContent = mode === 3 ? '1인칭으로' : '3인칭으로';
}
$('#btnWalk').addEventListener('click', () => setWalk(true));
$('#btnWalkExit').addEventListener('click', () => setWalk(false));
$('#btnView').addEventListener('click', () => setView(walk.mode === 1 ? 3 : 1));
document.querySelectorAll('[data-spot]').forEach((b) => b.addEventListener('click', () => placeAt(b.dataset.spot)));
addEventListener('keydown', (e) => {
  if (!walk.on) return;
  const key = e.key.toLowerCase(); walk.keys[key] = true; walk.keys.shift = e.shiftKey;
  if (key.startsWith('arrow') || key === ' ') e.preventDefault();
  if (key === ' ' && walk.jumpH === 0 && walk.jumpV === 0) walk.jumpV = 2.8;   // jump
  if (key === 'escape') setWalk(false);
  if (key === 'v') setView(walk.mode === 1 ? 3 : 1);
  if (key === 'e') { const h = pick(innerWidth / 2, innerHeight / 2, doorMeshes); if (h && h.distance < 3) toggleDoor(doorOf(h.object)); }
});
addEventListener('keyup', (e) => { walk.keys[e.key.toLowerCase()] = false; walk.keys.shift = e.shiftKey; });
addEventListener('blur', () => { walk.keys = {}; });
renderer.domElement.addEventListener('pointerdown', (e) => { if (walk.on) { walk.drag = { x: e.clientX, y: e.clientY, id: e.pointerId, x0: e.clientX, y0: e.clientY }; renderer.domElement.setPointerCapture(e.pointerId); } });
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!walk.on || !walk.drag || walk.drag.id !== e.pointerId) return;
  walk.yaw -= (e.clientX - walk.drag.x) * 0.0042;
  walk.pitch = THREE.MathUtils.clamp(walk.pitch - (e.clientY - walk.drag.y) * 0.0035, -1.2, 1.1);
  walk.drag.x = e.clientX; walk.drag.y = e.clientY;
});
let downAt = null;
addEventListener('pointerdown', (e) => { downAt = { x: e.clientX, y: e.clientY }; }, true);
renderer.domElement.addEventListener('pointerup', (e) => {
  const d = walk.drag; walk.drag = null;
  if (!walk.on || !d || Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 6) return;
  const h = pick(e.clientX, e.clientY, [...walk.floors, ...doorMeshes]);
  if (!h) return;
  const g = doorOf(h.object);
  if (g) { if (h.distance < 7) toggleDoor(g); return; }                     // click a door: open / close
  const n = h.face ? tmpV.copy(h.face.normal).transformDirection(h.object.matrixWorld) : null;
  if (n && n.y > 0.6 && h.distance < 30) {                                     // click the floor: walk there
    walk.target = new THREE.Vector3(h.point.x, h.point.y, h.point.z);
    marker.position.set(h.point.x, h.point.y + 0.02, h.point.z); marker.visible = true;
  }
});
renderer.domElement.addEventListener('click', (e) => {                         // orbit view: click a door to open / close it
  if (walk.on || !downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) return;
  const h = pick(e.clientX, e.clientY, doorMeshes); if (h) toggleDoor(doorOf(h.object));
});
const marker = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.24, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthTest: false }));
marker.rotation.x = -Math.PI / 2; marker.visible = false; marker.renderOrder = 10; scene.add(marker);
// touch joystick
const joy = $('#joy'), knob = $('#joyKnob');
function joyMove(e) {
  const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let x = (e.clientX - cx) / (r.width / 2), y = (e.clientY - cy) / (r.height / 2);
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  walk.joy.x = x; walk.joy.y = y; knob.style.transform = `translate(${x * 36}px, ${y * 36}px)`;
}
joy.addEventListener('pointerdown', (e) => { joy.setPointerCapture(e.pointerId); joyMove(e); e.stopPropagation(); });
joy.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') joyMove(e); });
joy.addEventListener('pointerup', () => { walk.joy.x = walk.joy.y = 0; knob.style.transform = ''; });

/* ---------------- camera safety ---------------- */
const tmpRay = new THREE.Ray();
const PAN_MIN = V(-21, -0.5, -16), PAN_MAX = V(21, 11, 21);
function constrainCamera() {
  controls.target.clamp(PAN_MIN, PAN_MAX);
  if (camera.position.y < 0.35) camera.position.y = 0.35;
  // in full exterior mode never let the camera sit inside the building volume
  if (state.floor === 'all' && !state.roofHidden && houseBox.containsPoint(camera.position)) {
    const dir = camera.position.clone().sub(controls.target).normalize();
    tmpRay.set(camera.position, dir);
    const exit = tmpRay.intersectBox(houseBox, new THREE.Vector3());
    if (exit) camera.position.copy(exit.add(dir.multiplyScalar(0.3)));
  }
}

/* ---------------- resize & loop ---------------- */
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  labelRenderer.setSize(innerWidth, innerHeight);
  composer && composer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);

let lastT = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  animateDoors(dt);
  animateShiro(dt);
  if (walk.on) updateWalk(dt);
  else {
    if (tween.active) stepTween(now);
    else controls.update();
    constrainCamera();
  }
  composer ? composer.render() : renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}

/* ---------------- boot ---------------- */
(async function init() {
  root = await loadModel();
  scene.add(root);
  parts = { f1: root.getObjectByName('Floor1'), f2: root.getObjectByName('Floor2'), r1: root.getObjectByName('Roof1'), r2: root.getObjectByName('Roof2') };
  ceilings = []; root.traverse((o) => { if (/^Ceiling/.test(o.name)) ceilings.push(o); });
  shiro = root.getObjectByName('Dog');
  if (shiro) SH.parts = { body: shiro.getObjectByName('DogBody'), head: shiro.getObjectByName('DogHead'), tail: shiro.getObjectByName('DogTail'), legs: ['legFL', 'legFR', 'legBL', 'legBR'].map((n) => shiro.getObjectByName(n)).filter(Boolean) };
  doors = []; doorMeshes = [];
  root.traverse((o) => { if (o.userData && o.userData.door) { const ms = []; o.traverse((m) => { if (m.isMesh) ms.push(m); }); o.userData.meshes = ms; doors.push(o); doorMeshes.push(...ms); } });
  for (const k of ['f1', 'f2', 'r1', 'r2']) if (parts[k]) houseBox.expandByObject(parts[k]);
  houseBox.expandByScalar(0.2);
  makeLabels();

  // optional deep link: ?floor=1|2  ?roof=0  ?view=front  ?walk=1
  if (params.get('floor')) state.floor = params.get('floor');
  if (params.get('roof') === '0') state.roofHidden = true;
  applyVisibility();

  // intro: start wide and high, then glide into the 3/4 overview
  camera.position.set(34, 26, 40);
  controls.target.set(0.6, 1.5, 0);
  camera.lookAt(controls.target);
  const startView = params.get('view') || (state.floor === '1' ? 'f1' : state.floor === '2' ? 'f2' : state.roofHidden ? 'interior' : 'overview');
  goView(startView, params.has('shot') ? 0.01 : 2.4);
  requestAnimationFrame(loop);
  if (params.get('walk')) setWalk(true);
  setTimeout(() => $('#loader').classList.add('done'), 150);
})();
