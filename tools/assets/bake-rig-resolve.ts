// Rig baker: `extends` resolution and cross-reference checks (split from bake-rig.ts; pure move).
import { FRAME, type Action, type Dir } from './sheet-spec';
import {
  LIGHT_CHANNELS,
  type RigAction,
  type RigBone,
  type RigJson,
  type RigPart,
} from './bake-rig-types';
import { MAX_STEP } from './bake-rig-schema';

export interface Resolved {
  readonly name: string;
  /** The rig, then its bases. */
  readonly chain: readonly string[];
  readonly dirs: readonly Dir[];
  readonly parts: readonly RigPart[];
  readonly actions: Readonly<Partial<Record<Action, RigAction>>>;
  readonly frame: number;
  readonly smooth: boolean;
  readonly res: 1 | 2;
  readonly box: RigJson['box'];
  readonly dirOffsets: NonNullable<RigJson['dirOffsets']>;
  readonly bones: readonly RigBone[];
}

type Emit = (msg: string) => void;
type BoneMap = ReadonlyMap<string, RigBone>;

/** Cross-checks one part's `skin` (bones, mesh or grid, weights). */
function checkSkin(
  p: RigPart,
  s: NonNullable<RigPart['skin']>,
  smooth: boolean,
  boneOf: BoneMap,
  e: Emit,
): void {
  for (const b of s.bones)
    if (boneOf.get(b)?.part !== p.id) e(`part ${p.id}: skin bone ${b} is not a bone of this part`);
  const meshed = s.verts !== undefined || s.tris !== undefined;
  const gridded = s.grid !== undefined || s.step !== undefined;
  if (
    meshed === gridded ||
    (meshed
      ? s.verts === undefined || s.tris === undefined
      : s.grid === undefined || s.step === undefined)
  ) {
    e(`part ${p.id}: skin needs either grid and step, or verts and tris (not both, not neither)`);
    return;
  }
  if (s.verts !== undefined && s.tris !== undefined) {
    if (!smooth) return;
    const nvm = s.verts.length / 2;
    let ok = true;
    for (const t of s.tris)
      if (t >= nvm && ok)
        ok =
          (e(`part ${p.id}: skin.tris index ${String(t)} is outside the ${String(nvm)} vertices`),
          false);
    for (let t = 0; ok && t < s.tris.length; t += 3) {
      const q = [0, 1, 2].map(
        (k) =>
          [
            s.verts?.[2 * (s.tris?.[t + k] ?? 0)] ?? 0,
            s.verts?.[2 * (s.tris?.[t + k] ?? 0) + 1] ?? 0,
          ] as const,
      );
      const [a, b, c] = q as [
        readonly [number, number],
        readonly [number, number],
        readonly [number, number],
      ];
      const long = [
        [a, b],
        [b, c],
        [c, a],
      ].some(
        ([m, n]) =>
          Math.max(
            Math.abs((m?.[0] ?? 0) - (n?.[0] ?? 0)),
            Math.abs((m?.[1] ?? 0) - (n?.[1] ?? 0)),
          ) > MAX_STEP,
      );
      if (long)
        ok =
          (e(
            `part ${p.id}: skin triangle ${String(t / 3)} has an edge longer than ${String(MAX_STEP)} px`,
          ),
          false);
      else if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) === 0)
        ok =
          (e(`part ${p.id}: skin triangle ${String(t / 3)} is degenerate (zero area in the image)`),
          false);
    }
  }
  const nv = s.verts !== undefined ? s.verts.length / 2 : (s.grid?.[0] ?? 0) * (s.grid?.[1] ?? 0);
  const nb = s.bones.length;
  if (s.w.length !== nv * nb)
    e(
      `part ${p.id}: skin.w has ${String(s.w.length)} weights, expected ${String(nv * nb)} (${s.verts !== undefined ? `${String(nv)} vertices` : `grid ${String(s.grid?.[0])}x${String(s.grid?.[1])}`} x ${String(nb)} bones)`,
    );
  else
    for (let v = 0; v < nv; v++) {
      const ws = s.w.slice(v * nb, v * nb + nb);
      const sum = ws.reduce((x, y) => x + y, 0);
      const nz = ws.filter((x) => x > 0).length;
      if (sum !== 256 || nz > 3) {
        e(
          `part ${p.id}: skin vertex ${String(v)} weights sum to ${String(sum)} with ${String(nz)} bones (expected 256 with at most 3)`,
        );
        break;
      }
    }
  if (s.dw !== undefined && s.dw.length !== nv)
    e(`part ${p.id}: skin.dw has ${String(s.dw.length)} values, expected ${String(nv)}`);
}

