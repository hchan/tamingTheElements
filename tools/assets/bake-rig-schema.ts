// Rig baker: rig.json validation (split from bake-rig.ts; pure move).
import { ACTIONS, FRAME, framesIn, MIRROR_OF, type Action, type Dir } from './sheet-spec';
import {
  BAKE_DIRS,
  CHANNELS,
  LIGHT_CHANNELS,
  type Channel,
  type LightChannel,
  type RigJson,
} from './bake-rig-types';

const isInt = (v: unknown): v is number => Number.isInteger(v);
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isPt = (v: unknown): boolean => Array.isArray(v) && v.length === 2 && v.every(isInt);
const ACTION_NAMES = ACTIONS.map(([a]) => a as string);
const ID_RE = /^[A-Za-z0-9_-]+$/;
const PNG_RE = /^[A-Za-z0-9_-]+\.png$/;
/** Channel bounds; dx and dy grow to the rig's frame * res. */
const RANGE: Record<Channel | LightChannel, number> = {
  rot: 360,
  dx: FRAME,
  dy: FRAME,
  sx: 400,
  sy: 400,
  alpha: 256,
  bright: 512,
};
export const MAX_FRAME = 512;
/** Most sub-frames per key. */
export const MAX_SUB = 4;
export const MAX_STEP = 64;
const MAX_VERTS = 8192;
const MAX_TRIS = 16384;
type Field = (v: unknown, path: string) => void;

type Combinators = {
  bad: (path: string, msg: string) => void;
  check: (ok: (v: unknown) => boolean, msg: string) => Field;
  obj: (fields: Readonly<Record<string, Field>>, required?: readonly string[]) => Field;
  map: (
    keyError: (k: string) => string | undefined,
    val: (k: string) => Field,
    what: string,
  ) => Field;
  list: (each: Field, nonEmpty: boolean) => Field;
  num: (min: number, max: number) => Field;
};

const dirError = (d: string): string | undefined => {
  const m = MIRROR_OF[d as Dir];
  if (m !== undefined) return `${d} is mirrored from ${m} at runtime (resolveRow); do not bake it`;
  return BAKE_DIRS.includes(d as Dir)
    ? undefined
    : `unknown direction ${d} (allowed: ${BAKE_DIRS.join(', ')})`;
};

/** Field combinators that report into `errors`, prefixed with `where`. */
function combinators(where: string, errors: string[]): Combinators {
  const bad = (path: string, msg: string): void =>
    void errors.push(`${where}: ${path === '' ? '(root)' : path}: ${msg}`);
  const at = (path: string, k: string | number): string =>
    typeof k === 'number' ? `${path}[${String(k)}]` : path === '' ? k : `${path}.${k}`;
  const check =
    (ok: (v: unknown) => boolean, msg: string): Field =>
    (v, path) =>
      void (ok(v) || bad(path, msg));
  /** An object with known keys only (anything else is an error) and the required ones present. */
  const obj =
    (fields: Readonly<Record<string, Field>>, required: readonly string[] = []): Field =>
    (v, path) => {
      if (!isObj(v)) return bad(path, 'expected an object');
      for (const k of required) if (!(k in v)) bad(path, `missing "${k}"`);
      for (const [k, x] of Object.entries(v)) {
        const f = fields[k];
        if (f === undefined)
          bad(path, `unknown key "${k}" (allowed: ${Object.keys(fields).join(', ')})`);
        else f(x, at(path, k));
      }
    };
  /** An object keyed by names that `keyError` accepts. */
  const map =
    (keyError: (k: string) => string | undefined, val: (k: string) => Field, what: string): Field =>
    (v, path) => {
      if (!isObj(v)) return bad(path, `expected an object keyed by ${what}`);
      for (const [k, x] of Object.entries(v)) {
        const e = keyError(k);
        if (e === undefined) val(k)(x, at(path, k));
        else bad(at(path, k), e);
      }
    };
  const list =
    (each: Field, nonEmpty: boolean): Field =>
    (v, path) => {
      if (!Array.isArray(v) || (nonEmpty && v.length === 0))
        return bad(path, `expected ${nonEmpty ? 'a non-empty array' : 'an array'}`);
      v.forEach((x: unknown, i) => void each(x, at(path, i)));
    };
  const num = (min: number, max: number): Field =>
    check(
      (v) => isInt(v) && v >= min && v <= max,
      `expected an integer in ${String(min)}..${String(max)}`,
    );
  return { bad, check, obj, map, list, num };
}

