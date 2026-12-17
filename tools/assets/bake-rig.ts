// Rig baker (FUN-DESIGN section 2.16 "Rig and bake", ADR-0019). Bakes cutout rigs (parts with pivots in a parent tree, per-action
// integer keyframe curves) into the per-frame PNGs that pack-sheets.ts packs: imgWorkArea/sheets/<sprite>/<action>/<dir>/<NN>.png.
// Offline and deterministic: integer degrees through a Q14 sine table, Q16 fixed-point affine matrices, nearest-neighbour sampling,
// integer alpha compositing and png-lite output, so the bytes depend only on the inputs. W, SW and NW are never baked: resolveRow
// mirrors them from E, SE and NE at runtime.
// Opt-in upgrades for painted (portrait) rigs (ADR-0033): a per-rig `frame` size and `box`, `sample: "ss2"` (a 2x supersampled
// triangle-mesh render with bilinear taps on premultiplied integer RGBA, box-filtered down), `res` (art px per frame px), bones
// with Q8 skin weights (on a regular grid, or on a free-form `verts`/`tris` mesh whose duplicated vertices are seams), per-direction static offsets, wave/noise deformers, alpha/bright channels and additive parts. Rigs that do
// not opt in bake byte-identically to before.
// Run: pnpm assets:bake (writes frames and imgWorkArea/rigs/bake.lock.json) or pnpm assets:bake --check (fails when a bake is stale).
import * as nodeFs from 'node:fs';
import { existsSync, readFileSync } from 'node:fs';
import { writeAtomic, type AtomicFs } from './write-atomic';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { readSources, type SourceFiles } from './pack-sheets';
import { decodePng, encodePng, type Image } from './png-lite';
import { SOURCE_DIR, sheetCharacters, type Action, type Dir } from './sheet-spec';
import { BAKE_VERSION, LOCK_NAME, RIGS_DIR, type Placed, type Pt, type RigAction, type RigJson } from './bake-rig-types';
import { parseRig } from './bake-rig-schema';
import { resolveRig } from './bake-rig-resolve';
import { renderFrame } from './bake-rig-render';
import { renderSmooth } from './bake-rig-smooth';
import { exitUsage, parseCheckOnlyArgs } from './bake-rig-args';
import { expandAction, LOOPING, sampOf } from './bake-rig-sub';
import { repoRoot as root } from '../repo-root';

// The pieces live in bake-rig-*.ts (types, math, schema, resolve, render, smooth, sub); this file keeps the original public API.
export { BAKE_DIRS, BAKE_VERSION, CHANNELS, LIGHT_CHANNELS, LOCK_NAME, RIGS_DIR } from './bake-rig-types';
export { MAX_FRAME, MAX_SUB } from './bake-rig-schema';
export type { Channel, Deform, LightChannel, Noise, Offset, PartView, RigAction, RigBone, RigJson, RigPart, Skin, Wave } from './bake-rig-types';
export { sinQ16 } from './bake-rig-math';
export { parseRig } from './bake-rig-schema';
export { sampOf, subWeights, type Samp } from './bake-rig-sub';


export interface BakeResult {
  /** Bytes by path relative to the sheets source dir, e.g. `fiara/idle/E/00.png`, `fiara/license.txt`. */
  readonly outputs: ReadonlyMap<string, Uint8Array>;
  /** bake.lock.json text, or undefined when there is no concrete rig. */
  readonly lock: string | undefined;
  readonly rigs: readonly string[];
  readonly errors: readonly string[];
  /** Rigs not re-baked because their inputs and the baker version match `reuseLock`: rig -> the locked output hashes (outputs stay empty for them). */
  readonly skipped: ReadonlyMap<string, Readonly<Record<string, string>>>;
}

const FILE_RE = /^(_?[A-Za-z0-9]+)\/(rig\.json|license\.txt|prep\.lock\.json|parts\/[A-Za-z0-9_-]+\.png|keys\/([A-Za-z]+)\/([A-Z]+)\/(\d{2})\.png)$/;
const sha256 = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex');
const byPath = <T>([x]: [string, T], [y]: [string, T]): number => (x < y ? -1 : x > y ? 1 : 0);

