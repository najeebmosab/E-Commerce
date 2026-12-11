// Renders the mock product images (original artwork, no third-party assets).
// Signed-distance-field ray marcher -> transparent PNG with a soft contact shadow.
// Usage: node render-products.mjs [name ...]   (writes to ../shared/img)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'shared', 'img');

/* ---------- math ---------- */
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const mix = (a, b, t) => a + (b - a) * t;
const len2 = (x, y) => Math.sqrt(x * x + y * y);
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
const norm = v => { const l = len3(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lin = hex => [1, 3, 5].map(i => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const f = t => t * t * (3 - 2 * t);
  const u = f(x - xi), v = f(y - yi), w = f(z - zi);
  const h = (a, b, c) => hash(xi + a, yi + b, zi + c);
  return mix(mix(mix(h(0,0,0), h(1,0,0), u), mix(h(0,1,0), h(1,1,0), u), v),
             mix(mix(h(0,0,1), h(1,0,1), u), mix(h(0,1,1), h(1,1,1), u), v), w);
}

/* ---------- primitives ---------- */
// Catmull-Rom smoothing; a point with a third element 1 stays a sharp corner.
function smooth(pts, n = 24) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p1 = pts[i], p2 = pts[i + 1];
    const p0 = p1[2] || i === 0 ? p1 : pts[i - 1];
    const p3 = p2[2] || i + 2 >= pts.length ? p2 : pts[i + 2];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(d => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)));
    }
  }
  out.push(pts[pts.length - 1].slice(0, 2));
  return out;
}
// Solid of revolution from a (radius, height) outline, baked into a 2D distance grid.
function lathe(profile) {
  const pts = smooth(profile);
  const mirrored = [...pts, ...pts.slice().reverse().map(p => [-p[0], p[1]])];
  const rMax = Math.max(...pts.map(p => p[0])) + 0.15;
  const yMin = Math.min(...pts.map(p => p[1])) - 0.15, yMax = Math.max(...pts.map(p => p[1])) + 0.15;
  const step = 0.003, W = Math.ceil(rMax / step) + 2, H = Math.ceil((yMax - yMin) / step) + 2;
  const grid = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = i * step, y = yMin + j * step;
    let d = 1e9, s = 1;
    for (let a = 0, b = mirrored.length - 1; a < mirrored.length; b = a++) {
      const [ax, ay] = mirrored[a], [bx, by] = mirrored[b];
      const ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
      const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1), 0, 1);
      d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
      const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx;
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    grid[j * W + i] = s * Math.sqrt(d);
  }
  return (x, y, z) => {
    const r = Math.sqrt(x * x + z * z);
    const cr = clamp(r, 0, (W - 2) * step), cy = clamp(y, yMin, yMin + (H - 2) * step);
    const fi = cr / step, fj = (cy - yMin) / step, i = fi | 0, j = fj | 0, u = fi - i, v = fj - j;
    const k = j * W + i;
    const d = mix(mix(grid[k], grid[k + 1], u), mix(grid[k + W], grid[k + W + 1], u), v);
    const ox = r - cr, oy = y - cy;
    return ox || oy ? len2(ox, oy) + Math.max(d, 0) : d;
  };
}
// Chain of tapered capsules along a polyline: spouts, handles, legs.
function tube(pts, radii) {
  const p = [], r = [];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 20; k++) {
    const t = k / 20, t2 = t * t, t3 = t2 * t;
    const a = pts[Math.max(i - 1, 0)], b = pts[i], c = pts[i + 1], d = pts[Math.min(i + 2, pts.length - 1)];
    p.push([0, 1, 2].map(n => 0.5 * (2 * b[n] + (-a[n] + c[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t2 + (-a[n] + 3 * b[n] - 3 * c[n] + d[n]) * t3)));
    r.push(mix(radii[i], radii[i + 1], t));
  }
  p.push(pts[pts.length - 1]); r.push(radii[radii.length - 1]);
  const lo = [0, 1, 2].map(n => Math.min(...p.map(q => q[n])) - 0.12);
  const hi = [0, 1, 2].map(n => Math.max(...p.map(q => q[n])) + 0.12);
  return (x, y, z) => {
    const bx = Math.max(lo[0] - x, 0, x - hi[0]), by = Math.max(lo[1] - y, 0, y - hi[1]), bz = Math.max(lo[2] - z, 0, z - hi[2]);
    const box = len3(bx, by, bz);
    if (box > 0.45) return box + 0.1;
    let best = 1e9;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2];
      const wx = x - a[0], wy = y - a[1], wz = z - a[2];
      const t = clamp((wx * ex + wy * ey + wz * ez) / (ex * ex + ey * ey + ez * ez || 1), 0, 1);
      const d = len3(wx - ex * t, wy - ey * t, wz - ez * t) - mix(r[i], r[i + 1], t);
      if (d < best) best = d;
    }
    return best;
  };
}

