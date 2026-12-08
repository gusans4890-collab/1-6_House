// Procedural architectural model of the Nohara house.
// Units: meters. +x = east (right on the plan), +z = south (street / front), y = up.
// Plan origin ≈ centre of the 1F plan image. Group names are stable so a
// GLB exported from here and edited in Blender keeps working with the UI.
import * as THREE from 'three';
import { M } from './materials.js';
import { group, block, cyl, sphere, beam, mesh, wall, hipRoof, roofField, tree, bush, rr } from './builders.js';

// heights from the video's proportions: tall rooms (1F ceiling ≈ 2.8 m clear), 1F eave ≈ 0.38 × front width
export const FL1 = 0.45;   // 1F finished floor
export const W1 = 3.45;    // 1F wall top
export const FL2 = 3.8;    // 2F finished floor
export const W2 = 6.65;    // 2F wall top
export const PLAN_SCALE = 1.1;   // whole house + lot scaled up in plan (video reads larger)
const deg = THREE.MathUtils.degToRad;

/* ------------------------------------------------------------------ */
/*  Layout measured from the video (Shin_Chan_House_Interior_Fitouts) */
/*  - ground plane rectified from the foundation shot (ref/video/00)  */
/*  - 1 unit of the measured plan = 1.2 m (house width = 12 m)        */
/*  Plan:  west wing (안방) x[-5.9,-2.3] z[-4.3,-1.05]                 */
/*         kitchen x[-2.3,2.85] z[-4.3,-1.05]                          */
/*         living  x[-3.0,2.85] z[-1.05,3.0]                           */
/*         east column x[2.85,5.8]: wash/bath, toilet, hall, genkan   */
/*  2F x[-1.7,5.1] z[-3.4,2.0]                                         */
/* ------------------------------------------------------------------ */
export const ROOMS = [
  { floor: 1, ko: '안방', en: 'Tatami Room', p: [-4.1, -2.3] },
  { floor: 1, ko: '부엌 · 식당', en: 'Kitchen', p: [0.3, -1.3] },
  { floor: 1, ko: '거실', en: 'Living', p: [-0.9, 0.9] },
  { floor: 1, ko: '현관', en: 'Entrance', p: [3.7, 3.2], y: 0.3 },
  { floor: 1, ko: '복도', en: 'Hall', p: [2.6, 1.0] },
  { floor: 1, ko: '세면실', en: 'Wash', p: [4.0, -3.7] },
  { floor: 1, ko: '욕실', en: 'Bath', p: [5.0, -2.5] },
  { floor: 1, ko: '화장실', en: 'WC', p: [3.5, -2.0] },
  { floor: 1, ko: '차고', en: 'Carport', p: [7.7, 2.0], y: 0.05 },
  { floor: 1, ko: '마당', en: 'Garden', p: [-6.0, 2.5], y: 0.05 },
  { floor: 2, ko: '침실', en: 'Bedroom', p: [0.4, -1.4] },
  { floor: 2, ko: '공부방', en: 'Study', p: [1.2, 1.4] },
  { floor: 2, ko: '붙박이장', en: 'Closet', p: [4.0, -2.0] },
  { floor: 2, ko: '계단', en: 'Stairs', p: [5.2, 1.2] },
  { floor: 2, ko: '발코니', en: 'Balcony', p: [0.8, 3.1], y: 4.0 },
];