interface Merged {
  dirs: readonly Dir[] | undefined;
  frame: number | undefined;
  sample: RigJson['sample'];
  res: RigJson['res'];
  box: RigJson['box'];
  dirOffsets: RigJson['dirOffsets'];
  parts: RigPart[];
  bones: RigBone[];
  actions: Partial<Record<Action, RigAction>>;
}

/** Folds the chain base-first: scalar fields from the nearest rig that sets them, parts and bones by id, actions by name. */
function mergeChain(
  chain: readonly string[],
  raws: ReadonlyMap<string, RigJson | undefined>,
): Merged {
  let dirs: readonly Dir[] | undefined;
  let frame: number | undefined;
  let sample: RigJson['sample'];
  let res: RigJson['res'];
  let box: RigJson['box'];
  let dirOffsets: RigJson['dirOffsets'];
  const parts: RigPart[] = [];
  const bones: RigBone[] = [];
  const actions: Partial<Record<Action, RigAction>> = {};
  for (const n of [...chain].reverse()) {
    const r = raws.get(n) as RigJson;
    dirs = r.dirs ?? dirs;
    frame = r.frame ?? frame;
    sample = r.sample ?? sample;
    res = r.res ?? res;
    box = r.box ?? box;
    dirOffsets = r.dirOffsets ?? dirOffsets;
    for (const b of r.bones ?? []) {
      const i = bones.findIndex((q) => q.id === b.id);
      if (i < 0) bones.push(b);
      else bones[i] = b;
    }
    for (const p of r.parts ?? []) {
      const i = parts.findIndex((q) => q.id === p.id);
      const old = parts[i];
      if (old === undefined) parts.push(p);
      else parts[i] = { ...old, ...p, views: { ...old.views, ...p.views } };
    }
    Object.assign(actions, r.actions);
  }
  return { dirs, frame, sample, res, box, dirOffsets, parts, bones, actions };
}

/**
 * Applies `extends`: dirs, frame, sample, res, box and dirOffsets from the nearest rig that sets them, parts and bones merged by id
 * (fields and views), actions replaced by name.
 */
