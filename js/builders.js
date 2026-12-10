// Geometry helpers: boxes with meter-scaled UVs, walls with openings,
// hip roofs, beams, trees. Every helper returns real meshes.
import * as THREE from 'three';
import { M, R, rr } from './materials.js';

export function group(name) { const g = new THREE.Group(); g.name = name; return g; }

export function mesh(geo, mat, { cast = true, receive = true, name } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = receive;
  if (name) m.name = name;
  return m;
}

// BoxGeometry face order: +x, -x, +y, -y, +z, -z  (4 verts each)
export function boxUV(geo, w, h, d) {
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i;
    uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]);
  }
  uv.needsUpdate = true;
}

// Axis-aligned box from min/max coordinates (order-independent).
export function block(x0, x1, y0, y1, z0, z1, mat, opts) {
  const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
  const g = new THREE.BoxGeometry(w, h, d);
  boxUV(g, w, h, d);
  const m = mesh(g, mat, opts);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return m;
}

export function cyl(x, y0, z, r, h, mat, seg = 16, rTop) {
  const m = mesh(new THREE.CylinderGeometry(rTop ?? r, r, h, seg), mat);
  m.position.set(x, y0 + h / 2, z);
  return m;
}

export function sphere(x, y, z, r, mat, detail = 2) {
  const m = mesh(new THREE.IcosahedronGeometry(r, detail), mat);
  m.position.set(x, y, z);
  return m;
}

