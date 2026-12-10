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
export const PLAN_SCALE = 1.2;   // whole house + lot enlarged 1.2× (user request), proportions = reference; freestanding furniture keeps real size   // plan (walls, rooms, lot) enlarged uniformly — blueprint proportions kept; freestanding furniture keeps real size (fixed())
const deg = THREE.MathUtils.degToRad;

/* ------------------------------------------------------------------ */
/*  Plan traced from the blueprint (ref/floorplan.png), the same plan  */
/*  the SketchUp reference video models over. Scale: 35 px = 1 m       */
/*  (안방 = 8 jo ≈ 4.0 × 3.9 m).  x = (px - 300) / 35, z = (py - 430) / 35 */
/*  Interior finishes / furniture: Interior Fitouts video + SketchUp   */
/*  video (ref/video_spec.md).                                         */
/* ------------------------------------------------------------------ */
export const ROOMS = [
  { floor: 1, ko: '안방', en: 'Tatami Room', p: [-4.1, -1.9] },
  { floor: 1, ko: '부엌 · 식당', en: 'Kitchen', p: [0.3, -1.0] },
  { floor: 1, ko: '거실', en: 'Living', p: [-0.6, 1.3] },
  { floor: 1, ko: '현관', en: 'Entrance', p: [2.1, 2.9], y: 0.3 },
  { floor: 1, ko: '복도', en: 'Hall', p: [2.0, 1.0] },
  { floor: 1, ko: '세면실', en: 'Wash', p: [3.4, -2.2] },
  { floor: 1, ko: '욕실', en: 'Bath', p: [5.2, -1.4] },
  { floor: 1, ko: '화장실', en: 'WC', p: [4.6, -0.1] },
  { floor: 1, ko: '차고', en: 'Carport', p: [5.1, 2.9], y: 0.05 },
  { floor: 1, ko: '마당', en: 'Garden', p: [-6.0, 2.6], y: 0.05 },
  { floor: 2, ko: '침실', en: 'Bedroom', p: [-0.4, -1.6] },
  { floor: 2, ko: '공부방', en: 'Study', p: [-0.4, 1.4] },
  { floor: 2, ko: '붙박이장', en: 'Closet', p: [1.4, -2.2] },
  { floor: 2, ko: '계단', en: 'Stairs', p: [3.2, 1.2] },
  { floor: 2, ko: '발코니', en: 'Balcony', p: [0.0, 3.0], y: 4.0 },
];

// 1F key lines (m)
const AX0 = -6.1, AX1 = -2.1;            // 안방 x
const KX1 = 2.65;                        // kitchen east wall / wash west wall
const BX1 = 4.2, EX1 = 6.15;             // wash|bath, bath east
const TX1 = 4.75;                        // toilet east wall — room ~1.25 m deep as in the video (새 영상 3:30)
const HX0 = 1.49, HX1 = 3.71;            // hall west (= living east) / hall east (toilet west)
const LX = -2.86, LZ0 = 0.11, LZ1 = 3.71;
const CBX0 = 0.45, KS = LZ0 - 0.46;          // 찬장 recessed in a niche: kitchen south wall runs flush with the cupboard front// living west, north, south (front)
const NZ = -3.8, WZ = -3.15, SZ = -0.55; // north (안방/부엌), north (wash/bath), wash|hall line
const TZ1 = 0.34;                        // toilet south
const GZ = 2.32, GZF = LZ1;   // = STB + 0.08   // 마루 step lines up with the stair-end wall (사용자 요청)             // 현관 widened by the shoe-cabinet depth: front wall flush with the living front (사용자 요청)
const GZF0 = 3.24;             // 마루 step (hall → 현관 tile), front wall with the door
// stairs (도면): x 2.71..3.71, bottom winder z 1.24..2.24 entered from the hall (west), straight run north to z 0.38,
// top winder z -0.62..0.38 turning west onto the 2F hall
const SX0 = 2.71, SX1 = 3.63, STZ = 0.38, SBZ = 1.24, STB = 2.24, SVZ0 = -0.62;
// 2F (blueprint 2F drawing; its stair lines up with the 1F stair)
const F2 = { x0: -1.63, x1: 1.83, z0: -3.0, z1: 2.57, wx1: 3.8, wz0: -0.78 };   // main block + stair wing to the east
const CH = 2.7;    // room ceiling height: wall band above the door-head rail as in the 집들이 영상
const F2C = [F2.x0, F2.x1, F2.z0, F2.z1], F2W = [F2.x1, F2.wx1, F2.wz0, F2.z1];

