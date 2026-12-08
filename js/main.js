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
const BG = new THREE.Color('#ecebe6');
scene.background = BG;
scene.fog = new THREE.Fog(BG, 70, 150);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;

const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 400);

// lights: sky/ground bounce + warm sun with soft shadows + cool fill
scene.add(new THREE.HemisphereLight('#ffffff', '#d6ccbb', 0.8));
const sun = new THREE.DirectionalLight('#fff3df', 2.4);
sun.position.set(13, 24, 15);
sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 2048 : 4096, isMobile ? 2048 : 4096);
Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 90 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#dfe7ff', 0.45);
fill.position.set(-14, 9, -10);
scene.add(fill);

// infinite floor that fades into the background
const floor = new THREE.Mesh(new THREE.CircleGeometry(160, 64), new THREE.MeshStandardMaterial({ color: '#e7e5df', roughness: 1 }));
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
controls.maxDistance = 70;
controls.maxPolarAngle = THREE.MathUtils.degToRad(86);
controls.autoRotateSpeed = 0.7;
controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

/* ---------------- model ---------------- */
let root, parts = {}, houseBox = new THREE.Box3();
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
  overview: { t: V(0.0, 2.0, 0.0), p: V(22, 16, 28) },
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
const walk = { on: false, yaw: 0, pitch: -0.05, feet: 0, eye: 1.6, keys: {}, colliders: [], floors: [], saved: null, joy: { x: 0, y: 0 }, drag: null };
const SPOTS = {
  gate:    { p: [3.7, 8.3], yaw: 0 },
  genkan:  { p: [3.65, 3.2], yaw: 0 },
  living:  { p: [0.7, 0.45], yaw: Math.PI * 0.78 },
  tatami:  { p: [-2.9, -2.4], yaw: Math.PI / 2 },
  kitchen: { p: [0.3, -0.75], yaw: 0 },
  f2:      { p: [3.6, -0.55], yaw: Math.PI * 0.85, f: 2 },
  garden:  { p: [-6.5, 6.4], yaw: -Math.PI * 0.8 },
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
    if (!ground) walk.colliders.push(o);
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
  for (const hgt of [0.5, 1.25]) {
    wRay.set(new THREE.Vector3(x, walk.feet + hgt, z), dir); wRay.far = len + 0.28;
    if (wRay.intersectObjects(walk.colliders, false).length) return true;
  }
  const g = groundAt(x + dx, z + dz, walk.feet + 0.5);   // too high a step = wall
  return g !== null && g - walk.feet > 0.42;
}
function placeAt(name) {
  const s = SPOTS[name];
  const y0 = s.f === 2 ? FL2 + 1.0 : 2.6, px = s.p[0] * PLAN_SCALE, pz = s.p[1] * PLAN_SCALE;
  camera.position.x = px; camera.position.z = pz;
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
  } else {
    controls.enabled = true;
    camera.fov = walk.saved.fov; camera.near = 0.1; camera.updateProjectionMatrix();
    camera.rotation.set(0, 0, 0);
    Object.assign(state, walk.saved.state); state.auto = false; controls.autoRotate = false;
    camera.position.copy(walk.saved.p); controls.target.copy(walk.saved.t); camera.lookAt(controls.target);
    applyVisibility(); syncUI();
  }
}
function updateWalk(dt) {
  const k = walk.keys, run = k.shift ? 2.0 : 1.0, sp = 1.9 * run * dt;
  let f = (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0) - walk.joy.y;
  let r = (k.d ? 1 : 0) - (k.a ? 1 : 0) + walk.joy.x;
  if (k.arrowleft) walk.yaw += 1.8 * dt;
  if (k.arrowright) walk.yaw -= 1.8 * dt;
  const n = Math.hypot(f, r); if (n > 1) { f /= n; r /= n; }
  const sy = Math.sin(walk.yaw), cy = Math.cos(walk.yaw);
  const dx = (-sy * f + cy * r) * sp, dz = (-cy * f - sy * r) * sp;
  const p = camera.position;
  if (!blocked(p.x, p.z, dx, 0)) p.x += dx;
  if (!blocked(p.x, p.z, 0, dz)) p.z += dz;
  const g = groundAt(p.x, p.z, walk.feet + 0.5);
  if (g !== null) walk.feet += (g - walk.feet) * Math.min(1, dt * (g < walk.feet ? 9 : 14));
  p.y = walk.feet + walk.eye;
  camera.rotation.order = 'YXZ';
  camera.rotation.set(walk.pitch, walk.yaw, 0);
}
$('#btnWalk').addEventListener('click', () => setWalk(true));
$('#btnWalkExit').addEventListener('click', () => setWalk(false));
document.querySelectorAll('[data-spot]').forEach((b) => b.addEventListener('click', () => placeAt(b.dataset.spot)));
addEventListener('keydown', (e) => {
  if (!walk.on) return;
  const key = e.key.toLowerCase(); walk.keys[key] = true; walk.keys.shift = e.shiftKey;
  if (key.startsWith('arrow') || key === ' ') e.preventDefault();
  if (key === 'escape') setWalk(false);
});
addEventListener('keyup', (e) => { walk.keys[e.key.toLowerCase()] = false; walk.keys.shift = e.shiftKey; });
addEventListener('blur', () => { walk.keys = {}; });
renderer.domElement.addEventListener('pointerdown', (e) => { if (walk.on) { walk.drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; renderer.domElement.setPointerCapture(e.pointerId); } });
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!walk.on || !walk.drag || walk.drag.id !== e.pointerId) return;
  walk.yaw -= (e.clientX - walk.drag.x) * 0.0042;
  walk.pitch = THREE.MathUtils.clamp(walk.pitch - (e.clientY - walk.drag.y) * 0.0035, -1.2, 1.1);
  walk.drag.x = e.clientX; walk.drag.y = e.clientY;
});
renderer.domElement.addEventListener('pointerup', () => { walk.drag = null; });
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
const PAN_MIN = V(-17, -0.5, -13), PAN_MAX = V(17, 11, 17);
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
