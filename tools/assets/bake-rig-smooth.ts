// Rig baker: the smooth (ss2) mesh renderer (split from bake-rig.ts; pure move).
import type { Image } from './png-lite';
import type { Dir } from './sheet-spec';
import { IDENT, mul, Q, sinQ16, trs, xf, type Mat, type Pose } from './bake-rig-math';
import type { Resolved } from './bake-rig-resolve';
import { sampOf, type Samp } from './bake-rig-sub';
import type { Channel, Deform, Noise, Placed, RigAction, Skin } from './bake-rig-types';

/** Premultiplied integer RGBA of a part image: rgb = c * a, alpha = a * 255 (all 0..65025). */
const PM_FULL = 65025;
const premul = new WeakMap<Image, Int32Array>();
function premultiplied(img: Image): Int32Array {
  let pm = premul.get(img);
  if (pm !== undefined) return pm;
  pm = new Int32Array(img.width * img.height * 4);
  for (let i = 0; i < pm.length; i += 4) {
    const a = img.data[i + 3] ?? 0;
    for (let k = 0; k < 3; k++) pm[i + k] = (img.data[i + k] ?? 0) * a;
    pm[i + 3] = a * 255;
  }
  premul.set(img, pm);
  return pm;
}

/** 1 for each grid cell whose source (plus a 1 px margin) has any alpha; cached per image and step. */
const cellCache = new WeakMap<Image, Map<number, Uint8Array>>();
function liveCells(img: Image, step: number, nx: number, ny: number): Uint8Array {
  const byStep = cellCache.get(img) ?? new Map<number, Uint8Array>();
  cellCache.set(img, byStep);
  const key = step * 4096 + nx * 64 + ny;
  const memo = byStep.get(key);
  if (memo !== undefined) return memo;
  const live = new Uint8Array(nx * ny);
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const x0 = Math.max(0, i * step - 1);
      const y0 = Math.max(0, j * step - 1);
      const x1 = Math.min(img.width, (i + 1) * step + 1);
      const y1 = Math.min(img.height, (j + 1) * step + 1);
      let any = 0;
      for (let y = y0; y < y1 && any === 0; y++)
        for (let x = x0; x < x1; x++) if ((img.data[(y * img.width + x) * 4 + 3] ?? 0) > 0) any = 1;
      live[j * nx + i] = any;
    }
  byStep.set(key, live);
  return live;
}

/** Integer hash to [-Q, Q). */
function hashQ(x: number, y: number, z: number, seed: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x9e3779b1) ^ seed;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return ((h >>> 0) % (2 * Q)) - Q;
}
/** Bilinear integer value noise at image px (x, y), in Q16 (-Q..Q). */
function noiseQ(x: number, y: number, z: number, n: Noise): number {
  const c = n.cellPx;
  const gx = Math.floor(x / c);
  const gy = Math.floor(y / c);
  const rx = x - gx * c;
  const ry = y - gy * c;
  const h = (i: number, j: number): number => hashQ(gx + i, gy + j, z, n.seed);
  return Math.floor(
    (h(0, 0) * (c - rx) * (c - ry) +
      h(1, 0) * rx * (c - ry) +
      h(0, 1) * (c - rx) * ry +
      h(1, 1) * rx * ry) /
      (c * c),
  );
}
/** The deformer offset (Q16 image px) at vertex (x, y) of output frame s.f. */
function deformAt(d: Deform | undefined, x: number, y: number, s: Samp): [number, number] {
  let ox = 0;
  let oy = 0;
  const w = d?.wave;
  if (w !== undefined) {
    const along = w.axis === 'x' ? y : x;
    const off =
      w.ampPx *
      sinQ16(
        Math.floor((360 * along) / w.wavelengthPx) +
          (w.phase ?? 0) +
          Math.floor((w.phasePerFrame * s.f) / s.k),
      );
    if (w.axis === 'x') ox += off;
    else oy += off;
  }
  const n = d?.noise;
  if (n !== undefined) {
    const at = (key: number, z: number): number =>
      Math.floor((n.ampPx * noiseQ(x, y, key * 2 + z, n)) / 1);
    // Linear between the key samples (r = 0 is key j exactly).
    const mix = (z: number): number =>
      s.r === 0 ? at(s.j, z) : Math.floor(((s.k - s.r) * at(s.j, z) + s.r * at(s.j1, z)) / s.k);
    ox += mix(0);
    oy += mix(1);
  }
  return [ox, oy];
}