/* ------------------------------------------------------------------ */
/*  1F                                                                 */
/* ------------------------------------------------------------------ */
function buildFloor1(f) {
  const S = group('F1_Structure'), O = group('F1_Openings'), I = group('F1_Furniture');
  f.add(S, O, I);

  const paint = makePaint([
    { r: [AX0, AX1, NZ, LZ0], m: M.pMint2 },                    // 안방
    { r: [AX1, KX1, NZ, SZ], m: M.pPink }, { r: [AX1, HX0, SZ, LZ0], m: M.pPink },   // 부엌 (L) + 찬장 niche
    { r: [LX, HX0, LZ0, LZ1], m: M.pMint },                     // 거실
    { r: [KX1, BX1, WZ, SZ], m: M.pLav },                       // 세면실
    { r: [BX1, EX1, WZ, SZ], m: M.pBathTile },                  // 욕실
    { r: [HX1, TX1, SZ, TZ1], m: M.pLav },                 // 화장실: 분홍 타일 (새 영상 3:30)
    { r: [HX0, HX1, SZ, GZF], m: M.pBlue },                     // 복도 · 현관
  ]);

  // foundation + floors
  [[AX0, KX1, NZ, LZ0], [KX1, EX1, WZ, SZ], [HX0, TX1, SZ, TZ1], [LX, HX0, LZ0, LZ1], [HX0, HX1, TZ1, GZ]]
    .forEach(([a, b, c, d]) => S.add(block(a, b, 0, FL1 - 0.04, c, d, M.foundation)));
  S.add(block(HX0, HX1, 0, 0.21, GZ, GZF, M.foundation));
  const fl = (x0, x1, z0, z1, mat, y = FL1) => S.add(block(x0, x1, y - 0.04, y, z0, z1, mat, { cast: false }));
  fl(AX0, AX1, NZ, LZ0, M.floorLiving);                                                // 안방 green floor (새 영상 2:09)
  fl(AX1, KX1, NZ, SZ, M.floorCrimson); fl(AX1, HX0, SZ, LZ0, M.floorCrimson);
  fl(LX, HX0, LZ0, LZ1, M.floorLiving);
  fl(KX1, BX1, WZ, SZ, M.floorBlue); fl(BX1, EX1, WZ, SZ, M.tilePinkFloor);
  fl(HX1, TX1, SZ, TZ1, M.toiletNavy);
  fl(HX0, HX1, SZ, GZ, M.floorBlue);
  fl(HX0, HX1, GZ, GZF, M.tileGray, 0.25);
  S.add(block(HX0 - 0.05, HX0 + 0.05, 0.2, FL1 + 0.02, GZ, GZF - 0.08, M.pBlue), block(HX1 - 0.08, HX1 + 0.08, 0.2, FL1 + 0.02, GZ, GZF, M.pBlue));   // 현관 side walls run down to the tile (no gap under the walls)                                          // 현관 tile (lower)

  // exterior walls (traced outline) ---------------------------------------
  const Y0 = FL1 - 0.04;
  const ext = (a, b, out, ops = [], y0 = Y0) =>
    wall({ group: S, opGroup: O, a, b, y0, h: W1 - y0, t: 0.16, mat: M.wallSiding, out, openings: ops, ext: 0.08, paint });
  ext([AX0, NZ], [KX1, NZ], -1, [
    { off: 5.4, w: 1.65, sill: 1.05, h: 0.68, kind: 'window', panes: 2, frameMat: M.frame },   // 싱크대 위 가로로 긴 창 (새 영상 1:42)
  ]);
  ext([KX1, NZ], [KX1, WZ], 1);
  ext([KX1, WZ], [EX1, WZ], -1);
  ext([EX1, WZ], [EX1, SZ], 1, [{ off: 0.35, w: 0.9, sill: 1.35, h: 0.6, kind: 'window' }]);   // 욕실 창: east wall above the tub end (집들이 영상 3:03)
  ext([EX1, SZ], [TX1, SZ], 1);
  ext([TX1, SZ], [TX1, TZ1], 1, [{ off: 0.1, w: 0.69, sill: 1.62, h: 0.46, kind: 'window', panes: 1, frosted: true }]);   // 화장실 창: 변기 위 넓은 창 (새 영상 3:33)
  ext([TX1, TZ1], [HX1, TZ1], 1);
  ext([HX1, TZ1], [HX1, GZF], 1, [{ off: 0.9, w: 0.7, sill: 1.8, h: 0.6, kind: 'window' }]);               // 계단 창
  ext([HX1, GZF], [HX0, GZF], 1, [
    { off: 0.6, w: 1.6, sill: 0.04, h: 2.55, kind: 'entry2', door: 1.0, transom: 0.4, sideRows: 8, frameMat: M.entryWood },   // 현관 (나무문 + 격자 유리 + 채광창)
  ], 0.21);
  ext([HX0, LZ1], [LX, LZ1], 1, [{ off: 1.33, w: 1.7, sill: 0.1, h: 2.05, kind: 'slide', tbar: 1.65, shutter: -1, shutterW: 0.55 }]); // 거실 큰 창 + 루버 (도면 남쪽 창 / SketchUp 9:00)
  ext([LX, LZ1], [LX, LZ0], -1, [{ off: 0.9, w: 1.7, sill: 0.85, h: 1.05, kind: 'window', bay: 0.12, liningMat: M.livingTrim }]);   // 거실 서쪽 창: 흰 테두리 (새 영상 2:36)       // 거실 서쪽 돌출창 + 화단 (SketchUp 10:30)
  ext([LX, LZ0], [AX0, LZ0], 1);                                                                                  // 안방 남쪽 (개집 쪽, 창 없음)
  ext([AX0, LZ0], [AX0, NZ], -1, [{ off: 0.85, w: 1.7, sill: 0.08, h: 2.07, kind: 'slide', panes: 2, tbar: 1.65, shutter: -1, shutterW: 0.45 }]);   // 2짝 유리 미닫이 + 채광창 2칸 (새 영상 2:12)  // 안방 서쪽 큰 유리문 (도면 서쪽 창)

  // interior partitions ----------------------------------------------------
  const inn = (a, b, ops = []) =>
    wall({ group: S, opGroup: O, a, b, y0: FL1, h: W1 - FL1, t: 0.1, mat: M.wallIn, openings: ops, paint });
  const cas = (off, w, h = 2.15, x = {}) => ({ off, w, sill: 0, h: Math.max(h, 2.15), kind: 'casing', ...x });
  inn([AX1, NZ], [AX1, LZ0], [{ off: 0.72, w: 1.85, sill: 0, h: 2.13, kind: 'shoji' }]);   // bigger, up to the head rail (사용자 요청)     // 안방 | 부엌 : 갈색 격자 유리 미닫이 2짝 (새 영상 1:54 / 2:27)
  inn([LX, LZ0], [AX1, LZ0]);                                                              // 거실 | 안방 (빠져 있던 벽)
  // 부엌 | 거실: one wall on the living boundary, 1 m doorway, accordion hung on the living side, folded to the west (집들이 영상 0:57)
  inn([AX1, LZ0], [HX0, LZ0], [{ off: 0.85, w: 1.0, sill: 0, h: 2.15, kind: 'accordion', mat: M.accordion, open: true, face: 1, foldLeft: true }]);
  inn([HX0, SZ], [HX0, LZ0]);                                                              // 부엌 | 복도
  inn([HX0, SZ], [KX1, SZ], [cas(0.12, 0.85, 2.15, { leaf: -1.35, glass: 'frosted', hingeRight: true })]);   // 부엌 ↔ 복도 유리문: 복도에서 보면 손잡이 왼쪽, 경첩 오른쪽, 부엌 안쪽으로 열림 (사용자 지정)
  inn([HX0, LZ0], [HX0, GZF], [{ off: 0.4, w: 0.85, sill: 0, h: 2.0, kind: 'fusuma', single: true }]);   // 거실 ↔ 복도: 남색 테두리 미닫이 1짝 (집들이 영상 0:27)           // 거실 | 복도 : 후스마 2짝 (닫힘, 새 영상 0:51) // 거실 → 복도 나무 미닫이
  inn([KX1, WZ], [KX1, SZ]);                                                               // 부엌 | 세면실 (도면: 문 없음)
  inn([KX1, SZ], [HX1, SZ], [cas(0.12, 0.85, 2.05)]);                                         // 세면실 입구: 주황 문틀 (집들이 영상 2:45)
  inn([HX1, SZ], [TX1, SZ]);                                                               // 화장실 north (세면실 opens straight onto the hall, 도면)
  inn([BX1, WZ], [BX1, SZ], [cas(1.75, 0.8, 2.1, { leaf: -1.2, glass: 'frosted', leafMat: M.bathDoorPink, hingeRight: true, oneRail: true })]);  // 세면실 → 욕실 불투명 유리문
  inn([BX1, SZ], [EX1, SZ]);
  inn([HX1, SZ], [HX1, TZ1], [cas(0.08, 0.72, 2.15, { leaf: 1.35, hingeRight: true })]);   // 복도에서 보면 손잡이 왼쪽, 경첩 오른쪽, 복도 쪽으로 당겨 열림 (사용자 지정)   // 화장실 문: 복도 쪽으로 열림 (새 영상 3:33)                    // 화장실 주황 문 (복도 끝)

  // flat wood-plank ceilings at room height (stair opening left open)
  for (const [a, b, c, e] of [[AX0, AX1, NZ, LZ0], [AX1, KX1, NZ, SZ], [AX1, HX0, SZ, LZ0], [LX, HX0, LZ0, LZ1], [KX1, BX1, WZ, SZ], [BX1, EX1, WZ, SZ],
    [HX1, TX1, SZ, TZ1], [HX0, SX0, SZ, GZF], [SX0, HX1, STB, GZF]]) S.add(block(a, b, FL1 + CH, FL1 + CH + 0.03, c, e, (a === AX1 || a === CBX0) && e <= LZ0 && c >= NZ && b <= KX1 && !(a === AX1 && b === CBX0) ? M.ceilKitchen : ((a === LX && c === LZ0) || (a === AX0 && b === AX1)) ? M.ceilLiving : (a === HX0 || a === SX0) ? M.ceilHall : (a === KX1 && b === BX1) || (a === HX1 && b === TX1) ? M.pLav : (a === BX1 && b === EX1) ? M.bathCeil : M.ceilingWood, { cast: false, receive: false, name: 'Ceiling1' }));
  // genkan step + stairs (east side of the hall, rising to the back)
  S.add(block(HX0 + 0.05, HX1 - 0.05, 0.25, FL1, GZ - 0.03, GZ + 0.03, M.woodDark));       // 마루 step edge
  const NR = 13, rise = (FL2 - FL1) / NR, sw = SX1 - SX0, run = (SBZ - STZ) / 5;
  const stp = (m) => { m.userData.step = true; S.add(m); };
  const tread = (pts, k, solid) => stp(prism(pts, solid ? FL1 - 0.02 : FL1 + 9 * rise - 0.23, FL1 + k * rise, M.stairBlue));   // top winder: solid down to the soffit (closed risers, no see-through gaps)
  // bottom winder: fan around the NW corner, entered from the hall side
  const P0 = [SX0, SBZ], zm = (SBZ + STB) / 2;
  tread([P0, [SX0, STB], [SX0 + sw * 0.5, STB]], 1, true);
  tread([P0, [SX0 + sw * 0.5, STB], [SX1, STB], [SX1, zm]], 2, true);
  tread([P0, [SX1, zm], [SX1, SBZ]], 3, true);
  for (let i = 0; i < 5; i++) stp(block(SX0, SX1, FL1 - 0.02, FL1 + (4 + i) * rise, SBZ - (i + 1) * run, SBZ - i * run, M.stairBlue));
  // top winder: fan around the SW corner, turning west (open underneath: the WC door is below)
  const P1 = [SX0, STZ], zn = (STZ + SVZ0) / 2;
  tread([P1, [SX1, STZ], [SX1, zn]], 9); tread([P1, [SX1, zn], [SX1, SVZ0]], 10);
  tread([P1, [SX1, SVZ0], [SX0 + sw * 0.5, SVZ0]], 11); tread([P1, [SX0 + sw * 0.5, SVZ0], [SX0, SVZ0]], 12);
  // enclosed stairwell (새 영상 0:48 / 3:45): side wall up to the ceiling, header over the winder entry,
  // and lining panels from the 1F ceiling up to the 2F floor all round the opening, soffit under the top winder
  const SW = M.pBlue, yC = FL1 + CH, ySoff = FL1 + 9 * rise - 0.2;
  // hall side of the straight run: knee wall following the stair line, yellow cap, open above (집들이 영상 0:21 / 3:42)
  { const NS = 24, yA = FL1 + 4 * rise + 0.12, yB = FL1 + 9 * rise + 0.12;   // knee wall follows the stair line in fine slices (no see-through gaps under the cap)
    for (let i = 0; i < NS; i++) { const za = SBZ - (i + 1) * (SBZ - STZ) / NS, zb = SBZ - i * (SBZ - STZ) / NS, yt = yA + (yB - yA) * (i + 1) / NS; S.add(block(SX0 - 0.05, SX0, FL1, yt, za, zb, SW)); } }
  S.add(beam([SX0 - 0.025, FL1 + 4 * rise + 0.12, SBZ], [SX0 - 0.025, FL1 + 9 * rise + 0.12, STZ], 0.09, 0.08, M.livingTrim));
  S.add(block(SX0 - 0.07, SX0 + 0.02, FL1, FL1 + 4 * rise + 0.16, SBZ - 0.05, SBZ + 0.03, M.livingTrim));   // yellow newel edge at the foot
  S.add(block(SX0 - 0.05, SX0 + 0.006, yC, FL2 - 0.02, STZ, STB, SW));                                // lining: west, above the ceiling
  S.add(block(SX0 - 0.05, SX0, ySoff - 0.03, FL2 - 0.3, SVZ0, STZ, SW));                      // lining under the 2F arrival edge
  S.add(block(SX0, SX1 + 0.08, yC, FL2 - 0.02, STB - 0.006, STB + 0.05, SW));                         // lining: south
  S.add(block(SX0, SX1 + 0.08, yC, FL2 - 0.02, SVZ0 - 0.05, SVZ0 + 0.006, SW));                       // lining: north
  S.add(block(SX1 - 0.012, SX1 + 0.08, W1 - 0.05, FL2, SVZ0 + 0.01, STB - 0.01, SW));          // lining: east (1F wall top → 2F), proud of the wall face
  S.add(block(SX0, SX1, ySoff - 0.03, ySoff, SVZ0, STZ, SW));                                 // soffit under the top winder
  S.add(beam([SX1 - 0.04, FL1 + 3 * rise + 0.85, SBZ], [SX1 - 0.04, FL1 + 8 * rise + 0.85, STZ], 0.04, 0.04, M.post));   // handrail on the east wall

  // ---------- 거실 ----------
  mould(I, [[LX, LZ0], [HX0, LZ0], [HX0, LZ1], [LX, LZ1]], FL1, FL1 + CH, [[-2.0, LZ1 - 0.06], [0.6, LZ1 - 0.06]], M.livingTrim);   // yellow posts / rails (사용자 참고 컷)
  table(I, -0.65, 1.9, 1.3, 0.9, 0.36, FL1, M.cupWood);                                 // dark low table (도면 거실 탁자 / 새 영상 0:57)
  const tv = group('TV'); tv.position.set(LX + 0.5, FL1, LZ1 - 0.5); tv.rotation.y = Math.PI * 0.75;   // TV angled in the SW corner (도면 대각선 / 0:50)
  tv.add(block(-0.38, 0.38, 0, 0.03, -0.2, 0.2, M.tvStand), block(-0.38, 0.38, 0.42, 0.45, -0.2, 0.2, M.tvStand), block(-0.37, 0.37, 0.03, 0.42, -0.19, 0.19, M.glass));   // flat TV on a dark-blue glass stand (사용자 참고 컷)
  for (const x of [-0.37, 0.37]) tv.add(block(x - 0.012, x + 0.012, 0.03, 0.42, -0.2, 0.2, M.tvStand));
  tv.add(block(-0.06, 0.06, 0.45, 0.48, -0.08, 0.04, M.black), block(-0.02, 0.02, 0.48, 0.55, -0.03, 0.0, M.black), block(-0.38, 0.38, 0.55, 0.98, -0.04, 0.0, M.black), block(-0.35, 0.35, 0.58, 0.95, 0.0, 0.003, M.screen));
  { const on = block(-0.35, 0.35, 0.58, 0.95, 0.003, 0.006, M.tvOn); on.visible = false; tv.add(on); tv.userData.door = { kind: 'vis', isOpen: false, target: on }; }   // click: TV on / off
  fixed(I).add(tv);   // CRT TV on a black glass stand
  // glass-front sideboard on the east wall with books, plant and photo frame (도면 / 새 영상 1:27)
  { const x0 = HX0 - 0.45, z0 = 1.85, z1 = 3.4, y1 = FL1 + 0.8;
    I.add(block(x0, HX0 - 0.06, FL1, y1, z0, z1, M.cupWood));
    for (let k = 0; k < 3; k++) { const za = z0 + 0.04 + k * (z1 - z0 - 0.08) / 3; door2(I, 'x-', za, za + (z1 - z0 - 0.08) / 3 - 0.01, FL1 + 0.08, y1 - 0.06, x0, k === 2, M.glass, M.red, null); }   // glass doors, click to open
    for (let z = z0 + 0.12; z < z1 - 0.2; z += 0.09) I.add(block(x0 + 0.05, x0 + 0.3, FL1 + 0.1, FL1 + 0.1 + rr(0.24, 0.3), z, z + 0.06, [M.white, M.cream, M.officeBlue][Math.floor(rr(0, 3))]));
    I.add(cyl(HX0 - 0.25, y1, 3.15, 0.08, 0.14, M.white, 6)); I.add(sphere(HX0 - 0.25, y1 + 0.3, 3.15, 0.17, M.leaf[1]));
    I.add(block(HX0 - 0.4, HX0 - 0.1, y1, y1 + 0.14, 2.7, 2.95, M.white)); }
  I.add(cyl(LX + 0.14, FL1 + 0.85, 2.0, 0.07, 0.14, M.white, 10), sphere(LX + 0.14, FL1 + 1.17, 2.0, 0.17, M.leaf[1]));
  { const T = fixed(I), x = LX + 0.45, z = LZ0 + 0.55, a = 0.2, b = 0.15, h = 0.3;   // yellow toy box (open top) with cyan triangles
    T.add(block(x - a, x + a, FL1, FL1 + 0.02, z - b, z + b, M.toyYellow));
    T.add(block(x - a, x + a, FL1, FL1 + h, z - b, z - b + 0.01, M.toyYellow), block(x - a, x + a, FL1, FL1 + h, z + b - 0.01, z + b, M.toyYellow), block(x - a, x - a + 0.01, FL1, FL1 + h, z - b, z + b, M.toyYellow), block(x + a - 0.01, x + a, FL1, FL1 + h, z - b, z + b, M.toyYellow));
    for (const [dx, dy] of [[-0.12, 0.2], [0.1, 0.07], [0.13, 0.24]]) T.add(block(x + dx - 0.04, x + dx + 0.04, FL1 + dy - 0.04, FL1 + dy + 0.04, z + b, z + b + 0.004, M.toyCyan)); }
  { const px = HX0 - 0.06, py = FL1 + 1.45, pz = 2.6;                                         // framed fish picture above the sideboard
    I.add(block(px - 0.03, px, py - 0.32, py + 0.32, pz - 0.26, pz + 0.26, M.cupWood), block(px - 0.035, px - 0.03, py - 0.28, py + 0.28, pz - 0.22, pz + 0.22, M.officeBlue));
    for (const dy of [0.12, -0.12]) { const f = sphere(px - 0.04, py + dy, pz, 0.12, M.toyYellow); f.scale.set(0.05, 0.4, 1); I.add(f); } }
  { const cx = HX0 - 0.06, cy = FL1 + 2.31, cz = 0.95;                                        // red square clock above the hall door
    I.add(block(cx - 0.03, cx, cy - 0.12, cy + 0.12, cz - 0.16, cz + 0.16, M.red), block(cx - 0.035, cx - 0.03, cy - 0.1, cy + 0.1, cz - 0.13, cz + 0.13, M.white));
    I.add(block(cx - 0.04, cx - 0.035, cy - 0.004, cy + 0.07, cz - 0.004, cz + 0.004, M.black), block(cx - 0.04, cx - 0.035, cy - 0.004, cy + 0.004, cz - 0.09, cz, M.black)); }

  // ---------- 안방 ----------
  mould(I, [[AX0, NZ], [AX1, NZ], [AX1, LZ0], [AX0, LZ0]], FL1, FL1 + CH, [[-4.25, NZ + 0.06]], M.livingTrim);   // yellow posts / rails (사용자 참고 컷 안방)
  I.add(block(AX0 + 0.06, -4.32, FL1, FL1 + 0.14, NZ + 0.08, NZ + 0.82, M.tokonoma));        // tokonoma (NW)
  I.add(block(AX0 + 0.06, -4.32, FL1 + 2.19, FL1 + CH, NZ + 0.7, NZ + 0.82, M.pMint2), block(AX0 + 0.06, -4.32, FL1 + 2.13, FL1 + 2.19, NZ + 0.7, NZ + 0.84, M.livingTrim));   // same height as the closet head rail   // tokonoma head (집들이 영상 2:03)
  // 이불장: open interior behind the sliding fusuma (shelf + folded futons)
  I.add(block(-4.2, AX1 - 0.07, FL1 + 0.82, FL1 + 0.86, NZ + 0.08, NZ + 0.76, M.woodLight));
  for (let k = 0; k < 4; k++) I.add(block(-3.7, -2.6, FL1 + 0.86 + k * 0.13, FL1 + 0.98 + k * 0.13, NZ + 0.15, NZ + 0.7, M.quilt[k % M.quilt.length]));
  fusumaFace(I, 'z', NZ + 0.76, 1, -4.2, AX1 - 0.07, FL1, FL1 + 2.13, 2, M.fusumaTeal, true, M.fusumaMint);   // 집들이 영상 1:54: floor → rail, mint paper                           // 벽장 후스마 2짝 (흰 바탕 + 청록 띠 + 둥근 손잡이)
  I.add(block(-4.2, AX1 - 0.07, FL1 + 2.13, FL1 + 2.19, NZ + 0.08, NZ + 0.8, M.livingTrim));       // yellow head rail
  I.add(block(-4.2, AX1 - 0.07, FL1 + 2.19, FL1 + CH, NZ + 0.08, NZ + 0.8, M.pMint2));                     // plain wall above (no upper fusuma in the video)
  I.add(block(-4.32, -4.22, FL1, FL1 + CH, NZ + 0.08, NZ + 0.82, M.pMint2), block(-4.32, -4.2, FL1, FL1 + CH, NZ + 0.78, NZ + 0.84, M.livingTrim));   // tokonoma side wall + post
  // south wall, east → west (새 영상 2:09 / 2:24 / 2:54): wardrobe | tall chest | cream chest | white vanity to the corner
  { const zf = LZ0 - 0.05, W0 = AX1 - 0.06;
    const wx0 = W0 - 1.0, wz = zf - 0.6;                                   // wardrobe: 2 doors over 2 drawers, box on top
    wardrobe(I, wx0, W0, zf, wz, FL1, 2.0, 0.55, M.furnBrown);                             // click: doors open (clothes inside)
    I.add(block(wx0 + 0.02, W0 - 0.02, FL1 + 0.275, FL1 + 0.285, wz - 0.005, wz, M.woodDark));
    for (const y of [0.15, 0.42]) for (const x of [wx0 + 0.25, W0 - 0.25]) I.add(sphere(x, FL1 + y, wz - 0.01, 0.02, M.steel, 1));
    I.add(block(wx0 + 0.1, W0 - 0.15, FL1 + 2.0, FL1 + 2.3, wz + 0.05, zf - 0.05, M.cardboard));
    const cx0 = wx0 - 0.85;                                                  // tall chest: 6 rows, top row split
    chest(I, cx0, wx0, zf - 0.45, zf, FL1, 1.75, 'z-', M.furnBrown);                       // tall brown chest (집들이 영상 1:45)
    const kx0 = cx0 - 0.7;                                                   // cream chest + folded laundry
    chest(I, kx0, cx0, zf - 0.42, zf, FL1, 1.4, 'z-', M.chestYellow);                       // yellow chest, green knobs
    for (let k = 0; k < 6; k++) for (const x of k === 5 ? [kx0 + 0.17, cx0 - 0.17] : [(kx0 + cx0) / 2]) I.add(sphere(x, FL1 + (k + 0.5) * 1.4 / 6, zf - 0.43, 0.022, M.knobGreen, 1));
    const vx0 = AX0 + 0.06;                                                  // white vanity running to the west wall, arched mirror
    I.add(block(vx0, kx0, FL1, FL1 + 0.72, zf - 0.45, zf, M.white));
    I.add(block(vx0 + 0.2, vx0 + 0.6, FL1 + 0.1, FL1 + 0.5, zf - 0.46, zf - 0.45, M.cabinet));
    const mc = (vx0 + kx0) / 2 + 0.1;
    I.add(block(mc - 0.3, mc + 0.3, FL1 + 0.72, FL1 + 1.3, zf - 0.08, zf - 0.04, M.white), block(mc - 0.25, mc + 0.25, FL1 + 0.76, FL1 + 1.28, zf - 0.09, zf - 0.08, M.mirror));
    const arc = sphere(mc, FL1 + 1.3, zf - 0.06, 0.3, M.white); arc.scale.z = 0.1; I.add(arc);
    I.add(cyl(mc - 0.18, FL1 + 0.72, zf - 0.2, 0.025, 0.14, M.knobGreen, 8), cyl(mc - 0.1, FL1 + 0.72, zf - 0.22, 0.03, 0.09, M.yellow, 8)); }

  // ---------- 부엌 ----------
  // 부엌: plain walls, no posts / rails / cornice (사용자 참고 컷 2:14)
  // tall two-door fridge (freezer on top), box + cabinet above it (새 영상 1:54)
  { const f0 = AX1 + 0.12, f1 = AX1 + 0.82, fz = NZ + 0.8;
    I.add(block(f0, f1, FL1, FL1 + 1.82, NZ + 0.1, fz, M.fridge));
    door2(I, 'z+', f0, f1, FL1 + 1.32, FL1 + 1.82, fz, false, M.fridge, M.steel, M.fridgeIn);   // freezer door
    door2(I, 'z+', f0, f1, FL1 + 0.02, FL1 + 1.3, fz, false, M.fridge, M.steel, M.fridgeIn);    // fridge door
    for (const y of [0.45, 0.85, 1.55]) I.add(block(f0 + 0.03, f1 - 0.03, FL1 + y, FL1 + y + 0.01, fz - 0.4, fz + 0.002, M.glass));   // shelves inside
    I.add(block(f0 + 0.05, f1 - 0.1, FL1 + 1.82, FL1 + 2.1, NZ + 0.2, NZ + 0.65, M.cardboard));
    I.add(block(f0, f1, FL1 + 2.12, FL1 + CH - 0.02, NZ + 0.08, NZ + 0.5, M.kCab)); }
  I.add(block(AX1 + 0.92, KX1 - 0.06, FL1, FL1 + 0.82, NZ + 0.08, NZ + 0.68, M.kCab));
  I.add(block(AX1 + 0.9, KX1 - 0.04, FL1 + 0.82, FL1 + 0.86, NZ + 0.06, NZ + 0.72, M.kTop));
  { const c0 = AX1 + 0.92, c1 = 1.55, nd = Math.round((c1 - c0) / 0.45);       // cabinet doors with red tab handles (새 영상)
    for (let i = 0; i < nd; i++) { const xa = c0 + i * (c1 - c0) / nd, xm = xa + (c1 - c0) / nd / 2;
      door2(I, 'z+', xa + 0.005, xa + (c1 - c0) / nd - 0.005, FL1 + 0.08, FL1 + 0.8, NZ + 0.68, i % 2 === 1, M.kCab, M.red); } }
  I.add(block(-0.5, 0.4, FL1 + 0.861, FL1 + 0.866, NZ + 0.18, NZ + 0.58, M.darkMetal));     // sink (도면)
  I.add(cyl(-0.05, FL1 + 0.86, NZ + 0.15, 0.02, 0.3, M.steel, 8));
  I.add(block(1.55, 2.35, FL1 + 0.861, FL1 + 0.87, NZ + 0.15, NZ + 0.62, M.white));        // white gas stove with black grates + kettle
  I.add(block(1.55, 2.35, FL1 + 0.55, FL1 + 0.82, NZ + 0.68, NZ + 0.685, M.white));
  for (const x of [1.75, 2.15]) { I.add(cyl(x, FL1 + 0.87, NZ + 0.38, 0.1, 0.02, M.black, 12)); }
  I.add(sphere(1.75, FL1 + 1.0, NZ + 0.38, 0.1, M.steel)); I.add(cyl(1.75, FL1 + 0.89, NZ + 0.38, 0.08, 0.1, M.steel, 12));
  // dark-wood range hood (trapezoid) and cream upper cabinets with red handles across the north wall
  { const hz = NZ + 0.08; I.add(block(1.45, 2.42, FL1 + 2.05, FL1 + CH - 0.02, hz, hz + 0.32, M.cupWood)); I.add(block(1.5, 2.37, FL1 + 1.8, FL1 + 2.05, hz, hz + 0.5, M.cupWood)); }
  { const u0 = AX1 + 0.92, u1 = 1.42, hz = NZ + 0.08;
    I.add(block(u0, u1, FL1 + 1.82, FL1 + CH - 0.02, hz, hz + 0.34, M.kCab));
    const nd = Math.round((u1 - u0) / 0.42);
    for (let i = 0; i < nd; i++) { const x = u0 + (i + 0.5) * (u1 - u0) / nd;
      door2(I, 'z+', u0 + i * (u1 - u0) / nd + 0.005, u0 + (i + 1) * (u1 - u0) / nd - 0.005, FL1 + 1.84, FL1 + CH - 0.04, hz + 0.34, i % 2 === 1, M.kCab, M.red); } }
  // deep wooden window lining + sill shelf with bowls
  { const wx0 = -0.72, wx1 = 0.93, wy0 = FL1 + 1.0, wy1 = FL1 + 1.78, iz = NZ + 0.08;
    I.add(block(wx0 - 0.06, wx1 + 0.06, wy0 - 0.03, wy0, iz, iz + 0.14, M.woodLight), block(wx0 - 0.06, wx1 + 0.06, wy1, wy1 + 0.03, iz, iz + 0.1, M.woodLight));
    I.add(block(wx0 - 0.06, wx0, wy0, wy1, iz, iz + 0.1, M.woodLight), block(wx1, wx1 + 0.06, wy0, wy1, iz, iz + 0.1, M.woodLight));
    for (let x = wx0 + 0.1; x < wx0 + 0.6; x += 0.13) I.add(cyl(x, wy0, iz + 0.07, 0.05, 0.05, M.white, 10)); }
  table(fixed(I), 0.3, -1.85, 1.3, 0.8, 0.72, FL1, M.tableTop, M.tableTop);               // dining table (real size), long side E–W, clear of the counter (새 영상 1:39)
  // two pink-padded chairs on each long side (사용자 참고 컷 2:14)
  chair(I, 0.0, -2.38, 1, FL1, M.chairPink); chair(I, 0.6, -2.38, 1, FL1, M.chairPink);
  chair(I, 0.0, -1.32, -1, FL1, M.chairPink); chair(I, 0.6, -1.32, -1, FL1, M.chairPink);
  { const cx = KX1 - 0.06, cy = FL1 + 1.95, cz = -2.03;                                        // square red wall clock on the far (east) wall
    I.add(block(cx - 0.03, cx, cy - 0.15, cy + 0.15, cz - 0.15, cz + 0.15, M.red), block(cx - 0.035, cx - 0.03, cy - 0.12, cy + 0.12, cz - 0.12, cz + 0.12, M.white));
    I.add(block(cx - 0.04, cx - 0.035, cy - 0.005, cy + 0.08, cz - 0.005, cz + 0.005, M.black), block(cx - 0.04, cx - 0.035, cy - 0.005, cy + 0.005, cz - 0.005, cz + 0.1, M.black)); }
  I.add(block(AX1 + 0.92, KX1 - 0.06, FL1 + 0.86, FL1 + 0.99, NZ + 0.08, NZ + 0.1, M.white), block(0.99, KX1 - 0.06, FL1 + 0.99, FL1 + 1.82, NZ + 0.08, NZ + 0.1, M.white));   // white tile backsplash
  I.add(block(KX1 - 0.5, KX1 - 0.06, FL1, FL1 + 0.85, -2.5, -1.57, M.cupWood));               // low cabinet on the east wall (도면) + appliances
  I.add(block(KX1 - 0.53, KX1 - 0.04, FL1 + 0.85, FL1 + 0.88, -2.53, -1.54, M.cupWood));   // top overhang
  I.add(block(KX1 - 0.48, KX1 - 0.07, FL1, FL1 + 0.06, -2.47, -1.6, M.woodDark));              // recessed plinth
  { const x0 = KX1 - 0.5, z0 = -2.5, z1 = -1.57, dz = (z1 - z0) / 3;
    for (let i = 0; i < 3; i++) drawer2(I, 'x-', z0 + i * dz, z0 + (i + 1) * dz, FL1 + 0.62, FL1 + 0.84, x0, 0.44, M.cupWood, M.brass);
    door2(I, 'x-', z0 + 0.01, (z0 + z1) / 2 - 0.005, FL1 + 0.07, FL1 + 0.6, x0, false, M.cupWood, M.brass);
    door2(I, 'x-', (z0 + z1) / 2 + 0.005, z1 - 0.01, FL1 + 0.07, FL1 + 0.6, x0, true, M.cupWood, M.brass); }
  { const fx = KX1 - 0.47, y = FL1 + 0.85, mz0 = -2.22, mz1 = -1.8;                        // beige microwave: window door + dial panel (faces west)
    I.add(block(fx, KX1 - 0.1, y, y + 0.27, mz0, mz1, M.microBeige));
    { const D = door2(I, 'x-', mz0 + 0.02, mz1 - 0.13, y + 0.03, y + 0.24, fx, false, M.microBeige2, M.white);   // window door, click to open
      D.add(block(-0.026, -0.022, 0.06 + y, 0.21 + y, 0.03, mz1 - mz0 - 0.18, M.screen)); }
    I.add(block(fx - 0.004, fx, y + 0.03, y + 0.24, mz1 - 0.12, mz1 - 0.02, M.microBeige));
    for (const yy of [y + 0.19, y + 0.1]) { const d = cyl(fx - 0.012, yy - 0.025, mz1 - 0.07, 0.025, 0.05, M.white, 14); d.rotation.z = Math.PI / 2; d.position.set(fx - 0.006, yy, mz1 - 0.07); I.add(d); }
    I.add(cyl(KX1 - 0.27, y, -2.4, 0.12, 0.17, M.white, 18));                                     // rice cooker: body, dome lid, handle
    const lid = sphere(KX1 - 0.27, y + 0.17, -2.4, 0.12, M.white); lid.scale.y = 0.45; I.add(lid);
    I.add(block(KX1 - 0.29, KX1 - 0.25, y + 0.22, y + 0.25, -2.48, -2.32, M.cabinet)); }
  I.add(block(0.45, 1.42, FL1, FL1 + 2.1, LZ0 - 0.5, LZ0 - 0.06, M.cupWood));           // dark glass cupboard on the south wall (도면 / 새 영상 2:00)
  for (const x of [0.5, 0.95]) I.add(block(x, x + 0.42, FL1 + 1.0, FL1 + 1.88, LZ0 - 0.51, LZ0 - 0.5, M.glass, { cast: false }));
  for (const y of [1.25, 1.55]) I.add(block(0.5, 1.37, FL1 + y, FL1 + y + 0.02, LZ0 - 0.48, LZ0 - 0.1, M.woodDark));
  for (let x = 0.55; x < 1.3; x += 0.16) I.add(block(x, x + 0.1, FL1 + 1.27, FL1 + 1.45, LZ0 - 0.4, LZ0 - 0.3, [M.red, M.yellow, M.white][Math.floor(rr(0, 3))]));

  // ---------- 세면실 · 욕실 · 화장실 ----------
  // 세면실 (새 영상 3:04–3:14): back (north) wall facing the hall opening = vanity cabinet with a wide mirror and a narrow
  // shelf column (counter → ceiling) at its right end; washer to the right in the NE corner; bath door on the east wall beside it
  { const zb = WZ + 0.08, zf = zb + 0.48, VP = M.vanityPeach, c0 = KX1 + 0.04, c1 = KX1 + 0.92;   // 집들이 영상 2:45–2:51
    I.add(block(c0, c1, FL1 + 0.06, FL1 + 0.8, zb, zf, VP), block(c0 + 0.02, c1 - 0.02, FL1, FL1 + 0.06, zb, zf - 0.04, M.woodDark));   // peach 2-door cabinet
    door2(I, 'z+', c0 + 0.01, (c0 + c1) / 2 - 0.004, FL1 + 0.08, FL1 + 0.78, zf, false, VP, M.red);
    door2(I, 'z+', (c0 + c1) / 2 + 0.004, c1 - 0.01, FL1 + 0.08, FL1 + 0.78, zf, true, VP, M.red);
    I.add(block(c0, c1, FL1 + 0.8, FL1 + 0.85, zb, zf + 0.02, M.kTop));                                        // white counter
    I.add(block(c0 + 0.12, c1 - 0.2, FL1 + 0.849, FL1 + 0.851, zb + 0.1, zb + 0.4, M.steel));                  // inset basin
    I.add(cyl(c0 + 0.38, FL1 + 0.85, zb + 0.05, 0.015, 0.2, M.steel, 8), block(c0 + 0.36, c0 + 0.4, FL1 + 1.02, FL1 + 1.04, zb + 0.05, zb + 0.14, M.steel));
    I.add(block(c0, c1, FL1 + 0.85, FL1 + 1.85, zb, zb + 0.015, M.mirror), block(c0, c1, FL1 + 1.85, FL1 + 1.92, zb, zb + 0.04, M.lightBar));   // wide mirror + light
    const w0 = c1 + 0.03, w1 = BX1 - 0.07, wz1 = WZ + 1.75 - 0.06, wz0 = wz1 - 0.78;   // washer stands directly left of the bath door (사용자 지정); tall peach cabinet stays in the corner
    I.add(block(w0, w1, FL1 + 0.95, FL1 + 1.92, zb, zb + 0.32, VP), block(w0 + 0.03, w1 - 0.03, FL1 + 0.95, FL1 + 1.08, zb + 0.02, zb + 0.321, M.darkMetal));
    door2(I, 'z+', w0 + 0.01, w1 - 0.01, FL1 + 1.1, FL1 + 1.9, zb + 0.32, false, VP, M.red);
    I.add(block(w0, w1, FL1 + 0.04, FL1 + 0.92, wz0, wz1, M.washer), block(w0 + 0.03, w1 - 0.03, FL1, FL1 + 0.04, wz0 + 0.03, wz1 - 0.03, M.darkMetal));   // washer, grey lid
    // orientation as in the video: grey lid over the west half, raised control strip with the dial along the east (bath-wall) side, hand notch on the west face
    I.add(block(w1 - 0.15, w1, FL1 + 0.92, FL1 + 0.97, wz0, wz1, M.washer), cyl(w1 - 0.075, FL1 + 0.97, wz0 + 0.12, 0.03, 0.015, M.white, 12));
    { const L = new THREE.Group(); L.position.set(w1 - 0.15, FL1 + 0.92, 0); L.add(block(w0 + 0.03 - (w1 - 0.15), 0, 0, 0.015, wz0 + 0.04, wz1 - 0.04, M.washerLid));
      L.userData.door = { kind: 'rotZ', isOpen: false, closed: 0, opened: -1.3 }; I.add(markDoor(L)); }   // lid lifts on click
    I.add(block(w0 - 0.004, w0, FL1 + 0.8, FL1 + 0.84, (wz0 + wz1) / 2 - 0.1, (wz0 + wz1) / 2 + 0.1, M.darkMetal));
    I.add(block(w0 + 0.08, w1 - 0.2, FL1 + 0.5, FL1 + 0.921, wz0 + 0.1, wz1 - 0.1, M.darkMetal));   // drum opening
    const tx = KX1 + 0.06;                                                                        // west wall: towel bar + green towel, small framed mirror
    I.add(block(tx, tx + 0.04, FL1 + 1.0, FL1 + 1.02, -1.75, -1.35, M.steel), block(tx + 0.02, tx + 0.035, FL1 + 0.6, FL1 + 1.02, -1.7, -1.45, M.towelGreen));
    I.add(block(tx, tx + 0.02, FL1 + 1.3, FL1 + 1.75, -1.35, -1.15, M.entryWood), block(tx + 0.02, tx + 0.025, FL1 + 1.33, FL1 + 1.72, -1.32, -1.18, M.mirror)); }
  { const x0 = BX1 + 0.07, x1 = EX1 - 0.1, z0 = WZ + 0.1, z1 = WZ + 0.9, yt = FL1 + 0.55, t = 0.09;   // stands clear of the wall faces   // 욕조 (사용자 참고 컷): pink-tiled apron, hollow beige basin, rim
    I.add(block(x0, x1, FL1, yt - 0.03, z1 - t, z1, M.bathApron), block(x0, x0 + t, FL1, yt - 0.03, z0, z1 - t, M.bathApron), block(x1 - t, x1, FL1, yt - 0.03, z0, z1 - t, M.bathApron), block(x0 + t, x1 - t, FL1, yt - 0.03, z0, z0 + t, M.bathApron));
    I.add(block(x0, x1, yt - 0.03, yt, z1 - t, z1, M.tub), block(x0, x0 + t, yt - 0.03, yt, z0, z1 - t, M.tub), block(x1 - t, x1, yt - 0.03, yt, z0, z1 - t, M.tub), block(x0 + t, x1 - t, yt - 0.03, yt, z0, z0 + t, M.tub));   // rim (all four sides)
    I.add(block(x0 + t, x1 - t, FL1, FL1 + 0.12, z0, z1 - t, M.tub));                          // basin floor
    I.add(block(x0 + t, x1 - t, FL1 + 0.12, yt - 0.03, z1 - t - 0.04, z1 - t, M.tub), block(x0 + t, x0 + t + 0.04, FL1 + 0.12, yt - 0.03, z0, z1 - t, M.tub), block(x1 - t - 0.04, x1 - t, FL1 + 0.12, yt - 0.03, z0, z1 - t, M.tub));
    I.add(block(x0 + t + 0.04, x1 - t - 0.04, FL1 + 0.12, yt - 0.03, z0 + t, z0 + t + 0.04, M.tub));  // back wall of the basin
    // floor items from the reference: light-green bath stool + yellow washbowl
    const st = fixed(I), sx = EX1 - 0.75, sz = z1 + 0.45;
    st.add(block(sx - 0.17, sx + 0.17, FL1 + 0.2, FL1 + 0.24, sz - 0.12, sz + 0.12, M.stoolGreen), block(sx - 0.15, sx + 0.15, FL1, FL1 + 0.2, sz - 0.1, sz + 0.1, M.stoolGreen));
    I.add(cyl(EX1 - 0.32, FL1, z1 + 0.5, 0.17, 0.12, M.yellow, 20)); }
  { const lid = group('Door'), lx = EX1 - 0.12, a0 = BX1 + 0.09; lid.position.set(lx, FL1 + 0.57, WZ + 0.12);   // tub cover: 4 boards, closed by default; click → rolls away to the east end
    for (let k = 0; k < 4; k++) lid.add(block(a0 + k * (lx - a0) / 4 + 0.004 - lx, a0 + (k + 1) * (lx - a0) / 4 - 0.004 - lx, 0, 0.03, 0, 0.76, M.tubLid));
    lid.userData.door = { kind: 'scale', isOpen: false, closed: 1, opened: 0.001 };
    lid.traverse((m) => { if (m.isMesh) { m.userData.pass = true; m.userData.doorPart = true; } }); I.add(lid); }
  // tub mixer + spout on the wall at the tub end, shower mixer bar + slide rail + head on the east wall (새 영상 3:15)
  { const ex = EX1 - 0.09, fz = WZ + 0.45;                                                    // tub mixer on the east (window) wall above the tub end (집들이 영상 3:02–3:07)
    I.add(block(ex - 0.05, ex, FL1 + 0.66, FL1 + 0.72, fz - 0.14, fz + 0.14, M.steel));
    for (const z of [fz - 0.12, fz + 0.12]) I.add(cyl(ex - 0.03, FL1 + 0.72, z, 0.025, 0.06, M.steel, 10));
    I.add(block(ex - 0.17, ex, FL1 + 0.64, FL1 + 0.67, fz - 0.015, fz + 0.015, M.steel));
    { // click the tub mixer → water runs from the spout into the tub
      const W = new THREE.Group(); for (const dz of [-0.008, 0, 0.008]) W.add(cyl(ex - 0.16, FL1 + 0.13, fz + dz, 0.007, 0.51, M.water, 6));
      W.visible = false; W.traverse((m) => { if (m.isMesh) { m.userData.pass = true; m.castShadow = false; } }); I.add(W);
      const C = new THREE.Group(), hb = block(ex - 0.08, ex, FL1 + 0.62, FL1 + 0.8, fz - 0.17, fz + 0.17, M.steel); hb.visible = false; C.add(hb);
      C.userData.door = { kind: 'vis', isOpen: false, target: W }; I.add(markDoor(C)); }
    const sx = EX1 - 0.09, sz = -1.45;
    { // click the shower mixer → spray from the shower head down to the floor
      const W = new THREE.Group(); for (let k = 0; k < 7; k++) { const a = k * 0.9; W.add(cyl(sx - 0.08 + Math.cos(a) * 0.03, FL1 + 0.01, sz + Math.sin(a) * 0.03, 0.005, 1.76, M.water, 5)); }
      W.visible = false; W.traverse((m) => { if (m.isMesh) { m.userData.pass = true; m.castShadow = false; } }); I.add(W);
      const C = new THREE.Group(), hb = block(sx - 0.08, sx + 0.04, FL1 + 0.9, FL1 + 1.06, sz - 0.22, sz + 0.22, M.steel); hb.visible = false; C.add(hb);
      C.userData.door = { kind: 'vis', isOpen: false, target: W }; I.add(markDoor(C)); }
    I.add(block(sx, sx + 0.04, FL1 + 0.95, FL1 + 1.01, sz - 0.18, sz + 0.18, M.steel));
    for (const z of [sz - 0.16, sz + 0.16]) { const h = cyl(sx - 0.03, FL1 + 0.98, z, 0.03, 0.05, M.steel, 10); h.rotation.z = Math.PI / 2; h.position.y = FL1 + 0.98; I.add(h); }
    I.add(block(sx + 0.01, sx + 0.03, FL1 + 1.1, FL1 + 2.0, sz - 0.01, sz + 0.01, M.steel));
    I.add(block(sx - 0.06, sx + 0.03, FL1 + 1.82, FL1 + 1.86, sz - 0.03, sz + 0.03, M.steel));
    const hd = cyl(sx - 0.08, FL1 + 1.8, sz, 0.05, 0.03, M.steel, 14); I.add(hd);
    I.add(beam([sx - 0.02, FL1 + 0.98, sz], [sx - 0.05, FL1 + 1.4, sz + 0.05], 0.015, 0.015, M.steel), beam([sx - 0.05, FL1 + 1.4, sz + 0.05], [sx - 0.08, FL1 + 1.78, sz], 0.015, 0.015, M.steel));
  }
  { const px0 = TX1 - 0.76, ty = FL1 + 0.4, tz = (SZ + TZ1) / 2;   // tiled box up to seat height: the toilet is set into it (새 영상 3:33)                                 // 화장실 (새 영상 3:30–3:36)
    I.add(block(px0, TX1 - 0.06, FL1, ty, SZ + 0.06, TZ1 - 0.06, M.toiletNavy));          // raised purple-tile platform, full width
    // one-piece toilet at real size, tank against the back wall under the window (faces the door, -x)
    const T = group('Toilet'), bx = TX1 - 0.07;
    // only the parts above the tiled box show: oval seat lid on the box top, tank rising behind it
    T.add(block(-0.19, 0, 0, 0.36, -0.21, 0.21, M.white));                                   // tank
    T.add(block(-0.21, 0.0, 0.36, 0.4, -0.22, 0.22, M.white));                               // tank lid
    const rim = cyl(-0.45, 0, 0, 0.2, 0.025, M.white, 32); rim.scale.x = 1.45; T.add(rim);    // bowl rim flush with the tiles
    const lid = cyl(-0.45, 0.025, 0, 0.215, 0.045, M.white, 32); lid.scale.x = 1.5; T.add(lid);   // closed oval seat lid
    T.add(block(-0.24, -0.19, 0.0, 0.07, -0.15, 0.15, M.white));                             // lid hinge
    T.position.set(bx, ty, tz); T.scale.set(1 / PLAN_SCALE, 1, 1 / PLAN_SCALE); I.add(T);
    const ph = group('PaperHolder'); ph.position.set(px0 - 0.12, FL1 + 0.7, SZ + 0.06); ph.scale.set(1 / PLAN_SCALE, 1, 1 / PLAN_SCALE);   // small chrome paper holder (real size)
    ph.add(block(-0.07, 0.07, -0.06, 0.06, 0, 0.02, M.steel));
    const roll = cyl(0, 0, 0, 0.055, 0.11, M.white, 14); roll.rotation.x = Math.PI / 2; roll.position.set(0, -0.01, 0.08); ph.add(roll); I.add(ph); }

  // ---------- 현관 ----------
  I.add(block(SX0 - 0.02, HX1 - 0.06, 0.25, FL1 + CH, STB, STB + 0.08, M.pBlue));                 // wall: stairs | shoe-cabinet niche
  I.add(block(SX0 - 0.05, SX0 + 0.02, 0.25, FL1 + CH, STB - 0.01, STB + 0.09, M.woodLight));        // wood edge trim
  const SC0 = 3.13, sy = 0.25, sh = 0.75, sz1 = GZF - 0.06, sz0 = STB + 0.1;   // fills the wall from the stair-end wall to the front wall (사용자 요청)               // 신발장 (새 영상 0:48)
  I.add(block(SC0, HX1 - 0.08, sy, sy + sh, sz0, sz1, M.woodLight));
  I.add(block(SC0 - 0.03, HX1 - 0.06, sy + sh, sy + sh + 0.03, sz0 - 0.02, sz1 + 0.02, M.woodLight));
  [[sz0 + 0.03, (sz0 + sz1) / 2 - 0.01], [(sz0 + sz1) / 2 + 0.01, sz1 - 0.03]].forEach(([za, zb2], k) => {   // two louvered doors (click to open)
    const D = door2(I, 'x-', za, zb2, sy + 0.05, sy + sh - 0.04, SC0, k === 1, M.woodLight, null), h = k === 1 ? zb2 : za;
    for (let y = sy + 0.1; y < sy + sh - 0.08; y += 0.045) D.add(block(-0.03, -0.022, y, y + 0.018, za + 0.04 - h, zb2 - 0.04 - h, M.trim));
    D.traverse((m) => { if (m.isMesh) { m.userData.pass = true; m.userData.doorPart = true; } });
  });
  { const py = sy + sh + 0.03, pz = sz0 + 0.2, px = SC0 + 0.2;                                 // green rotary phone
    I.add(block(px - 0.1, px + 0.1, py, py + 0.08, pz - 0.11, pz + 0.11, M.phone));
    I.add(cyl(px - 0.02, py + 0.08, pz, 0.06, 0.012, M.white, 16));
    const hs = block(px + 0.04, px + 0.08, py + 0.08, py + 0.12, pz - 0.12, pz + 0.12, M.phone); I.add(hs);
    for (const s2 of [-1, 1]) I.add(sphere(px + 0.06, py + 0.12, pz + s2 * 0.11, 0.035, M.phone, 1)); }
  { const bx = SC0 + 0.22, bz = sz1 - 0.22, by = sy + sh + 0.03;                               // bonsai in a white pot
    I.add(cyl(bx, by, bz, 0.11, 0.12, M.potGreen, 16, 0.13));   // blue pot (집들이 영상 3:39)
    I.add(beam([bx, by + 0.1, bz], [bx + 0.03, by + 0.35, bz - 0.02], 0.025, 0.025, M.woodDark));
    for (const [ox, oy, oz, r] of [[0.03, 0.42, -0.02, 0.1], [-0.06, 0.37, 0.04, 0.07], [0.09, 0.34, 0.05, 0.07], [0.0, 0.5, 0.0, 0.08]]) I.add(sphere(bx + ox, by + oy, bz + oz, r, M.leaf[3], 1)); }
  I.add(block(HX0 + 0.06, HX0 + 0.08, 1.35, 2.15, GZ + 0.12, GZ + 0.6, M.mirror));
  { const mx = HX1 - 0.07, mz = (sz0 + sz1) / 2 + 0.25;                                       // tall narrow mirror above the shoe cabinet
    I.add(block(mx - 0.02, mx, sy + sh + 0.35, sy + sh + 1.35, mz - 0.14, mz + 0.14, M.woodLight), block(mx - 0.025, mx - 0.02, sy + sh + 0.39, sy + sh + 1.31, mz - 0.1, mz + 0.1, M.mirror)); }
}

