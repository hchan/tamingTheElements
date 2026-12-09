/** Map the hash-named PNGs of a fetched PC e2e report (report/data/<sha1>.png) to readable names via results.json attachments. */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

type Json = Record<string, unknown>;
export interface NamedShot { name: string; from: string }

const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

/** Array entries that are objects; anything else counts as empty. */
const arr = (v: unknown): Json[] => (Array.isArray(v) ? v.filter((x): x is Json => typeof x === 'object' && x !== null) : []);

/** Readable `<spec>-<test title>-<attachment name>.png` per image attachment, resolved to a file under `dir` (by test-results path, else by sha1 in report/data). */
export function namedShots(dir: string): NamedShot[] {
  const jp = join(dir, 'results.json');
  if (!existsSync(jp)) return [];
  const data = join(dir, 'report', 'data');
  let hashes: Map<string, string> | undefined;
  const byHash = (h: string): string | undefined => {
    if (!hashes) {
      hashes = new Map();
      if (existsSync(data)) for (const f of readdirSync(data)) hashes.set(f.replace(/\.[^.]+$/, ''), join(data, f));
    }
    return hashes.get(h);
  };
  const out: NamedShot[] = [];
  const used = new Set<string>();
  const add = (title: string, a: Json): void => {
    const ct = String(a['contentType'] ?? '');
    if (!ct.startsWith('image/')) return;
    const p = typeof a['path'] === 'string' ? a['path'].replace(/\\/g, '/') : '';
    const i = p.lastIndexOf('test-results/');
    let from = i >= 0 && existsSync(join(dir, p.slice(i))) ? join(dir, p.slice(i)) : undefined;
    if (!from && typeof a['body'] === 'string') from = byHash(createHash('sha1').update(Buffer.from(a['body'], 'base64')).digest('hex'));
    if (!from) return;
    const base = `${slug(title)}-${slug(String(a['name'] ?? 'shot'))}`;
    let name = base;
    for (let n = 2; used.has(name); n++) name = `${base}-${String(n)}`;
    used.add(name);
    out.push({ name: `${name}.png`, from });
  };
  const walk = (suite: Json): void => {
    for (const spec of arr(suite['specs'])) {
      const title = `${String(spec['file'] ?? '').replace(/\.[^.]+$/, '')} ${String(spec['title'] ?? '')}`;
      for (const t of arr(spec['tests'])) for (const r of arr(t['results'])) for (const a of arr(r['attachments'])) add(title, a);
    }
    for (const s of arr(suite['suites'])) walk(s);
  };
  let root: unknown;
  try {
    root = JSON.parse(readFileSync(jp, 'utf8'));
  } catch {
    return [];
  }
  if (typeof root !== 'object' || root === null) return [];
  for (const s of arr((root as Json)['suites'])) walk(s);
  return out;
}

/** Copy the named shots into `<dir>/shots-named/`; returns the destination names. */
export function writeNamedShots(dir: string): string[] {
  const shots = namedShots(dir);
  if (shots.length === 0) return [];
  const dest = join(dir, 'shots-named');
  mkdirSync(dest, { recursive: true });
  for (const s of shots) copyFileSync(s.from, join(dest, s.name));
  return shots.map((s) => s.name);
}