/* ---------- materials ---------- */
const glaze = (hex, o = {}) => ({ color: lin(hex), gloss: 0.55, shine: 70, speckle: 0, ...o });
const wood = (hex, dark) => ({ color: lin(hex), dark: lin(dark), gloss: 0.12, shine: 18, grain: true });
const metal = hex => ({ color: lin(hex), gloss: 1.1, shine: 140, metal: true });

/* ---------- products ---------- */
// Each returns parts: [{ d(x,y,z), m, blend }]. Units: floor at y=0, objects ~1-2 tall.
const P = {
  lamp(color = '#e8e2d6') {
    const base = lathe([[0, 0, 1], [.40, 0, 1], [.43, .05], [.40, .10, 1], [.12, .14], [.085, .30], [.075, .98], [.10, 1.04, 1], [0, 1.04, 1]]);
    const shade = lathe([[0, 1.62, 1], [.30, 1.59], [.56, 1.48], [.74, 1.27], [.80, 1.02, 1], [.775, .995, 1], [.745, 1.02, 1], [.69, 1.24], [.52, 1.43], [.28, 1.535], [0, 1.565, 1]]);
    const bulb = (x, y, z) => len3(x, (y - 1.12) * 1.2, z) - .17;
    return [{ d: base, m: glaze(color) }, { d: shade, m: glaze(color) }, { d: bulb, m: { color: lin('#ffd9a0'), glow: 1.25, gloss: 0 } }];
  },
  carafe() {
    const body = lathe([[0, 0, 1], [.40, 0, 1], [.50, .08], [.52, .35], [.44, .66], [.25, .90], [.23, 1.02], [.27, 1.08, 1], [.23, 1.085, 1], [.19, 1.0, 1], [0, 1.0, 1]]);
    const cone = lathe([[0, 1.08, 1], [.30, 1.08, 1], [.31, 1.12, 1], [.18, 1.15], [.27, 1.30], [.42, 1.56, 1], [.38, 1.57, 1], [.23, 1.32], [.07, 1.19], [0, 1.19, 1]]);
    const handle = tube([[.38, 1.46, 0], [.62, 1.45, 0], [.62, 1.28, 0], [.30, 1.24, 0]], [.04, .045, .045, .04]);
    const m = glaze('#d9cdb4', { speckle: 1, gloss: .4 });
    return [{ d: body, m }, { d: cone, m: glaze('#d9cdb4', { speckle: 1, gloss: .4 }) }, { d: handle, m, blend: .03 }];
  },
  vase() {
    const f = lathe([[0, 0, 1], [.30, 0, 1], [.42, .10], [.56, .48], [.50, .88], [.28, 1.16], [.20, 1.34], [.22, 1.52], [.30, 1.64, 1], [.255, 1.655, 1], [.17, 1.50], [.16, 1.30], [0, 1.25, 1]]);
    const ribbed = (x, y, z) => {
      const d = f(x, y, z);
      if (d > .06) return d - .02;
      const fade = clamp((1.15 - y) * 4, 0, 1) * clamp((y - .05) * 8, 0, 1);
      return (d + .016 * fade * (0.5 - 0.5 * Math.cos(Math.atan2(z, x) * 30))) * .8;
    };
    return [{ d: ribbed, m: glaze('#7f937f', { gloss: .35, shine: 40 }) }];
  },
  mug() {
    const body = lathe([[0, 0, 1], [.43, 0, 1], [.49, .06], [.50, .50], [.52, 1.00, 1], [.49, 1.025, 1], [.455, 1.00, 1], [.435, .16], [.38, .11], [0, .11, 1]]);
    const handle = tube([[.46, .82, 0], [.74, .86, 0], [.84, .58, 0], [.70, .30, 0], [.46, .25, 0]], [.062, .07, .07, .07, .062]);
    const m = glaze('#2f4a8a', { gloss: .7 });
    return [{ d: body, m }, { d: handle, m, blend: .06 }];
  },
  bowl() {
    const f = lathe([[0, 0, 1], [.40, 0, 1], [.44, .07, 1], [.72, .17], [.95, .38], [1.03, .60, 1], [.99, .625, 1], [.95, .60, 1], [.84, .38], [.60, .22], [0, .16, 1]]);
    return [{ d: f, m: glaze('#33363b', { speckle: -1, gloss: .6 }) }];
  },
  stool() {
    const seat = lathe([[0, .98, 1], [.60, .98, 1], [.68, 1.02], [.69, 1.10], [.65, 1.15, 1], [0, 1.14, 1]]);
    const m = wood('#c29564', '#8d6238');
    const parts = [{ d: seat, m }];
    for (const a of [.45, 2.54, 4.63]) {
      const c = Math.cos(a), s = Math.sin(a);
      parts.push({ d: tube([[.36 * c, 1.0, .36 * s], [.60 * c, .055, .60 * s]], [.095, .055]), m, blend: .04 });
    }
    return parts;
  },
  mill() {
    const body = lathe([[0, 0, 1], [.33, 0, 1], [.35, .05], [.33, .30], [.215, .62], [.20, .85], [.27, 1.15], [.28, 1.28, 1], [.19, 1.31, 1], [0, 1.31, 1]]);
    const cap = lathe([[0, 1.325, 1], [.20, 1.325, 1], [.27, 1.38], [.26, 1.52], [.15, 1.62], [0, 1.63, 1]]);
    const knob = (x, y, z) => len3(x, y - 1.69, z) - .075;
    const m = wood('#7a4a2c', '#46261a');
    return [{ d: body, m }, { d: cap, m }, { d: knob, m: metal('#c9c4b8') }];
  },
  teapot() {
    const body = lathe([[0, 0, 1], [.42, 0, 1], [.62, .12], [.72, .40], [.64, .68], [.42, .84], [.30, .87, 1], [0, .87, 1]]);
    const lid = lathe([[0, .87, 1], [.32, .875, 1], [.30, .92], [.15, .985], [0, 1.0, 1]]);
    const knob = (x, y, z) => len3(x, (y - 1.07) * 1.1, z) - .095;
    const spout = tube([[-.58, .32, 0], [-.86, .46, 0], [-.96, .70, 0], [-1.10, .84, 0]], [.17, .11, .075, .062]);
    const handle = tube([[.54, .70, 0], [.92, .74, 0], [1.00, .46, 0], [.84, .26, 0], [.60, .22, 0]], [.062, .07, .07, .07, .062]);
    const m = glaze('#c08a2e', { gloss: .75 });
    return [{ d: body, m }, { d: spout, m, blend: .09 }, { d: handle, m, blend: .06 }, { d: lid, m }, { d: knob, m }];
  },
};