/* ------------------------------------------------------------------ */
/*  2F  (L-shaped: main block + stair wing)                            */
/* ------------------------------------------------------------------ */
function buildFloor2(f) {
  const S = group('F2_Structure'), O = group('F2_Openings'), I = group('F2_Furniture'), B = group('F2_Balcony');
  f.add(S, O, I, B);
  const { x0: X0, x1: X1, z0: Z0, z1: Z1, wx1: WX1, wz0: WZ0 } = F2;
  const HZ0 = WZ0, HZ1 = 0.1, CX = -0.6;                    // 집들이 영상: E–W corridor from the stair top between bedroom (N) and study (S)

  const paint = makePaint([
    { r: [X0, X1, Z0, HZ0], m: M.pPeri },                   // 침실
    { r: [X0, SX0, HZ1, Z1], m: M.pPeri },                  // 공부방 (extends to the stairwell)
    { r: [CX, X1, HZ0, HZ1], m: M.pBlue }, { r: [X1, WX1, WZ0, Z1], m: M.pBlue },   // 복도 + 계단
  ]);
  S.add(block(X0, X1, FL2 - 0.3, FL2 - 0.03, Z0, Z1, M.slab));
  for (const [a, b, c, e] of [[X1, SX0, WZ0, Z1], [SX0, WX1, STB, Z1], [SX0, WX1, WZ0, SVZ0], [SX1, WX1, SVZ0, STB]]) S.add(block(a, b, FL2 - 0.3, FL2 - 0.03, c, e, M.slab));
  const fl = (x0, x1, z0, z1, mat) => S.add(block(x0, x1, FL2 - 0.03, FL2, z0, z1, mat, { cast: false }));
  fl(X0, X1, Z0, HZ0, M.floorLiving); fl(X0, SX0, HZ1, Z1, M.carpetBlue); fl(X0, X1, HZ0, HZ1, M.carpetBlue);   // bedroom green / study blue carpet (새 영상 4:03, 4:36)
  fl(X1, SX0, WZ0, Z1, M.carpetBlue); fl(SX0, WX1, STB, Z1, M.carpetBlue);

  for (const [a, b, c, e] of [[X0, X1, Z0, HZ0], [X0, SX0, HZ1, Z1], [X0, X1 + 1e-3, HZ0, HZ1], [X1, SX0, WZ0, HZ1], [SX0, WX1, WZ0, SVZ0], [SX1, WX1, SVZ0, Z1], [SX0, SX1, STB, Z1], [SX0, SX1, SVZ0, STB]])
    S.add(block(a, b, FL2 + CH, FL2 + CH + 0.03, c, e, (a === X0 && (c === Z0 || c === HZ1)) ? M.ceilLiving : M.ceilHall, { cast: false, receive: false, name: 'Ceiling2' }));
  const Y0 = W1 - 0.03, d = FL2 - Y0;   // 2F walls start right on top of the 1F walls (no gap between floors)
  const ext = (a, b, out, ops = []) =>
    wall({ group: S, opGroup: O, a, b, y0: Y0, h: W2 - Y0, t: 0.16, mat: M.wall, out, paint, openings: ops.map(o => ({ ...o, sill: o.sill + d })), ext: 0.08 });
  ext([X0, Z0], [X1, Z0], -1, [{ off: 0.6, w: 1.6, sill: 0.8, h: 1.2, kind: 'window', shutter: 1, shutterW: 0.5 }]);   // 침실 북쪽 창
  ext([X1, Z0], [X1, WZ0], 1, [{ off: 0.55, w: 1.0, sill: 0.9, h: 1.0, kind: 'window' }]);   // 침실 동쪽 창 (집들이 영상 5:08)
  ext([X1, WZ0], [WX1, WZ0], -1);
  ext([WX1, WZ0], [WX1, Z1], 1, [{ off: 1.55, w: 0.28, sill: 1.0, h: 0.85, kind: 'window', panes: 1 }]);   // 복도 세로 쪽창 (집들이 영상 5:24)
  ext([WX1, Z1], [X0, Z1], 1, [
    { off: 0.55, w: 0.45, sill: 0.6, h: 1.6, kind: 'window', panes: 1 },                       // 계단 세로 창 (정면 오른쪽)
    { off: 2.75, w: 2.7, sill: 0.15, h: 2.2, kind: 'slide', door: true, sides: 0.5, tbar: 1.85, shutter: -1, shutterW: 0.45 }, // 공부방 → 발코니 (불투명 패널 + 채광창)
  ]);
  ext([X0, Z1], [X0, Z0], -1, [
    { off: 0.75, w: 1.5, sill: 0.8, h: 1.2, kind: 'window' },                                   // 공부방 서쪽 창 (책상 위)
    { off: 3.55, w: 1.9, sill: 0.15, h: 2.05, kind: 'slide', door: true, sides: 0.35, tbar: 1.65 }, // 침실 → 서쪽 작은 베란다
  ]);

  const inn = (a, b, ops = []) =>
    wall({ group: S, opGroup: O, a, b, y0: FL2, h: W2 - FL2, t: 0.1, mat: M.wallIn, openings: ops, paint });
  const cas = (off, w, h = 2.05, x = {}) => ({ off, w, sill: 0, h: Math.max(h, 2.05), kind: 'casing', ...x });
  inn([X0, HZ0], [X1, HZ0], [cas(CX + 0.15 - X0, 0.75, 2.05, { leaf: -1.3, hingeRight: true })]);   // 침실 문 (복도 북쪽)
  inn([X0, HZ1], [SX0, HZ1], [cas(1.0 - X0, 0.75, 2.05, { leaf: -1.3 })]);   // opens into the study                        // 공부방 문: north wall, east end beside the wardrobe (집들이 영상 4:20)
  inn([CX, HZ0], [CX, HZ1]);                                                                   // corridor west end
  inn([SX0, HZ1], [SX0, Z1]);                                                                  // 공부방 east wall on the stairwell edge (사용자 요청: 방 확장)
  // bedroom built-in closet on the south wall, east of the door: two fusuma, right one slides (집들이 영상 5:08)
  { const c0 = 0.42, c1 = X1 - 0.06, cz = HZ0 - 0.62;
    S.add(block(c0 - 0.1, c0, FL2, FL2 + CH, cz, HZ0 - 0.05, M.wallIn), block(c0, c1, FL2 + 2.0, FL2 + CH, cz, HZ0 - 0.05, M.wallIn));
    S.add(block(c0, c1, FL2 + 0.85, FL2 + 0.89, cz + 0.04, HZ0 - 0.06, M.woodLight));
    fusumaFace(S, 'z', cz, -1, c0, c1, FL2, FL2 + 2.0, 2, M.fusumaBlue); }
  S.add(block(SX0 - 0.04, SX0, FL2, FL2 + 0.9, STZ + 0.02, STB, M.post), block(SX0, SX1, FL2, FL2 + 0.9, STB, STB + 0.04, M.post));   // stairwell guards (top arrives from the east at the north end)

  // furniture
  mould(I, [[X0, HZ1], [SX0, HZ1], [SX0, Z1], [X0, Z1]], FL2, FL2 + CH, [], M.livingTrim);   // yellow trims (집들이 영상 4:09–5:09)
  mould(I, [[X0, Z0], [X1, Z0], [X1, HZ0], [X0, HZ0]], FL2, FL2 + CH, [], M.livingTrim);
  // study (새 영상 4:03–4:21): light desk with drawers under the west window, white chair + lamp;
  // north wall: glass bookshelf, chest of drawers, big two-door wardrobe
  I.add(block(X0 + 0.1, X0 + 0.65, FL2 + 0.7, FL2 + 0.74, 0.9, 2.1, M.furnBrown));
  I.add(block(X0 + 0.1, X0 + 0.65, FL2, FL2 + 0.7, 1.65, 2.1, M.furnBrown));
  for (const y of [0.22, 0.45]) I.add(block(X0 + 0.65, X0 + 0.66, FL2 + y, FL2 + y + 0.01, 1.7, 2.05, M.woodDark));
  I.add(block(X0 + 0.1, X0 + 0.14, FL2, FL2 + 0.7, 0.9, 0.94, M.furnBrown));
  I.add(cyl(X0 + 0.2, FL2 + 0.74, 1.0, 0.06, 0.02, M.white, 10)); I.add(beam([X0 + 0.2, FL2 + 0.75, 1.0], [X0 + 0.3, FL2 + 1.15, 1.1], 0.015, 0.015, M.white));
  I.add(block(X0 + 0.3, X0 + 0.45, FL2 + 0.74, FL2 + 0.77, 1.3, 1.55, M.red));
  { const C = fixed(I), cx = X0 + 0.95, cz = 1.4, y = FL2;                                     // blue office chair on 5 casters
    for (let k = 0; k < 5; k++) { const a = k * Math.PI * 0.4; C.add(beam([cx, y + 0.06, cz], [cx + Math.cos(a) * 0.28, y + 0.04, cz + Math.sin(a) * 0.28], 0.025, 0.025, M.black)); C.add(sphere(cx + Math.cos(a) * 0.28, y + 0.025, cz + Math.sin(a) * 0.28, 0.025, M.black)); }
    C.add(cyl(cx, y + 0.06, cz, 0.025, 0.36, M.steel, 10), block(cx - 0.23, cx + 0.23, y + 0.42, y + 0.5, cz - 0.23, cz + 0.23, M.officeChair));
    C.add(block(cx + 0.2, cx + 0.26, y + 0.55, y + 1.05, cz - 0.2, cz + 0.2, M.officeChair)); }
  I.add(block(X0 + 0.2, X0 + 0.45, FL2 + 0.74, FL2 + 0.755, 1.2, 1.55, M.steel), block(X0 + 0.12, X0 + 0.14, FL2 + 0.755, FL2 + 0.98, 1.2, 1.55, M.steel), block(X0 + 0.14, X0 + 0.145, FL2 + 0.77, FL2 + 0.96, 1.22, 1.53, M.screen));   // laptop
  for (let k = 0; k < 4; k++) I.add(block(X0 + 0.22, X0 + 0.5, FL2 + 0.74 + k * 0.03, FL2 + 0.77 + k * 0.03, 1.7 + k * 0.01, 1.95, [M.white, M.black, M.white, M.officeBlue][k]));   // book stack
  const nz = HZ1 + 0.06, RX = 0.95;
  I.add(block(X0 + 0.15, X0 + 0.75, FL2, FL2 + 1.8, nz, nz + 0.35, M.furnBrown));          // bookshelf (glass top)
  I.add(block(X0 + 0.18, X0 + 0.72, FL2 + 0.95, FL2 + 1.75, nz + 0.35, nz + 0.36, M.glass, { cast: false }));
  for (let x = X0 + 0.2; x < X0 + 0.7; x += 0.06) I.add(block(x, x + 0.04, FL2 + 1.0, FL2 + 1.25, nz + 0.05, nz + 0.28, M.white));
  chest(I, X0 + 0.78, X0 + 1.45, nz, nz + 0.45, FL2, 1.45, 'z+', M.furnBrown);
  wardrobe(I, X0 + 1.5, RX - 0.1, nz, nz + 0.58, FL2, 2.0, 0.4, M.furnBrown);               // two-door wardrobe (click to open)
  I.add(block(X0 + 1.55, RX - 0.15, FL2 + 0.2, FL2 + 0.21, nz + 0.58, nz + 0.585, M.woodDark));
  // bedroom: left empty with green carpet (새 영상 4:36–4:51)

  // front balcony
  const BY = FL2 + 0.2, b0 = -1.5, b1 = 1.55, PB = FL2 - 0.28;
  B.add(block(b0, b1, BY - 0.12, BY, Z1, Z1 + 0.8, M.foundation));
  B.add(block(b0 - 0.02, b1 + 0.02, PB, BY, Z1 + 0.7, Z1 + 0.8, M.wall));
  B.add(block(b0, -0.75, BY, BY + 1.0, Z1 + 0.7, Z1 + 0.8, M.wall), block(0.85, b1, BY, BY + 1.0, Z1 + 0.7, Z1 + 0.8, M.wall));
  B.add(block(b0, b0 + 0.1, PB, BY + 1.0, Z1, Z1 + 0.8, M.wall), block(b1 - 0.1, b1, PB, BY + 1.0, Z1, Z1 + 0.8, M.wall));
  B.add(block(-0.75, 0.85, BY, BY + 0.12, Z1 + 0.7, Z1 + 0.8, M.wall));
  B.add(block(b0 - 0.04, b1 + 0.04, BY + 0.98, BY + 1.05, Z1 + 0.68, Z1 + 0.82, M.frame));
  B.add(block(b0 - 0.04, b0 + 0.12, BY + 0.98, BY + 1.05, Z1, Z1 + 0.82, M.frame), block(b1 - 0.12, b1 + 0.04, BY + 0.98, BY + 1.05, Z1, Z1 + 0.82, M.frame));
  for (let x = -0.68; x < 0.82; x += 0.115) B.add(block(x, x + 0.03, BY + 0.12, BY + 0.98, Z1 + 0.73, Z1 + 0.77, M.frame));
  // small west balcony off the bedroom (도면 '베')
  const WB = FL2 + 0.3, bx0 = X0 - 0.75, bx1 = X0 - 0.08, bz0 = -2.9, bz1 = -0.88;
  B.add(block(bx0, bx1, WB - 0.12, WB, bz0, bz1, M.foundation));
  B.add(block(bx0, bx0 + 0.1, WB, WB + 0.95, bz0, bz1, M.wall));
  B.add(block(bx0, bx1, WB, WB + 0.95, bz0, bz0 + 0.08, M.wall));
  B.add(block(bx0 - 0.02, bx1, WB + 0.88, WB + 0.93, bz1 - 0.02, bz1 + 0.02, M.frame));
  for (let x = bx0 + 0.12; x < bx1 - 0.02; x += 0.12) B.add(block(x, x + 0.03, WB, WB + 0.88, bz1 - 0.03, bz1, M.frame));
}

