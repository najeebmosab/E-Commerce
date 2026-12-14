// Signed-distance-field ray marcher for the demo catalog pictures: original artwork, no third-party assets.
// Adapted from docs/design/concepts/tools/render-products.mjs (the design prototype, left as it is), with
// bounding boxes and edge-only anti-aliasing so that hundreds of pictures render in reasonable time.
import zlib from 'node:zlib';

export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
const len2 = (x, y) => Math.sqrt(x * x + y * y);
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
const norm = v => { const l = len3(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const lin = hex => [1, 3, 5].map(i => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const f = t => t * t * (3 - 2 * t);
  const u = f(x - xi), v = f(y - yi), w = f(z - zi);
  const h = (a, b, c) => hash(xi + a, yi + b, zi + c);
  return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), u), mix(h(0, 1, 0), h(1, 1, 0), u), v),
    mix(mix(h(0, 0, 1), h(1, 0, 1), u), mix(h(0, 1, 1), h(1, 1, 1), u), v), w);
}

/* ---------- materials ---------- */
export const glaze = (hex, o = {}) => ({ color: lin(hex), gloss: 0.55, shine: 70, ...o });
export const matte = (hex, o = {}) => ({ color: lin(hex), gloss: 0.08, shine: 12, ...o });
export const wood = hex => ({ color: lin(hex), dark: lin(hex).map(c => c * 0.45), gloss: 0.12, shine: 18, grain: true });
export const metal = hex => ({ color: lin(hex), gloss: 1.1, shine: 140, metal: true });
/** Cloth: matte with a weave; `pattern` draws a second colour as stripes, checks or a border. */
export const fabric = (hex, o = {}) => ({ color: lin(hex), gloss: 0.03, shine: 8, weave: true, ...o, second: lin(o.second || '#e9e2d0') });
export const glow = (hex = '#ffd9a0', k = 1.2) => ({ color: lin(hex), gloss: 0, glow: k });

/* ---------- parts: { d(x,y,z), lo, hi, m, blend } ---------- */
const part = (d, lo, hi, m, blend) => ({ d, lo, hi, m, blend });

// Catmull-Rom smoothing; a point with a third element 1 stays a sharp corner.
function smooth(pts, n = 16) {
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

const grids = new Map();
/** Solid of revolution around the y axis from a (radius, height) outline. */
export function lathe(profile, m, blend) {
  const key = JSON.stringify(profile);
  let g = grids.get(key);
  if (!g) {
    const pts = smooth(profile);
    const mirrored = [...pts, ...pts.slice().reverse().map(p => [-p[0], p[1]])];
    const rMax = Math.max(...pts.map(p => p[0]));
    const low = Math.min(...pts.map(p => p[1])), high = Math.max(...pts.map(p => p[1]));
    const step = Math.max(0.0035, (rMax + high - low) / 700);
    const yMin = low - 0.12, W = Math.ceil((rMax + 0.12) / step) + 2, H = Math.ceil((high - low + 0.24) / step) + 2;
    const grid = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = i * step, y = yMin + j * step;
      let d = 1e9, s = 1;
      for (let a = 0, b = mirrored.length - 1; a < mirrored.length; b = a++) {
        const ax = mirrored[a][0], ay = mirrored[a][1];
        const ex = mirrored[b][0] - ax, ey = mirrored[b][1] - ay, wx = x - ax, wy = y - ay;
        const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1), 0, 1);
        const px = wx - ex * t, py = wy - ey * t, q = px * px + py * py;
        if (q < d) d = q;
        const c1 = y >= ay, c2 = y < mirrored[b][1], c3 = ex * wy > ey * wx;
        if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
      }
      grid[j * W + i] = s * Math.sqrt(d);
    }
    g = { grid, W, H, step, yMin, rMax, low, high };
    grids.set(key, g);
  }
  const { grid, W, H, step, yMin, rMax, low, high } = g;
  const d = (x, y, z) => {
    const r = Math.sqrt(x * x + z * z);
    const cr = clamp(r, 0, (W - 2) * step), cy = clamp(y, yMin, yMin + (H - 2) * step);
    const fi = cr / step, fj = (cy - yMin) / step, i = fi | 0, j = fj | 0, u = fi - i, v = fj - j;
    const k = j * W + i;
    const e = mix(mix(grid[k], grid[k + 1], u), mix(grid[k + W], grid[k + W + 1], u), v);
    const ox = r - cr, oy = y - cy;
    return ox || oy ? len2(ox, oy) + Math.max(e, 0) : e;
  };
  return part(d, [-rMax, low, -rMax], [rMax, high, rMax], m, blend);
}