const HX0 = -5.9, HX1 = 5.8, HZ0 = -4.3, HZF = 3.6;          // house extents (spec: back row 4.0 m deep, living 3.9 m)
const WX = -2.3, LX = -3.0, EX = 2.85, ZS = -0.3;             // 안방|부엌 split, living west face, east column, south of back row
const LXE = 1.15;                                              // living east wall (spec: big window ≈ 55% of the living's south wall)
const SX0 = 4.75, SX1 = 5.65, STZ = -0.4, STB = 2.6;           // stairs along the east wall (spec 0:39), top edge z, bottom z
const F2 = { x0: -1.7, x1: 5.75, z0: -2.8, z1: 2.6 };          // 2F footprint (1 m behind the 1F front)
/* ------------------------------------------------------------------ */
/*  1F                                                                 */
/* ------------------------------------------------------------------ */
function buildFloor1(f) {
  const S = group('F1_Structure'), O = group('F1_Openings'), I = group('F1_Furniture');
  f.add(S, O, I);
  const GZ = 2.8;                                              // genkan (lower floor) starts here

  const paint = makePaint([
    { r: [HX0, WX, HZ0, ZS], m: M.pMint2 },                    // 안방
    { r: [WX, EX, HZ0, ZS], m: M.pPink },                      // 부엌 (cream)
    { r: [LX, LXE, ZS, HZF], m: M.pMint },                     // 거실
    { r: [LXE, EX, ZS, HZF], m: M.pBlue },                     // 복도 (거실 동쪽)
    { r: [EX, HX1, HZ0, -2.95], m: M.pLav },                   // 세면실 (long + narrow)
    { r: [4.15, HX1, -2.95, -1.2], m: M.pBathTile },           // 욕실
    { r: [EX, 4.15, -2.95, -1.2], m: M.pToilet },              // 화장실
    { r: [EX, HX1, -1.2, HZF], m: M.pBlue },                   // 복도 · 계단 · 현관
  ]);

  [[HX0, EX, HZ0, ZS], [EX, HX1, HZ0, GZ], [LX, EX, ZS, HZF]].forEach(([a, b, c, d]) => S.add(block(a, b, 0, FL1 - 0.04, c, d, M.foundation)));
  S.add(block(EX, HX1, 0, 0.21, GZ, HZF, M.foundation));
  const fl = (x0, x1, z0, z1, mat, y = FL1) => S.add(block(x0, x1, y - 0.04, y, z0, z1, mat, { cast: false }));
  fl(HX0, WX, HZ0, ZS, M.floorGreen); fl(WX, EX, HZ0, ZS, M.floorCrimson); fl(LX, LXE, ZS, HZF, M.floorGreen); fl(LXE, EX, ZS, HZF, M.floorBlue);
  fl(EX, HX1, HZ0, -2.95, M.tilePurple); fl(4.15, HX1, -2.95, -1.2, M.tilePinkFloor); fl(EX, 4.15, -2.95, -1.2, M.woodLight);
  fl(EX, HX1, -1.2, GZ, M.floorBlue); fl(EX, HX1, GZ, HZF, M.tileGray, 0.25);

  // exterior walls --------------------------------------------------------
  const Y0 = FL1 - 0.04;
  const ext = (a, b, out, ops = [], y0 = Y0) =>
    wall({ group: S, opGroup: O, a, b, y0, h: W1 - y0, t: 0.16, mat: M.wallSiding, out, openings: ops, ext: 0.08, paint });
  ext([HX0, HZ0], [HX1, HZ0], -1, [
    { off: 5.65, w: 1.2, sill: 1.3, h: 1.0, kind: 'window' },                          // 싱크대 위 창 (0:59)
    { off: 10.0, w: 0.9, sill: 1.6, h: 0.6, kind: 'window', frosted: true },           // 세면실
  ]);
  ext([HX1, HZ0], [HX1, HZF], 1, [
    { off: 1.85, w: 0.8, sill: 1.5, h: 0.6, kind: 'window', frosted: true },           // 욕실 창 (1:43)
    { off: 3.65, w: 0.5, sill: 1.5, h: 0.5, kind: 'window', frosted: true },           // 화장실 창
    { off: 5.4, w: 0.7, sill: 1.8, h: 0.6, kind: 'window' },                           // 계단 창
  ]);
  ext([HX1, HZF], [EX, HZF], 1, [
    { off: 0.6, w: 2.15, sill: 0.04, h: 2.95, kind: 'entry2', door: 1.1, transom: 0.45, sideRows: 8, frameMat: M.frameDark }, // 현관 (0:31–0:35)
  ], 0.21);
  ext([EX, HZF], [LX, HZF], 1, [{ off: 2.7, w: 2.2, sill: 0.1, h: 2.6, kind: 'slide', tbar: 2.15 }]);           // 거실 2짝 큰 창 + 채광창 (0:48)
  ext([LX, HZF], [LX, ZS], -1, [{ off: 1.05, w: 1.8, sill: 0.85, h: 1.0, kind: 'window' }]);                    // 거실 서쪽 가로 창 (0:53)
  ext([LX, ZS], [HX0, ZS], 1);                                                                                     // 안방 남쪽: 창 없는 벽 (개집 쪽)
  ext([HX0, ZS], [HX0, HZ0], -1, [{ off: 0.45, w: 2.3, sill: 0.15, h: 2.3, kind: 'slide', shutter: -1, shutterW: 0.45 }]); // 안방 서쪽 큰 유리문 (1:05)

  // interior partitions ----------------------------------------------------
  const inn = (a, b, ops = []) =>
    wall({ group: S, opGroup: O, a, b, y0: FL1, h: W1 - FL1, t: 0.1, mat: M.wallIn, openings: ops, paint });
  const cas = (off, w, h = 2.15, x = {}) => ({ off, w, sill: 0, h: Math.max(h, 2.15), kind: 'casing', ...x });
  inn([WX, HZ0], [WX, ZS], [cas(2.2, 0.95, 2.15, { leaf: -1.2, glass: true })]);           // 안방 | 부엌 : 주황 격자 유리문 (1:01)
  inn([LX, ZS], [WX, ZS]);                                                                 // 안방 | 거실
  inn([WX, ZS], [EX, ZS], [{ off: 1.25, w: 1.9, sill: 0, h: 2.15, kind: 'accordion' }]);   // 부엌 | 거실 : 분홍 접이문 (0:54)
  inn([EX, HZ0], [EX, -2.95], [cas(0.35, 0.75, 2.15, { leaf: -1.3 })]);                    // 부엌 → 세면실 주황 문 (1:37)
  inn([EX, -2.95], [EX, ZS], [cas(0.9, 0.8, 2.15, { leaf: 1.35, glass: true })]);        // 부엌 → 복도 주황 격자문 (1:24)
  inn([LXE, ZS], [LXE, HZF], [{ off: 0.2, w: 0.95, sill: 0, h: 2.15, kind: 'sliding', face: 1 }]); // 거실 → 복도 나무 미닫이 (0:45, 0:54)
  inn([EX, -2.95], [HX1, -2.95], [cas(1.65, 0.75, 2.1, { leaf: 1.2, glass: 'frosted', leafMat: M.frame })]); // 세면실 → 욕실 불투명 유리문 (1:42)
  inn([4.15, -2.95], [4.15, -1.2]);
  inn([EX, -1.2], [HX1, -1.2], [cas(0.3, 0.72, 2.15, { leaf: -1.35 })]);                   // 화장실 주황 문: 복도 끝 (1:27)

  // genkan step + stairs along the east wall, rising to the back (0:39–0:44)
  S.add(block(EX + 0.05, SX0 - 0.02, 0.25, FL1, GZ - 0.03, GZ + 0.03, M.woodDark));
  const steps = 16, rise = (FL2 - FL1) / steps, run = (STB - STZ) / (steps - 1);
  for (let i = 0; i < steps - 1; i++) {
    const zt = STB - (i + 1) * run;
    S.add(block(SX0, SX1, FL1, FL1 + (i + 1) * rise, zt, zt + run, M.stairBlue));
  }
  S.add(block(SX0 - 0.05, SX0, FL1 + 0.9, FL2, STZ, 0.6, M.wallIn));                      // wall under the upper flight
  for (const [z, y] of [[STB, FL1], [1.1, FL1 + 7.5 * rise], [STZ + 0.05, FL1 + 15 * rise]]) S.add(cyl(SX0 - 0.03, y, z, 0.025, 0.95, M.post, 8));
  S.add(beam([SX0 - 0.03, FL1 + 0.95, STB], [SX0 - 0.03, FL1 + 15 * rise + 0.95, STZ + 0.05], 0.05, 0.05, M.post));

  // ---------- 거실 (0:48–0:56) ----------
  shinkabe(I, LX, LXE, ZS, HZF, FL1, W1, [[-2.15, HZF - 0.06], [0.25, HZF - 0.06]]);
  table(I, -0.9, 1.6, 1.1, 0.8, 0.36, FL1);
  const tv = group('TV'); tv.position.set(LX + 0.55, FL1, HZF - 0.55); tv.rotation.y = Math.PI * 0.75;   // SW corner, angled to face the room
  tv.add(block(-0.45, 0.45, 0, 0.42, -0.2, 0.2, M.black), block(-0.38, 0.38, 0.42, 0.87, -0.04, 0.04, M.screen));
  I.add(tv);
  I.add(block(LXE - 0.5, LXE - 0.06, FL1, FL1 + 0.85, 1.3, 1.95, M.woodDark2));           // cabinet + blue vase, just inside the door
  I.add(cyl(LXE - 0.28, FL1 + 0.85, 1.62, 0.07, 0.32, M.potGreen, 10)); I.add(sphere(LXE - 0.28, FL1 + 1.35, 1.62, 0.2, M.leaf[1]));
  I.add(block(-1.75, -1.35, FL1 + 1.2, FL1 + 1.7, ZS + 0.05, ZS + 0.06, M.flowerArt, { cast: false }));   // flower picture left of the folding door
  I.add(cyl(LX + 0.12, FL1 + 0.85, 1.65, 0.07, 0.15, M.potGreen, 8)); I.add(sphere(LX + 0.12, FL1 + 1.08, 1.65, 0.1, M.leaf[2]));

  // ---------- 안방 (1:04–1:20) ----------
  shinkabe(I, HX0, WX, HZ0, ZS, FL1, W1, [[-4.8, HZ0 + 0.06]]);
  I.add(block(-5.84, -4.85, FL1, FL1 + 0.12, HZ0 + 0.08, HZ0 + 0.75, M.tokonoma));
  I.add(block(-5.5, -5.2, FL1 + 0.85, FL1 + 2.05, HZ0 + 0.08, HZ0 + 0.1, M.knobGreen), block(-5.45, -5.25, FL1 + 1.0, FL1 + 1.9, HZ0 + 0.1, HZ0 + 0.11, M.white));
  I.add(block(-5.75, -4.95, W1 - 0.55, W1 - 0.27, HZ0 + 0.08, HZ0 + 0.32, M.white));      // air conditioner
  I.add(block(-4.75, WX - 0.07, FL1, FL1 + 2.0, HZ0 + 0.08, HZ0 + 0.8, M.fusuma));         // oshiire
  I.add(block(-4.75, WX - 0.07, FL1 + 2.05, FL1 + 2.45, HZ0 + 0.08, HZ0 + 0.12, M.glassFrosted), block(-4.75, WX - 0.07, FL1 + 2.0, FL1 + 2.05, HZ0 + 0.08, HZ0 + 0.14, M.frameDark)); // ranma
  I.add(block(-3.2, -2.45, FL1, FL1 + 1.85, ZS - 0.6, ZS - 0.08, M.woodDark2));            // wardrobe (2 doors)
  I.add(block(-2.83, -2.82, FL1 + 0.1, FL1 + 1.75, ZS - 0.61, ZS - 0.6, M.woodDark));
  chest(I, -3.75, -3.2, ZS - 0.5, ZS - 0.08, FL1, 1.45, 'z-', M.woodDark2);
  chest(I, -4.2, -3.75, ZS - 0.42, ZS - 0.08, FL1, 1.25, 'z-', M.orange);
  for (let k = 0; k < 5; k++) for (const x of [-4.08, -3.87]) I.add(sphere(x, FL1 + 0.15 + k * 0.23, ZS - 0.43, 0.02, M.knobGreen, 1));
  I.add(block(-4.85, -4.3, FL1, FL1 + 0.45, ZS - 0.42, ZS - 0.08, M.white));               // small vanity
  I.add(block(-4.75, -4.4, FL1 + 0.45, FL1 + 0.95, ZS - 0.12, ZS - 0.09, M.mirror));
  I.add(block(-4.7, -4.45, FL1, FL1 + 0.28, ZS - 0.78, ZS - 0.55, M.white));

  // ---------- 부엌 (0:57–1:03, 1:21–1:25) ----------
  shinkabe(I, WX, EX, HZ0, ZS, FL1, W1);
  I.add(block(WX + 0.08, WX + 0.78, FL1, FL1 + 1.8, HZ0 + 0.1, HZ0 + 0.78, M.fridge));     // fridge (NW)
  for (const y of [0.55, 0.95, 1.3]) I.add(block(WX + 0.1, WX + 0.76, FL1 + y, FL1 + y + 0.02, HZ0 + 0.78, HZ0 + 0.8, M.steel));
  I.add(block(WX + 0.85, 2.3, FL1, FL1 + 0.82, HZ0 + 0.08, HZ0 + 0.68, M.kCab));
  I.add(block(WX + 0.83, 2.32, FL1 + 0.82, FL1 + 0.86, HZ0 + 0.06, HZ0 + 0.72, M.kTop));
  for (let x = WX + 1.0; x < 2.2; x += 0.48) I.add(block(x, x + 0.16, FL1 + 0.66, FL1 + 0.71, HZ0 + 0.68, HZ0 + 0.7, M.red));
  I.add(block(-0.05, 0.8, FL1 + 0.861, FL1 + 0.866, HZ0 + 0.18, HZ0 + 0.58, M.darkMetal));  // sink under the window
  I.add(cyl(0.35, FL1 + 0.86, HZ0 + 0.15, 0.02, 0.3, M.steel, 8));
  I.add(block(1.25, 2.15, FL1 + 0.861, FL1 + 0.88, HZ0 + 0.15, HZ0 + 0.62, M.black));
  for (const x of [1.47, 1.93]) I.add(cyl(x, FL1 + 0.88, HZ0 + 0.4, 0.09, 0.015, M.darkMetal, 16));
  I.add(block(1.2, 2.2, FL1 + 1.65, FL1 + 2.0, HZ0 + 0.08, HZ0 + 0.55, M.darkMetal));     // range hood
  I.add(block(WX + 0.85, -0.3, FL1 + 2.1, FL1 + 2.7, HZ0 + 0.08, HZ0 + 0.42, M.kCab));     // upper cabinets
  I.add(block(-0.4, 0.95, FL1, FL1 + 0.005, HZ0 + 0.72, HZ0 + 1.12, M.chairRed, { cast: false }));
  table(I, 0.3, -2.2, 1.2, 0.8, 0.72, FL1, M.wood, M.tableTop);
  chair(I, -0.05, -2.8, 1, FL1, M.chairRed); chair(I, 0.65, -2.8, 1, FL1, M.chairRed);
  chair(I, -0.05, -1.6, -1, FL1, M.chairRed); chair(I, 0.65, -1.6, -1, FL1, M.chairRed);
  I.add(block(EX - 0.5, EX - 0.06, FL1, FL1 + 0.85, -2.9, -2.08, M.wood));                // low cabinet (east wall, north of the door)
  I.add(block(EX - 0.45, EX - 0.1, FL1 + 0.85, FL1 + 1.1, -2.85, -2.45, M.appliance));    // microwave / toaster
  I.add(block(EX - 0.42, EX - 0.12, FL1 + 0.85, FL1 + 1.05, -2.38, -2.15, M.cabinet));
  I.add(block(EX - 0.62, EX - 0.06, FL1, FL1 + 1.95, ZS - 0.9, ZS - 0.08, M.wood));       // tall brown cupboard (SE corner)
  I.add(block(EX - 0.63, EX - 0.62, FL1 + 0.1, FL1 + 1.85, ZS - 0.52, ZS - 0.5, M.woodDark));

  // ---------- 세면실 · 욕실 · 화장실 (1:26–1:49) ----------
  I.add(block(HX1 - 0.6, HX1 - 0.08, FL1, FL1 + 0.82, HZ0 + 0.1, HZ0 + 0.85, M.tub));     // pink vanity at the far end
  I.add(block(HX1 - 0.62, HX1 - 0.06, FL1 + 0.82, FL1 + 0.88, HZ0 + 0.08, HZ0 + 0.87, M.white));
  I.add(block(HX1 - 0.1, HX1 - 0.08, FL1 + 1.1, FL1 + 1.8, HZ0 + 0.2, HZ0 + 0.75, M.mirror));
  I.add(block(HX1 - 0.68, HX1 - 0.1, FL1, FL1 + 0.85, -3.55, -3.0, M.washer));             // white washer
  I.add(block(3.5, 4.1, FL1 + 1.2, FL1 + 1.23, HZ0 + 0.08, HZ0 + 0.1, M.steel), block(3.6, 3.95, FL1 + 0.75, FL1 + 1.2, HZ0 + 0.1, HZ0 + 0.12, M.knobGreen)); // towel
  I.add(block(4.25, HX1 - 0.08, FL1, FL1 + 0.55, -2.15, -1.3, M.tub));                       // tub along the south wall, lid panels
  for (let k = 0; k < 4; k++) I.add(block(4.27 + k * 0.33, 4.58 + k * 0.33, FL1 + 0.55, FL1 + 0.6, -2.13, -1.32, M.yellow));
  I.add(cyl(HX1 - 0.1, FL1 + 0.9, -2.5, 0.02, 1.0, M.steel, 8));
  I.add(block(3.0, 4.05, FL1, FL1 + 0.12, -2.88, -2.3, M.tilePinkFloor));                  // toilet on a tile step, facing the door
  I.add(cyl(3.5, FL1 + 0.12, -2.55, 0.16, 0.3, M.white, 20));
  const bowl = cyl(3.5, FL1 + 0.42, -2.45, 0.2, 0.08, M.white, 24); bowl.scale.z = 1.35; I.add(bowl);
  I.add(block(3.25, 3.75, FL1 + 0.5, FL1 + 0.95, -2.88, -2.73, M.white));

  // ---------- 현관 (1:53–1:59) ----------
  I.add(block(4.85, HX1 - 0.07, 0.25, 1.05, GZ + 0.08, HZF - 0.08, M.woodLight));         // louvered shoe cabinet (east of the sidelight)
  for (let y = 0.33; y < 1.0; y += 0.06) I.add(block(4.84, 4.85, y, y + 0.02, GZ + 0.12, HZF - 0.12, M.woodDark));
  I.add(block(4.95, 5.15, 1.05, 1.11, GZ + 0.2, GZ + 0.4, M.phone));
  I.add(cyl(5.3, 1.05, HZF - 0.3, 0.08, 0.16, M.officeBlue, 10)); I.add(sphere(5.3, 1.33, HZF - 0.3, 0.15, M.leaf[3]));
  I.add(block(HX1 - 0.1, HX1 - 0.08, 1.35, 2.15, GZ + 0.15, GZ + 0.6, M.mirror));
}