export function buildHouse() {
  const root = group('House');
  finishFixed();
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
function prism(pts, y0, y1, mat) {          // vertical prism over an XZ polygon (winder treads)
  let A = 0; for (let i = 0; i < pts.length; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % pts.length]; A += x1 * -z2 - x2 * -z1; }
  if (A < 0) pts = [...pts].reverse();
  const n = pts.length, pos = [], uv = [], T = (x, y, z) => { pos.push(x, y, z); uv.push(x, z + y); };
  for (let i = 1; i < n - 1; i++) {
    T(pts[0][0], y1, pts[0][1]); T(pts[i][0], y1, pts[i][1]); T(pts[i + 1][0], y1, pts[i + 1][1]);
    T(pts[0][0], y0, pts[0][1]); T(pts[i + 1][0], y0, pts[i + 1][1]); T(pts[i][0], y0, pts[i][1]);
  }
  for (let i = 0; i < n; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n];
    T(ax, y1, az); T(ax, y0, az); T(bx, y0, bz); T(ax, y1, az); T(bx, y0, bz); T(bx, y1, bz);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return mesh(g, mat);
}

function fusumaFace(G, axis, c, sgn, a0, a1, y0, y1, n, BAND = M.fusumaTeal, slide = true, PAPER = M.fusumaPaper) {   // 집들이 영상: navy frames, a wide + a thin band; right panel slides (click)
  // axis 'z': panels in front of plane z=c, running along x (a0..a1); axis 'x': plane x=c, panels along z
  const H = y1 - y0, pw = (a1 - a0) / n, T = 0.02;
  for (let i = 0; i < n; i++) {
    const mv = slide && n === 2, P = new THREE.Group(); if (mv) { P.name = 'Door'; P.userData.door = { kind: axis === 'z' ? 'moveX' : 'moveZ', isOpen: false, d: (i === 1 ? -1 : 1) * (pw - 0.05) }; }   // both panels slide (click either)
    const k0 = c + sgn * (i === 1 ? T : 0), k1 = k0 + sgn * T, lo = Math.min(k0, k1), hi = Math.max(k0, k1), fo = sgn > 0 ? hi : lo, flo = Math.min(fo, fo + sgn * 0.004), fhi = Math.max(fo, fo + sgn * 0.004);
    const add = (u0, u1, v0, v1, m, l = lo, h = hi) => P.add(axis === 'z' ? block(u0, u1, v0, v1, l, h, m) : block(l, h, v0, v1, u0, u1, m));
    const u0 = a0 + i * pw, u1 = u0 + pw;
    add(u0, u1, y0, y1, PAPER);
    add(u0, u1, y0 + H * 0.45, y0 + H * 0.49, BAND, flo, fhi); add(u0, u1, y0 + H * 0.39, y0 + H * 0.405, BAND, flo, fhi);
    for (const [p0, p1, q0, q1] of [[u0, u0 + 0.025, y0, y1], [u1 - 0.025, u1, y0, y1], [u0, u1, y1 - 0.025, y1], [u0, u1, y0, y0 + 0.025]]) add(p0, p1, q0, q1, M.navyFrame, flo, fhi);
    const pu = i < n / 2 ? u0 + 0.06 : u1 - 0.06; add(pu - 0.03, pu + 0.03, y0 + H * 0.47 - 0.03, y0 + H * 0.47 + 0.03, M.navyFrame, Math.min(fo, fo + sgn * 0.008), Math.max(fo, fo + sgn * 0.008));
    if (mv) P.traverse((m) => { if (m.isMesh) { m.userData.pass = true; m.userData.doorPart = true; } });
    G.add(P);
  }
}