/** Chain of tapered capsules: spouts, handles, legs, cords. */
export function tube(points, radii, m, blend, curved = true) {
  const p = [], r = [];
  const n = curved ? 12 : 1;
  for (let i = 0; i < points.length - 1; i++) for (let k = 0; k < n; k++) {
    const t = k / n, t2 = t * t, t3 = t2 * t;
    const a = points[Math.max(i - 1, 0)], b = points[i], c = points[i + 1], e = points[Math.min(i + 2, points.length - 1)];
    p.push(curved
      ? [0, 1, 2].map(q => 0.5 * (2 * b[q] + (-a[q] + c[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t2 + (-a[q] + 3 * b[q] - 3 * c[q] + e[q]) * t3))
      : b);
    r.push(mix(radii[i], radii[i + 1], t));
  }
  p.push(points[points.length - 1]); r.push(radii[radii.length - 1]);
  const rm = Math.max(...r);
  const lo = [0, 1, 2].map(q => Math.min(...p.map(v => v[q])) - rm);
  const hi = [0, 1, 2].map(q => Math.max(...p.map(v => v[q])) + rm);
  const d = (x, y, z) => {
    let best = 1e9;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2];
      const wx = x - a[0], wy = y - a[1], wz = z - a[2];
      const t = clamp((wx * ex + wy * ey + wz * ez) / (ex * ex + ey * ey + ez * ez || 1), 0, 1);
      const v = len3(wx - ex * t, wy - ey * t, wz - ez * t) - mix(r[i], r[i + 1], t);
      if (v < best) best = v;
    }
    return best;
  };
  return part(d, lo, hi, m, blend);
}
export const rod = (a, b, radius, m, blend) => tube([a, b], [radius, radius], m, blend, false);

/** Box with rounded edges; c is its centre, s its full size. */
export function box(c, s, round, m, blend) {
  const h = s.map(v => v / 2), r = Math.min(round, ...h);
  const d = (x, y, z) => {
    const qx = Math.abs(x - c[0]) - h[0] + r, qy = Math.abs(y - c[1]) - h[1] + r, qz = Math.abs(z - c[2]) - h[2] + r;
    return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
  };
  return part(d, c.map((v, i) => v - h[i]), c.map((v, i) => v + h[i]), m, blend);
}

export function ellipsoid(c, radii, m, blend) {
  const d = (x, y, z) => {
    const px = (x - c[0]) / radii[0], py = (y - c[1]) / radii[1], pz = (z - c[2]) / radii[2];
    const k0 = len3(px, py, pz), k1 = len3(px / radii[0], py / radii[1], pz / radii[2]);
    return k1 ? k0 * (k0 - 1) / k1 : -Math.min(...radii);
  };
  return part(d, c.map((v, i) => v - radii[i]), c.map((v, i) => v + radii[i]), m, blend);
}
export const sphere = (c, r, m, blend) => ellipsoid(c, [r, r, r], m, blend);

/** A plump pillow: thickest in the middle, pinched at the seams. Stands in the x/y plane. */
export function pillow(c, w, h, t, m) {
  const d = (x, y, z) => {
    const px = x - c[0], py = y - c[1], pz = z - c[2];
    const u = Math.min(1, Math.abs(px) / (w / 2)), v = Math.min(1, Math.abs(py) / (h / 2));
    const half = 0.02 + t / 2 * Math.sqrt(Math.max(0, (1 - u ** 4) * (1 - v ** 4)));
    const qx = Math.abs(px) - w / 2 + 0.05, qy = Math.abs(py) - h / 2 + 0.05, qz = Math.abs(pz) - half;
    return (Math.min(Math.max(qx, qy, qz), 0) + len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) - 0.01) * 0.6;
  };
  return part(d, [c[0] - w / 2, c[1] - h / 2, c[2] - t / 2 - 0.02], [c[0] + w / 2, c[1] + h / 2, c[2] + t / 2 + 0.02], m);
}