/* ---------- scenes ---------- */
const place = (parts, x, z, s = 1, rot = 0) => parts.map(p => {
  const c = Math.cos(rot), n = Math.sin(rot);
  return { ...p, d: (px, py, pz) => { const dx = (px - x) / s, dz = (pz - z) / s; return p.d(c * dx - n * dz, py / s, n * dx + c * dz) * s; } };
});
// group = list of parts that blend together
const single = (parts, rot = 0) => [place(parts, 0, 0, 1, rot)];
const SCENES = {
  lamp: { g: () => single(P.lamp()), ty: .82, dist: 6.1, el: .20 },
  'lamp-rust': { g: () => single(P.lamp('#9c4a2f')), ty: .82, dist: 6.1, el: .20 },
  'lamp-ink': { g: () => single(P.lamp('#262c38')), ty: .82, dist: 6.1, el: .20 },
  'lamp-low': { g: () => single(P.lamp()), ty: .98, dist: 5.4, el: -.02 },
  'lamp-top': { g: () => single(P.lamp()), ty: 1.0, dist: 5.9, el: .62 },
  carafe: { g: () => single(P.carafe(), -.35), ty: .79, dist: 5.8, el: .22 },
  vase: { g: () => single(P.vase()), ty: .82, dist: 6.0, el: .20 },
  mug: { g: () => single(P.mug(), .45), ty: .52, dist: 4.8, el: .34 },
  bowl: { g: () => single(P.bowl()), ty: .30, dist: 6.2, el: .50 },
  stool: { g: () => single(P.stool(), .2), ty: .56, dist: 5.4, el: .28 },
  mill: { g: () => single(P.mill()), ty: .86, dist: 6.0, el: .18 },
  teapot: { g: () => single(P.teapot(), .25), ty: .52, dist: 6.4, el: .30 },
  hero: {
    g: () => [
      place(P.lamp(), -.55, -.35, 1),
      place(P.vase(), .85, -.55, .92),
      place(P.bowl(), .55, .62, .62),
      place(P.mug(), -1.55, .50, .52, .5),
    ],
    ty: .74, dist: 6.9, el: .22, w: 1500, h: 1100, tx: -.12, reach: 2.3,
  },
};