export function resolveRig(
  name: string,
  raws: ReadonlyMap<string, RigJson | undefined>,
  errors: string[],
): Resolved | undefined {
  const chain: string[] = [];
  for (let cur: string | undefined = name; cur !== undefined;) {
    if (chain.includes(cur))
      return void errors.push(`${name}: extends cycle ${[...chain, cur].join(' -> ')}`);
    if (!raws.has(cur))
      return void errors.push(`${chain.at(-1) ?? name}/rig.json: extends unknown rig ${cur}`);
    const raw = raws.get(cur);
    if (raw === undefined) return undefined; // invalid rig.json, already reported
    chain.push(cur);
    cur = raw.extends;
  }
  const m = mergeChain(chain, raws);
  const { dirs, frame, sample, res, box, dirOffsets, parts, bones, actions } = m;
  const n0 = errors.length;
  const e = (msg: string): void => void errors.push(`${name}/rig.json (with bases): ${msg}`);
  if (dirs === undefined) e('dirs: required');
  if (parts.length === 0) e('parts: at least one part is required');
  if (Object.keys(actions).length === 0) e('actions: at least one action is required');
  for (const [a, act] of Object.entries(actions)) {
    for (const d of act.dirs ?? [])
      if (!(dirs ?? []).includes(d)) e(`actions.${a}.dirs: ${d} is not one of the rig's dirs`);
  }
  const ids = new Set(parts.map((p) => p.id));
  for (const p of parts) {
    for (const f of ['png', 'pivot', 'at'] as const)
      if (p[f] === undefined) e(`part ${p.id}: ${f} is required`);
    if (p.parent !== undefined && !ids.has(p.parent)) e(`part ${p.id}: unknown parent ${p.parent}`);
    const seen = [p.id];
    for (let q = p.parent; q !== undefined; q = parts.find((x) => x.id === q)?.parent) {
      if (seen.includes(q)) {
        e(`part ${p.id}: parent cycle ${[...seen, q].join(' -> ')}`);
        break;
      }
      seen.push(q);
    }
  }
  const F = frame ?? FRAME;
  const smooth = sample === 'ss2';
  const boneOf = new Map<string, RigBone>();
  bones.forEach((b) => {
    if (ids.has(b.id) || boneOf.has(b.id))
      e(`bone ${b.id}: duplicate id (bones and parts share one id space)`);
    if (!ids.has(b.part)) e(`bone ${b.id}: unknown part ${b.part}`);
    if (b.parent !== undefined && boneOf.get(b.parent)?.part !== b.part)
      e(`bone ${b.id}: parent ${b.parent} must be an earlier bone of part ${b.part}`);
    boneOf.set(b.id, b);
  });
  if (!smooth) {
    if (res === 2) e('res 2 needs sample "ss2"');
    if (bones.length > 0) e('bones need sample "ss2"');
    if (dirOffsets !== undefined) e('dirOffsets need sample "ss2"');
  }
  if (box !== undefined) {
    const [x, y, w, h] = box;
    if (w <= 0 || h <= 0 || x + w > F || y + h > F)
      e(`box: [${box.join(', ')}] must be non-empty and inside the ${String(F)} px frame`);
  }
  for (const p of parts) {
    if (!smooth && (p.skin !== undefined || p.bone !== undefined || p.blend !== undefined))
      e(`part ${p.id}: skin, bone and blend need sample "ss2"`);
    if (p.bone !== undefined && (p.parent === undefined || boneOf.get(p.bone)?.part !== p.parent))
      e(`part ${p.id}: bone ${p.bone} must be a bone of its parent part`);
    if (p.skin !== undefined) checkSkin(p, p.skin, smooth, boneOf, e);
  }
  for (const [a, act] of Object.entries(actions)) {
    for (const [pid, c] of Object.entries(act.curves ?? {})) {
      if (!ids.has(pid) && !boneOf.has(pid)) e(`actions.${a}.curves: unknown part ${pid}`);
      const light = LIGHT_CHANNELS.filter((ch) => c[ch] !== undefined);
      if (light.length > 0 && (!smooth || !ids.has(pid)))
        e(`actions.${a}.curves.${pid}: ${light.join(', ')} need sample "ss2" and a part`);
    }
    for (const pid of Object.keys(act.deform ?? {})) {
      if (!smooth) e(`actions.${a}.deform: deformers need sample "ss2"`);
      else if (!ids.has(pid)) e(`actions.${a}.deform: unknown part ${pid}`);
    }
  }
  for (const [d, offs] of Object.entries(dirOffsets ?? {}))
    for (const pid of Object.keys(offs))
      if (!ids.has(pid) && !boneOf.has(pid)) e(`dirOffsets.${d}: unknown part or bone ${pid}`);
  return errors.length === n0
    ? {
        name,
        chain,
        dirs: dirs ?? [],
        parts,
        actions,
        frame: F,
        smooth,
        res: res ?? 1,
        box,
        dirOffsets: dirOffsets ?? {},
        bones,
      }
    : undefined;
}