/* ---------- transforms ---------- */
function warp(p, toLocal, toWorld, scale = 1) {
  const corners = [];
  for (let i = 0; i < 8; i++) corners.push(toWorld([i & 1 ? p.hi[0] : p.lo[0], i & 2 ? p.hi[1] : p.lo[1], i & 4 ? p.hi[2] : p.lo[2]]));
  return {
    ...p,
    d: (x, y, z) => { const q = toLocal(x, y, z); return p.d(q[0], q[1], q[2]) * scale; },
    lo: [0, 1, 2].map(i => Math.min(...corners.map(c => c[i]))),
    hi: [0, 1, 2].map(i => Math.max(...corners.map(c => c[i]))),
  };
}
const list = parts => [parts].flat(Infinity);
export const move = (parts, [dx, dy, dz]) => list(parts).map(p =>
  warp(p, (x, y, z) => [x - dx, y - dy, z - dz], v => [v[0] + dx, v[1] + dy, v[2] + dz]));
export const scale = (parts, s) => list(parts).map(p =>
  warp(p, (x, y, z) => [x / s, y / s, z / s], v => v.map(q => q * s), s));
function rotate(parts, a, i, j, about) {
  const c = Math.cos(a), s = Math.sin(a);
  const turn = (v, sin) => {
    const out = v.slice(), u = v[i] - about[i], w = v[j] - about[j];
    out[i] = about[i] + c * u - sin * w; out[j] = about[j] + sin * u + c * w;
    return out;
  };
  return list(parts).map(p => warp(p, (x, y, z) => turn([x, y, z], -s), v => turn(v, s)));
}
export const rotY = (parts, a, about = [0, 0, 0]) => rotate(parts, a, 0, 2, about);
export const rotX = (parts, a, about = [0, 0, 0]) => rotate(parts, a, 1, 2, about);
export const rotZ = (parts, a, about = [0, 0, 0]) => rotate(parts, a, 0, 1, about);

/* ---------- renderer ---------- */
export function bounds(parts) {
  return {
    lo: [0, 1, 2].map(i => Math.min(...parts.map(p => p.lo[i]))),
    hi: [0, 1, 2].map(i => Math.max(...parts.map(p => p.hi[i]))),
  };
}