/** Bakes every concrete rig (names starting with `_` are bases only). Pure: files in, bytes out. */
export function bakeRigs(files: SourceFiles, reuseLock?: string): BakeResult {
  const prev = parseLock(reuseLock);
  const skipped = new Map<string, Record<string, string>>();
  const errors: string[] = [];
  const byRig = new Map<string, Map<string, Uint8Array>>();
  for (const [path, bytes] of [...files].sort(byPath)) {
    if (path === LOCK_NAME || path === POST_BAKE_NAME || path.endsWith('.gitkeep')) continue;
    const m = FILE_RE.exec(path);
    if (!m) {
      errors.push(`${path}: unexpected file (expected <rig>/rig.json, license.txt, prep.lock.json, parts/<name>.png or keys/<action>/<dir>/<NN>.png)`);
      continue;
    }
    const rig = m[1] as string;
    const own = byRig.get(rig) ?? new Map<string, Uint8Array>();
    own.set(path.slice(rig.length + 1), bytes);
    byRig.set(rig, own);
  }
  const raws = new Map<string, RigJson | undefined>();
  for (const [rig, own] of byRig) {
    const json = own.get('rig.json');
    if (json === undefined) errors.push(`${rig}: no rig.json`);
    else raws.set(rig, parseRig(`${rig}/rig.json`, new TextDecoder().decode(json), errors));
  }
  const characters = new Set(sheetCharacters());
  const outputs = new Map<string, Uint8Array>();
  const lock: Record<string, { inputs: Record<string, string>; outputs: Record<string, string> }> = {};
  const decoded = new Map<string, Image>();
  const decode = (label: string, bytes: Uint8Array, size?: number): Image | undefined => {
    try {
      const img = decoded.get(label) ?? decodePng(bytes);
      decoded.set(label, img);
      if (size !== undefined && (img.width !== size || img.height !== size))
        return void errors.push(`${label}: ${String(img.width)}x${String(img.height)}, expected ${String(size)}x${String(size)}`);
      return img;
    } catch (e) {
      return void errors.push(`${label}: ${(e as Error).message}`);
    }
  };
  const rigs = [...raws.keys()].filter((n) => !n.startsWith('_')).sort();
  for (const name of rigs) {
    if (!characters.has(name)) {
      errors.push(`${name}: unknown character (a rig is named after its sheet sprite; prefix bases with _)`);
      continue;
    }
    const r = resolveRig(name, raws, errors);
    if (r === undefined) continue;
    const n0 = errors.length;
    const find = (rel: string): [string, Uint8Array] | undefined => {
      for (const n of r.chain) {
        const b = byRig.get(n)?.get(rel);
        if (b !== undefined) return [`${n}/${rel}`, b];
      }
      return undefined;
    };
    const license = find('license.txt');
    if (license === undefined) {
      errors.push(`${name}: no license.txt in the rig or its bases (every new asset needs a licence note)`);
      continue;
    }
    const inputs = r.chain.flatMap((n) => [...(byRig.get(n) ?? [])].map(([rel, b]): [string, string] => [`${n}/${rel}`, sha256(b)])).sort(byPath);
    const inputsObj = Object.fromEntries(inputs);
    const locked = prev?.version === BAKE_VERSION ? prev.rigs?.[name] : undefined;
    if (locked?.outputs !== undefined && JSON.stringify(locked.inputs) === JSON.stringify(inputsObj)) {
      skipped.set(name, locked.outputs);
      lock[name] = { inputs: inputsObj, outputs: locked.outputs };
      continue;
    }
    const own = byRig.get(name) ?? new Map<string, Uint8Array>();
    const keys = new Map<string, Image>();
    for (const [rel, bytes] of own) {
      const k = /^keys\/(.+)\/(\d{2})\.png$/.exec(rel);
      if (!k) continue;
      const [action, dir] = (k[1] as string).split('/') as [Action, Dir];
      const act = r.actions[action];
      if (act === undefined || !(act.dirs ?? r.dirs).includes(dir) || Number(k[2]) >= act.frames) errors.push(`${name}/${rel}: key for a frame the rig does not bake`);
      else {
        const img = decode(`${name}/${rel}`, bytes, r.frame);
        if (img) keys.set(`${action}/${dir}/${k[2] as string}`, img);
      }
    }
    const out = new Map<string, Uint8Array>();
    for (const dir of r.dirs) {
      const placed: Placed[] = [];
      for (const part of r.parts) {
        const v = { ...part, ...part.views?.[dir] };
        const file = find(`parts/${v.png as string}`);
        if (file === undefined) {
          errors.push(`${name}: part ${part.id}${part.views?.[dir] ? ` (${dir})` : ''}: parts/${v.png as string} not found in ${r.chain.join(', ')}`);
          continue;
        }
        const img = decode(file[0], file[1]);
        if (img) placed.push({ part, img, pivot: v.pivot as Pt, at: v.at as Pt, z: v.z ?? 0, hide: v.hide === true });
      }
      if (errors.length > n0) break;
      for (const [action, key] of Object.entries(r.actions) as [Action, RigAction][]) {
        if (key.dirs !== undefined && !key.dirs.includes(dir)) continue;
        const loop = LOOPING.has(action);
        const k = key.sub ?? 1;
        const act = expandAction(key, loop);
        for (let f = 0; f < act.frames; f++) {
          const nn = String(f).padStart(2, '0');
          // A one-shot's tail (past the last key) repeats the last key.
          const fe = !loop && f > (key.frames - 1) * k ? (key.frames - 1) * k : f;
          const kn = String(fe / k).padStart(2, '0');
          let img = fe % k === 0 ? keys.get(`${action}/${dir}/${kn}`) : undefined;
          if (img === undefined) {
            try {
              img = r.smooth ? renderSmooth(r, placed, act, fe, dir, sampOf(fe, k, key.frames, loop)) : renderFrame(placed, act.curves, fe, r.frame);
            } catch (err) {
              errors.push(`${name}: ${(err as Error).message}`);
              break;
            }
          }
          out.set(`${name}/${action}/${dir}/${nn}.png`, encodePng(img));
        }
      }
      if (errors.length > n0) break;
    }
    if (errors.length > n0) continue;
    out.set(`${name}/license.txt`, license[1]);
    if (r.box !== undefined) out.set(`${name}/box.json`, new TextEncoder().encode(`${JSON.stringify(r.box)}\n`));
    const sorted = [...out].sort(byPath);
    for (const [p, b] of sorted) outputs.set(p, b);
    lock[name] = { inputs: inputsObj, outputs: Object.fromEntries(sorted.map(([p, b]) => [p, sha256(b)])) };
  }
  const text = rigs.length === 0 ? undefined : `${JSON.stringify({ generatedBy: 'pnpm assets:bake', version: BAKE_VERSION, rigs: lock }, null, 2)}\n`;
  return { outputs, lock: text, rigs, errors, skipped };
}