/* ------------------------------------------------------------------ */
/*  2F                                                                 */
/* ------------------------------------------------------------------ */
function buildFloor2(f) {
  const S = group('F2_Structure'), O = group('F2_Openings'), I = group('F2_Furniture'), B = group('F2_Balcony');
  f.add(S, O, I, B);
  const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = F2;
  const BX = 2.6, PX = SX0 - 0.05, HZ = -0.0, CZ = -1.1;     // bedroom|closet x, study|stair x, hall south edge, closet|hall z

  const paint = makePaint([
    { r: [X0, BX, Z0, HZ], m: M.pPeri },                      // 침실
    { r: [BX, X1, Z0, CZ], m: M.pPeri },                      // 붙박이장
    { r: [BX, X1, CZ, HZ], m: M.pBlue },                      // 복도
    { r: [X0, PX, HZ, Z1], m: M.pPeri },                      // 공부방
    { r: [PX, X1, HZ, Z1], m: M.pBlue },                      // 계단
  ]);
  S.add(block(X0, SX0, FL2 - 0.3, FL2 - 0.03, Z0, Z1, M.slab));
  S.add(block(SX0, X1, FL2 - 0.3, FL2 - 0.03, Z0, STZ, M.slab));
  S.add(block(SX1, X1, FL2 - 0.3, FL2 - 0.03, STZ, Z1, M.slab));
  const fl = (x0, x1, z0, z1, mat) => S.add(block(x0, x1, FL2 - 0.03, FL2, z0, z1, mat, { cast: false }));
  fl(X0, BX, Z0, HZ, M.floorWoodLight); fl(BX, X1, Z0, CZ, M.floorWoodLight); fl(X0, PX, HZ, Z1, M.floorWoodLight);
  fl(BX, SX0, CZ, HZ, M.carpetBlue); fl(SX0, X1, CZ, STZ, M.carpetBlue); fl(SX1, X1, STZ, HZ, M.carpetBlue);

  const Y0 = FL2 - 0.32, d = FL2 - Y0;
  const ext = (a, b, out, ops = []) =>
    wall({ group: S, opGroup: O, a, b, y0: Y0, h: W2 - Y0, t: 0.16, mat: M.wall, out, paint, openings: ops.map(o => ({ ...o, sill: o.sill + d })), ext: 0.08 });
  ext([X1, Z1], [X0, Z1], 1, [
    { off: 0.45, w: 0.45, sill: 0.6, h: 1.6, kind: 'window', panes: 1 },                       // 계단 세로 창 (02)
    { off: 3.3, w: 2.9, sill: 0.15, h: 2.3, kind: 'slide', door: true, sides: 0.55, tbar: 1.95, shutter: -1, shutterW: 0.45 }, // 공부방 발코니 문 + 불투명 패널 + 채광창 (2:05)
  ]);
  ext([X1, Z1], [X1, Z0], 1, [{ off: 3.2, w: 0.6, sill: 1.0, h: 0.9, kind: 'window' }]);
  ext([X1, Z0], [X0, Z0], -1, [{ off: 4.6, w: 2.0, sill: 0.8, h: 1.2, kind: 'window', shutter: 1, shutterW: 0.55 }]); // 침실 북쪽 창 (2:21)
  ext([X0, Z0], [X0, Z1], -1, [
    { off: 0.45, w: 2.2, sill: 0.15, h: 2.3, kind: 'slide', door: true, sides: 0.4, tbar: 1.95 }, // 침실 → 작은 베란다 (2:17)
    { off: 3.55, w: 1.6, sill: 0.8, h: 1.2, kind: 'window' },                                    // 공부방 서쪽 창 (책상 위, 2:07)
  ]);

  const inn = (a, b, ops = []) =>
    wall({ group: S, opGroup: O, a, b, y0: FL2, h: W2 - FL2, t: 0.1, mat: M.wallIn, openings: ops, paint });
  const cas = (off, w, h = 2.05, x = {}) => ({ off, w, sill: 0, h: Math.max(h, 2.05), kind: 'casing', ...x });
  inn([X0, HZ], [PX, HZ], [cas(4.55, 0.75, 2.05, { leaf: -1.3 })]);                           // 공부방 문 (2:04)
  inn([BX, Z0], [BX, HZ], [{ off: 0.15, w: 1.55, sill: 0, h: 2.05, kind: 'none' }, cas(1.85, 0.8, 2.05, { leaf: 1.3 })]); // 침실 붙박이장 + 주황 문 (2:24)
  inn([BX, CZ], [X1, CZ]);
  inn([PX, HZ], [PX, Z1]);
  S.add(block(BX - 0.04, BX, FL2, FL2 + 2.05, Z0 + 0.15, Z0 + 0.95, M.fusuma), block(BX, BX + 0.04, FL2, FL2 + 2.05, Z0 + 0.9, Z0 + 1.7, M.fusuma));
  S.add(block(SX0 - 0.04, SX0, FL2, FL2 + 0.9, STZ + 0.02, HZ, M.post));                     // stairwell guard (hall side)

  // furniture
  shinkabe(I, X0, PX, HZ, Z1, FL2, W2);
  shinkabe(I, X0, BX, Z0, HZ, FL2, W2);
  I.add(block(X0 + 0.1, X0 + 0.7, FL2, FL2 + 0.72, 0.55, 2.05, M.woodDark2));              // desk under the west window (both-side drawers)
  for (const y of [0.2, 0.4, 0.6]) for (const z of [0.6, 1.6]) I.add(block(X0 + 0.7, X0 + 0.71, FL2 + y, FL2 + y + 0.01, z, z + 0.4, M.woodDark));
  officeChair(I, X0 + 1.05, 1.3, -1, FL2);
  I.add(cyl(X0 + 0.3, FL2 + 0.72, 1.8, 0.04, 0.12, M.potGreen, 8));
  I.add(block(X0 + 0.9, 2.3, FL2, FL2 + 2.1, HZ + 0.06, HZ + 0.6, M.woodDark2));           // tall built-in cabinet on the NORTH wall (2:11)
  for (let x = X0 + 1.25; x < 2.3; x += 0.35) I.add(block(x, x + 0.01, FL2 + 0.9, FL2 + 2.05, HZ + 0.6, HZ + 0.61, M.woodDark));
  I.add(block(X0 + 0.9, 2.3, FL2 + 0.88, FL2 + 0.9, HZ + 0.6, HZ + 0.62, M.woodDark));
  I.add(block(BX + 0.1, X1 - 0.1, FL2 + 0.9, FL2 + 0.93, Z0 + 0.1, CZ - 0.1, M.woodLight)); // closet shelf

  // front balcony (white parapet, railing in front of the glass door)
  const BY = FL2 + 0.2, b0 = X0 - 0.15, b1 = 3.3, PB = FL2 - 0.28;
  B.add(block(b0, b1, BY - 0.12, BY, Z1, Z1 + 1.0, M.foundation));
  B.add(block(b0 - 0.02, b1 + 0.02, PB, BY, Z1 + 0.9, Z1 + 1.0, M.wall));
  B.add(block(b0, -0.25, BY, BY + 1.0, Z1 + 0.9, Z1 + 1.0, M.wall));
  B.add(block(1.75, b1, BY, BY + 1.0, Z1 + 0.9, Z1 + 1.0, M.wall));
  B.add(block(b0, b0 + 0.1, PB, BY + 1.0, Z1, Z1 + 1.0, M.wall));
  B.add(block(b1 - 0.1, b1, PB, BY + 1.0, Z1, Z1 + 1.0, M.wall));
  B.add(block(-0.25, 1.75, BY, BY + 0.12, Z1 + 0.9, Z1 + 1.0, M.wall));
  B.add(block(b0 - 0.04, b1 + 0.04, BY + 0.98, BY + 1.05, Z1 + 0.88, Z1 + 1.02, M.frame));
  B.add(block(b0 - 0.04, b0 + 0.12, BY + 0.98, BY + 1.05, Z1, Z1 + 1.02, M.frame), block(b1 - 0.12, b1 + 0.04, BY + 0.98, BY + 1.05, Z1, Z1 + 1.02, M.frame));
  for (let x = -0.18; x < 1.72; x += 0.115) B.add(block(x, x + 0.03, BY + 0.12, BY + 0.98, Z1 + 0.93, Z1 + 0.97, M.frame));
  // small west balcony off the bedroom (back end of the west face)
  const WB = FL2 + 0.4, bx0 = X0 - 0.85, bx1 = X0 - 0.08, bz0 = -2.5, bz1 = -0.05;
  B.add(block(bx0, bx1, WB - 0.12, WB, bz0, bz1, M.foundation));
  B.add(block(bx0, bx0 + 0.1, WB, WB + 0.95, bz0, bz1, M.wall));
  B.add(block(bx0, bx1, WB, WB + 0.95, bz0, bz0 + 0.08, M.wall));
  B.add(block(bx0 - 0.02, bx1, WB + 0.88, WB + 0.93, bz1 - 0.02, bz1 + 0.02, M.frame));
  for (let x = bx0 + 0.12; x < bx1 - 0.02; x += 0.12) B.add(block(x, x + 0.03, WB, WB + 0.88, bz1 - 0.03, bz1, M.frame));
}