function wardrobe(G, x0, x1, zb, zf, y0, H, dH, mat) {
  // two-door wardrobe (back at zb, front at zf): drawer base, open shell with rod + hanging clothes,
  // doors hinged at the outer edges that swing open on click (userData.door)
  const sg = Math.sign(zf - zb), t = 0.02, za = Math.min(zb, zf), zc = Math.max(zb, zf);
  G.add(block(x0, x1, y0, y0 + dH, za, zc, mat), block(x0, x1, y0 + H - t, y0 + H, za, zc, mat));
  G.add(block(x0, x0 + t, y0 + dH, y0 + H, za, zc, mat), block(x1 - t, x1, y0 + dH, y0 + H, za, zc, mat));
  G.add(block(x0, x1, y0 + dH, y0 + H, Math.min(zb, zb + sg * t), Math.max(zb, zb + sg * t), M.woodDark));
  const zm = (zb + zf) / 2;
  G.add(beam([x0 + t, y0 + H - 0.14, zm], [x1 - t, y0 + H - 0.14, zm], 0.02, 0.02, M.steel));
  let k = 0; for (let x = x0 + 0.1; x < x1 - 0.12; x += 0.1) G.add(block(x, x + 0.035, y0 + H - 0.95 + (k % 2) * 0.1, y0 + H - 0.17, zm - 0.19, zm + 0.19, [M.quilt[0], M.quilt[1], M.quilt[2], M.white][k++ % 4]));
  const dw = (x1 - x0) / 2 - 0.004, dy0 = y0 + dH + 0.004, dy1 = y0 + H - 0.006, zd = zf + sg * 0.013;
  for (const side of [1, -1]) {
    const pv = new THREE.Group(); pv.name = 'Door'; pv.position.set(side > 0 ? x0 : x1, 0, zd);
    const a = side > 0 ? 0 : -dw, b = side > 0 ? dw : 0, zo0 = Math.min(sg * 0.012, sg * 0.02), zo1 = Math.max(sg * 0.012, sg * 0.02);
    pv.add(block(a, b, dy0, dy1, -0.012, 0.012, mat));
    pv.add(block(a + 0.06, b - 0.06, dy0 + 0.1, dy1 - 0.1, zo0, zo1, mat));                     // raised panel
    const hx = side > 0 ? b - 0.06 : a + 0.04;                                                 // handles meet in the middle
    pv.add(block(hx, hx + 0.02, (dy0 + dy1) / 2 - 0.1, (dy0 + dy1) / 2 + 0.1, Math.min(sg * 0.012, sg * 0.04), Math.max(sg * 0.012, sg * 0.04), M.steel));
    pv.userData.door = { kind: 'rot', isOpen: false, closed: 0, opened: -side * sg * 1.5 };
    pv.traverse((m) => { if (m.isMesh) { m.userData.pass = true; m.userData.doorPart = true; } });
    G.add(pv);
  }
}