interface LockRig {
  inputs?: Record<string, string>;
  outputs?: Record<string, string>;
}
function parseLock(lock: string | undefined): { version?: unknown; rigs?: Record<string, LockRig> } | undefined {
  if (lock === undefined) return undefined;
  try {
    return JSON.parse(lock) as { version?: unknown; rigs?: Record<string, LockRig> };
  } catch {
    return undefined;
  }
}

const lockedOutputs = (lock: string | undefined): string[] => {
  try {
    const j = JSON.parse(lock ?? '{}') as { rigs?: Record<string, { outputs?: Record<string, string> }> };
    return Object.values(j.rigs ?? {}).flatMap((r) => Object.keys(r.outputs ?? {}));
  } catch {
    return [];
  }
};

/** rel path under the sheets dir -> the sha256 its post-bake script leaves (imgWorkArea/rigs/post-bake.json, key `files`). */
export type PostBake = Readonly<Record<string, { readonly script: string; readonly sha256: string }>>;
export const POST_BAKE_NAME = 'post-bake.json';
function readPostBake(rigsDir: string): PostBake {
  const p = join(rigsDir, POST_BAKE_NAME);
  return existsSync(p) ? ((JSON.parse(readFileSync(p, 'utf8')) as { files?: PostBake }).files ?? {}) : {};
}