export function buildHouse() {
  const root = group('House');
  root.scale.set(PLAN_SCALE, 1, PLAN_SCALE);
  const site = group('Site'), f1 = group('Floor1'), f2 = group('Floor2'), r1 = group('Roof1'), r2 = group('Roof2');
  root.add(site, f1, f2, r1, r2);
  buildSite(site);
  buildFloor1(f1);
  buildFloor2(f2);
  buildRoofs(r1, r2);
  return root;
}

/* ------------------------------------------------------------------ */
/*  furniture helpers                                                  */
/* ------------------------------------------------------------------ */
function makePaint(list) {
  const xs = new Set(), zs = new Set();
  for (const { r } of list) { xs.add(r[0]); xs.add(r[1]); zs.add(r[2]); zs.add(r[3]); }
  const bx = [...xs], bz = [...zs];
  return {
    breaks: (horiz) => (horiz ? bx : bz),
    at(x, z) { for (const { r, m } of list) if (x > r[0] && x < r[1] && z > r[2] && z < r[3]) return m; return null; },
  };
}
function shinkabe(G, x0, x1, z0, z1, y0, y1, extra = []) {
  // Japanese-room look from the video: wooden corner/mid posts and a head rail (nageshi) on the wall faces
  const i = 0.06, p = 0.09, ry = y0 + 2.2;
  for (const [x, z] of [[x0 + i, z0 + i], [x1 - i, z0 + i], [x0 + i, z1 - i], [x1 - i, z1 - i], ...extra])
    G.add(block(x - p / 2, x + p / 2, y0, y1, z - p / 2, z + p / 2, M.post));
  G.add(block(x0 + i, x1 - i, ry, ry + 0.06, z0 + i - 0.02, z0 + i + 0.02, M.post), block(x0 + i, x1 - i, ry, ry + 0.06, z1 - i - 0.02, z1 - i + 0.02, M.post));
  G.add(block(x0 + i - 0.02, x0 + i + 0.02, ry, ry + 0.06, z0 + i, z1 - i, M.post), block(x1 - i - 0.02, x1 - i + 0.02, ry, ry + 0.06, z0 + i, z1 - i, M.post));
}
function table(G, cx, cz, w, d, h, y0, mat = M.wood, top = mat) {
  G.add(block(cx - w / 2, cx + w / 2, y0 + h - 0.04, y0 + h, cz - d / 2, cz + d / 2, top));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = cx + sx * (w / 2 - 0.07), z = cz + sz * (d / 2 - 0.07);
    G.add(block(x - 0.025, x + 0.025, y0, y0 + h - 0.04, z - 0.025, z + 0.025, mat));
  }
}
function chair(G, cx, cz, face, y0, pad = M.wood) {
  const s = 0.42;
  G.add(block(cx - s / 2, cx + s / 2, y0 + 0.42, y0 + 0.47, cz - s / 2, cz + s / 2, pad));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = cx + sx * (s / 2 - 0.03), z = cz + sz * (s / 2 - 0.03);
    G.add(block(x - 0.02, x + 0.02, y0, y0 + 0.42, z - 0.02, z + 0.02, M.wood));
  }
  const bz = cz - face * (s / 2 - 0.02);
  G.add(block(cx - s / 2, cx + s / 2, y0 + 0.47, y0 + 0.92, bz - 0.025, bz + 0.025, pad));
}
function officeChair(G, cx, cz, face, y0) {
  G.add(cyl(cx, y0, cz, 0.28, 0.03, M.darkMetal, 5));
  G.add(cyl(cx, y0 + 0.03, cz, 0.03, 0.4, M.darkMetal, 8));
  G.add(block(cx - 0.24, cx + 0.24, y0 + 0.43, y0 + 0.51, cz - 0.24, cz + 0.24, M.officeBlue));
  const bx = cx - face * 0.25;
  G.add(block(bx - 0.03, bx + 0.03, y0 + 0.55, y0 + 1.05, cz - 0.22, cz + 0.22, M.officeBlue));
}
function cushion(G, cx, cz, y0, mat = M.cushion) {
  G.add(block(cx - 0.27, cx + 0.27, y0, y0 + 0.07, cz - 0.27, cz + 0.27, mat));
}
function chest(G, x0, x1, z0, z1, y0, h, front, mat = M.wood) {
  // front: 'x+','x-','z+','z-'
  G.add(block(x0, x1, y0, y0 + h, z0, z1, mat));
  const n = Math.max(2, Math.round(h / 0.22));
  for (let i = 1; i < n; i++) {
    const y = y0 + (i * h) / n;
    if (front[0] === 'z') { const z = front[1] === '+' ? z1 : z0; G.add(block(x0 + 0.02, x1 - 0.02, y - 0.006, y + 0.006, z - 0.006, z + 0.006, M.woodDark)); }
    else { const x = front[1] === '+' ? x1 : x0; G.add(block(x - 0.006, x + 0.006, y - 0.006, y + 0.006, z0 + 0.02, z1 - 0.02, M.woodDark)); }
  }
}
function bookshelf(G, x0, x1, z0, z1, y0, h, levels) {
  const t = 0.025;
  G.add(block(x0, x0 + t, y0, y0 + h, z0, z1, M.wood), block(x1 - t, x1, y0, y0 + h, z0, z1, M.wood));
  G.add(block(x0, x1, y0 + h - t, y0 + h, z0, z1, M.wood));
  const back = Math.abs(z1 - z0) < Math.abs(x1 - x0);
  for (let i = 0; i < levels; i++) {
    const y = y0 + (i * h) / levels;
    G.add(block(x0, x1, y, y + t, z0, z1, M.wood));
    const hb = h / levels - 0.06;
    let p = (back ? x0 : z0) + t + 0.01;
    const end = (back ? x1 : z1) - t - 0.01;
    while (p < end - 0.05) {
      const bw = rr(0.025, 0.055), bh = rr(hb * 0.6, hb * 0.95);
      const m = M.books[Math.floor(rr(0, M.books.length))];
      if (back) G.add(block(p, p + bw, y + t, y + t + bh, z0 + 0.03, z1 - 0.03, m));
      else G.add(block(x0 + 0.03, x1 - 0.03, y + t, y + t + bh, p, p + bw, m));
      p += bw + 0.004;
      if (rr(0, 1) < 0.06) p += 0.12;
    }
  }
}
function futon(G, x0, x1, z0, z1, y0, quilt) {
  G.add(block(x0, x1, y0, y0 + 0.08, z0, z1, M.futon));
  G.add(block(x0 - 0.02, x1 + 0.02, y0 + 0.08, y0 + 0.15, z0 + (z1 - z0) * 0.25, z1 + 0.02, quilt));
  const px = (x0 + x1) / 2;
  const p = mesh(new THREE.CapsuleGeometry(0.1, 0.35, 4, 10), M.white);
  p.rotation.z = Math.PI / 2;
  p.position.set(px, y0 + 0.15, z0 + 0.2);
  G.add(p);
}