/** A non-empty list of direction names. */
function dirsField({ bad, list }: Combinators): Field {
  return list((v, path) => {
    const e = typeof v === 'string' ? dirError(v) : 'expected a direction name';
    if (e !== undefined) bad(path, e);
  }, true);
}

/** The `skin` block of a part. */
function skinField({ check, obj, list, num }: Combinators): Field {
  const q8s = check(
    (v) => Array.isArray(v) && v.every((x) => isInt(x) && x >= 0 && x <= 256),
    'expected integers in 0..256',
  );
  return obj(
    {
      verts: check(
        (v) =>
          Array.isArray(v) &&
          v.length >= 6 &&
          v.length % 2 === 0 &&
          v.length <= 2 * MAX_VERTS &&
          v.every((x) => isInt(x) && x >= 0 && x <= 65535),
        `expected [x, y, ...] integers with 3 to ${String(MAX_VERTS)} vertices`,
      ),
      tris: check(
        (v) =>
          Array.isArray(v) &&
          v.length >= 3 &&
          v.length % 3 === 0 &&
          v.length <= 3 * MAX_TRIS &&
          v.every((x) => isInt(x) && x >= 0),
        `expected vertex index triples (1 to ${String(MAX_TRIS)} triangles)`,
      ),
      grid: check(
        (v) => isPt(v) && (v as number[]).every((x) => x >= 2 && x <= 1024),
        'expected [columns, rows] in 2..1024',
      ),
      step: num(2, MAX_STEP),
      bones: list(
        check((v) => typeof v === 'string' && ID_RE.test(v), 'expected a bone id'),
        true,
      ),
      w: q8s,
      dw: q8s,
    },
    ['bones', 'w'],
  );
}

/** One action's block; `lo`/`hi` give the channel bounds. */
function actionField(
  c: Combinators,
  lo: (ch: Channel | LightChannel) => number,
  hi: (ch: Channel | LightChannel) => number,
): (a: string) => Field {
  const { check, obj, map, num } = c;
  return (a) => {
    const n = framesIn(a as Action);
    const ints = (ch: Channel | LightChannel): Field =>
      check(
        (v) =>
          Array.isArray(v) &&
          v.length === n &&
          v.every((x) => isInt(x) && x >= lo(ch) && x <= hi(ch)),
        `expected ${String(n)} integers in ${String(lo(ch))}..${String(hi(ch))}`,
      );
    const curve = obj(
      Object.fromEntries([...CHANNELS, ...LIGHT_CHANNELS].map((ch) => [ch, ints(ch)])),
    );
    const deform = obj({
      wave: obj(
        {
          axis: check((v) => v === 'x' || v === 'y', 'expected "x" or "y"'),
          ampPx: num(-64, 64),
          wavelengthPx: num(1, 4096),
          phasePerFrame: num(-360, 360),
          phase: num(-360, 360),
        },
        ['axis', 'ampPx', 'wavelengthPx', 'phasePerFrame'],
      ),
      noise: obj({ ampPx: num(0, 64), cellPx: num(1, 1024), seed: num(0, 0x7fffffff) }, [
        'ampPx',
        'cellPx',
        'seed',
      ]),
    });
    return obj(
      {
        frames: check((v) => v === n, `the sheet spec has ${String(n)} frames for ${a}`),
        sub: num(1, MAX_SUB),
        dirs: dirsField(c),
        curves: map(
          () => undefined,
          () => curve,
          'part id',
        ),
        deform: map(
          () => undefined,
          () => deform,
          'part id',
        ),
      },
      ['frames'],
    );
  };
}

