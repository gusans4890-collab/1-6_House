// PBR materials + procedural canvas textures. Texture UVs are authored in meters
// (see boxUV in builders.js), so texture.repeat = 1 / tileSizeInMeters.
import * as THREE from 'three';

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const R = rng(20240607);
export const rr = (a, b) => a + R() * (b - a);

function makeTex(w, h, meters, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / meters[0], 1 / meters[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function speckle(g, w, h, n, a) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = R() < 0.5 ? `rgba(0,0,0,${a * R()})` : `rgba(255,255,255,${a * R()})`;
    const s = rr(1, 2.6);
    g.fillRect(R() * w, R() * h, s, s);
  }
}

// ---------- textures ----------
const roofMap = makeTex(256, 256, [1.2, 1.2], (g, w, h) => {
  g.fillStyle = '#d42a26'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) {
    const gr = g.createLinearGradient(x, 0, x + 32, 0);
    gr.addColorStop(0, '#b3201d'); gr.addColorStop(0.15, '#e2392f'); gr.addColorStop(0.85, '#d42a26'); gr.addColorStop(1, '#a51c1a');
    g.fillStyle = gr; g.fillRect(x, 0, 32, h);
  }
  speckle(g, w, h, 900, 0.05);
});

function woodTex(hue, sat, light, meters = [1.6, 1.6]) {
  return makeTex(512, 512, meters, (g, w, h) => {
    const n = 10, pw = w / n;
    for (let i = 0; i < n; i++) {
      let y = -rr(0, h);
      while (y < h) {
        const L = rr(h * 0.45, h * 0.95), l = light + rr(-6, 6);
        g.fillStyle = `hsl(${hue + rr(-3, 3)},${sat + rr(-5, 5)}%,${l}%)`;
        g.fillRect(i * pw, y, pw, L);
        g.strokeStyle = `hsla(${hue},40%,${l - 18}%,.18)`; g.lineWidth = 1;
        for (let k = 0; k < 5; k++) {
          const x = i * pw + rr(4, pw - 4);
          g.beginPath(); g.moveTo(x, y);
          g.bezierCurveTo(x + rr(-4, 4), y + L * 0.3, x + rr(-4, 4), y + L * 0.7, x + rr(-3, 3), y + L);
          g.stroke();
        }
        g.fillStyle = 'rgba(50,30,12,.45)'; g.fillRect(i * pw, y, pw, 1.5);
        y += L;
      }
      g.fillStyle = 'rgba(50,30,12,.4)'; g.fillRect(i * pw, 0, 1.5, h);
    }
  });
}
const floorWoodMap = woodTex(30, 46, 50);
const floorKitchenMap = woodTex(38, 40, 66);
const furnWoodMap = woodTex(28, 42, 42, [1.2, 1.2]);

const tatamiMap = makeTex(512, 512, [1.8, 1.8], (g) => {
  for (let m = 0; m < 2; m++) {
    const x = m * 256;
    g.fillStyle = '#d0ca86'; g.fillRect(x, 0, 256, 512);
    for (let y = 0; y < 512; y += 4) {
      g.fillStyle = `rgba(110,110,30,${0.06 + R() * 0.09})`; g.fillRect(x, y, 256, 1.6);
    }
    g.fillStyle = '#3e4d2e'; g.fillRect(x, 0, 13, 512); g.fillRect(x + 243, 0, 13, 512);
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x, 0, 256, 2);
  }
});

const blockMap = makeTex(256, 128, [0.8, 0.4], (g, w, h) => {
  g.fillStyle = '#b3a768'; g.fillRect(0, 0, w, h);   // yellow-beige blocks (집들이 영상 0:00 담장)
  for (let r = 0; r < 2; r++) {
    const off = r ? 64 : 0;
    for (let c = -1; c < 3; c++) {
      g.fillStyle = `hsl(51,${50 + rr(-4, 4)}%,${70 + rr(-3, 3)}%)`;
      g.fillRect(c * 128 + off + 3, r * 64 + 3, 122, 58);
    }
  }
  speckle(g, w, h, 900, 0.1);
});

const brickMap = makeTex(128, 64, [0.42, 0.25], (g, w, h) => {
  g.fillStyle = '#d8cfc0'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 4; r++) {
    const off = r % 2 ? 32 : 0;
    for (let c = -1; c < 3; c++) {
      g.fillStyle = `hsl(${8 + rr(-3, 3)},${48 + rr(-6, 6)}%,${41 + rr(-5, 5)}%)`;
      g.fillRect(c * 64 + off + 1.5, r * 16 + 1.5, 61, 13);
    }
  }
  speckle(g, w, h, 300, 0.12);
});