function gutters(G, rects, ye) {
  // red box gutter along every eave edge that is on the outside of the roof union
  const inOther = (x, z, self) => rects.some((r, i) => i !== self && x > r[0] && x < r[1] && z > r[2] && z < r[3]);
  const y0 = ye - 0.16, y1 = ye - 0.03, g = 0.1;
  rects.forEach((r, i) => {
    const [x0, x1, z0, z1] = r;
    const edges = [
      { a: x0, b: x1, fixed: z0, nz: -1, horiz: true }, { a: x0, b: x1, fixed: z1, nz: 1, horiz: true },
      { a: z0, b: z1, fixed: x0, nz: -1, horiz: false }, { a: z0, b: z1, fixed: x1, nz: 1, horiz: false },
    ];
    for (const e of edges) {
      const step = 0.1; let run = null;
      const flush = (end) => {
        if (run === null || end - run < 0.15) { run = null; return; }
        const c0 = e.fixed + (e.nz < 0 ? -g : 0), c1 = e.fixed + (e.nz > 0 ? g : 0);
        G.add(e.horiz ? block(run, end, y0, y1, c0, c1, M.gutter) : block(c0, c1, y0, y1, run, end, M.gutter));
        run = null;
      };
      for (let u = e.a; u < e.b - 1e-6; u += step) {
        const um = Math.min(u + step / 2, e.b);
        const out = e.horiz ? inOther(um, e.fixed + e.nz * 0.2, i) : inOther(e.fixed + e.nz * 0.2, um, i);
        if (!out) { if (run === null) run = u - (u === e.a ? g : 0); }
        else flush(u);
      }
      flush(e.b + g);
    }
  });
}
function downspout(G, gx, gz, wx, wz, ytop, ybot = 0) {
  G.add(beam([gx, ytop, gz], [wx, ytop - 0.35, wz], 0.07, 0.07, M.gutter));
  G.add(cyl(wx, ybot, wz, 0.04, ytop - 0.35 - ybot, M.gutter, 10));
  G.add(beam([wx, ybot + 0.15, wz], [wx + (gx - wx) * 0.15, ybot + 0.02, wz + (gz - wz) * 0.15], 0.07, 0.07, M.gutter));
}