export function beam(p1, p2, w, h, mat) {
  const a = new THREE.Vector3(...p1), b = new THREE.Vector3(...p2);
  const len = a.distanceTo(b);
  const m = mesh(new THREE.BoxGeometry(w, h, len), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.lookAt(b);
  return m;
}

/**
 * Axis-aligned wall from a=[x,z] to b=[x,z] with openings.
 * openings: { off, w, sill, h, kind: 'window'|'slide'|'door'|'entry'|'casing'|'none', shutter, frosted, panes }
 * off/w are measured along the wall from a. sill/h from the wall base y0.
 * out: +1/-1 = exterior side along the perpendicular world axis (+z/-z for walls along x, +x/-x for walls along z).
 */
export function wall({ group: G, opGroup, a, b, y0, h, t = 0.15, mat, openings = [], ext = 0, out = 0, paint }) {
  const OG = opGroup || G;
  const horiz = Math.abs(a[1] - b[1]) < 1e-6;
  const start = horiz ? a[0] : a[1];
  const L = horiz ? Math.abs(b[0] - a[0]) : Math.abs(b[1] - a[1]);
  const s = Math.sign(horiz ? b[0] - a[0] : b[1] - a[1]);
  const c = horiz ? a[1] : a[0];

  // paint: { at(x,z) -> material|null, breaks(horiz) -> world coords }  (per-room wall colour)
  const piece = (p0, p1, v0, v1) => {
    if (p1 - p0 < 1e-4 || v1 - v0 < 1e-4) return;
    let q0 = start + s * p0, q1 = start + s * p1;
    if (q0 > q1) [q0, q1] = [q1, q0];
    const cuts = [q0, q1];
    if (paint) for (const k of paint.breaks(horiz)) if (k > q0 + 1e-3 && k < q1 - 1e-3) cuts.push(k);
    cuts.sort((x, y) => x - y);
    for (let i = 0; i < cuts.length - 1; i++) {
      const u0 = cuts[i], u1 = cuts[i + 1], um = (u0 + u1) / 2;
      let m = mat;
      if (paint) {
        const d = t / 2 + 0.05;
        const pp = horiz ? paint.at(um, c + d) : paint.at(c + d, um);
        const pn = horiz ? paint.at(um, c - d) : paint.at(c - d, um);
        if (pp || pn) {
          m = [mat, mat, mat, mat, mat, mat];
          m[horiz ? 4 : 0] = pp || mat;
          m[horiz ? 5 : 1] = pn || mat;
        }
      }
      G.add(horiz
        ? block(u0, u1, y0 + v0, y0 + v1, c - t / 2, c + t / 2, m)
        : block(c - t / 2, c + t / 2, y0 + v0, y0 + v1, u0, u1, m));
    }
  };

  const ops = [...openings].sort((p, q) => p.off - q.off);
  let cur = -ext;
  for (const o of ops) {
    piece(cur, o.off, 0, h);
    const top = Math.min(o.sill + o.h, h);
    piece(o.off, o.off + o.w, top, h);
    if (o.sill > 0) piece(o.off, o.off + o.w, 0, o.sill);
    cur = o.off + o.w;
    const mid = start + s * (o.off + o.w / 2);
    const cx = horiz ? mid : c, cz = horiz ? c : mid;
    const localOut = horiz ? out : -out;
    fixture(OG, o, cx, cz, y0, t, horiz, localOut);
  }
  piece(cur, L + ext, 0, h);
}

function fixture(G, o, cx, cz, y0, t, horiz, lo) {
  if (o.kind === 'none') return;
  const f = new THREE.Group();
  f.position.set(cx, y0, cz);
  if (!horiz) f.rotation.y = -Math.PI / 2; // local +x -> world +z, local +z -> world -x
  const { w, h, sill } = o;
  const fw = 0.05, dep = t + 0.03;
  const FM = o.frameMat || M.frame;
  const fb = (x0, x1, a0, a1, mat = FM, z0 = -dep / 2, z1 = dep / 2) => f.add(block(x0, x1, a0, a1, z0, z1, mat));
  const pane = (x0, x1, a0, a1, mat = M.glass, z = 0) => f.add(block(x0, x1, a0, a1, z - 0.006, z + 0.006, mat, { cast: false }));
  const grid = (x0, x1, a0, a1, cols, rows, mat, z0 = -0.035, z1 = 0.035, bw = 0.022) => {
    for (let i = 1; i < cols; i++) { const x = x0 + (i * (x1 - x0)) / cols; f.add(block(x - bw, x + bw, a0, a1, z0, z1, mat)); }
    for (let j = 1; j < rows; j++) { const y = a0 + (j * (a1 - a0)) / rows; f.add(block(x0, x1, y - bw, y + bw, z0, z1, mat)); }
  };

  if (o.kind === 'window' || o.kind === 'slide') {
    fb(-w / 2, w / 2, sill, sill + fw); fb(-w / 2, w / 2, sill + h - fw, sill + h);
    fb(-w / 2, -w / 2 + fw, sill, sill + h); fb(w / 2 - fw, w / 2, sill, sill + h);
    if (o.grid) grid(-w / 2, w / 2, sill, sill + h, o.grid[0], o.grid[1], FM);
    else {
      const panes = o.panes ?? (w > 1.9 ? 4 : w > 0.75 ? 2 : 1);
      grid(-w / 2, w / 2, sill, sill + h, panes, 1, FM, -0.04, 0.04);
    }
    if (o.tbar) fb(-w / 2, w / 2, sill + o.tbar, sill + o.tbar + 0.05);   // transom bar
    if (o.band) fb(-w / 2 + fw, w / 2 - fw, sill + h * 0.47, sill + h * 0.47 + 0.09, o.band, -0.03, 0.03);
    if (o.sides) {
      const sd = o.sides, top = o.tbar ? sill + o.tbar : sill + h - fw;
      for (const s of [-1, 1]) {
        const xa = s < 0 ? -w / 2 + fw : w / 2 - sd, xb = s < 0 ? -w / 2 + sd : w / 2 - fw;
        pane(xa, xb, sill + fw, top, M.glassFrosted);
        fb(s < 0 ? xb : xa - 0.04, s < 0 ? xb + 0.04 : xa, sill, top, FM, -0.04, 0.04);
        grid(xa, xb, sill + fw, top, 1, 3, FM, -0.03, 0.03, 0.015);
      }
      { const xa = -w / 2 + sd + 0.04, xb = w / 2 - sd - 0.04, xm = (xa + xb) / 2;   // centre glass: right half slides open on click
        f.add(block(xa, xm + 0.02, sill + fw, top, -0.022, -0.01, M.glass, { cast: false }));
        const sh = new THREE.Group(); sh.name = 'Door'; sh.userData.door = { kind: 'moveX', isOpen: false, d: -(xb - xm - 0.02) };
        sh.add(block(xm - 0.02, xb, sill + fw, top, 0.01, 0.022, M.glass, { cast: false }));
        for (const [x0, x1, y0, y1] of [[xm - 0.035, xm + 0.005, sill + fw, top], [xb - 0.03, xb, sill + fw, top], [xm - 0.02, xb, sill + fw, sill + fw + 0.03], [xm - 0.02, xb, top - 0.03, top]]) sh.add(block(x0, x1, y0, y1, 0.006, 0.026, FM));
        f.add(sh); }
      if (o.tbar) { pane(-w / 2 + fw, w / 2 - fw, top + 0.05, sill + h - fw, M.glassFrosted); grid(-w / 2, w / 2, top, sill + h, 5, 1, FM, -0.03, 0.03, 0.015); }
    } else if (!o.bay && !o.grid) {
      const one = (o.panes ?? (w > 1.9 ? 4 : w > 0.75 ? 2 : 1)) < 2;
      // sliding sash: left half fixed (back track), right half slides over it on click
      const GM = o.frosted ? M.glassFrosted : M.glass, xm = one ? -w / 2 + fw : 0, top = o.tbar ? sill + o.tbar : sill + h - fw;
      if (!one) f.add(block(-w / 2 + fw, xm + 0.02, sill + fw, top, -0.022, -0.01, GM, { cast: false }));
      const sh = new THREE.Group(); sh.name = 'Door'; sh.userData.door = { kind: 'moveX', isOpen: false, d: -(one ? w / 2 : w / 2 - fw - 0.02) };
      sh.add(block(xm - 0.02, w / 2 - fw, sill + fw, top, 0.01, 0.022, GM, { cast: false }));
      for (const [x0, x1, y0, y1] of [[xm - 0.035, xm + 0.005, sill + fw, top], [w / 2 - fw - 0.03, w / 2 - fw, sill + fw, top], [xm - 0.02, w / 2 - fw, sill + fw, sill + fw + 0.03], [xm - 0.02, w / 2 - fw, top - 0.03, top]]) sh.add(block(x0, x1, y0, y1, 0.006, 0.026, FM));
      f.add(sh);
      if (o.tbar) pane(-w / 2 + fw, w / 2 - fw, top + 0.05, sill + h - fw, M.glass);
    } else pane(-w / 2 + fw, w / 2 - fw, sill + fw, sill + h - fw, o.frosted ? M.glassFrosted : M.glass);
    if (o.bay && lo) {
      // projecting box window: white shell outside, wood lining inside, glass on the front face
      const p = o.bay, zi = lo * t / 2, zf = lo * (t / 2 + p), s0 = 0.06;
      const zA = Math.min(zi, zf), zB = Math.max(zi, zf);
      const SH = o.liningMat || M.wall;
      f.add(block(-w / 2 - s0, w / 2 + s0, sill - 0.1, sill, zA, zB, SH), block(-w / 2 - s0, w / 2 + s0, sill + h, sill + h + 0.12, zA, zB, SH));
      f.add(block(-w / 2 - s0, -w / 2, sill, sill + h, zA, zB, SH), block(w / 2, w / 2 + s0, sill, sill + h, zA, zB, SH));
      const BL = o.liningMat || (p < 0.2 ? M.wall : M.wood);   // shallow surround: white lining (새 영상 2:36)
      f.add(block(-w / 2, w / 2, sill, sill + 0.02, zA, zB, BL), block(-w / 2, -w / 2 + 0.02, sill, sill + h, zA, zB, BL), block(w / 2 - 0.02, w / 2, sill, sill + h, zA, zB, BL));
      const zg = zf - lo * 0.04;
      fb(-w / 2, w / 2, sill, sill + 0.04, M.frame, zg - 0.03, zg + 0.03); fb(-w / 2, w / 2, sill + h - 0.04, sill + h, M.frame, zg - 0.03, zg + 0.03);
      pane(-w / 2, 0.02, sill + 0.04, sill + h - 0.04, M.glass, zg - lo * 0.015);
      { const sh = new THREE.Group(); sh.name = 'Door'; sh.userData.door = { kind: 'moveX', isOpen: false, d: -(w / 2 - 0.02) };   // bay window: right sash slides on click
        sh.add(block(-0.02, w / 2, sill + 0.04, sill + h - 0.04, zg + lo * 0.01 - 0.006, zg + lo * 0.01 + 0.006, M.glass, { cast: false }));
        sh.add(block(-0.035, 0.005, sill, sill + h, Math.min(zg, zg + lo * 0.03), Math.max(zg, zg + lo * 0.03), M.frame)); f.add(sh); }
    }
    if (lo && sill > 0.4) fb(-w / 2 - 0.06, w / 2 + 0.06, sill - 0.04, sill + 0.01, M.frame, lo * t * 0.4, lo * (t / 2 + 0.08));
    if (o.shutter && lo) {
      // rain-shutter box above + louvered shutter case beside the window (side = o.shutter)
      fb(-w / 2 - 0.05, w / 2 + 0.05, sill + h, sill + h + 0.2, M.shutter, lo * t / 2, lo * (t / 2 + 0.16));
      const sw = o.shutterW ?? 0.5, sd = o.shutter;
      const xa = sd > 0 ? w / 2 + 0.02 : -w / 2 - 0.02 - sw, xb = xa + sw;
      fb(xa, xb, sill - 0.02, sill + h + 0.2, M.louver, lo * t / 2, lo * (t / 2 + 0.14));
    }
    if (o.rail && lo) fb(-w / 2, w / 2, sill + 0.45, sill + 0.48, M.frame, lo * (t / 2 + 0.06), lo * (t / 2 + 0.09));
  } else if (o.kind === 'door' || o.kind === 'entry') {
    fb(-w / 2, w / 2, sill + h - fw, sill + h, M.frame);
    fb(-w / 2, -w / 2 + fw, sill, sill + h, M.frame); fb(w / 2 - fw, w / 2, sill, sill + h, M.frame);
    const zc = lo ? lo * (t / 2 - 0.05) : 0;
    f.add(block(-w / 2 + fw, w / 2 - fw, sill, sill + h - fw, zc - 0.025, zc + 0.025, M.door));
    const k = mesh(new THREE.SphereGeometry(0.035, 12, 8), M.steel);
    k.position.set(w / 2 - 0.13, sill + 1.0, zc + (lo || 1) * 0.05);
    f.add(k);
  } else if (o.kind === 'entry2') {
    // front entrance unit: wooden door + gridded glass sidelight + transom (as in the video)
    const top = sill + h, th = o.transom ?? 0.42, dTop = top - th, dw = o.door ?? 0.9;
    const xL = -w / 2, xR = w / 2, xm = xL + fw + dw;
    fb(xL, xR, top - fw, top); fb(xL, xL + fw, sill, top); fb(xR - fw, xR, sill, top);
    fb(xL, xR, dTop - fw, dTop); fb(xm, xm + fw, sill, dTop - fw);
    // door leaf on a pivot: hinge on the sidelight side, handle on the far (left-from-outside) edge,
    // opens OUTWARD (pull from outside). main.js toggles it (E key / click) via userData.openAngle.
    const zc = lo ? lo * (t / 2 - 0.05) : 0, so = lo || 1, L = xm - (xL + fw);
    const pv = new THREE.Group(); pv.name = 'Door'; pv.position.set(xm, 0, zc); pv.userData.door = { kind: 'rot', isOpen: false, closed: 0, opened: so * 1.45, front: true };
    const leaf = [block(-L, 0, sill, dTop - fw, -0.025, 0.025, M.door),
      block(-L + 0.12, -0.17, sill + 0.25, sill + 0.95, 0.025 * so - 0.008, 0.025 * so + 0.008, M.doorPanel),
      block(-L + 0.12, -0.17, sill + 1.1, dTop - 0.25, 0.025 * so - 0.008, 0.025 * so + 0.008, M.doorPanel)];
    for (const sd of [-1, 1]) {                                          // round knobs on both faces, near the free edge (새 영상 0:36)
      const rose = cyl(-L + 0.1, sill + 0.99, sd * 0.03, 0.035, 0.012, M.steel, 16); rose.rotation.x = Math.PI / 2; rose.position.set(-L + 0.1, sill + 1.0, sd * 0.031); leaf.push(rose);
      const neck = cyl(-L + 0.1, 0, 0, 0.012, 0.03, M.steel, 10); neck.rotation.x = Math.PI / 2; neck.position.set(-L + 0.1, sill + 1.0, sd * 0.05); leaf.push(neck);
      const kn = mesh(new THREE.SphereGeometry(0.03, 14, 10), M.white); kn.position.set(-L + 0.1, sill + 1.0, sd * 0.075); leaf.push(kn);
    }
    for (const m of leaf) pv.add(m);
    f.add(pv);
    pane(xm + fw, xR - fw, sill + fw, dTop - fw);
    grid(xm + fw, xR - fw, sill, dTop - fw, 2, o.sideRows ?? 8, FM, -0.03, 0.03, 0.018);
    pane(xL + fw, xR - fw, dTop, top - fw);
    fb(xm, xm + fw, dTop, top - fw, FM, -0.03, 0.03);
  } else if (o.kind === 'shoji') {
    // two sliding dark-wood grid glass doors, one slid over the other (video: 안방 | 부엌)
    const pw = w / 2 + 0.03, a0 = sill, a1 = sill + h, fr = 0.05;
    const panel = (x0, z, T) => {
      const x1 = x0 + pw, add = (m) => T.add(m);
      add(block(x0, x0 + fr, a0, a1, z - 0.02, z + 0.02, M.doorIn)); add(block(x1 - fr, x1, a0, a1, z - 0.02, z + 0.02, M.doorIn));
      add(block(x0, x1, a1 - fr, a1, z - 0.02, z + 0.02, M.doorIn)); add(block(x0, x1, a0, a0 + 0.1, z - 0.02, z + 0.02, M.doorIn));
      for (let i = 1; i < 3; i++) { const x = x0 + fr + (i * (pw - 2 * fr)) / 3; add(block(x - 0.02, x + 0.02, a0 + 0.1, a1 - fr, z - 0.016, z + 0.016, M.doorIn)); }
      for (let j = 1; j < 6; j++) { const y = a0 + 0.1 + (j * (a1 - fr - a0 - 0.1)) / 6; add(block(x0 + fr, x1 - fr, y - 0.02, y + 0.02, z - 0.016, z + 0.016, M.doorIn)); }
      add(block(x0 + fr, x1 - fr, a0 + 0.1, a1 - fr, z - 0.006, z + 0.006, o.frosted ? M.glassFrosted : M.glass, { cast: false }));
    };
    panel(-w / 2, -0.025, f);
    const mv = new THREE.Group(); mv.name = 'Door'; panel(w / 2 - pw, 0.025, mv);          // click: slides over the other panel
    const off = (-w / 2 + 0.3) - (w / 2 - pw); mv.userData.door = { kind: 'move', isOpen: true, closed: 0, opened: off }; mv.position.x = off; f.add(mv);
  } else if (o.kind === 'accordion') {
    // pink folding (accordion) door, closed — blueprint zigzag between 거실 and 부엌 (video 08)
    const n = Math.max(6, Math.round(w / 0.16)), pw = w / n, sw = 0.32 / n;
    const acc = new THREE.Group(); acc.name = 'Door'; const parts = [];
    for (let i = 0; i < n; i++) {
      const pnl = block(-pw / 2 - 0.01, pw / 2 + 0.01, sill, sill + h, -0.012, 0.012, o.mat || M.chairRed);
      const sg = i % 2 ? 1 : -1, C = { x: -w / 2 + (i + 0.5) * pw, r: sg * 0.32 }, O = { x: o.foldLeft ? -w / 2 + 0.02 + (i + 0.5) * sw : w / 2 - 0.34 + (i + 0.5) * sw, r: sg * 1.25 };   // open: folded at one end
      const st = o.open ? O : C; pnl.position.set(st.x, sill + h / 2, 0); pnl.rotation.y = st.r;
      parts.push({ m: pnl, C, O }); acc.add(pnl);
    }
    acc.position.z = (o.face ?? 0) * (t / 2 + 0.03);   // hung on one face of the wall
    acc.userData.door = { kind: 'acc', isOpen: !!o.open, parts }; f.add(acc);
    fb(-w / 2, w / 2, sill + h, sill + h + 0.05, M.trim, -0.03, 0.03);
  } else if (o.kind === 'sliding') {
    const cw = 0.045, cd = t + 0.03;
    fb(-w / 2 - cw, w / 2 + cw, sill + h - 0.006, sill + h + cw, M.trim, -cd / 2, cd / 2);
    fb(-w / 2 - cw, -w / 2 + 0.006, sill, sill + h, M.trim, -cd / 2, cd / 2); fb(w / 2 - 0.006, w / 2 + cw, sill, sill + h, M.trim, -cd / 2, cd / 2);
    const zp = (o.face ?? 1) * (t / 2 + 0.025), x0 = -w / 2 - w + 0.12;   // fusuma panel parked beside the opening (video: 거실 | 복도)
    f.add(block(x0, x0 + w, sill, sill + h, zp - 0.018, zp + 0.018, M.fusumaPaper));
    f.add(block(x0, x0 + w, sill + h, sill + h + 0.04, zp - 0.025, zp + 0.025, M.trim));     // track
  } else if (o.kind === 'fusuma' && o.single) {
    // one sliding panel, navy frame (집들이 영상 0:27 거실 ↔ 복도)
    const cw = 0.045, cd = t + 0.03, NF = M.navyFrame;
    fb(-w / 2 - cw, w / 2 + cw, sill + h - 0.006, sill + h + cw, M.livingTrim, -cd / 2, cd / 2);
    fb(-w / 2 - cw, -w / 2 + 0.006, sill, sill + h, M.livingTrim, -cd / 2, cd / 2); fb(w / 2 - 0.006, w / 2 + cw, sill, sill + h, M.livingTrim, -cd / 2, cd / 2);
    const mv = new THREE.Group(); mv.name = 'Door'; mv.userData.door = { kind: 'move', isOpen: false, closed: 0, opened: -(w - 0.08) };
    mv.add(block(-w / 2, w / 2, sill, sill + h, -0.02, 0.02, M.fusumaPaper));
    for (const [x0, x1, y0, y1] of [[-w / 2, -w / 2 + 0.035, sill, sill + h], [w / 2 - 0.035, w / 2, sill, sill + h], [-w / 2, w / 2, sill, sill + 0.035], [-w / 2, w / 2, sill + h - 0.035, sill + h]]) mv.add(block(x0, x1, y0, y1, -0.026, 0.026, NF));
    mv.add(block(w / 2 - 0.1, w / 2 - 0.07, sill + 0.95, sill + 1.02, -0.03, 0.03, NF));
    f.add(mv);
  } else if (o.kind === 'fusuma') {
    // two closed fusuma panels in a wood frame (walk-through)
    const cw = 0.045, cd = t + 0.03, pw = w / 2 + 0.02;
    fb(-w / 2 - cw, w / 2 + cw, sill + h - 0.006, sill + h + cw, M.trim, -cd / 2, cd / 2);
    fb(-w / 2 - cw, -w / 2 + 0.006, sill, sill + h, M.trim, -cd / 2, cd / 2); fb(w / 2 - 0.006, w / 2 + cw, sill, sill + h, M.trim, -cd / 2, cd / 2);
    const mv = new THREE.Group(); mv.name = 'Door'; mv.userData.door = { kind: 'move', isOpen: false, closed: 0, opened: -(pw - 0.06) };
    for (const [x0, x1, z0, z1, T] of [[-w / 2, -w / 2 + pw, -0.035, 0.0, f], [w / 2 - pw, w / 2, 0.0, 0.035, mv]]) {   // panel + teal band + round pulls
      T.add(block(x0, x1, sill, sill + h, z0, z1, M.fusumaPaper));
      T.add(block(x0, x1, sill + h * 0.4, sill + h * 0.52, z0 - 0.006, z1 + 0.006, M.fusumaBand));
      const pu = (x0 + x1) / 2 < 0 ? x0 + 0.09 : x1 - 0.09; T.add(block(pu - 0.03, pu + 0.03, sill + h * 0.5 - 0.03, sill + h * 0.5 + 0.03, z0 - 0.009, z1 + 0.009, M.pull));
    }
    f.add(mv);
  } else if (o.kind === 'casing') {
    const cw = 0.045, cd = t + 0.03;
    fb(-w / 2 - cw, w / 2 + cw, sill + h - 0.006, sill + h + cw, M.trim, -cd / 2, cd / 2);
    fb(-w / 2 - cw, -w / 2 + 0.006, sill, sill + h, M.trim, -cd / 2, cd / 2);
    fb(w / 2 - 0.006, w / 2 + cw, sill, sill + h, M.trim, -cd / 2, cd / 2);
    if (o.leaf) {
      // hinged door leaf, left open at angle o.leaf (rad); glass:true -> gridded glass door
      const pv = new THREE.Group(); pv.name = 'Door';
      const hr = !!o.hingeRight; pv.position.set(hr ? w / 2 - 0.01 : -w / 2 + 0.01, sill, 0);   // hingeRight: hinge on the +x jamb
      const st = o.startOpen ?? false; pv.rotation.y = st ? o.leaf : 0; pv.userData.door = { kind: 'rot', isOpen: st, closed: 0, opened: o.leaf };   // doors start closed as in the video (click / E to open)
      const lw = w - 0.02, lh = h - 0.01, LM = o.leafMat || M.doorIn;
      const add = (x0, x1, ...r) => pv.add(block(hr ? -x1 : x0, hr ? -x0 : x1, ...r));
      if (o.glass) {
        const gm = o.glass === 'frosted' ? M.glassFrosted : M.glass;
        add(0, 0.06, 0, lh, -0.02, 0.02, LM); add(lw - 0.06, lw, 0, lh, -0.02, 0.02, LM);
        add(0, lw, lh - 0.06, lh, -0.02, 0.02, LM); add(0, lw, 0, 0.12, -0.02, 0.02, LM);
        if (o.oneRail) add(0.06, lw - 0.06, lh * 0.42 - 0.025, lh * 0.42 + 0.025, -0.018, 0.018, LM);   // single mid rail (집들이 영상 욕실 문)
        else { add(lw / 2 - 0.02, lw / 2 + 0.02, 0.12, lh - 0.06, -0.018, 0.018, LM); for (let j = 1; j < 4; j++) { const y = 0.12 + (j * (lh - 0.18)) / 4; add(0.06, lw - 0.06, y - 0.02, y + 0.02, -0.018, 0.018, LM); } }
        add(0.06, lw - 0.06, 0.12, lh - 0.06, -0.005, 0.005, gm, { cast: false });
      } else add(0, lw, 0, lh, -0.02, 0.02, M.doorIn);
      for (const zs of [-1, 1]) { const kn = mesh(new THREE.SphereGeometry(0.032, 12, 8), M.white); kn.position.set(hr ? -(lw - 0.09) : lw - 0.09, 0.95, zs * 0.04); pv.add(kn); }
      f.add(pv);
    }
  }
  // walk-through: doors you can pass through (front door, glass sliding doors, folding / sliding doors, open leaves)
  if (['slide', 'entry2', 'shoji', 'accordion', 'sliding', 'fusuma'].includes(o.kind) && (o.kind !== 'slide' || o.door || sill < 0.25)) f.traverse((m) => { if (m.isMesh) m.userData.pass = true; });
  f.traverse((m) => { if (m.isMesh && m.parent && m.parent !== f && o.leaf) m.userData.pass = true; });
  // every moving door part: excluded from the static colliders; main.js blocks with it only while it is closed
  f.traverse((g) => { if (g.name === 'Door') g.traverse((m) => { if (m.isMesh) { m.userData.doorPart = true; m.userData.pass = true; } }); });
  G.add(f);
}

/**
 * Hip roof over rect (already including overhang). ye = eave edge height.
 * Returns a group: tiled roof surface, soffit, fascia, ridge & hip caps.
 */
export function hipRoof({ x0, x1, z0, z1, ye, pitch, idx = 0, caps = true, fascia }) {
  const g = new THREE.Group();
  const tn = Math.tan(pitch), cs = Math.cos(pitch);
  const w = x1 - x0, d = z1 - z0;
  const alongX = w >= d;
  const r = (alongX ? d : w) / 2;
  const yr = ye + r * tn;
  const xc = (x0 + x1) / 2, zc = (z0 + z1) / 2;
  const R1 = alongX ? [x0 + r, yr, zc] : [xc, yr, z0 + r];
  const R2 = alongX ? [x1 - r, yr, zc] : [xc, yr, z1 - r];
  const A = [x0, ye, z0], B = [x1, ye, z0], C = [x1, ye, z1], D = [x0, ye, z1];

  const pos = [], uv = [];
  const uvOf = (p, face) => {
    switch (face) {
      case 'n': return [p[0], (p[2] - z0) / cs];
      case 's': return [-p[0], (z1 - p[2]) / cs];
      case 'w': return [-p[2], (p[0] - x0) / cs];
      default: return [p[2], (x1 - p[0]) / cs];
    }
  };
  const tri = (a, b, c, face) => {
    const v1 = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const v2 = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    if (v1.cross(v2).y < 0) [b, c] = [c, b];
    for (const p of [a, b, c]) { pos.push(...p); uv.push(...uvOf(p, face)); }
  };
  if (alongX) {
    tri(A, B, R2, 'n'); tri(A, R2, R1, 'n');
    tri(C, D, R1, 's'); tri(C, R1, R2, 's');
    tri(D, A, R1, 'w'); tri(B, C, R2, 'e');
  } else {
    tri(A, B, R1, 'n'); tri(B, C, R2, 'e'); tri(B, R2, R1, 'e');
    tri(C, D, R2, 's'); tri(D, A, R1, 'w'); tri(D, R1, R2, 'w');
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const roof = mesh(geo, M.roof, { name: 'RoofSurface' });
  g.add(roof);

  const so = mesh(new THREE.PlaneGeometry(w, d), M.soffit, { cast: false });
  so.rotation.x = Math.PI / 2;
  so.position.set(xc, ye - 0.004 * (idx + 1), zc);
  g.add(so);

  const ft = 0.05, fy0 = ye - 0.14, fy1 = ye + 0.02;
  const FM = fascia || M.ridge;
  g.add(block(x0, x1, fy0, fy1, z0, z0 + ft, FM), block(x0, x1, fy0, fy1, z1 - ft, z1, FM),
    block(x0, x0 + ft, fy0, fy1, z0, z1, FM), block(x1 - ft, x1, fy0, fy1, z0, z1, FM));

  if (caps) {
    const lift = (p) => [p[0], p[1] + 0.04, p[2]];
    const cap = (p, q) => g.add(beam(lift(p), lift(q), 0.14, 0.09, M.ridge));
    if (alongX) { cap(A, R1); cap(D, R1); cap(B, R2); cap(C, R2); }
    else { cap(A, R1); cap(B, R1); cap(C, R2); cap(D, R2); }
    if (Math.hypot(R2[0] - R1[0], R2[2] - R1[2]) > 0.05) cap(R1, R2);
  }
  g.userData.ridge = { R1, R2 };
  return g;
}

export function tree(x, z, s = 1, kind = 0) {
  const g = group('Tree');
  const th = (kind === 2 ? 1.3 : 2.2) * s;                                    // tall trunk, canopy above the 1.8 m wall (새 영상 2:33)
  g.add(cyl(x, 0, z, 0.1 * s, th, M.trunk, 8, 0.07 * s));
  for (const a of [0.6, 2.4, 4.3]) g.add(beam([x, th * 0.75, z], [x + Math.cos(a) * 0.45 * s, th + 0.25 * s, z + Math.sin(a) * 0.45 * s], 0.05 * s, 0.05 * s, M.trunk));
  const n = kind === 2 ? 4 : 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rr(-0.3, 0.3);
    const rad = (kind === 2 ? 0.25 : 0.45) * s;
    const cr = (kind === 2 ? 0.45 : 0.62) * s * rr(0.8, 1.15);
    g.add(sphere(x + Math.cos(a) * rad, th + 0.35 * s + rr(-0.2, 0.35) * s, z + Math.sin(a) * rad, cr, M.leaf[(i + kind) % 4]));
  }
  g.add(sphere(x, th + 0.85 * s, z, (kind === 2 ? 0.5 : 0.7) * s, M.leaf[1]));
  return g;
}

export function bush(x, z, r = 0.45) {
  const g = group('Bush');
  g.add(sphere(x, r * 0.8, z, r, M.leaf[0]));
  g.add(sphere(x + r * 0.55, r * 0.6, z + r * 0.1, r * 0.7, M.leaf[3]));
  g.add(sphere(x - r * 0.5, r * 0.6, z - r * 0.1, r * 0.72, M.leaf[2]));
  return g;
}
export { R, rr };

/**
 * Clean 1F roof over a union of rectangles: sampled hip-roof height field (max of each
 * rectangle's hip), so L-shapes get proper valleys. Inside `clip` (the 2F footprint) the
 * surface is held below maxY so it never pokes into the rooms upstairs.
 */
export function roofField({ rects, ye, pitch, clip, holes = [], inner = [], step = 0.1 }) {
  // roof surface: skipped inside `clip` (the 2F footprint) so it simply meets the 2F walls;
  // ceiling (soffit) everywhere under the rects except `holes` (stairwell)
  const tn = Math.tan(pitch);
  const inR = (x, z, r) => x > r[0] && x < r[1] && z > r[2] && z < r[3];
  const hAt = (x, z) => {
    let h = -Infinity;
    for (const [x0, x1, z0, z1] of rects) {
      if (x < x0 - 1e-6 || x > x1 + 1e-6 || z < z0 - 1e-6 || z > z1 + 1e-6) continue;
      h = Math.max(h, ye + Math.max(0, Math.min(x - x0, x1 - x, z - z0, z1 - z)) * tn);
    }
    return h;
  };
  const X0 = Math.min(...rects.map(r => r[0])), X1 = Math.max(...rects.map(r => r[1]));
  const Z0 = Math.min(...rects.map(r => r[2])), Z1 = Math.max(...rects.map(r => r[3]));
  const nx = Math.round((X1 - X0) / step), nz = Math.round((Z1 - Z0) / step);
  const H = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) H.push(hAt(X0 + i * step, Z0 + j * step));
  const build = (yOf, keep, flip) => {
    const pos = [], uv = [], idx = [], map = new Map();
    const vid = (i, j) => {
      const k = j * (nx + 1) + i;
      if (!map.has(k)) { const x = X0 + i * step, z = Z0 + j * step; map.set(k, pos.length / 3); pos.push(x, yOf(k), z); uv.push(x, z * 1.05); }
      return map.get(k);
    };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * (nx + 1) + i;
      if (![H[k], H[k + 1], H[k + nx + 1], H[k + nx + 2]].every(Number.isFinite)) continue;
      if (!keep(X0 + (i + 0.5) * step, Z0 + (j + 0.5) * step)) continue;
      const a = vid(i, j), b = vid(i + 1, j), c = vid(i, j + 1), d = vid(i + 1, j + 1);
      if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  };
  const g = new THREE.Group();
  const clips = !clip ? [] : Array.isArray(clip[0]) ? clip : [clip];
  g.add(mesh(build((k) => H[k], (x, z) => !clips.some(r => inR(x, z, r)), false), M.roof, { name: 'RoofSurface' }));
  // eave skirt: the 0.1 m height grid can stop short of a rect edge — a thin roof-coloured band along every edge
  // closes that gap so the roof runs right into the gutter (사용자 요청: 지붕과 빗물받이 사이 빈공간 없게)
  { const w = 0.18, y0 = ye - 0.01, y1 = ye + 0.012, seg = 0.2;
    const blocked = (x, z, self) => inner.some(r => inR(x, z, r)) || clips.some(r => inR(x, z, r)) || holes.some(r => inR(x, z, r))
      || rects.some((r, i) => i !== self && inR(x, z, [r[0] + 0.05, r[1] - 0.05, r[2] + 0.05, r[3] - 0.05]));   // only on the outer eave, never indoors
    rects.forEach(([x0, x1, z0, z1], ri) => {
      const runs = [[x0, x1, z0, z0 + w, true], [x0, x1, z1 - w, z1, true], [z0, z1, x0, x0 + w, false], [z0, z1, x1 - w, x1, false]];
      for (const [a, bb, c0, c1, hz] of runs) for (let u = a; u < bb - 1e-6; u += seg) {
        const u1 = Math.min(bb, u + seg), um = (u + u1) / 2, cm = (c0 + c1) / 2;
        if (hz ? blocked(um, cm, ri) : blocked(cm, um, ri)) continue;
        const bx = hz ? block(u, u1, y0, y1, c0, c1, M.roof) : block(c0, c1, y0, y1, u, u1, M.roof); bx.name = 'RoofSurface'; g.add(bx);
      }
    });
  }

  const inside = (x, z) => inner.some(r => inR(x, z, r)), noHole = (x, z) => !holes.some(r => inR(x, z, r));
  g.add(mesh(build(() => ye - 0.005, (x, z) => noHole(x, z) && inside(x, z), true), M.ceilingWood, { cast: false, name: 'Ceiling1F' }));   // wood plank ceiling indoors
  g.add(mesh(build(() => ye - 0.005, (x, z) => !inside(x, z), true), M.soffit, { cast: false, name: 'Soffit1F' }));                    // white eave underside outdoors
  return g;
}
