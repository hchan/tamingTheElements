// Tracks specs committed unverified (PC down) that must be rerun when the PC returns.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** A spec committed unverified (PC down) that must be rerun when the PC returns. */
export interface OwedRerun {
  readonly spec: string;
  readonly reason: string;
  readonly addedBy: string;
  readonly added: string;
  readonly status: 'owed' | 'done';
}

/** Strict parse of `{entries: [...]}`; throws on a malformed row so the ledger cannot rot silently. */
export function parseOwed(v: unknown): OwedRerun[] {
  const list = (v as { entries?: unknown } | null)?.entries;
  if (!Array.isArray(list)) throw new Error('owed-reruns: entries must be an array');
  return list.map((e: unknown, i) => {
    const r = e as Partial<OwedRerun> | null;
    const ok =
      r !== null &&
      [r.spec, r.reason, r.addedBy, r.added].every((s) => typeof s === 'string' && s !== '') &&
      (r.status === 'owed' || r.status === 'done');
    if (!ok) throw new Error(`owed-reruns: bad entry #${String(i)}`);
    return r as OwedRerun;
  });
}

export const LEDGER_PATH = 'tools/ci/owed-reruns.json';

export function loadOwed(root: string): OwedRerun[] {
  return parseOwed(JSON.parse(readFileSync(join(root, LEDGER_PATH), 'utf8')) as unknown);
}

/** Entries still owed. */
export function listOwed(entries: readonly OwedRerun[]): OwedRerun[] {
  return entries.filter((e) => e.status === 'owed');
}

/** Pure: returns a copy with every entry whose spec equals `spec` marked done; throws when none matches. */
export function markDone(entries: readonly OwedRerun[], spec: string): OwedRerun[] {
  if (!entries.some((e) => e.spec === spec)) throw new Error(`owed-reruns: no entry for ${spec}`);
  return entries.map((e) => (e.spec === spec ? { ...e, status: 'done' as const } : e));
}

/** Pure: returns a copy without entries whose spec equals `spec`; throws when none matches. */
export function removeOwed(entries: readonly OwedRerun[], spec: string): OwedRerun[] {
  if (!entries.some((e) => e.spec === spec)) throw new Error(`owed-reruns: no entry for ${spec}`);
  return entries.filter((e) => e.spec !== spec);
}

function main(argv: readonly string[]): void {
  const root = process.cwd();
  const [cmd, spec] = argv;
  const okArgs = cmd === 'list' ? argv.length === 1 : (cmd === 'mark-done' || cmd === 'remove') && argv.length === 2 && !!spec && !spec.startsWith('--');
  if (!okArgs) {
    console.error('usage: owed-reruns.ts list | mark-done <spec> | remove <spec>');
    process.exitCode = 2;
    return;
  }
  const entries = loadOwed(root);
  if (cmd === 'list') {
    for (const e of listOwed(entries)) console.log(`${e.spec}\t${e.added}\t${e.reason}`);
  } else if (cmd === 'mark-done' && spec) {
    writeFileSync(join(root, LEDGER_PATH), JSON.stringify({ entries: markDone(entries, spec) }, null, 2) + '\n');
  } else if (cmd === 'remove' && spec) {
    writeFileSync(join(root, LEDGER_PATH), JSON.stringify({ entries: removeOwed(entries, spec) }, null, 2) + '\n');
  } else {
    console.error('usage: owed-reruns.ts list | mark-done <spec> | remove <spec>');
    process.exitCode = 2;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