const gridTex = (meters, n, base, line, lw = 2) => makeTex(128, 128, meters, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 300, 0.05);
  g.fillStyle = line;
  for (let i = 0; i < n; i++) { const p = (i * w) / n; g.fillRect(p, 0, lw, h); g.fillRect(0, p, w, lw); }
});
const bathTileMap = gridTex([0.6, 0.6], 4, '#dcebf0', '#b9cdd3');
const genkanMap = gridTex([0.6, 0.6], 2, '#9b958a', '#7a7469', 3);
const pavingMap = gridTex([0.9, 0.9], 2, '#c9c4b9', '#a8a296', 3);

const noiseTex = (meters, base, n, a, extra) => makeTex(256, 256, meters, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  if (extra) extra(g, w, h);
  speckle(g, w, h, n, a);
});
const grassMap = noiseTex([2, 2], '#86ab5b', 600, 0.08, (g, w, h) => {
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `hsl(${88 + rr(-14, 14)},${42 + rr(-8, 10)}%,${42 + rr(-10, 12)}%)`;
    g.fillRect(R() * w, R() * h, 1.5, rr(2, 5));
  }
});
const concreteMap = noiseTex([2.5, 2.5], '#cfcbc2', 4000, 0.07);
const asphaltMap = noiseTex([3, 3], '#696b6e', 6000, 0.12);
const hedgeMap = noiseTex([0.8, 0.8], '#4c8738', 200, 0.1, (g, w, h) => {
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = `hsl(${100 + rr(-12, 12)},${45 + rr(-8, 8)}%,${32 + rr(-10, 14)}%)`;
    g.beginPath(); g.arc(R() * w, R() * h, rr(2, 6), 0, Math.PI * 2); g.fill();
  }
});
const fusumaMap = makeTex(128, 256, [0.9, 1.8], (g, w, h) => {
  g.fillStyle = '#f3f3ee'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#5fc2aa'; g.fillRect(0, h * 0.36, w, h * 0.13);
  g.fillStyle = '#b48b5a'; g.fillRect(0, 0, 5, h); g.fillRect(w - 5, 0, 5, h); g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5);
  g.fillStyle = '#d9d9d4'; g.beginPath(); g.arc(w - 22, h * 0.52, 7, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#9a9a94'; g.lineWidth = 1.5; g.stroke();
});


const louverMap = makeTex(64, 128, [0.4, 0.4], (g, w, h) => {
  g.fillStyle = '#d8d8d4'; g.fillRect(0, 0, w, h);   // white louvered shutter (새 영상 정면)
  for (let y = 0; y < h; y += 8) { g.fillStyle = '#f7f7f4'; g.fillRect(0, y, w, 4); g.fillStyle = '#b9b9b4'; g.fillRect(0, y + 6, w, 2); }
});
const tileYellowMap = gridTex([0.5, 0.5], 2, '#f3c63c', '#c99b18', 3);
const tilePurpleMap = gridTex([0.5, 0.5], 2, '#7b64d5', '#5442a8', 3);
const tilePinkMap = gridTex([0.15, 0.15], 2, '#f0dde8', '#bba6bb', 2);   // pale pink wall tiles (집들이 영상 3:03)
const blockGrayMap = makeTex(256, 128, [0.8, 0.4], (g, w, h) => {
  g.fillStyle = '#bdb27c'; g.fillRect(0, 0, w, h);   // side / back walls: lighter cream-yellow blocks (집들이 영상 6:06)
  for (let r = 0; r < 2; r++) for (let c = -1; c < 3; c++) {
    g.fillStyle = `hsl(50,${42 + rr(-3, 3)}%,${80 + rr(-3, 3)}%)`;
    g.fillRect(c * 128 + (r ? 64 : 0) + 3, r * 64 + 3, 122, 58);
  }
  speckle(g, w, h, 1500, 0.12);
});
// small framed picture (two orange fish on blue) for the living room wall
const fishArtMap = makeTex(256, 192, [0.6, 0.45], (g, w, h) => {
  g.fillStyle = '#6b4a30'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#f4f1e8'; g.fillRect(10, 10, w - 20, h - 20);
  g.fillStyle = '#2f62b8'; g.fillRect(26, 26, w - 52, h - 52);
  g.fillStyle = '#f0a62a';
  for (const y of [h * 0.38, h * 0.64]) {
    g.beginPath(); g.ellipse(w * 0.48, y, 62, 15, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(w * 0.48 + 56, y); g.lineTo(w * 0.48 + 84, y - 16); g.lineTo(w * 0.48 + 84, y + 16); g.closePath(); g.fill();
  }
});
const deckMap = woodTex(32, 38, 58, [1.2, 1.2]);
const sidingMap = makeTex(64, 64, [1, 0.36], (g, w, h) => {
  g.fillStyle = '#f4f3ee'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(0, y + 28, w, 4); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(0, y, w, 2); }
});
const flowerArtMap = makeTex(128, 160, [0.4, 0.5], (g, w, h) => {
  g.fillStyle = '#c7a26f'; g.fillRect(0, 0, w, h); g.fillStyle = '#fbfaf4'; g.fillRect(8, 8, w - 16, h - 16);
  g.strokeStyle = '#3e8a3a'; g.lineWidth = 3;
  for (const [x, y] of [[44, 60], [74, 52], [62, 92]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2, y + 50); g.stroke(); g.fillStyle = '#e03a3a'; g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); }
});
const tilePinkFloorMap = gridTex([0.15, 0.15], 2, '#e8c8d6', '#b597a8', 2);   // purple floor tiles (bath / WC)
const tileGrayMap = gridTex([0.45, 0.45], 2, '#c9c6bf', '#a9a59c', 3);
const woodLightMap = woodTex(34, 46, 72, [1.6, 1.6]);
const ceilMap = woodTex(30, 34, 50, [1.8, 1.8]);   // brown plank ceilings (새 영상)