/**
 * The smooth render: each part is a mesh (its skin grid, or a 32 px grid) whose vertices go through the bones, deformers and
 * the part tree into a 2x supersampled premultiplied buffer; triangles are rasterised with integer edge functions (top-left
 * fill rule) and sample the part bilinearly; the buffer is box-filtered 2x2 into the frame, and colour bleeds 2 px into the
 * transparent border so linear filtering at runtime shows no dark halo. Integer arithmetic throughout (values below 2^53).
 */
export function renderSmooth(
  r: Resolved,
  placed: readonly Placed[],
  act: RigAction,
  f: number,
  dir: Dir,
  samp: Samp = sampOf(f, 1, 1, false),
): Image {
  const F = r.frame;
  const S = F * 2;
  const buf = new Int32Array(S * S * 4);
  const { boneMat, worldOf } = makeMatrices(r, placed, act, f, dir);
  const toSS = 128 * r.res;
  const order = placed.map((p, i) => ({ p, i })).sort((x, y) => x.p.z - y.p.z || x.i - y.i);
  for (const { p } of order) {
    const W = worldOf(p);
    if (p.hide) continue;
    const c = act.curves?.[p.part.id];
    const alpha = c?.alpha?.[f] ?? 256;
    const bright = c?.bright?.[f] ?? 256;
    if (alpha === 0) continue;
    const { width: iw, height: ih } = p.img;
    const skin = p.part.skin;
    const mesh =
      skin?.verts !== undefined && skin.tris !== undefined
        ? { verts: skin.verts, tris: skin.tris }
        : undefined;
    const step = skin?.step ?? 32;
    const nx = mesh === undefined ? (skin?.grid?.[0] ?? Math.ceil(iw / step) + 1) : 0;
    const ny = mesh === undefined ? (skin?.grid?.[1] ?? Math.ceil(ih / step) + 1) : 0;
    if (mesh !== undefined) {
      for (let k = 0; k < mesh.verts.length; k += 2)
        if ((mesh.verts[k] ?? 0) > iw || (mesh.verts[k + 1] ?? 0) > ih)
          throw new Error(
            `part ${p.part.id}: skin vertex ${String(k / 2)} lies outside the ${String(iw)}x${String(ih)} image`,
          );
    } else if ((nx - 1) * step < iw || (ny - 1) * step < ih)
      throw new Error(
        `part ${p.part.id}: skin grid ${String(nx)}x${String(ny)} step ${String(step)} does not cover the ${String(iw)}x${String(ih)} image`,
      );
    const skinMats = skin?.bones.map(boneMat) ?? [];
    const { vx, vy, uvx, uvy } = partVerts(
      p,
      W,
      toSS,
      mesh,
      nx,
      ny,
      step,
      skin,
      act.deform?.[p.part.id],
      skinMats,
      samp,
    );
    const src = premultiplied(p.img);
    const tri = (a: number, b: number, d: number): void =>
      rasterTri(
        buf,
        S,
        src,
        iw,
        ih,
        vx,
        vy,
        uvx,
        uvy,
        a,
        b,
        d,
        alpha,
        bright,
        p.part.blend === 'add',
      );
    if (mesh !== undefined) {
      for (let t = 0; t < mesh.tris.length; t += 3)
        tri(mesh.tris[t] ?? 0, mesh.tris[t + 1] ?? 0, mesh.tris[t + 2] ?? 0);
      continue;
    }
    const live = liveCells(p.img, step, nx, ny);
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        if (live[j * nx + i] === 0) continue;
        const a = j * nx + i;
        tri(a, a + 1, a + nx + 1);
        tri(a, a + nx + 1, a + nx);
      }
  }
  const data = boxFilter(buf, F, S);
  bleed(data, F, 2);
  return { width: F, height: F, data };
}