function buildRoofs(r1, r2) {
  // 1F: one clean L-shaped roof (back row + front block) that wraps around the 2F (04 항공)
  const p1 = deg(17), ye1 = W1 - 0.6 * Math.tan(p1);
  const R1s = [[HX0 - 0.6, HX1 + 0.6, HZ0 - 0.6, ZS + 0.6], [LX - 0.6, HX1 + 0.6, ZS - 0.6, HZF + 0.6]];
  r1.add(roofField({ rects: R1s, ye: ye1, pitch: p1, clip: [F2.x0 + 0.05, F2.x1 - 0.05, F2.z0 + 0.05, F2.z1 - 0.05], holes: [[SX0 - 0.05, SX1 + 0.05, STZ - 0.05, STB + 0.05]], inner: [[HX0, EX, HZ0, ZS], [EX, HX1, HZ0, HZF], [LX, EX, ZS, HZF]] }));
  const G1 = group('Gutters1'); gutters(G1, R1s, ye1); r1.add(G1);
  downspout(G1, HX1 + 0.6, HZF + 0.6, HX1 + 0.1, HZF + 0.1, ye1 - 0.1);
  downspout(G1, LX - 0.6, HZF + 0.6, LX - 0.1, HZF + 0.1, ye1 - 0.1);
  downspout(G1, HX0 - 0.6, HZ0 - 0.6, HX0 - 0.1, HZ0 - 0.1, ye1 - 0.1);
  downspout(G1, HX1 + 0.6, HZ0 - 0.6, HX1 + 0.1, HZ0 - 0.1, ye1 - 0.1);

  const p2 = deg(27), ye2 = W2 - 0.7 * Math.tan(p2);
  const roof2 = hipRoof({ x0: F2.x0 - 0.7, x1: F2.x1 + 0.7, z0: F2.z0 - 0.7, z1: F2.z1 + 0.7, ye: ye2, pitch: p2, fascia: M.soffit });
  r2.add(roof2);
  const c2 = mesh(new THREE.PlaneGeometry(F2.x1 - F2.x0, F2.z1 - F2.z0), M.ceilingWood, { cast: false, name: 'Ceiling2F' });   // 2F wood plank ceiling
  c2.rotation.x = Math.PI / 2; c2.position.set((F2.x0 + F2.x1) / 2, ye2 - 0.02, (F2.z0 + F2.z1) / 2); r2.add(c2);
  const G2 = group('Gutters2'); gutters(G2, [[F2.x0 - 0.7, F2.x1 + 0.7, F2.z0 - 0.7, F2.z1 + 0.7]], ye2); r2.add(G2);
  downspout(G2, F2.x1 + 0.7, F2.z1 + 0.7, F2.x1 + 0.1, F2.z1 + 0.1, ye2 - 0.1, ye1 + 0.4);
  downspout(G2, F2.x0 - 0.7, F2.z1 + 0.7, F2.x0 - 0.1, F2.z1 + 0.1, ye2 - 0.1, ye1 + 0.48);

  const { R1, R2 } = roof2.userData.ridge;
  const ax = (R1[0] + R2[0]) / 2 - 0.1, ay = R1[1] + 0.05, az = R1[2];
  const A = group('Antenna');
  A.add(cyl(ax, ay - 0.1, az, 0.03, 1.7, M.darkMetal, 8));
  const by = ay + 1.55;
  A.add(beam([ax - 0.7, by, az], [ax + 0.7, by, az], 0.03, 0.03, M.darkMetal));
  for (let i = 0; i < 8; i++) { const x = ax - 0.65 + i * 0.18, l = 0.5 - i * 0.03; A.add(beam([x, by, az - l / 2], [x, by, az + l / 2], 0.015, 0.015, M.darkMetal)); }
  r2.add(A);
}