function makePaint(list) {
  const xs = new Set(), zs = new Set();
  for (const { r } of list) { xs.add(r[0]); xs.add(r[1]); zs.add(r[2]); zs.add(r[3]); }
  const bx = [...xs], bz = [...zs];
  return {
    breaks: (horiz) => (horiz ? bx : bz),
    at(x, z) { for (const { r, m } of list) if (x > r[0] && x < r[1] && z > r[2] && z < r[3]) return m; return null; },
  };
}
function mould(G, pts, y0, y1, extra = [], PM = M.post) {   // posts / nageshi / cornice following an axis-aligned room outline (any L or U shape)
  const i = 0.06, p = 0.09, ry = y0 + 2.16, cy = y1 - 0.05, q = 0.11, n = pts.length;
  let area = 0; for (let k = 0; k < n; k++) { const [ax, az] = pts[k], [bx, bz] = pts[(k + 1) % n]; area += ax * bz - bx * az; }
  const sg = Math.sign(area);
  const turn = (k) => { const a = pts[(k + n - 1) % n], b = pts[k], c = pts[(k + 1) % n]; return Math.sign((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) === sg; };   // true = convex corner
  for (let k = 0; k < n; k++) {
    const a = pts[k], b = pts[(k + 1) % n], dx = Math.sign(b[0] - a[0]), dz = Math.sign(b[1] - a[1]);
    const nx = -dz * sg, nz = dx * sg;                                      // inward normal
    const ca = turn(k), cb = turn((k + 1) % n);
    const span = (o, ea, eb) => { const s0 = [a[0] + dx * ea, a[1] + dz * ea], s1 = [b[0] - dx * eb, b[1] - dz * eb]; return [s0, s1]; };
    const box = ([s0, s1], d0, d1, yA, yB) => { const xs = [s0[0] + nx * d0, s1[0] + nx * d1, s0[0] + nx * d1, s1[0] + nx * d0], zs = [s0[1] + nz * d0, s1[1] + nz * d1, s0[1] + nz * d1, s1[1] + nz * d0];
      G.add(block(Math.min(...xs), Math.max(...xs), yA, yB, Math.min(...zs), Math.max(...zs), PM)); };
    box(span(a, ca ? 0 : -q, cb ? 0 : -q), 0, q, cy, y1 - 0.004);                                   // cornice
    box(span(a, ca ? i : -i, cb ? i : -i), i - 0.02, i + 0.02, ry, ry + 0.06);                       // nageshi rail
    if (ca) { const x = a[0] + dx * i + nx * i, z = a[1] + dz * i + nz * i; G.add(block(x - p / 2, x + p / 2, y0, y1, z - p / 2, z + p / 2, PM)); }
  }
  for (const [x, z] of extra) G.add(block(x - p / 2, x + p / 2, y0, y1, z - p / 2, z + p / 2, PM));
}
function shinkabe(G, x0, x1, z0, z1, y0, y1, extra = []) {
  // Japanese-room look from the video: wooden corner/mid posts and a head rail (nageshi) on the wall faces
  const i = 0.06, p = 0.09, ry = y0 + 2.16;   // nageshi at door-head height (never crosses a doorway)
  for (const [x, z] of [[x0 + i, z0 + i], [x1 - i, z0 + i], [x0 + i, z1 - i], [x1 - i, z1 - i], ...extra])
    G.add(block(x - p / 2, x + p / 2, y0, y1, z - p / 2, z + p / 2, M.post));
  G.add(block(x0 + i, x1 - i, ry, ry + 0.06, z0 + i - 0.02, z0 + i + 0.02, M.post), block(x0 + i, x1 - i, ry, ry + 0.06, z1 - i - 0.02, z1 - i + 0.02, M.post));
  G.add(block(x0 + i - 0.02, x0 + i + 0.02, ry, ry + 0.06, z0 + i, z1 - i, M.post), block(x1 - i - 0.02, x1 - i + 0.02, ry, ry + 0.06, z0 + i, z1 - i, M.post));
  const cy = y1 - 0.05;   // ceiling cornice (mawaribuchi)
  const q = 0.11;   // cornice proud of every wall face (inner walls 0.05, outer 0.08) — no coplanar faces
  G.add(block(x0, x1, cy, y1 - 0.004, z0, z0 + q, M.post), block(x0, x1, cy, y1 - 0.004, z1 - q, z1, M.post), block(x0, x0 + q, cy, y1 - 0.004, z0, z1, M.post), block(x1 - q, x1, cy, y1 - 0.004, z0, z1, M.post));
}
// freestanding item that keeps its real size when the plan is scaled: children are added in world
// coordinates; the group recentres itself on first render-independent call (see finishFixed)
const FIXED = [];
function fixed(G) { const g = group('Item'); G.add(g); FIXED.push(g); return g; }
function finishFixed() {
  for (const g of FIXED) if (g.userData.door) g.traverse((m) => { if (m.isMesh) { m.userData.pass = true; m.userData.doorPart = true; } });
  for (const g of FIXED) {
    let cx = 0, cz = 0, n = 0;
    g.traverse(o => { if (o.isMesh) { let x = 0, z = 0; for (let p = o; p && p !== g; p = p.parent) { x += p.position.x; z += p.position.z; } cx += x; cz += z; n++; } });
    if (!n) continue; cx /= n; cz /= n;
    for (const c of g.children) { c.position.x -= cx; c.position.z -= cz; }
    g.position.set(cx, 0, cz); g.scale.set(1 / PLAN_SCALE, 1, 1 / PLAN_SCALE);
  }
  FIXED.length = 0;
}

function table(G, cx, cz, w, d, h, y0, mat = M.wood, top = mat) {
  G.add(block(cx - w / 2, cx + w / 2, y0 + h - 0.04, y0 + h, cz - d / 2, cz + d / 2, top));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = cx + sx * (w / 2 - 0.07), z = cz + sz * (d / 2 - 0.07);
    G.add(block(x - 0.025, x + 0.025, y0, y0 + h - 0.04, z - 0.025, z + 0.025, mat));
  }
}
function chair(G0, cx, cz, face, y0, pad = M.wood) {   // light-wood frame, padded seat + back panel (새 영상 부엌); click → tucks under the table
  const G = fixed(G0), s = 0.42, fr = M.tableTop;
  G.userData.door = { kind: 'tuck', isOpen: false, dz: face * 0.22 };
  G.add(block(cx - s / 2, cx + s / 2, y0 + 0.42, y0 + 0.47, cz - s / 2, cz + s / 2, pad));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = cx + sx * (s / 2 - 0.03), z = cz + sz * (s / 2 - 0.03);
    G.add(block(x - 0.02, x + 0.02, y0, y0 + (sz === -face ? 0.92 : 0.42), z - 0.02, z + 0.02, fr));
  }
  const bz = cz - face * (s / 2 - 0.03);
  G.add(block(cx - s / 2 + 0.05, cx + s / 2 - 0.05, y0 + 0.62, y0 + 0.88, bz - 0.02, bz + 0.02, pad));
}
function chairX(G0, cx, cz, face, y0, pad = M.wood) {    // chair facing ±x (face = +1 → sitter looks toward +x)
  const G = fixed(G0), s = 0.42;
  G.add(block(cx - s / 2, cx + s / 2, y0 + 0.42, y0 + 0.47, cz - s / 2, cz + s / 2, pad));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = cx + sx * (s / 2 - 0.03), z = cz + sz * (s / 2 - 0.03);
    G.add(block(x - 0.02, x + 0.02, y0, y0 + 0.42, z - 0.02, z + 0.02, M.tableTop));
  }
  const bx = cx - face * (s / 2 - 0.02);
  G.add(block(bx - 0.025, bx + 0.025, y0 + 0.47, y0 + 0.92, cz - s / 2, cz + s / 2, M.tableTop));
  G.add(block(bx - 0.03 + face * 0.03, bx + 0.03 * face + 0.0, y0 + 0.6, y0 + 0.85, cz - s / 2 + 0.03, cz + s / 2 - 0.03, pad));
}
function chairE(G0, cx, cz, face, y0, pad = M.wood, tuck = false) {    // kitchen chair turned to face ±x (same as chair())
  const G = fixed(G0), s = 0.42, fr = M.tableTop;
  if (tuck) G.userData.door = { kind: 'tuck', isOpen: false, dx: face * 0.22 };
  G.add(block(cx - s / 2, cx + s / 2, y0 + 0.42, y0 + 0.47, cz - s / 2, cz + s / 2, pad));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = cx + sx * (s / 2 - 0.03), z = cz + sz * (s / 2 - 0.03);
    G.add(block(x - 0.02, x + 0.02, y0, y0 + (sx === -face ? 0.92 : 0.42), z - 0.02, z + 0.02, fr));
  }
  const bx = cx - face * (s / 2 - 0.03);
  G.add(block(bx - 0.02, bx + 0.02, y0 + 0.62, y0 + 0.88, cz - s / 2 + 0.05, cz + s / 2 - 0.05, pad));
}
function officeChair(G0, cx, cz, face, y0) {
  const G = fixed(G0);
  G.add(cyl(cx, y0, cz, 0.28, 0.03, M.darkMetal, 5));
  G.add(cyl(cx, y0 + 0.03, cz, 0.03, 0.4, M.darkMetal, 8));
  G.add(block(cx - 0.24, cx + 0.24, y0 + 0.43, y0 + 0.51, cz - 0.24, cz + 0.24, M.officeBlue));
  const bx = cx - face * 0.25;
  G.add(block(bx - 0.03, bx + 0.03, y0 + 0.55, y0 + 1.05, cz - 0.22, cz + 0.22, M.officeBlue));
}
function cushion(G0, cx, cz, y0, mat = M.cushion) {
  const G = fixed(G0);
  G.add(block(cx - 0.27, cx + 0.27, y0, y0 + 0.07, cz - 0.27, cz + 0.27, mat));
}

