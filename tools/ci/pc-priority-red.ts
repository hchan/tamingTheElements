/** The recorded reds a retry is matched against: open e2e known-red files plus owed reruns that name a spec. Never throws (missing ledger = none). */
import { loadKnownRed } from './known-red';
import { listOwed, loadOwed } from './owed-reruns';
import { specPath } from './pc-priority';

export function redSpecs(root: string): string[] {
  const out: string[] = [];
  try {
    for (const e of loadKnownRed(root)) if (e.kind !== 'unit') out.push(e.file);
  } catch { /* no ledger */ }
  try {
    for (const e of listOwed(loadOwed(root))) if (specPath(e.spec)) out.push(e.spec);
  } catch { /* no ledger */ }
  return out;
}