export function render(parts, { size = 720, el = 0.22, zoom = 1 } = {}) {
  const W = size, H = size;
  const b = bounds(parts);
  const centre = [0, 1, 2].map(i => (b.lo[i] + b.hi[i]) / 2);
  const ext = [0, 1, 2].map(i => b.hi[i] - b.lo[i]);
  const footprint = len2(ext[0], ext[2]) / 2;
  // What the camera sees of the box: its height plus the depth the elevation reveals.
  const tall = ext[1] * Math.cos(el) + ext[2] * Math.sin(el);
  const tanF = Math.tan(0.215);
  const dist = Math.max(tall, ext[0] * 1.02, ext[2] * 0.8, 0.6) / (2 * tanF) * 1.3 / zoom + ext[2] / 2;
  const target = [centre[0], centre[1], centre[2]];
  const eye = [target[0], target[1] + Math.sin(el) * dist, target[2] + Math.cos(el) * dist];
  const fw = norm([target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]]);
  const rt = norm(cross(fw, [0, 1, 0])), up = cross(rt, fw);
  const L = norm([-0.65, 0.85, 0.55]);
  const reach = Math.max(footprint * 1.45, 0.6);
  let hit = null;

  const boxDistance = (p, x, y, z) => len3(
    Math.max(p.lo[0] - x, 0, x - p.hi[0]), Math.max(p.lo[1] - y, 0, y - p.hi[1]), Math.max(p.lo[2] - z, 0, z - p.hi[2]));
  // A part farther than `near` only needs its box's distance; callers widen it as far as distance matters to them.
  const map = (x, y, z, near = 0.25) => {
    let best = 1e9, blended = 1e9;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const far = boxDistance(p, x, y, z);
      const d = far > near ? far : p.d(x, y, z);
      if (d < best) { best = d; hit = p; }
      if (p.blend) {
        const h = clamp(0.5 + 0.5 * (blended - d) / p.blend, 0, 1);
        blended = mix(blended, d, h) - p.blend * h * (1 - h);
      }
    }
    return Math.min(best, blended);
  };
  const normal = (x, y, z) => {
    const e = 0.004;
    const a = map(x + e, y - e, z - e), c = map(x - e, y - e, z + e), f = map(x - e, y + e, z - e), g = map(x + e, y + e, z + e);
    return norm([a - c - f + g, -a - c + f + g, -a + c - f + g]);
  };
  const softShadow = (x, y, z) => {
    let res = 1, t = 0.03;
    for (let i = 0; i < 40 && t < 4; i++) {
      const d = map(x + L[0] * t, y + L[1] * t, z + L[2] * t, 0.06 + t / 5);
      res = Math.min(res, 5 * d / t);
      if (res < 0.01) break;
      t += clamp(d, 0.025, 0.3);
    }
    return clamp(res, 0, 1);
  };
  const ao = (x, y, z, n) => {
    let occ = 0, s = 1;
    for (let i = 1; i <= 4; i++) {
      const h = 0.05 * i;
      occ += Math.max(0, h - map(x + n[0] * h, y + n[1] * h, z + n[2] * h)) * s;
      s *= 0.75;
    }
    return clamp(1 - 2.6 * occ, 0, 1);
  };

  const surface = (m, x, y, z) => {
    let base = m.color;
    if (m.grain) {
      const g = noise(x * 3.1, y * 1.3, z * 3.1) * 5 + noise(x * 30, y * 3, z * 30) * 0.9;
      const k = Math.pow(0.5 + 0.5 * Math.sin((x * 1.6 + z * 1.1 + y * 0.4) * 7 + g * 2.2), 3);
      base = base.map((c, i) => mix(c, m.dark[i], k * 0.7));
    }
    if (m.speckle) {
      if (noise(x * 62, y * 62, z * 62) > 0.76) base = base.map(c => m.speckle > 0 ? c * 0.38 : c * 2.6 + 0.05);
      const v = noise(x * 5, y * 5, z * 5);
      base = base.map(c => c * (0.94 + v * 0.12));
    }
    if (m.pattern) {
      const k = m.scale || 9;
      const band = v => Math.sin(v * k * Math.PI) > 0.35;
      const on = m.pattern === 'stripes' ? band(x)
        : m.pattern === 'bands' ? band(y + z)
        : m.pattern === 'check' ? band(x) !== band(y + z)
        : m.pattern === 'dots' ? len2((x * k / 2 % 1 + 1) % 1 - 0.5, ((y + z) * k / 2 % 1 + 1) % 1 - 0.5) < 0.2
        : m.pattern === 'zigzag' ? band(y + z + Math.abs((x * k / 2 % 1 + 1) % 1 - 0.5) / k * 1.6)
        : /* border */ Math.abs(Math.max(Math.abs(x - centre[0]) / (ext[0] / 2), Math.abs(z - centre[2]) / (ext[2] / 2)) - 0.8) < 0.07;
      if (on) base = m.second;
    }
    if (m.weave) {
      const w = noise(x * 70, y * 70, z * 70) * 0.6 + noise(x * 22, y * 22, z * 22) * 0.4;
      base = base.map(c => c * (0.8 + w * 0.4));
    }
    if (m.wicker) {
      const a = Math.atan2(z - centre[2], x - centre[0]);
      const row = Math.floor(y * 16);
      const k = Math.sin(a * 34 + (row % 2) * Math.PI) * 0.22 + Math.sin(y * 16 * Math.PI * 2) * 0.2;
      base = base.map(c => c * (0.9 + k));
    }
    return base;
  };

  const sample = (px, py) => {
    const sx = (2 * px / W - 1) * tanF, sy = (1 - 2 * py / H) * tanF;
    const rd = norm([0, 1, 2].map(i => fw[i] + rt[i] * sx + up[i] * sy));
    const floorT = rd[1] < 0 ? -eye[1] / rd[1] : 1e9;
    // Only the stretch of the ray that crosses the scene's box is marched.
    let near = 0, far = Math.min(floorT, dist * 3);
    for (let i = 0; i < 3; i++) {
      const inv = 1 / (rd[i] || 1e-9);
      const a = (b.lo[i] - 0.02 - eye[i]) * inv, c = (b.hi[i] + 0.02 - eye[i]) * inv;
      near = Math.max(near, Math.min(a, c)); far = Math.min(far, Math.max(a, c));
    }
    let t = near, found = false;
    for (let i = 0; i < 180 && t < far; i++) {
      const d = map(eye[0] + rd[0] * t, eye[1] + rd[1] * t, eye[2] + rd[2] * t);
      if (d < 0.0014) { found = true; break; }
      t += d * 0.9;
    }
    if (found) {
      const x = eye[0] + rd[0] * t, y = eye[1] + rd[1] * t, z = eye[2] + rd[2] * t;
      map(x, y, z);
      const m = hit.m;
      if (m.glow) return [m.color[0] * m.glow, m.color[1] * m.glow, m.color[2] * m.glow, 1];
      const n = normal(x, y, z);
      const base = surface(m, x, y, z);
      const occ = ao(x, y, z, n);
      const sh = softShadow(x + n[0] * 0.004, y + n[1] * 0.004, z + n[2] * 0.004);
      const dif = clamp((dot(n, L) + 0.25) / 1.25, 0, 1) * (0.25 + 0.75 * sh);
      const sky = 0.5 + 0.5 * n[1];
      const fill = clamp(dot(n, norm([0.9, 0.15, 0.35])), 0, 1);
      const half = norm([L[0] - rd[0], L[1] - rd[1], L[2] - rd[2]]);
      const spec = Math.pow(clamp(dot(n, half), 0, 1), m.shine) * sh;
      const vn = -dot(rd, n);
      const refl = [0, 1, 2].map(i => rd[i] + 2 * vn * n[i]);
      // two soft studio boxes seen in the glaze
      const studio = (cx, cy, w, h) => clamp(1 - Math.max(Math.abs(Math.atan2(refl[0], refl[2]) - cx) / w, Math.abs(refl[1] - cy) / h), 0, 1);
      const env = Math.min(1, studio(-1.05, 0.35, 0.38, 0.55) * 1.6) * 0.75 + studio(1.65, 0.2, 0.16, 0.6) * 0.45;
      const fres = 0.05 + 0.95 * Math.pow(1 - clamp(vn, 0, 1), 4);
      const out = [0, 1, 2].map(i => {
        let c = base[i] * (dif * [1.12, 1.07, 0.99][i] + sky * 0.34 * occ + fill * 0.2 * occ + 0.06);
        c += (m.metal ? base[i] : 1) * (spec * m.gloss * 0.5 + env * m.gloss * (0.1 + fres * 0.5) * occ);
        c += fres * 0.1 * m.gloss * occ;
        return c * (0.55 + 0.45 * occ);
      });
      return [out[0], out[1], out[2], 1];
    }
    if (floorT < 1e8) {
      const x = eye[0] + rd[0] * floorT, z = eye[2] + rd[2] * floorT;
      const d = len2(x - centre[0], z - centre[2]);
      if (d > reach) return [0, 0, 0, 0];
      const sh = softShadow(x, 0.002, z);
      let contact = 0;
      for (const h of [0.05, 0.14, 0.3]) contact += clamp(1 - map(x, h, z, h + 0.05) / h, 0, 1);
      contact /= 3;
      const fade = clamp((reach - d) / (reach * 0.55), 0, 1);
      // A large item's shadow can reach past the frame: it fades out before the sides and the bottom.
      const room = clamp(Math.min(px, W - px, H - py) / (W * 0.12), 0, 1);
      return [0, 0, 0, clamp((1 - sh) * 0.26 + contact * contact * 0.5, 0, 0.72) * fade * room * room * (3 - 2 * room)];
    }
    return [0, 0, 0, 0];
  };

  const tone = v => Math.pow(clamp(v < 0.8 ? v : 0.8 + 0.2 * (1 - Math.exp(-(v - 0.8) / 0.2)), 0, 1), 1 / 2.2);
  const img = new Uint8Array(W * H * 4);
  const put = (x, y, samples) => {
    let r = 0, g = 0, bl = 0, a = 0;
    for (const s of samples) { r += s[0] * s[3]; g += s[1] * s[3]; bl += s[2] * s[3]; a += s[3]; }
    const i = (y * W + x) * 4;
    if (a <= 0) { img.fill(0, i, i + 4); return; }
    const dither = (hash(x, y, 1) - 0.5) / 255;
    img[i] = clamp((tone(r / a) + dither) * 255, 0, 255);
    img[i + 1] = clamp((tone(g / a) + dither) * 255, 0, 255);
    img[i + 2] = clamp((tone(bl / a) + dither) * 255, 0, 255);
    img[i + 3] = Math.round(a / samples.length * 255);
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(x, y, [sample(x + 0.5, y + 0.5)]);
  // Anti-aliasing only where neighbours differ: edges, shadows' borders and patterns.
  const first = img.slice();
  const differs = (i, j) => Math.abs(first[i] - first[j]) + Math.abs(first[i + 1] - first[j + 1]) + Math.abs(first[i + 2] - first[j + 2]) > 36
    || Math.abs(first[i + 3] - first[j + 3]) > 40;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = (y * W + x) * 4;
    if (differs(i, i - 4) || differs(i, i + 4) || differs(i, i - W * 4) || differs(i, i + W * 4)) {
      put(x, y, [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]].map(([ox, oy]) => sample(x + ox, y + oy)));
    }
  }
  return img;
}

/* ---------- PNG ---------- */
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = buf => { let c = 0xffffffff; for (const v of buf) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function png(W, H, rgba) {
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