/** Validates one rig.json (shape, types, ranges, names). References are checked after `extends` is resolved. */
export function parseRig(where: string, text: string, errors: string[]): RigJson | undefined {
  let j: unknown;
  try {
    j = JSON.parse(text);
  } catch (e) {
    errors.push(`${where}: invalid JSON (${(e as Error).message})`);
    return undefined;
  }
  const n0 = errors.length;
  const c = combinators(where, errors);
  const { bad, check, obj, map, list } = c;
  const pt = check(isPt, 'expected [x, y] integers');
  const view = {
    png: check(
      (v) => typeof v === 'string' && PNG_RE.test(v),
      'expected a file name like "arm.png" in parts/',
    ),
    pivot: pt,
    at: pt,
    z: check(isInt, 'expected an integer'),
    hide: check((v) => typeof v === 'boolean', 'expected true or false'),
  };
  const ids = new Set<string>();
  const id: Field = (v, path) => {
    if (typeof v !== 'string' || !ID_RE.test(v))
      bad(path, 'expected an id of letters, digits, _ or -');
    else if (ids.has(v)) bad(path, `duplicate part id ${v}`);
    else ids.add(v);
  };
  // dx/dy bounds follow the rig's own geometry (a rig without `frame` keeps the 80 px bounds).
  const raw = isObj(j) ? j : {};
  const span = (isInt(raw['frame']) ? raw['frame'] : FRAME) * (raw['res'] === 2 ? 2 : 1);
  const hi = (ch: Channel | LightChannel): number =>
    ch === 'dx' || ch === 'dy' ? Math.max(span, RANGE[ch]) : RANGE[ch];
  const lo = (ch: Channel | LightChannel): number =>
    (LIGHT_CHANNELS as readonly string[]).includes(ch) ? 0 : -hi(ch);
  const num = c.num;
  const action = actionField(c, lo, hi);
  const skin = skinField(c);
  const offset = obj(Object.fromEntries(CHANNELS.map((ch) => [ch, num(-hi(ch), hi(ch))])));
  const ref = (what: string): Field => check((v) => typeof v === 'string', `expected a ${what} id`);
  obj({
    extends: check((v) => typeof v === 'string' && ID_RE.test(v), 'expected a rig name'),
    source: check((v) => v === 'portrait', 'expected "portrait"'),
    frame: check(
      (v) => isInt(v) && v >= FRAME && v <= MAX_FRAME && v % 2 === 0,
      `expected an even frame size in ${String(FRAME)}..${String(MAX_FRAME)}`,
    ),
    sample: check((v) => v === 'nearest' || v === 'ss2', 'expected "nearest" or "ss2"'),
    res: check((v) => v === 1 || v === 2, 'expected 1 or 2'),
    box: check(
      (v) => Array.isArray(v) && v.length === 4 && v.every((x) => isInt(x) && x >= 0),
      'expected [x, y, w, h] non-negative integers',
    ),
    dirs: dirsField(c),
    dirOffsets: map(
      dirError,
      () =>
        map(
          () => undefined,
          () => offset,
          'part or bone id',
        ),
      'direction',
    ),
    parts: list(
      obj(
        {
          id,
          parent: ref('part'),
          bone: ref('bone'),
          skin,
          blend: check((v) => v === 'add', 'expected "add"'),
          ...view,
          views: map(dirError, () => obj(view), 'direction'),
        },
        ['id'],
      ),
      false,
    ),
    bones: list(
      obj({ id, part: ref('part'), parent: ref('bone'), head: pt }, ['id', 'part', 'head']),
      false,
    ),
    actions: map(
      (a) =>
        ACTION_NAMES.includes(a)
          ? undefined
          : `unknown action (allowed: ${ACTION_NAMES.join(', ')})`,
      action,
      'action',
    ),
  })(j, '');
  return errors.length === n0 ? (j as RigJson) : undefined;
}