/** What `--check` reports: LOCK_NAME if the lock differs, outputs that are missing or differ, and orphans of the previous lock. */
export function staleFiles(
  res: BakeResult,
  prevLock: string | undefined,
  readOutput: (rel: string) => Uint8Array | undefined,
  post: PostBake = {},
): string[] {
  const stale: string[] = [];
  if (prevLock !== res.lock) stale.push(LOCK_NAME);
  // A post-baked file (rewritten by a script after the bake) is judged by its recorded hash, not by the raw bake bytes.
  const postOk = (rel: string, cur: Uint8Array | undefined): boolean | undefined => {
    const want = post[rel];
    return want === undefined ? undefined : cur !== undefined && sha256(cur) === want.sha256;
  };
  for (const [rel, bytes] of res.outputs) {
    const cur = readOutput(rel);
    if (postOk(rel, cur) ?? (cur !== undefined && Buffer.from(cur).equals(bytes))) continue;
    stale.push(rel);
  }
  // A skipped rig is verified against the locked output hashes (a missing or edited file is stale).
  const covered = new Set<string>();
  for (const outs of res.skipped.values())
    for (const [rel, hash] of Object.entries(outs)) {
      covered.add(rel);
      const cur = readOutput(rel);
      if (!(postOk(rel, cur) ?? (cur !== undefined && sha256(cur) === hash))) stale.push(rel);
    }
  for (const rel of lockedOutputs(prevLock)) if (!res.outputs.has(rel) && !covered.has(rel) && readOutput(rel) !== undefined) stale.push(rel);
  return stale;
}

export function runBake(opts: {
  readonly check: boolean;
  readonly rigsDir?: string;
  readonly sheetsDir?: string;
  readonly fs?: AtomicFs & Pick<typeof nodeFs, 'mkdirSync'>;
}): { code: number; message: string } {
  const rigsDir = opts.rigsDir ?? resolve(root, RIGS_DIR);
  const sheetsDir = opts.sheetsDir ?? resolve(root, SOURCE_DIR);
  const lockPath = join(rigsDir, LOCK_NAME);
  const prevLock = existsSync(lockPath) ? readFileSync(lockPath, 'utf8') : undefined;
  const res = bakeRigs(readSources(rigsDir), opts.check ? prevLock : undefined);
  if (res.errors.length > 0) return { code: 1, message: res.errors.join('\n') };
  const read = (rel: string): Uint8Array | undefined => (existsSync(join(sheetsDir, rel)) ? new Uint8Array(readFileSync(join(sheetsDir, rel))) : undefined);
  const stale = staleFiles(res, prevLock, read, readPostBake(rigsDir));
  const full = (rel: string): string => (rel === LOCK_NAME ? lockPath : join(sheetsDir, rel));
  if (res.rigs.length === 0 && stale.length === 0)
    return { code: 0, message: `assets:bake: no rigs under ${RIGS_DIR}, nothing to bake${opts.check ? ' (check ok)' : ''}` };
  const summary = `${String(res.rigs.length)} rig(s), ${String(res.outputs.size + [...res.skipped.values()].reduce((n, o) => n + Object.keys(o).length, 0))} file(s)`;
  if (opts.check)
    return stale.length === 0
      ? { code: 0, message: `assets:bake: ${summary} up to date (check ok)` }
      : { code: 1, message: `stale baked frames (run pnpm assets:bake, then pnpm assets:sheets):\n${stale.map(full).join('\n')}` };
  const fs = opts.fs ?? nodeFs;
  // The lock goes LAST: a crash mid-loop leaves the old lock, so the next --check still reports the stale frames.
  for (const rel of [...stale.filter((r) => r !== LOCK_NAME), ...stale.filter((r) => r === LOCK_NAME)]) {
    const p = full(rel);
    const bytes = rel === LOCK_NAME ? (res.lock === undefined ? undefined : new TextEncoder().encode(res.lock)) : res.outputs.get(rel);
    if (bytes === undefined) fs.rmSync(p, { force: true });
    else {
      fs.mkdirSync(dirname(p), { recursive: true });
      writeAtomic(p, bytes, fs);
    }
  }
  return { code: 0, message: `assets:bake: ${summary}, ${String(stale.length)} written or removed; now run pnpm assets:sheets` };
}

if (import.meta.main) {
  const args = parseCheckOnlyArgs(process.argv.slice(2)) ?? exitUsage('tsx tools/assets/bake-rig.ts [--check]');
  const r = runBake(args);
  (r.code === 0 ? console.log : console.error)(r.message);
  process.exit(r.code);
}