/** Per-frame bone and part world matrices (memoised), from the action curves plus the direction offsets. */
function makeMatrices(
  r: Resolved,
  placed: readonly Placed[],
  act: RigAction,
  f: number,
  dir: Dir,
): { boneMat: (id: string) => Mat; worldOf: (p: Placed) => Mat } {
  const offs = r.dirOffsets[dir];
  const poseOf = (id: string): Pose => {
    const c = act.curves?.[id];
    const o = offs?.[id];
    const ch = (k: Channel, def: number): number => c?.[k]?.[f] ?? def;
    return {
      rot: ch('rot', 0) + (o?.rot ?? 0),
      dx: ch('dx', 0) + (o?.dx ?? 0),
      dy: ch('dy', 0) + (o?.dy ?? 0),
      sx: ch('sx', 100) * (o?.sx ?? 100),
      sy: ch('sy', 100) * (o?.sy ?? 100),
    };
  };
  const byId = new Map(placed.map((p) => [p.part.id, p]));
  const boneById = new Map(r.bones.map((b) => [b.id, b]));
  const bones = new Map<string, Mat>();
  const boneMat = (id: string): Mat => {
    const memo = bones.get(id);
    if (memo !== undefined) return memo;
    const b = boneById.get(id);
    const owner = b === undefined ? undefined : byId.get(b.part);
    if (b === undefined || owner === undefined) return IDENT;
    const hx = b.head[0] - owner.pivot[0];
    const hy = b.head[1] - owner.pivot[1];
    const local = mul(trs(poseOf(id), hx, hy), [Q, 0, -hx * Q, 0, Q, -hy * Q]);
    const m = b.parent === undefined ? local : mul(boneMat(b.parent), local);
    bones.set(id, m);
    return m;
  };
  const world = new Map<string, Mat>();
  const worldOf = (p: Placed): Mat => {
    const memo = world.get(p.part.id);
    if (memo !== undefined) return memo;
    const parent = p.part.parent === undefined ? undefined : byId.get(p.part.parent);
    let base = parent === undefined ? IDENT : worldOf(parent);
    if (p.part.bone !== undefined) base = mul(base, boneMat(p.part.bone));
    const w = mul(base, trs(poseOf(p.part.id), p.at[0], p.at[1]));
    world.set(p.part.id, w);
    return w;
  };
  return { boneMat, worldOf };
}

/** Supersampled Q8 vertex positions and rest-position texture coordinates of one part's grid or mesh. */
function partVerts(
  p: Placed,
  W: Mat,
  toSS: number,
  mesh: { verts: readonly number[]; tris: readonly number[] } | undefined,
  nx: number,
  ny: number,
  step: number,
  skin: Skin | undefined,
  deform: Deform | undefined,
  skinMats: readonly Mat[],
  samp: Samp,
): { vx: Float64Array; vy: Float64Array; uvx: Float64Array; uvy: Float64Array } {
  // Vertex positions in supersampled Q8.
  const nb = skinMats.length;
  const nvert = mesh === undefined ? nx * ny : mesh.verts.length / 2;
  const vx = new Float64Array(nvert);
  const vy = new Float64Array(nvert);
  // Rest position of each vertex in Q8 image px (the texture coordinates).
  const uvx = new Float64Array(nvert);
  const uvy = new Float64Array(nvert);
  for (let v = 0; v < nvert; v++) {
    const rx = mesh === undefined ? (v % nx) * step : (mesh.verts[2 * v] ?? 0);
    const ry = mesh === undefined ? Math.floor(v / nx) * step : (mesh.verts[2 * v + 1] ?? 0);
    uvx[v] = rx * 256;
    uvy[v] = ry * 256;
    const [ox, oy] = deformAt(deform, rx, ry, samp);
    const dw = skin?.dw?.[v] ?? 256;
    let x = (rx - p.pivot[0]) * Q + Math.round((ox * dw) / 256);
    let y = (ry - p.pivot[1]) * Q + Math.round((oy * dw) / 256);
    if (nb > 0 && skin !== undefined) {
      let sx = 0;
      let sy = 0;
      for (let b = 0; b < nb; b++) {
        const w = skin.w[v * nb + b] ?? 0;
        if (w === 0) continue;
        const [bx, by] = xf(skinMats[b] ?? IDENT, x, y);
        sx += w * bx;
        sy += w * by;
      }
      x = Math.round(sx / 256);
      y = Math.round(sy / 256);
    }
    const [px, py] = xf(W, x, y);
    vx[v] = Math.round(px / toSS);
    vy[v] = Math.round(py / toSS);
  }
  return { vx, vy, uvx, uvy };
}