// ---- clickable furniture parts (사용자 요청: 수납장·가전 클릭하면 열림) ----
// face 'z+','z-','x+','x-' = outward normal; c = face coordinate; u0..u1 along the face, y0..y1 height
function markDoor(P) { P.name = 'Door'; P.traverse((m) => { if (m.isMesh) { m.userData.pass = true; m.userData.doorPart = true; } }); return P; }
function door2(G, face, u0, u1, y0, y1, c, hingeHi, mat, handleMat = null, interior = M.darkMetal) {
  const n = face[1] === '+' ? 1 : -1, zf = face[0] === 'z', P = new THREE.Group(), h = hingeHi ? u1 : u0;
  if (interior) G.add(zf ? block(u0 + 0.01, u1 - 0.01, y0 + 0.01, y1 - 0.01, Math.min(c, c + n * 0.003), Math.max(c, c + n * 0.003), interior) : block(Math.min(c, c + n * 0.003), Math.max(c, c + n * 0.003), y0 + 0.01, y1 - 0.01, u0 + 0.01, u1 - 0.01, interior));
  const t0 = n * 0.004, t1 = n * 0.022, lo = Math.min(t0, t1), hi = Math.max(t0, t1), a = u0 - h, b = u1 - h, fe = hingeHi ? a + 0.05 : b - 0.05;
  if (zf) { P.position.set(h, 0, c); P.add(block(a, b, y0, y1, lo, hi, mat)); if (handleMat) P.add(block(fe - 0.02, fe + 0.02, (y0 + y1) / 2 - 0.05, (y0 + y1) / 2 + 0.05, Math.min(t1, t1 + n * 0.015), Math.max(t1, t1 + n * 0.015), handleMat)); }
  else { P.position.set(c, 0, h); P.add(block(lo, hi, y0, y1, a, b, mat)); if (handleMat) P.add(block(Math.min(t1, t1 + n * 0.015), Math.max(t1, t1 + n * 0.015), (y0 + y1) / 2 - 0.05, (y0 + y1) / 2 + 0.05, fe - 0.02, fe + 0.02, handleMat)); }
  const ang = 1.6 * (zf ? (hingeHi ? n : -n) : (hingeHi ? -n : n));
  P.userData.door = { kind: 'rot', isOpen: false, closed: 0, opened: ang };
  G.add(markDoor(P)); return P;
}
function drawer2(G, face, u0, u1, y0, y1, c, depth, mat, handleMat = M.handleCut) {
  const n = face[1] === '+' ? 1 : -1, zf = face[0] === 'z', P = new THREE.Group(), d = depth - 0.04;
  const um = (u0 + u1) / 2, ym = y0 + (y1 - y0) * 0.65;
  if (zf) {
    P.add(block(u0 + 0.004, u1 - 0.004, y0 + 0.004, y1 - 0.004, Math.min(c, c + n * 0.018), Math.max(c, c + n * 0.018), mat));
    P.add(block(u0 + 0.03, u1 - 0.03, y0 + 0.02, y0 + 0.035, Math.min(c, c - n * d), Math.max(c, c - n * d), M.woodLight));     // drawer bottom
    for (const x of [u0 + 0.03, u1 - 0.045]) P.add(block(x, x + 0.015, y0 + 0.02, y1 - 0.05, Math.min(c, c - n * d), Math.max(c, c - n * d), M.woodLight));
    P.add(block(um - 0.08, um + 0.08, ym - 0.018, ym + 0.018, Math.min(c + n * 0.018, c + n * 0.022), Math.max(c + n * 0.018, c + n * 0.022), handleMat));
  } else {
    P.add(block(Math.min(c, c + n * 0.018), Math.max(c, c + n * 0.018), y0 + 0.004, y1 - 0.004, u0 + 0.004, u1 - 0.004, mat));
    P.add(block(Math.min(c, c - n * d), Math.max(c, c - n * d), y0 + 0.02, y0 + 0.035, u0 + 0.03, u1 - 0.03, M.woodLight));
    for (const z of [u0 + 0.03, u1 - 0.045]) P.add(block(Math.min(c, c - n * d), Math.max(c, c - n * d), y0 + 0.02, y1 - 0.05, z, z + 0.015, M.woodLight));
    P.add(block(Math.min(c + n * 0.018, c + n * 0.022), Math.max(c + n * 0.018, c + n * 0.022), ym - 0.018, ym + 0.018, um - 0.08, um + 0.08, handleMat));
  }
  P.userData.door = { kind: zf ? 'moveZ' : 'moveX', isOpen: false, d: n * Math.min(0.32, depth * 0.7) };
  G.add(markDoor(P)); return P;
}
function lid2(G, x0, x1, y, zb, zf, mat) {   // top lid hinged at the back edge zb (front zf > zb), lifts up
  const P = new THREE.Group(); P.position.set(0, y, zb); P.add(block(x0, x1, 0, 0.015, 0, zf - zb, mat));
  P.userData.door = { kind: 'rotX', isOpen: false, closed: 0, opened: -1.35 }; G.add(markDoor(P)); return P;
}
function chest(G, x0, x1, z0, z1, y0, h, front, mat = M.wood) {
  // front: 'x+','x-','z+','z-' — every drawer slides out on click
  G.add(block(x0, x1, y0, y0 + h, z0, z1, mat));
  const n = Math.max(2, Math.round(h / 0.24)), dh = h / n, zf = front[0] === 'z', wide = zf ? x1 - x0 : z1 - z0, two = wide > 0.7;
  const c = zf ? (front[1] === '+' ? z1 : z0) : (front[1] === '+' ? x1 : x0), depth = zf ? z1 - z0 : x1 - x0, A = zf ? x0 : z0, B = zf ? x1 : z1;
  for (let i = 0; i < n; i++) {
    const y = y0 + i * dh, cols = two && i === n - 1 ? 2 : 1, cw = (B - A) / cols;
    for (let k = 0; k < cols; k++) drawer2(G, front, A + k * cw, A + (k + 1) * cw, y, y + dh, c, depth, mat);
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
  // 1F: L-shaped roof (back row + front block), wrapping the 2F; wood plank ceilings indoors
  const p1 = deg(17), ye1 = W1 - 0.6 * Math.tan(p1) + 0.07;
  const R1s = [[AX0 - 0.6, EX1 + 0.6, NZ - 0.6, LZ0 + 0.6], [LX - 0.6, HX1 + 0.6, SZ, LZ1 + 0.6], [HX1 - 0.2, TX1 + 0.6, SZ, TZ1 + 0.6]];
  r1.add(roofField({ rects: R1s, ye: ye1, pitch: p1,
    clip: [[F2.x0 - 0.07, F2.x1 + 0.07, F2.z0 - 0.07, F2.z1 + 0.07], [F2.x1 - 0.1, F2.wx1 + 0.07, F2.wz0 - 0.07, F2.z1 + 0.07]],   // roof stops at the 2F outer wall face (never shows inside the wall / door sills)
    holes: [[SX0 - 0.05, SX1 + 0.1, SVZ0 - 0.05, STB + 0.05]],
    inner: [[AX0, KX1, NZ, LZ0], [KX1, EX1, WZ, SZ], [HX0, TX1, SZ, TZ1], [LX, HX0, LZ0, LZ1], [HX0, HX1, TZ1, GZF]] }));
  const G1 = group('Gutters1'); gutters(G1, R1s, ye1); r1.add(G1);
  downspout(G1, HX1 + 0.6, LZ1 + 0.6, HX1 + 0.1, GZF + 0.1, ye1 - 0.1);
  downspout(G1, LX - 0.6, LZ1 + 0.6, LX - 0.1, LZ1 + 0.1, ye1 - 0.1);
  downspout(G1, AX0 - 0.6, NZ - 0.6, AX0 - 0.1, NZ - 0.1, ye1 - 0.1);
  downspout(G1, EX1 + 0.6, NZ - 0.6, EX1 + 0.1, WZ - 0.1, ye1 - 0.1);

  // 2F: L-shaped hip roof over the main block + stair wing
  const p2 = deg(27), ye2 = W2 - 0.7 * Math.tan(p2) + 0.07;   // roof clears the wall tops (no white wall-top ring through the roof)
  const R2s = [[F2.x0 - 0.7, F2.x1 + 0.7, F2.z0 - 0.7, F2.z1 + 0.7], [F2.x1 - 0.7, F2.wx1 + 0.7, F2.wz0 - 0.7, F2.z1 + 0.7]];
  const roof2 = roofField({ rects: R2s, ye: ye2, pitch: p2, inner: [F2C, F2W], holes: [] });
  r2.add(roof2);
  const G2 = group('Gutters2'); gutters(G2, R2s, ye2); r2.add(G2);
  downspout(G2, F2.wx1 + 0.7, F2.z1 + 0.7, F2.wx1 + 0.1, F2.z1 + 0.1, ye2 - 0.1, ye1 + 0.35);
  downspout(G2, F2.x0 - 0.7, F2.z1 + 0.7, F2.x0 - 0.1, F2.z1 + 0.1, ye2 - 0.1, ye1 + 0.45);
  // TV antenna on the main ridge
  const ax = (F2.x0 + F2.x1) / 2, az = (F2.z0 + F2.z1) / 2, ay = ye2 + ((F2.x1 - F2.x0) / 2 + 0.7) * Math.tan(p2);
  const A = group('Antenna');
  A.add(cyl(ax, ay - 0.2, az, 0.03, 1.8, M.darkMetal, 8));
  const by = ay + 1.5;
  A.add(beam([ax - 0.7, by, az], [ax + 0.7, by, az], 0.03, 0.03, M.darkMetal));
  for (let i = 0; i < 8; i++) { const x = ax - 0.65 + i * 0.18, l = 0.5 - i * 0.03; A.add(beam([x, by, az - l / 2], [x, by, az + l / 2], 0.015, 0.015, M.darkMetal)); }
  r2.add(A);
}

/* ------------------------------------------------------------------ */
/*  site — blueprint layout (garden west + front, carport beside the  */
/*  hall), with a bit more garden than the drawing (videos)            */
/* ------------------------------------------------------------------ */
function buildSite(s) {
  const G = group('Site_Ground'), F = group('Site_Fence'), Gd = group('Site_Garden'), C = group('Site_Carport');
  s.add(G, F, Gd, C);
  const LX0 = -7.7, LX1 = 7.3, LZ0s = -5.4, FZ = 6.4;   // front yard widened (사용자 요청)   // east passage widened (사용자 요청)   // back yard widened (사용자 요청)   // lot traced from the blueprint (도면 대지 경계)
  const CH0 = [LX0, FZ - 1.4], CH1 = [-5.8, FZ];               // chamfered front-west corner (도면 사선)

  G.add(block(-17, 17, -0.7, -0.02, -8.5, FZ + 6.5, M.plinth, { cast: false }));
  G.add(block(LX0, LX1, -0.02, 0.0, LZ0s, FZ, M.grass, { cast: false }));
  G.add(prism([[LX0 - 0.01, CH0[1]], [LX0 - 0.01, FZ + 0.01], [CH1[0], FZ + 0.01]], 0.0, 0.012, M.concrete));   // outside the chamfered corner: pavement, not lawn
  G.add(block(-17, 17, -0.02, 0.06, FZ, FZ + 1.1, M.concrete, { cast: false }));
  G.add(block(-17, 17, -0.02, 0.0, FZ + 1.1, FZ + 5.5, M.asphalt, { cast: false }));
  for (const z of [FZ + 1.35, FZ + 5.25]) G.add(block(-17, 17, 0.0, 0.004, z - 0.06, z + 0.06, M.roadLine, { cast: false }));
  G.add(block(HX1 + 0.05, LX1 - 0.15, 0.0, 0.02, TZ1 + 0.05, FZ, M.concrete, { cast: false }));     // carport slab (도면 차고)
  G.add(block(TX1 + 0.05, LX1 - 0.15, 0.0, 0.02, LZ0s + 0.15, TZ1 + 0.05, M.concrete, { cast: false }));
  G.add(block(HX0 + 0.05, HX1 - 0.05, 0.0, 0.2, GZF, GZF + 0.55, M.tileGray));                       // porch
  G.add(block(HX0 + 0.05, HX1 - 0.05, 0.0, 0.1, GZF + 0.55, GZF + 0.8, M.tileGray));
  G.add(block(1.75, 3.0, 0.0, 0.025, GZF + 0.8, FZ, M.paving, { cast: false }));                     // path to the gate
  G.add(block(-1.95, 0.85, 0.0, 0.3, LZ1 + 0.02, LZ1 + 0.55, M.deck));                               // engawa deck under the big window (도면 남쪽 띠)
  for (let x = -1.9; x < 0.8; x += 0.15) G.add(block(x, x + 0.01, 0.3, 0.302, LZ1 + 0.02, LZ1 + 0.55, M.woodDark, { cast: false }));
  { const ex0 = AX0 - 0.42, ex1 = AX0 - 0.06, ez0 = -2.45, ez1 = -0.95, ey = 0.32;               // wooden engawa bench under the 안방 glass door (새 영상 2:51)
    for (let x = ex0; x < ex1 - 0.02; x += 0.09) G.add(block(x, x + 0.075, ey - 0.03, ey, ez0, ez1, M.deck));
    for (const z of [ez0 + 0.06, (ez0 + ez1) / 2, ez1 - 0.06]) G.add(block(ex0 + 0.02, ex1 - 0.02, 0, ey - 0.03, z - 0.035, z + 0.035, M.deck)); }

  const bw = (x0, x1, z0, z1, h) => { F.add(block(x0, x1, 0, h, z0, z1, M.block)); F.add(block(x0 - 0.02, x1 + 0.02, h, h + 0.05, z0 - 0.02, z1 + 0.02, M.blockCap)); };
  bw(LX0, LX0 + 0.15, LZ0s, CH0[1], 1.8);
  bw(LX0, LX1 - 0.15, LZ0s, LZ0s + 0.15, 1.8);
  F.add(block(LX1 - 0.15, LX1, 0, 1.6, LZ0s, FZ, M.blockGray), block(LX1 - 0.17, LX1 + 0.02, 1.6, 1.65, LZ0s, FZ, M.concrete));
  const GX0 = 0.85, GX1 = 1.55, GX2 = 3.4;   // wide brick pier GX0..GX1 (새 영상 0:30)                  // gate pier | opening (in front of the door) | pier
  // front wall (새 영상 0:00 / 0:30 크롭): stone columns of stacked blocks; between them a two-course low stone wall with a
  // hedge on top reaching the column height (open top); brick only at the gate piers
  { const hz0 = FZ - 0.18, hz1 = FZ, CW = 0.5, CHt = 1.32, LW = 0.45, x0 = CH1[0], x1 = GX0 - CW;
    const n = Math.max(1, Math.round((x1 - x0) / 2.1)), cols = [];
    for (let i = 0; i <= n; i++) cols.push(x0 + (i * (x1 - x0)) / n);
    for (const cx of cols) {
      F.add(block(cx, cx + CW, 0, CHt, hz0 - 0.02, hz1 + 0.02, M.block));
      for (let y = 0.33; y < CHt - 0.1; y += 0.33) F.add(block(cx, cx + CW, y - 0.006, y + 0.006, hz1 + 0.02, hz1 + 0.025, M.blockJoint));   // block courses
    }
    for (let i = 0; i < cols.length - 1; i++) {
      const a = cols[i] + CW, b = cols[i + 1];
      F.add(block(a, b, 0, LW, hz0, hz1, M.block), block(a, b, LW / 2 - 0.006, LW / 2 + 0.006, hz1, hz1 + 0.005, M.blockJoint));
      F.add(block(a, b, LW, CHt - 0.04, hz0 + 0.01, hz1 - 0.01, M.hedgeBox));
    }
    const WH = 1.3; void WH;
    const dxc = CH1[0] - CH0[0], dzc = CH1[1] - CH0[1], L = Math.hypot(dxc, dzc);       // chamfer segment
    for (const [y0, y1, m] of [[0, WH, M.block], [WH, WH + 0.05, M.blockCap]]) { const c = block(-L / 2, L / 2, y0, y1, -0.075, 0.075, m); c.position.set((CH0[0] + CH1[0]) / 2, (y0 + y1) / 2, (CH0[1] + CH1[1]) / 2 - 0.075); c.rotation.y = -Math.atan2(dzc, dxc); F.add(c); } }
  F.add(block(GX0, GX1, 0, 1.55, FZ - 0.3, FZ + 0.05, M.brick), block(GX0 - 0.02, GX1 + 0.02, 1.55, 1.6, FZ - 0.32, FZ + 0.07, M.blockCap));   // brick pier + nameplate + intercom (새 영상 0:30)
  F.add(block(GX0 + 0.14, GX1 - 0.14, 1.06, 1.36, FZ + 0.05, FZ + 0.065, M.black), block(GX0 + 0.16, GX1 - 0.16, 1.08, 1.34, FZ + 0.065, FZ + 0.07, M.nameplate));   // framed nameplate
  for (let i = 0; i < 4; i++) F.add(block(GX0 + 0.2 + (i ? 0.08 : 0), GX1 - 0.22, 1.29 - i * 0.055, 1.31 - i * 0.055, FZ + 0.07, FZ + 0.072, M.black));
  F.add(block(GX0 + 0.27, GX1 - 0.27, 0.72, 0.9, FZ + 0.05, FZ + 0.08, M.white), block(GX0 + 0.31, GX1 - 0.31, 0.76, 0.84, FZ + 0.08, FZ + 0.082, M.darkMetal));
  { const gw = (GX2 - GX1) / 2 - 0.02, gz = FZ - 0.1;          // wooden louvered double gate, hinged on the piers (click: opens inward)
    for (const [hx, sg] of [[GX1 + 0.01, 1], [GX2 - 0.01, -1]]) {
      const pv = group('Door'); pv.position.set(hx, 0, gz);
      const a = sg > 0 ? 0 : -gw, b = sg > 0 ? gw : 0;
      pv.add(block(a, b, 0.08, 1.3, -0.025, 0.025, M.woodLight));
      for (let y = 0.35; y < 1.2; y += 0.07) pv.add(block(a + 0.08, b - 0.08, y, y + 0.03, 0.025, 0.04, M.trim));
      pv.userData.door = { kind: 'rot', isOpen: false, closed: 0, opened: sg * 1.35 };
      pv.traverse(m => { if (m.isMesh) { m.userData.pass = true; m.userData.doorPart = true; } }); F.add(pv);
    } }
  { const mx = GX1 - 0.17, mz = FZ - 0.2;                                          // small red post box on a thin post, back corner of the pier (새 영상 0:30)
    F.add(cyl(mx, 1.6, mz, 0.015, 0.12, M.darkMetal, 8));
    F.add(block(mx - 0.1, mx + 0.1, 1.72, 1.92, mz - 0.07, mz + 0.07, M.postRed));
    const top = cyl(mx, 1.92, mz, 0.1, 0.14, M.postRed, 16); top.rotation.x = Math.PI / 2; top.scale.set(1, 1, 0.45); top.position.y = 1.92; F.add(top);
    F.add(block(mx - 0.06, mx + 0.06, 1.85, 1.865, mz + 0.07, mz + 0.075, M.black)); }
  F.add(block(GX2, GX2 + 0.35, 0, 1.55, FZ - 0.25, FZ + 0.05, M.brick), block(GX2 - 0.02, GX2 + 0.37, 1.55, 1.6, FZ - 0.27, FZ + 0.07, M.blockCap));
  { const LZ = FZ - 0.08, LH = 1.5, lx0 = GX2 + 0.4, lx1 = LX1 - 0.2, Lw = lx1 - lx0;     // yellow scissor gate (새 영상 0:27)
    F.add(block(lx1, lx1 + 0.08, 0, LH + 0.05, LZ - 0.06, LZ + 0.06, M.lattice));                 // fixed post (east)
    const lg = group('Door'); lg.position.set(lx1, 0, LZ);                                       // folds toward the post
    lg.add(block(-Lw, -Lw + 0.07, 0, LH, -0.05, 0.05, M.lattice));                                 // leading handle post
    lg.add(block(-Lw, 0, LH - 0.04, LH, -0.03, 0.03, M.lattice), block(-Lw, 0, 0.06, 0.1, -0.03, 0.03, M.lattice));
    const n = Math.round(Lw / 0.42);
    for (let i = 0; i < n; i++) { const x = -Lw + (i * Lw) / n, x2 = -Lw + ((i + 1) * Lw) / n;
      lg.add(beam([x, 0.1, 0], [x2, LH - 0.04, 0], 0.035, 0.02, M.lattice)); lg.add(beam([x2, 0.1, 0.02], [x, LH - 0.04, 0.02], 0.035, 0.02, M.lattice)); }
    lg.add(cyl(-Lw + 0.03, 0, 0, 0.04, 0.05, M.darkMetal, 8));
    { const hit = block(-Lw, 0, 0, LH, -0.06, 0.06, M.lattice); hit.visible = false; lg.add(hit); }   // invisible click target over the whole lattice (the gaps were unclickable)
    lg.userData.door = { kind: 'scale', isOpen: false, closed: 1, opened: 0.1 };
    lg.traverse((m) => { if (m.isMesh) { m.userData.pass = true; m.userData.doorPart = true; } }); F.add(lg); }

  { const lx = 1.3, lz = LZ1 + 0.1;                                                  // wall lamp beside the door
    F.add(block(lx - 0.05, lx + 0.05, 1.75, 2.0, LZ1 + 0.02, LZ1 + 0.05, M.woodDark));
    F.add(cyl(lx, 1.78, lz, 0.05, 0.2, M.white, 14), cyl(lx, 1.86, lz, 0.052, 0.035, M.woodDark, 14)); }
  // garden (도면: 흰둥이집 앞 안방, 화단 by the living, 빨래줄 west, trees)
  Gd.add(tree(-7.0, -4.75, 0.8, 0), tree(-6.75, 4.55, 0.95, 1), tree(0.9, FZ - 0.65, 0.7, 2));   // 도면 나무 위치 (개집 옆 작은 나무는 영상에 없어 제외)
  { const fx0 = LX - 0.6, fx1 = LX - 0.06, fz0 = 1.0, fz1 = 3.45, fh = 0.12, e = 0.05;      // 화단: brick edging, soil, dense red/white/yellow flowers (새 영상 2:36–2:45)
    Gd.add(block(fx0, fx1, 0, fh, fz0, fz0 + e, M.brick), block(fx0, fx1, 0, fh, fz1 - e, fz1, M.brick), block(fx0, fx0 + e, 0, fh, fz0, fz1, M.brick));
    Gd.add(block(fx0 + e, fx1, 0, fh - 0.02, fz0 + e, fz1 - e, M.soil, { cast: false }));
    const FL = [M.flowerRed, M.flowerRed, M.flowerWhite, M.flowerYellow, M.flowerRed];
    for (let x = fx0 + e + 0.05; x < fx1 - 0.04; x += 0.09) for (let z = fz0 + e + 0.05; z < fz1 - e - 0.03; z += 0.09) {
      const hh = fh + rr(0.1, 0.24), xx = x + rr(-0.025, 0.025), zz = z + rr(-0.025, 0.025);
      Gd.add(block(xx - 0.006, xx + 0.006, fh - 0.02, hh, zz - 0.006, zz + 0.006, M.leaf[2]));
      const fl = cyl(xx, hh, zz, 0.035, 0.015, FL[Math.floor(rr(0, FL.length))], 8); Gd.add(fl);
    }
    for (let z = fz0 + 0.1; z < fz1 - 0.1; z += 0.12) Gd.add(sphere(fx0 + e + rr(0.05, 0.4), fh + 0.05, z, 0.07, M.leaf[2], 1)); }
  const LPX = -6.1;   // 도면 빨랫줄
  for (const z of [1.3, 3.5]) { Gd.add(cyl(LPX, 0, z, 0.035, 1.9, M.laundry, 8)); Gd.add(beam([LPX - 0.3, 1.85, z], [LPX + 0.3, 1.85, z], 0.04, 0.04, M.laundry)); }
  for (const x of [LPX - 0.2, LPX + 0.2]) Gd.add(beam([x, 1.84, 1.3], [x, 1.84, 3.5], 0.012, 0.012, M.steel));
  [[1.7, M.white], [2.2, M.quilt[0]], [2.7, M.quilt[1]]].forEach(([z, m]) => Gd.add(block(LPX - 0.21, LPX - 0.19, 1.3, 1.82, z, z + 0.4, m)));

  const dog = group('DogHouse'), dx = -4.5, dz = 0.56;                                      // doghouse: back to the 안방 wall, door facing south (새 영상 2:36–2:45)
  dog.add(block(dx - 0.35, dx + 0.35, 0, 0.55, dz - 0.42, dz + 0.42, M.white));
  dog.add(block(dx - 0.12, dx + 0.12, 0.04, 0.27, dz + 0.42, dz + 0.425, M.black));                 // arched door (새 영상 2:39)
  { const ar = cyl(dx, 0, 0, 0.12, 0.005, M.black, 20); ar.rotation.x = Math.PI / 2; ar.position.set(dx, 0.27, dz + 0.4225); dog.add(ar); }
  for (let y = 0.12; y < 0.55; y += 0.11) dog.add(block(dx - 0.35, dx + 0.35, y - 0.004, y + 0.004, dz + 0.42, dz + 0.424, M.cabinet));   // plank seams
  const gable = new THREE.Shape(); gable.moveTo(-0.35, 0); gable.lineTo(0.35, 0); gable.lineTo(0, 0.3); gable.closePath();
  for (const z of [dz - 0.42, dz + 0.4]) { const gm = mesh(new THREE.ExtrudeGeometry(gable, { depth: 0.02, bevelEnabled: false }), M.white); gm.position.set(dx, 0.55, z); dog.add(gm); }
  for (const sd of [-1, 1]) { const rf = block(-0.25, 0.25, -0.02, 0.02, -0.5, 0.5, M.dogRoof); for (let k = -0.18; k < 0.2; k += 0.09) { const ln = block(k - 0.004, k + 0.004, 0.02, 0.026, -0.5, 0.5, M.dogRoofLine); rf.add(ln); } rf.position.set(dx + sd * 0.19, 0.71, dz); rf.rotation.z = -sd * Math.atan2(0.3, 0.35); dog.add(rf); }
  { const W = group('DogHouseW'); W.position.set(dx, 0, dz); W.scale.set(1 / PLAN_SCALE, 1, 1 / PLAN_SCALE); dog.position.set(-dx, 0, -dz); W.add(dog); Gd.add(W); }   // real size, door facing west
  // plain blue dog bowl in front of the doghouse
  { const b = group('DogBowl'); b.position.set(dx - 0.55, 0, dz + 0.75); b.scale.set(1 / PLAN_SCALE, 1, 1 / PLAN_SCALE);
    b.add(cyl(0, 0, 0, 0.13, 0.07, M.bowlBlue, 20, 0.15), cyl(0, 0.065, 0, 0.11, 0.01, M.kibble, 16)); Gd.add(b); }
  // garden dog (original design: small brown shiba-type dog) — real size, wanders the garden (main.js)
  { const S = group('Dog'); S.position.set(dx - 0.9, 0, dz + 0.9); S.scale.set(1 / PLAN_SCALE, 1, 1 / PLAN_SCALE);
    const Bn = M.dogBrown, Cr = M.dogCream, body = group('DogBody'); S.add(body);
    const tor = sphere(0, 0.24, -0.02, 0.12, Bn); tor.scale.set(0.9, 0.85, 1.8); body.add(tor);          // body (faces +z)
    const bel = sphere(0, 0.2, 0.0, 0.1, Cr); bel.scale.set(0.8, 0.7, 1.6); body.add(bel);
    const head = group('DogHead'); head.position.set(0, 0.36, 0.22); body.add(head);
    head.add(sphere(0, 0, 0, 0.085, Bn));
    const sn = sphere(0, -0.02, 0.07, 0.045, Cr); sn.scale.set(0.9, 0.8, 1.2); head.add(sn);              // muzzle
    head.add(sphere(0, -0.01, 0.125, 0.014, M.black, 1));
    for (const sx of [-1, 1]) {
      const ear = cyl(sx * 0.05, 0.05, -0.01, 0.03, 0.07, Bn, 4, 0.002); ear.rotation.z = -sx * 0.25; head.add(ear);   // pointed upright ears
      head.add(sphere(sx * 0.035, 0.025, 0.07, 0.01, M.black, 1));
    }
    for (const [nm, lx, lz] of [['legFL', -0.055, 0.13], ['legFR', 0.055, 0.13], ['legBL', -0.055, -0.15], ['legBR', 0.055, -0.15]]) {
      const lg = group(nm); lg.position.set(lx, 0.17, lz); lg.add(cyl(0, -0.17, 0, 0.025, 0.17, Bn, 8)); lg.add(sphere(0, -0.165, 0.01, 0.028, Cr, 1)); body.add(lg);
    }
    const tail = group('DogTail'); tail.position.set(0, 0.32, -0.2);                                          // curled tail over the back
    tail.add(sphere(0, 0.03, -0.01, 0.035, Bn), sphere(0, 0.07, 0.02, 0.032, Bn), sphere(0, 0.08, 0.06, 0.028, Cr)); body.add(tail);
    S.traverse((m) => { if (m.isMesh) m.userData.pass = true; });
    Gd.add(S); }

  const bike = group('Bicycle'), kx = HX1 + 0.4, kz = 2.0;
  for (const z of [kz - 0.5, kz + 0.5]) { const wh = mesh(new THREE.TorusGeometry(0.32, 0.025, 8, 28), M.tire); wh.position.set(kx, 0.33, z); wh.rotation.y = Math.PI / 2; bike.add(wh); }
  bike.add(beam([kx, 0.33, kz - 0.5], [kx, 0.75, kz + 0.1], 0.04, 0.04, M.bikeRed), beam([kx, 0.33, kz + 0.5], [kx, 0.85, kz + 0.38], 0.04, 0.04, M.bikeRed));
  bike.add(beam([kx, 0.75, kz + 0.1], [kx, 0.85, kz + 0.38], 0.04, 0.04, M.bikeRed), beam([kx, 0.33, kz + 0.05], [kx, 0.75, kz + 0.1], 0.04, 0.04, M.bikeRed));
  bike.add(block(kx - 0.06, kx + 0.06, 0.8, 0.84, kz - 0.05, kz + 0.15, M.black), beam([kx - 0.25, 1.0, kz + 0.42], [kx + 0.25, 1.0, kz + 0.42], 0.03, 0.03, M.steel));
  fixed(C).add(bike);

  // green vintage car in the carport (새 영상 0:27–0:39), real size
  { const car = fixed(C), cx = 5.2, cz = 3.0, L = 3.7, Wd = 1.55, cm = M.carGreen;
    car.add(block(cx - Wd / 2, cx + Wd / 2, 0.3, 0.85, cz - L / 2, cz + L / 2, cm));
    car.add(block(cx - Wd / 2 + 0.08, cx + Wd / 2 - 0.08, 0.85, 1.35, cz - 0.75, cz + 0.65, cm));
    car.add(block(cx - Wd / 2 + 0.1, cx + Wd / 2 - 0.1, 0.9, 1.3, cz + 0.65, cz + 0.66, M.glass), block(cx - Wd / 2 + 0.1, cx + Wd / 2 - 0.1, 0.9, 1.3, cz - 0.76, cz - 0.75, M.glass));
    for (const sx of [-1, 1]) car.add(block(cx + sx * (Wd / 2 - 0.079) - 0.002, cx + sx * (Wd / 2 - 0.079) + 0.002, 0.9, 1.3, cz - 0.7, cz + 0.6, M.glass));
    for (const z of [cz - L / 2 - 0.04, cz + L / 2]) car.add(block(cx - Wd / 2, cx + Wd / 2, 0.32, 0.42, z, z + 0.04, M.steel));
    for (const sx of [-0.5, 0.5]) car.add(cyl(cx + sx * Wd * 0.75, 0.65, cz + L / 2 + 0.005, 0.09, 0.02, M.white, 12));
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const wh = cyl(cx + sx * (Wd / 2 - 0.05), 0.31, cz + sz * (L / 2 - 0.65), 0.31, 0.18, M.tire, 16); wh.rotation.z = Math.PI / 2; wh.position.y = 0.31; car.add(wh); } }
  // carport (도면 차고) — teal canopy beside the hall
  const cx0 = HX1 + 0.15, cx1 = LX1 - 0.3, cz0 = TZ1 + 0.3, cz1 = FZ - 0.4;
  const yAt = (t) => 2.6 * (1 - t) + 2.4 * t;
  for (let z = cz0 + 0.2; z <= cz1; z += 2.6) for (const x of [cx0 + 0.12, cx1 - 0.12]) C.add(block(x - 0.06, x + 0.06, 0, yAt(x > (cx0 + cx1) / 2 ? 1 : 0), z - 0.06, z + 0.06, M.carportFrame));
  C.add(block(cx1 - 0.2, cx1 - 0.04, yAt(1) - 0.12, yAt(1), cz0, cz1, M.carportFrame), block(cx0 + 0.04, cx0 + 0.2, yAt(0) - 0.12, yAt(0), cz0, cz1, M.carportFrame));
  const N = 20, pos = [], idx = [];
  for (let i = 0; i <= N; i++) { const t = i / N, x = cx0 + (cx1 - cx0) * t, y = yAt(t); pos.push(x, y, cz0, x, y, cz1); if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setIndex(idx); cg.computeVertexNormals();
  C.add(mesh(cg, M.carportRoof, { cast: false, name: 'CarportRoof' }));
  for (let z = cz0; z <= cz1 + 0.01; z += (cz1 - cz0) / 5) { const pts = []; for (let i = 0; i <= N; i++) { const t = i / N; pts.push(new THREE.Vector3(cx0 + (cx1 - cx0) * t, yAt(t) + 0.02, z)); } C.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.03, 6), M.carportFrame)); }
}
