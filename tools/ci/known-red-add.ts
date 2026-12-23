// Appends one open entry to tools/ci/known-red.json after validating the spec, idea, duplicate and newest nightly failures.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseKnownRed } from './known-red';

export interface AddOpts {
  readonly root: string;
  /** Path of the newest nightly-status.json (`<git common dir>/tte-gate/nightly-status.json`). */
  readonly statusPath: string;
  readonly file: string;
  readonly title: string;
  readonly idea: string;
  readonly note: string;
  readonly tier?: string;
  readonly forceUnseen?: boolean;
  /** Local date YYYY-MM-DD. */
  readonly today: string;
}

const norm = (f: string): string => f.replace(/\\/g, '/').replace(/^\.\//, '');
const base = (f: string): string => norm(f).replace(/^.*\//, '');

/** Local date as YYYY-MM-DD. */
export function localDate(d: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${String(d.getFullYear())}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Validates and appends; returns an error message (nothing written) or undefined on success. */
export function addKnownRed(o: AddOpts): string | undefined {
  const file = norm(o.file);
  if (o.title === '') return 'known-red:add: --title must not be empty';
  if (!existsSync(join(o.root, file))) return `known-red:add: spec file not found: ${file}`;
  if (!existsSync(join(o.root, o.idea))) return `known-red:add: idea file not found: ${o.idea}`;
  const path = join(o.root, 'tools/ci/known-red.json');
  const doc = JSON.parse(readFileSync(path, 'utf8')) as { entries?: unknown[] };
  const entries = Array.isArray(doc.entries) ? doc.entries : [];
  if (parseKnownRed(doc).some((e) => norm(e.file) === file && e.titleIncludes === o.title)) {
    return `known-red:add: an open entry for ${file} with titleIncludes "${o.title}" already exists`;
  }
  if (o.forceUnseen !== true) {
    let failed: { file?: unknown; title?: unknown }[];
    try {
      failed = (JSON.parse(readFileSync(o.statusPath, 'utf8')) as { failed?: { file?: unknown; title?: unknown }[] }).failed ?? [];
    } catch (e) {
      return `known-red:add: cannot read the nightly status ${o.statusPath}: ${e instanceof Error ? e.message : String(e)} (use --force-unseen to skip)`;
    }
    const seen = failed.some((f) => typeof f.file === 'string' && typeof f.title === 'string' && base(f.file) === base(file) && f.title.includes(o.title));
    if (!seen) return `known-red:add: "${o.title}" matches no failure of ${base(file)} in the newest nightly status (use --force-unseen to skip)`;
  }
  entries.push({ file, titleIncludes: o.title, tier: o.tier ?? 'P2', firstSeen: o.today, idea: norm(o.idea), note: o.note, status: 'open' });
  writeFileSync(path, JSON.stringify({ ...doc, entries }, null, 2) + '\n');
  return undefined;
}

function main(argv: string[]): void {
  const flags = new Map<string, string>();
  const pos: string[] = [];
  let forceUnseen = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] ?? '';
    if (a === '--force-unseen') forceUnseen = true;
    else if (a.startsWith('--')) flags.set(a.slice(2), argv[++i] ?? '');
    else pos.push(a);
  }
  const need = (k: string): string => flags.get(k) ?? '';
  const tier = flags.get('tier') ?? 'P2';
  if (pos.length !== 1 || need('title') === '' || need('idea') === '' || need('note') === '' || !/^P[012]$/.test(tier)) {
    console.error('usage: known-red:add <spec path> --title <substring> --idea <ideas path> --note <text> [--tier P0|P1|P2] [--force-unseen]');
    process.exitCode = 2;
    return;
  }
  const root = process.cwd();
  const r = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: root, encoding: 'utf8', timeout: 10000 });
  const common = (r.stdout ?? '').trim();
  if (r.status !== 0 || common === '') {
    console.error('known-red:add: cannot find the git common dir');
    process.exitCode = 1;
    return;
  }
  const err = addKnownRed({ root, statusPath: join(common, 'tte-gate', 'nightly-status.json'), file: pos[0] ?? '', title: need('title'), idea: need('idea'), note: need('note'), tier, forceUnseen, today: localDate(new Date()) });
  if (err) {
    console.error(err);
    process.exitCode = 1;
    return;
  }
  console.log(`known-red:add: added ${norm(pos[0] ?? '')} "${need('title')}" (${tier})`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