/** 2x2 box filter of the supersampled premultiplied buffer to the frame, un-premultiplied. */
function boxFilter(buf: Int32Array, F: number, S: number): Uint8Array {
  const data = new Uint8Array(F * F * 4);
  for (let Y = 0; Y < F; Y++)
    for (let X = 0; X < F; X++) {
      const o = (Y * F + X) * 4;
      const s0 = (2 * Y * S + 2 * X) * 4;
      const s1 = s0 + S * 4;
      const sum = (k: number): number =>
        (buf[s0 + k] ?? 0) + (buf[s0 + 4 + k] ?? 0) + (buf[s1 + k] ?? 0) + (buf[s1 + 4 + k] ?? 0);
      const A = sum(3);
      const a8 = Math.round(A / 1020);
      if (a8 === 0) continue;
      for (let k = 0; k < 3; k++) data[o + k] = Math.min(255, Math.round((sum(k) * 255) / A));
      data[o + 3] = a8;
    }
  return data;
}

/** Rasterises one mesh triangle (vertex indices into the grid) into the supersampled premultiplied buffer. */
function rasterTri(
  buf: Int32Array,
  S: number,
  src: Int32Array,
  iw: number,
  ih: number,
  vx: Float64Array,
  vy: Float64Array,
  uvx: Float64Array,
  uvy: Float64Array,
  i0: number,
  i1: number,
  i2: number,
  alpha: number,
  bright: number,
  add: boolean,
): void {
  const a = i0;
  let b = i1;
  let c = i2;
  const E = (p: number, q: number, x: number, y: number): number =>
    ((vx[q] ?? 0) - (vx[p] ?? 0)) * (y - (vy[p] ?? 0)) -
    ((vy[q] ?? 0) - (vy[p] ?? 0)) * (x - (vx[p] ?? 0));
  let area = E(a, b, vx[c] ?? 0, vy[c] ?? 0);
  if (area === 0) return;
  if (area < 0) {
    [b, c] = [c, b];
    area = -area;
  }
  // Top-left rule: an edge owns its w == 0 pixels if it runs down (dy > 0) or flat to the left.
  const owns = (p: number, q: number): boolean => {
    const dy = (vy[q] ?? 0) - (vy[p] ?? 0);
    return dy > 0 || (dy === 0 && (vx[q] ?? 0) - (vx[p] ?? 0) < 0);
  };
  const [o0, o1, o2] = [owns(b, c), owns(c, a), owns(a, b)];
  const uv = (v: number): [number, number] => [uvx[v] ?? 0, uvy[v] ?? 0];
  const [ua, va] = uv(a);
  const [ub, vb] = uv(b);
  const [uc, vc] = uv(c);
  const xs = [vx[a] ?? 0, vx[b] ?? 0, vx[c] ?? 0];
  const ys = [vy[a] ?? 0, vy[b] ?? 0, vy[c] ?? 0];
  const X0 = Math.max(0, Math.floor((Math.min(...xs) - 128) / 256));
  const X1 = Math.min(S - 1, Math.ceil((Math.max(...xs) - 128) / 256));
  const Y0 = Math.max(0, Math.floor((Math.min(...ys) - 128) / 256));
  const Y1 = Math.min(S - 1, Math.ceil((Math.max(...ys) - 128) / 256));
  for (let Y = Y0; Y <= Y1; Y++) {
    const py = Y * 256 + 128;
    for (let X = X0; X <= X1; X++) {
      const px = X * 256 + 128;
      const w0 = E(b, c, px, py);
      const w1 = E(c, a, px, py);
      const w2 = E(a, b, px, py);
      if (w0 < 0 || w1 < 0 || w2 < 0 || (w0 === 0 && !o0) || (w1 === 0 && !o1) || (w2 === 0 && !o2))
        continue;
      // Source position in Q8 image px (relative to vertex a, so the products stay small), then to pixel-centre space.
      const u = ua + Math.floor((w1 * (ub - ua) + w2 * (uc - ua)) / area) - 128;
      const v = va + Math.floor((w1 * (vb - va) + w2 * (vc - va)) / area) - 128;
      const tx = u >> 8;
      const ty = v >> 8;
      const fx = u & 255;
      const fy = v & 255;
      let r0 = 0;
      let g0 = 0;
      let b0 = 0;
      let a0 = 0;
      for (let k = 0; k < 4; k++) {
        const sx = tx + (k & 1);
        const sy = ty + (k >> 1);
        if (sx < 0 || sy < 0 || sx >= iw || sy >= ih) continue;
        const w = ((k & 1) === 0 ? 256 - fx : fx) * (k >> 1 === 0 ? 256 - fy : fy);
        if (w === 0) continue;
        const s = (sy * iw + sx) * 4;
        r0 += w * (src[s] ?? 0);
        g0 += w * (src[s + 1] ?? 0);
        b0 += w * (src[s + 2] ?? 0);
        a0 += w * (src[s + 3] ?? 0);
      }
      let sa = Math.floor((a0 + 32768) / 65536);
      if (sa === 0) continue;
      let sr = Math.floor((r0 + 32768) / 65536);
      let sg = Math.floor((g0 + 32768) / 65536);
      let sb = Math.floor((b0 + 32768) / 65536);
      if (bright !== 256) {
        sr = Math.min(PM_FULL, Math.floor((sr * bright) / 256));
        sg = Math.min(PM_FULL, Math.floor((sg * bright) / 256));
        sb = Math.min(PM_FULL, Math.floor((sb * bright) / 256));
      }
      if (alpha !== 256) {
        sr = Math.floor((sr * alpha) / 256);
        sg = Math.floor((sg * alpha) / 256);
        sb = Math.floor((sb * alpha) / 256);
        sa = Math.floor((sa * alpha) / 256);
      }
      const o = (Y * S + X) * 4;
      const da = buf[o + 3] ?? 0;
      if (add) {
        buf[o] = Math.min(PM_FULL, (buf[o] ?? 0) + sr);
        buf[o + 1] = Math.min(PM_FULL, (buf[o + 1] ?? 0) + sg);
        buf[o + 2] = Math.min(PM_FULL, (buf[o + 2] ?? 0) + sb);
        buf[o + 3] = da + Math.round((sa * (PM_FULL - da)) / PM_FULL);
      } else {
        const keep = PM_FULL - sa;
        buf[o] = sr + Math.round(((buf[o] ?? 0) * keep) / PM_FULL);
        buf[o + 1] = sg + Math.round(((buf[o + 1] ?? 0) * keep) / PM_FULL);
        buf[o + 2] = sb + Math.round(((buf[o + 2] ?? 0) * keep) / PM_FULL);
        buf[o + 3] = sa + Math.round((da * keep) / PM_FULL);
      }
    }
  }
}