/* ------------------------------------------------------------------ */
/*  site — lot measured from the foundation shot (00):                 */
/*  ~2.8 m west of the wing, ~1.6 m behind, big front-left garden,     */
/*  driveway + long teal carport along the east                        */
/* ------------------------------------------------------------------ */
function buildSite(s) {
  const G = group('Site_Ground'), F = group('Site_Fence'), Gd = group('Site_Garden'), C = group('Site_Carport');
  s.add(G, F, Gd, C);
  const LX0 = -8.7, LX1 = 9.5, LZ0 = -5.9, FZ = 7.6;

  G.add(block(-14, 14, -0.7, -0.02, -9.5, FZ + 6.5, M.plinth, { cast: false }));
  G.add(block(LX0, LX1, -0.02, 0.0, LZ0, FZ, M.grass, { cast: false }));
  G.add(block(-14, 14, -0.02, 0.06, FZ, FZ + 1.1, M.concrete, { cast: false }));
  G.add(block(-14, 14, -0.02, 0.0, FZ + 1.1, FZ + 5.5, M.asphalt, { cast: false }));
  for (const z of [FZ + 1.35, FZ + 5.25]) G.add(block(-14, 14, 0.0, 0.004, z - 0.06, z + 0.06, M.roadLine, { cast: false }));
  G.add(block(HX1 + 0.05, LX1 - 0.15, 0.0, 0.02, LZ0 + 0.15, FZ, M.concrete, { cast: false }));   // driveway along the east
  G.add(block(2.9, 5.35, 0.0, 0.2, HZF, HZF + 0.6, M.tileGray));                                   // porch
  G.add(block(2.9, 5.35, 0.0, 0.1, HZF + 0.6, HZF + 0.85, M.tileGray));
  G.add(block(3.1, 4.3, 0.0, 0.025, HZF + 0.85, FZ, M.paving, { cast: false }));                  // path to the gate
  G.add(block(-2.2, 0.3, 0.0, 0.3, HZF + 0.02, HZF + 0.6, M.deck));                             // 거실 앞 툇마루
  for (let x = -2.15; x < 0.25; x += 0.15) G.add(block(x, x + 0.01, 0.3, 0.302, HZF + 0.02, HZF + 0.6, M.woodDark, { cast: false }));
  G.add(block(HX0 - 0.55, HX0 - 0.02, 0.0, 0.3, -3.6, -1.4, M.deck));                             // 안방 서쪽 툇마루
  [[-2.1, 4.5], [-3.0, 4.8], [-4.0, 4.85], [-5.0, 4.65], [-6.0, 4.3]].forEach(([x, z]) => {
    const st = cyl(x, 0, z, 0.24, 0.05, M.concrete, 10); st.scale.z = 0.8; G.add(st);
  });

  const bw = (x0, x1, z0, z1, h) => { F.add(block(x0, x1, 0, h, z0, z1, M.block)); F.add(block(x0 - 0.02, x1 + 0.02, h, h + 0.05, z0 - 0.02, z1 + 0.02, M.blockCap)); };
  bw(LX0, LX0 + 0.15, LZ0, FZ - 0.15, 1.8);
  bw(LX0, LX1 - 0.15, LZ0, LZ0 + 0.15, 1.8);
  F.add(block(LX1 - 0.15, LX1, 0, 1.6, LZ0, FZ, M.blockGray), block(LX1 - 0.17, LX1 + 0.02, 1.6, 1.65, LZ0, FZ, M.concrete));
  // front: low olive-yellow wall + piers + hedge (03)
  const GX0 = 2.45, GX1 = 3.1, GX2 = 4.5;                    // gate pier | opening | pier
  F.add(block(LX0, GX0, 0, 0.85, FZ - 0.15, FZ, M.block), block(LX0 - 0.02, GX0, 0.85, 0.9, FZ - 0.17, FZ + 0.02, M.blockCap));
  for (const x of [LX0, -6.4, -4.1, -1.8, 0.5]) { F.add(block(x, x + 0.42, 0, 1.45, FZ - 0.18, FZ + 0.02, M.block)); F.add(block(x - 0.02, x + 0.44, 1.45, 1.5, FZ - 0.2, FZ + 0.04, M.blockCap)); }
  F.add(block(LX0 + 0.15, GX0 - 0.1, 0.4, 1.38, FZ - 0.65, FZ - 0.18, M.hedge));
  F.add(block(GX0, GX1, 0, 1.4, FZ - 0.3, FZ + 0.05, M.maroon), block(GX0 - 0.02, GX1 + 0.02, 1.4, 1.46, FZ - 0.32, FZ + 0.07, M.maroon));
  F.add(block(GX0 + 0.2, GX0 + 0.5, 1.46, 1.85, FZ - 0.22, FZ, M.red), block(GX0 + 0.17, GX0 + 0.53, 1.85, 1.9, FZ - 0.25, FZ + 0.03, M.red)); // post box
  F.add(block(GX0 + 0.4, GX0 + 0.56, 0.6, 0.75, FZ + 0.05, FZ + 0.07, M.darkMetal));
  F.add(block(GX2, GX2 + 0.35, 0, 1.4, FZ - 0.25, FZ + 0.05, M.maroon), block(GX2 - 0.02, GX2 + 0.37, 1.4, 1.46, FZ - 0.27, FZ + 0.07, M.maroon));
  const LZ = FZ - 0.08, LH = 1.1, lx0 = GX2 + 0.4, lx1 = LX1 - 0.2;   // wooden lattice gate across the driveway
  F.add(block(lx0, lx1, LH - 0.04, LH, LZ - 0.03, LZ + 0.03, M.lattice), block(lx0, lx1, 0.06, 0.1, LZ - 0.03, LZ + 0.03, M.lattice));
  F.add(block(lx0, lx0 + 0.06, 0, LH, LZ - 0.04, LZ + 0.04, M.lattice), block(lx1 - 0.06, lx1, 0, LH, LZ - 0.04, LZ + 0.04, M.lattice));
  for (let x = lx0; x < lx1 - 0.3; x += 0.3) {
    F.add(beam([x, 0.1, LZ], [x + 0.4, LH - 0.04, LZ], 0.03, 0.02, M.lattice));
    F.add(beam([x + 0.4, 0.1, LZ + 0.02], [x, LH - 0.04, LZ + 0.02], 0.03, 0.02, M.lattice));
  }

  // garden: planter along the living room's side wall, doghouse by the wing, laundry poles (04)
  Gd.add(tree(-8.0, -5.2, 1.0, 0), tree(1.9, 6.8, 0.85, 1), tree(-8.0, 6.8, 0.7, 2));
  Gd.add(bush(-3.2, 0.95, 0.3), bush(-2.0, 6.8, 0.42), bush(0.4, 6.8, 0.36), bush(-8.0, 5.0, 0.45), bush(-6.0, -5.4, 0.5));
  Gd.add(block(LX - 0.55, LX - 0.05, 0, 0.22, 1.4, 3.4, M.deck));
  Gd.add(block(LX - 0.48, LX - 0.12, 0.22, 0.23, 1.47, 3.33, M.soil, { cast: false }));
  for (let z = 1.6; z < 3.25; z += 0.25) Gd.add(sphere(LX - 0.3 + rr(-0.08, 0.08), 0.3, z, 0.08, M.flowers[Math.floor(rr(0, 4))], 1));
  const LPX = -6.5;
  for (const z of [2.2, 4.4]) { Gd.add(cyl(LPX, 0, z, 0.035, 1.9, M.laundry, 8)); Gd.add(beam([LPX - 0.3, 1.85, z], [LPX + 0.3, 1.85, z], 0.04, 0.04, M.laundry)); }
  for (const x of [LPX - 0.2, LPX + 0.2]) Gd.add(beam([x, 1.84, 2.2], [x, 1.84, 4.4], 0.012, 0.012, M.steel));
  [[2.6, M.white], [3.1, M.quilt[0]], [3.6, M.quilt[1]]].forEach(([z, m]) => Gd.add(block(LPX - 0.21, LPX - 0.19, 1.3, 1.82, z, z + 0.4, m)));

  const dog = group('DogHouse'), dx = -3.75, dz = ZS + 0.6;
  dog.add(block(dx - 0.35, dx + 0.35, 0, 0.55, dz - 0.42, dz + 0.42, M.white));
  dog.add(block(dx - 0.13, dx + 0.13, 0.04, 0.38, dz + 0.42, dz + 0.425, M.black));
  const gable = new THREE.Shape(); gable.moveTo(-0.35, 0); gable.lineTo(0.35, 0); gable.lineTo(0, 0.3); gable.closePath();
  for (const z of [dz - 0.42, dz + 0.4]) { const gm = mesh(new THREE.ExtrudeGeometry(gable, { depth: 0.02, bevelEnabled: false }), M.white); gm.position.set(dx, 0.55, z); dog.add(gm); }
  for (const sd of [-1, 1]) { const rf = block(-0.25, 0.25, -0.02, 0.02, -0.5, 0.5, M.dogRoof); rf.position.set(dx + sd * 0.19, 0.71, dz); rf.rotation.z = -sd * Math.atan2(0.3, 0.35); dog.add(rf); }
  Gd.add(dog);

  const bike = group('Bicycle'), kx = 6.15, kz = 2.8;
  for (const z of [kz - 0.5, kz + 0.5]) { const wh = mesh(new THREE.TorusGeometry(0.32, 0.025, 8, 28), M.tire); wh.position.set(kx, 0.33, z); wh.rotation.y = Math.PI / 2; bike.add(wh); }
  bike.add(beam([kx, 0.33, kz - 0.5], [kx, 0.75, kz + 0.1], 0.04, 0.04, M.bikeRed), beam([kx, 0.33, kz + 0.5], [kx, 0.85, kz + 0.38], 0.04, 0.04, M.bikeRed));
  bike.add(beam([kx, 0.75, kz + 0.1], [kx, 0.85, kz + 0.38], 0.04, 0.04, M.bikeRed), beam([kx, 0.33, kz + 0.05], [kx, 0.75, kz + 0.1], 0.04, 0.04, M.bikeRed));
  bike.add(block(kx - 0.06, kx + 0.06, 0.8, 0.84, kz - 0.05, kz + 0.15, M.black), beam([kx - 0.25, 1.0, kz + 0.42], [kx + 0.25, 1.0, kz + 0.42], 0.03, 0.03, M.steel));
  C.add(bike);

  // long teal carport over the driveway (03·04)
  const cx0 = HX1 + 0.2, cx1 = LX1 - 0.3, cz0 = LZ0 + 0.6, cz1 = FZ - 0.4;
  const yAt = (t) => 2.6 * (1 - t) + 2.4 * t;
  for (let z = cz0 + 0.3; z <= cz1; z += 2.9) for (const x of [cx0 + 0.12, cx1 - 0.12]) C.add(block(x - 0.06, x + 0.06, 0, yAt(x > (cx0 + cx1) / 2 ? 1 : 0), z - 0.06, z + 0.06, M.carportFrame));
  C.add(block(cx1 - 0.2, cx1 - 0.04, yAt(1) - 0.12, yAt(1), cz0, cz1, M.carportFrame), block(cx0 + 0.04, cx0 + 0.2, yAt(0) - 0.12, yAt(0), cz0, cz1, M.carportFrame));
  const N = 20, pos = [], idx = [];
  for (let i = 0; i <= N; i++) { const t = i / N, x = cx0 + (cx1 - cx0) * t, y = yAt(t); pos.push(x, y, cz0, x, y, cz1); if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setIndex(idx); cg.computeVertexNormals();
  C.add(mesh(cg, M.carportRoof, { cast: false, name: 'CarportRoof' }));
  for (let z = cz0; z <= cz1 + 0.01; z += (cz1 - cz0) / 6) { const pts = []; for (let i = 0; i <= N; i++) { const t = i / N; pts.push(new THREE.Vector3(cx0 + (cx1 - cx0) * t, yAt(t) + 0.02, z)); } C.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.03, 6), M.carportFrame)); }
}