// ---------- materials ----------
const std = (color, roughness = 0.8, metalness = 0, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

export const M = {
  wall: std('#f6f5f1', 0.92),
  wallSiding: std('#ffffff', 0.9, 0, { map: sidingMap }),
  wallIn: std('#f8f4ea', 0.95),
  foundation: std('#aca89f', 0.95),
  slab: std('#f2efe8', 0.95),
  roof: std('#ffffff', 0.55, 0, { map: roofMap, side: THREE.DoubleSide }),
  ridge: std('#9d1a40', 0.5),
  soffit: std('#f7f6f2', 0.9),
  frame: std('#dde0e0', 0.35, 0.4),
  shutter: std('#d9dbdd', 0.6, 0.3),
  glass: new THREE.MeshStandardMaterial({ color: '#b5dbef', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.34,
    depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2 }),
  stoolGreen: std('#a8dcc4', 0.5),
  chairPink: std('#d9729e', 0.6), cupWood: std('#c3843c', 0.55), ceilKitchen: std('#d99078', 0.85),
  livingTrim: std('#ecd98a', 0.6), floorLiving: std('#72c43e', 0.85), ceilLiving: std('#d9a85a', 0.8), tvStand: std('#1d2f78', 0.3, 0.2), toyYellow: std('#f2c531', 0.7), toyCyan: std('#3cc6d4', 0.6),
  ceilHall: std('#3f80d4', 0.8), toiletNavy: std('#2c3a9a', 0.6),
  fusumaTeal: std('#169a8c', 0.6), fusumaBlue: std('#3d73d6', 0.6), navyFrame: std('#152a78', 0.5), officeChair: std('#2a58b8', 0.6),
  bathApron: std('#e9a091', 0.4),
  chestYellow: std('#ecd858', 0.55),
  bathDoorPink: std('#eaa2b6', 0.5),
  entryWood: std('#b9641f', 0.5),
  vanityPeach: std('#f1b39d', 0.5), washerLid: std('#6d6f72', 0.5), towelGreen: std('#a9d49a', 0.8), lightBar: std('#e7eccd', 0.4),
  fusumaMint: std('#bfe6cf', 0.85),
  tvOn: std('#7fc4f0', 0.3, 0, { emissive: '#4f9fe0', emissiveIntensity: 1.0 }), fridgeIn: std('#eef4f6', 0.4, 0, { emissive: '#dfefff', emissiveIntensity: 0.35 }),
  bathCeil: std('#f2e2ea', 0.8),
  tubLid: std('#e9dfb8', 0.5),
  water: new THREE.MeshStandardMaterial({ color: '#a9dcf5', roughness: 0.1, transparent: true, opacity: 0.6, emissive: '#5fb0e0', emissiveIntensity: 0.3 }),
  glassFrosted: new THREE.MeshStandardMaterial({ color: '#e8f1f4', roughness: 0.6, transparent: true, opacity: 0.8, side: THREE.DoubleSide }),
  door: std('#7a4b2c', 0.5),
  doorPanel: std('#6c4126', 0.5),
  trim: std('#a8621a', 0.6),
  floorWood: std('#ffffff', 0.55, 0, { map: floorWoodMap }),
  floorKitchen: std('#ffffff', 0.6, 0, { map: floorKitchenMap }),
  tatami: std('#dff0b8', 0.9, 0, { map: tatamiMap }),
  tileBath: std('#ffffff', 0.3, 0, { map: bathTileMap }),
  tileGenkan: std('#ffffff', 0.7, 0, { map: genkanMap }),
  paving: std('#ffffff', 0.85, 0, { map: pavingMap }),
  grass: std('#ffffff', 1, 0, { map: grassMap }),
  concrete: std('#ffffff', 0.95, 0, { map: concreteMap }),
  asphalt: std('#ffffff', 0.95, 0, { map: asphaltMap }),
  block: std('#ffffff', 0.9, 0, { map: blockMap }),
  blockCap: std('#d8cd8c', 0.8),
  brick: std('#ffffff', 0.9, 0, { map: brickMap }),
  hedge: std('#ffffff', 1, 0, { map: hedgeMap }),
  fusuma: std('#ffffff', 0.85, 0, { map: fusumaMap }),
  wood: std('#ffffff', 0.6, 0, { map: furnWoodMap }),
  woodDark: std('#6b4a30', 0.6),
  woodLight: std('#ddb987', 0.6),
  gate: std('#d8c58c', 0.7),
  lattice: std('#e6c22c', 0.6),
  leaf: [std('#4f8b3b', 0.9), std('#5f9c44', 0.9), std('#3f7a33', 0.9), std('#6aa84d', 0.9)],
  trunk: std('#7a5a3c', 0.9),
  soil: std('#6b5340', 1),
  flowers: [std('#e85d6a', 0.7), std('#f2c94c', 0.7), std('#f4f1ea', 0.7), std('#b77ad6', 0.7)],
  white: std('#fbfaf7', 0.5),
  appliance: std('#f1f1ee', 0.3, 0.1),
  cabinet: std('#efe8da', 0.6),
  counter: std('#cfd4d6', 0.25, 0.8),
  black: std('#262626', 0.45),
  screen: std('#15181c', 0.15, 0.3),
  steel: std('#c4c9cd', 0.3, 0.85),
  darkMetal: std('#4a4d50', 0.4, 0.7),
  mirror: std('#c9dbe6', 0.1, 0.0, { emissive: '#a9c3d4', emissiveIntensity: 0.55 }),
  water: new THREE.MeshStandardMaterial({ color: '#7fc0da', roughness: 0.05, transparent: true, opacity: 0.75 }),
  futon: std('#f6f3ec', 0.95),
  quilt: [std('#d9574a', 0.9), std('#5b7fb8', 0.9), std('#e6b84c', 0.9)],
  cushion: std('#c75a48', 0.9),
  cushion2: std('#5f7fa6', 0.9),
  rug: std('#d9cdb4', 1),
  books: ['#b04a3c', '#3f6696', '#e0b64a', '#5a8a5a', '#efe6d4', '#2f3a4a', '#9a6a9e', '#d77a3e'].map(c => std(c, 0.7)),
  carportRoof: new THREE.MeshStandardMaterial({ color: '#2f6fc4', roughness: 0.4, transparent: true, opacity: 0.85,
    side: THREE.DoubleSide, depthWrite: false }),
  carportFrame: std('#e5e4df', 0.4, 0.6),
  car: new THREE.MeshPhysicalMaterial({ color: '#2b3038', roughness: 0.35, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.15 }),
  tire: std('#222222', 0.85),
  plinth: std('#e5e1d8', 0.9),
  plinthTop: std('#d9d5cc', 0.95),
  roadLine: std('#f5f3ee', 0.8),
  red: std('#c8402f', 0.6),
  lamp: std('#fffbea', 0.3, 0, { emissive: '#fff3c4', emissiveIntensity: 0.4 }),
  // ---- room paints & interior colours (from the video) ----
  pMint: std('#b4e2c8', 0.92), pMint2: std('#b4e2c8', 0.92), pPink: std('#f3dcd2', 0.92), pToilet: std('#e9b3d6', 0.92),
  pBlue: std('#a8d4ea', 0.92), pLav: std('#d9cbe8', 0.92), pPeri: std('#a8d4ea', 0.92), pSky: std('#cfe3ec', 0.92),
  pBathTile: std('#ffffff', 0.35, 0, { map: tilePinkMap }), pBathRose: std('#dc98bd', 0.5),
  floorGreen: std('#eef6e2', 0.9, 0, { map: tatamiMap }), floorCrimson: std('#b8644c', 0.6), floorBlue: std('#4a7ab6', 0.9), carpetGreen: std('#7fae86', 0.9),
  floorWoodLight: std('#ffffff', 0.55, 0, { map: woodLightMap }), tilePinkFloor: std('#ffffff', 0.4, 0, { map: tilePinkFloorMap }), tileGray: std('#ffffff', 0.7, 0, { map: tileGrayMap }),
  carpetBlue: std('#4a7ab6', 0.9), stairBlue: std('#4f81bf', 0.9), accordion: std('#a8306e', 0.6), dogRoofLine: std('#2552a8', 0.5), flowerRed: std('#d8322b', 0.7), flowerWhite: std('#f6f4ee', 0.7), flowerYellow: std('#f2c631', 0.7), blockJoint: std('#b5ad97', 0.9), postRed: std('#e4572e', 0.4), nameplate: std('#f6f6f2', 0.5), microBeige: std('#bfe2cc', 0.45), microBeige2: std('#a9d4bb', 0.45), dogBrown: std('#f7f6f2', 0.85), dogCream: std('#ffffff', 0.9), bowlBlue: std('#3f74c9', 0.35), kibble: std('#a8613a', 0.9), brass: std('#c9a44c', 0.35, 0.7), wicker: std('#c9a46a', 0.9), fusumaPaper: std('#c4e8e2', 0.85), hedgeBox: std('#ffffff', 0.95, 0, { map: hedgeMap }), fusumaBand: std('#5fc2aa', 0.8), trimLight: std('#c49a68', 0.6), pull: std('#cfcfca', 0.4, 0.3), handleCut: std('#3a2618', 0.8), cardboard: std('#d8bd8a', 0.85), carGreen: std('#4cb493', 0.35, 0.2), furnBrown: std('#8d5d3d', 0.55), vanityWood: std('#d0844e', 0.55), cream: std('#f2e3a4', 0.6), deskWood: std('#e6cfa2', 0.55), crt: std('#55595e', 0.5),
  tileYellow: std('#ffffff', 0.6, 0, { map: tileYellowMap }), tilePurple: std('#ffffff', 0.35, 0, { map: tilePurpleMap }),
  kCab: std('#e6dc98', 0.5), kTop: std('#e4e2dc', 0.3), fridge: std('#f4f5f5', 0.3, 0.1), tableTop: std('#d9b07a', 0.5),
  chairRed: std('#d9594c', 0.6), woodDark2: std('#74482e', 0.6), orange: std('#f2e3a4', 0.55), knobGreen: std('#3aa64a', 0.5),
  doorIn: std('#c27a33', 0.55), frameDark: std('#3b2a2c', 0.5), post: std('#e6c49c', 0.6), maroon: std('#8a2333', 0.6), laundry: std('#3f8f4a', 0.5),
  flowerArt: std('#ffffff', 0.6, 0, { map: flowerArtMap }), tokonoma: std('#b8701f', 0.6),
  glassTeal: new THREE.MeshStandardMaterial({ color: '#f2efe6', roughness: 0.5, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }),
  tub: std('#f0e4be', 0.35), yellow: std('#e8dcb6', 0.5), washer: std('#f3f3f0', 0.35, 0.1), potGreen: std('#3c6fd0', 0.35),
  louver: std('#ffffff', 0.5, 0.3, { map: louverMap }), gutter: std('#8e1d3f', 0.45, 0.2),
  deck: std('#ffffff', 0.7, 0, { map: deckMap }), blockGray: std('#ffffff', 0.9, 0, { map: blockGrayMap }),
  dogRoof: std('#2f63c9', 0.5), officeBlue: std('#6a7fd6', 0.6), bikeRed: std('#d42a2a', 0.4, 0.3),
  fishArt: std('#ffffff', 0.6, 0, { map: fishArtMap }), phone: std('#f2f2ee', 0.5),
  ceilingWood: std('#ffffff', 0.75, 0, { map: ceilMap }),   // plank ceilings (video)
};