/** Copies the mean colour of opaque neighbours into transparent pixels, `rings` times (alpha stays 0). */
function bleed(data: Uint8Array, F: number, rings: number): void {
  for (let ring = 0; ring < rings; ring++) {
    const filled: [number, number, number, number][] = [];
    for (let Y = 0; Y < F; Y++)
      for (let X = 0; X < F; X++) {
        const o = (Y * F + X) * 4;
        if ((data[o + 3] ?? 0) > 0 || (data[o] ?? 0) + (data[o + 1] ?? 0) + (data[o + 2] ?? 0) > 0)
          continue;
        let n = 0;
        let r = 0;
        let g = 0;
        let b = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const x = X + dx;
            const y = Y + dy;
            if ((dx === 0 && dy === 0) || x < 0 || y < 0 || x >= F || y >= F) continue;
            const q = (y * F + x) * 4;
            const has =
              ring === 0
                ? (data[q + 3] ?? 0) > 0
                : (data[q + 3] ?? 0) > 0 ||
                  (data[q] ?? 0) + (data[q + 1] ?? 0) + (data[q + 2] ?? 0) > 0;
            if (!has) continue;
            n++;
            r += data[q] ?? 0;
            g += data[q + 1] ?? 0;
            b += data[q + 2] ?? 0;
          }
        if (n > 0) filled.push([o, Math.round(r / n), Math.round(g / n), Math.round(b / n)]);
      }
    for (const [o, r, g, b] of filled) {
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
    }
  }
}