/* ---------- renderer ---------- */
function renderRows(name, W, H, y0, step) {
  const sc = SCENES[name];
  const groups = sc.g();
  const nParts = groups.flat();
  const target = [sc.tx || 0, sc.ty, 0];
  const eye = [target[0], sc.ty + Math.sin(sc.el) * sc.dist, Math.cos(sc.el) * sc.dist];
  const fw = norm([target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]]);
  const rt = norm(cross(fw, [0, 1, 0])), up = cross(rt, fw);
  const tanF = Math.tan(0.215);
  const L = norm([-.65, .85, .55]);
  let hit = null;
  const map = (x, y, z) => {
    let best = 1e9;
    for (const g of groups) {
      let gd = 1e9;
      for (const p of g) {
        const d = p.d(x, y, z);
        if (d < best) { best = d; hit = p; }
        if (p.blend && gd < 1e8) {
          const h = clamp(.5 + .5 * (gd - d) / p.blend, 0, 1);
          gd = mix(gd, d, h) - p.blend * h * (1 - h);
        } else gd = Math.min(gd, d);
      }
      if (gd < best) best = gd;
    }
    return best;
  };
  const normal = (x, y, z) => {
    const e = .0065;
    const a = map(x + e, y - e, z - e), b = map(x - e, y - e, z + e), c = map(x - e, y + e, z - e), d = map(x + e, y + e, z + e);
    return norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
  };
  const softShadow = (x, y, z) => {
    let res = 1, t = .03;
    for (let i = 0; i < 48 && t < 4; i++) {
      const d = map(x + L[0] * t, y + L[1] * t, z + L[2] * t);
      res = Math.min(res, 5 * d / t);
      if (res < .01) break;
      t += clamp(d, .02, .25);
    }
    return clamp(res, 0, 1);
  };
  const ao = (x, y, z, n) => {
    let occ = 0, s = 1;
    for (let i = 1; i <= 5; i++) {
      const h = .045 * i;
      occ += Math.max(0, h - map(x + n[0] * h, y + n[1] * h, z + n[2] * h)) * s;
      s *= .75;
    }
    return clamp(1 - 2.6 * occ, 0, 1);
  };
  const lampPos = nParts.some(p => p.m.glow) ? true : false;
  const sample = (px, py) => {
    const sx = (2 * px / W - 1) * tanF * (W / H > 1 ? W / H : 1);
    const sy = (1 - 2 * py / H) * tanF * (W / H > 1 ? 1 : H / W);
    const rd = norm([0, 1, 2].map(i => fw[i] + rt[i] * sx + up[i] * sy));
    const floorT = rd[1] < 0 ? -eye[1] / rd[1] : 1e9;
    let t = Math.max(0, sc.dist - 3.2), found = false;
    for (let i = 0; i < 160 && t < Math.min(floorT, sc.dist + 4); i++) {
      const d = map(eye[0] + rd[0] * t, eye[1] + rd[1] * t, eye[2] + rd[2] * t);
      if (d < .0012) { found = true; break; }
      t += d * .9;
    }
    if (found) {
      const x = eye[0] + rd[0] * t, y = eye[1] + rd[1] * t, z = eye[2] + rd[2] * t;
      map(x, y, z);
      const m = hit.m;
      const n = normal(x, y, z);
      if (m.glow) return [m.color[0] * m.glow, m.color[1] * m.glow, m.color[2] * m.glow, 1];
      let base = m.color;
      if (m.grain) {
        const g = noise(x * 3.1, y * 1.3, z * 3.1) * 5 + noise(x * 30, y * 3, z * 30) * .9;
        const k = Math.pow(.5 + .5 * Math.sin((x * 1.6 + z * 1.1) * 7 + g * 2.2), 3);
        base = base.map((c, i) => mix(c, m.dark[i], k * .75));
      }
      if (m.speckle) {
        const s = noise(x * 62, y * 62, z * 62);
        if (s > .76) base = base.map(c => m.speckle > 0 ? c * .38 : c * 2.6 + .05);
        const v = noise(x * 5, y * 5, z * 5);
        base = base.map(c => c * (.94 + v * .12));
      }
      const occ = ao(x, y, z, n);
      const sh = softShadow(x + n[0] * .004, y + n[1] * .004, z + n[2] * .004);
      const dif = clamp((dot(n, L) + .25) / 1.25, 0, 1) * (.25 + .75 * sh);
      const sky = .5 + .5 * n[1];
      const fill = clamp(dot(n, norm([.9, .15, .35])), 0, 1);
      const half = norm([L[0] - rd[0], L[1] - rd[1], L[2] - rd[2]]);
      const spec = Math.pow(clamp(dot(n, half), 0, 1), m.shine) * sh;
      const vn = -dot(rd, n);
      const refl = [0, 1, 2].map(i => rd[i] + 2 * vn * n[i]);
      // two soft studio boxes seen in the glaze
      const box = (cx, cy, w, h) => { const a = Math.atan2(refl[0], refl[2]); return clamp(1 - Math.max(Math.abs(a - cx) / w, Math.abs(refl[1] - cy) / h), 0, 1); };
      const env = Math.min(1, box(-1.05, .35, .38, .55) * 1.6) * .75 + box(1.65, .2, .16, .6) * .45;
      const fres = .05 + .95 * Math.pow(1 - clamp(vn, 0, 1), 4);
      const out = [0, 1, 2].map(i => {
        let c = base[i] * (dif * [1.12, 1.07, .99][i] + sky * .34 * occ + fill * .20 * occ + .06);
        c += (m.metal ? base[i] : 1) * (spec * m.gloss * .5 + env * m.gloss * (.10 + fres * .5) * occ);
        c += fres * .10 * m.gloss * occ;
        c *= .55 + .45 * occ;
        // warm spill under the lamp shade
        if (lampPos) { const dd = (y - 1.12) ** 2 + (name === 'hero' ? (x + .55) ** 2 + (z + .35) ** 2 : x * x + z * z); if (n[1] < .1 && y < 1.5) c += base[i] * [1.0, .66, .34][i] * clamp(-n[1] + .35, 0, 1) * .55 / (1 + dd * 5); }
        return c;
      });
      return [out[0], out[1], out[2], 1];
    }
    if (floorT < 30) {
      const x = eye[0] + rd[0] * floorT, z = eye[2] + rd[2] * floorT;
      const d = len2(x - target[0], z);
      const reach = sc.reach || 1.28;
      if (d > reach) return [0, 0, 0, 0];
      const sh = softShadow(x, .002, z);
      let contact = 0;
      for (const h of [.05, .14, .30]) contact += clamp(1 - map(x, h, z) / h, 0, 1);
      contact /= 3;
      const fade = clamp((reach - d) / (reach * .55), 0, 1);
      return [0, 0, 0, clamp((1 - sh) * .26 + contact * contact * .5, 0, .72) * fade];
    }
    return [0, 0, 0, 0];
  };
  const rows = [];
  for (let y = y0; y < H; y += step) {
    const row = new Uint8Array(W * 4);
    for (let x = 0; x < W; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (const [ox, oy] of [[.25, .25], [.75, .25], [.25, .75], [.75, .75]]) {
        const s = sample(x + ox, y + oy);
        r += s[0] * s[3]; g += s[1] * s[3]; b += s[2] * s[3]; a += s[3];
      }
      if (a > 0) {
        const tone = c => { const v = c / a; const m = v < .8 ? v : .8 + .2 * (1 - Math.exp(-(v - .8) / .2)); return Math.pow(clamp(m, 0, 1), 1 / 2.2); };
        const dither = (hash(x, y, 1) - .5) / 255;
        row[x * 4] = clamp((tone(r) + dither) * 255, 0, 255);
        row[x * 4 + 1] = clamp((tone(g) + dither) * 255, 0, 255);
        row[x * 4 + 2] = clamp((tone(b) + dither) * 255, 0, 255);
        row[x * 4 + 3] = Math.round(a / 4 * 255);
      }
    }
    rows.push([y, row]);
  }
  return rows;
}

/* ---------- PNG ---------- */
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = buf => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function png(W, H, rgba) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W * 4 + 1)] = 2; // "up" filter
    for (let i = 0; i < W * 4; i++) raw[y * (W * 4 + 1) + 1 + i] = (rgba[y * W * 4 + i] - (y ? rgba[(y - 1) * W * 4 + i] : 0)) & 255;
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

if (isMainThread) {
  fs.mkdirSync(OUT, { recursive: true });
  const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(SCENES);
  const threads = Math.max(2, os.cpus().length - 2);
  for (const name of names) {
    const t0 = Date.now();
    const W = SCENES[name].w || 800, H = SCENES[name].h || 800;
    const img = new Uint8Array(W * H * 4);
    await Promise.all(Array.from({ length: threads }, (_, i) => new Promise((res, rej) => {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: { name, W, H, y0: i, step: threads } });
      w.on('message', rows => { for (const [y, row] of rows) img.set(row, y * W * 4); res(); });
      w.on('error', rej);
    })));
    fs.writeFileSync(path.join(OUT, `${name}.png`), png(W, H, img));
    console.log(name, `${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
} else {
  const { name, W, H, y0, step } = workerData;
  parentPort.postMessage(renderRows(name, W, H, y0, step));
}
