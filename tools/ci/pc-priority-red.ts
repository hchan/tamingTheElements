/** The recorded reds a retry is matched against: open e2e known-red files plus owed reruns that name a spec. Never throws: a missing ledger = none, a corrupt owed ledger = none plus a visible warning naming the file (a silent check counts as a red). */
import { loadKnownRedResult } from './known-red';
import { LEDGER_PATH, listOwed, loadOwed } from './owed-reruns';
import { specPath } from './pc-priority';

export function redSpecs(root: string, warn: (line: string) => void = (l) => console.error(l)): string[] {
  const out: string[] = [];
  const known = loadKnownRedResult(root);
  if (known.warning !== undefined) warn(`RED: ${known.warning}; known reds unreadable, treated as none`);
  for (const e of known.list) if (e.kind !== 'unit') out.push(e.file);
  try {
    for (const e of listOwed(loadOwed(root))) if (specPath(e.spec)) out.push(e.spec);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') {
      warn(`RED: ${LEDGER_PATH} is corrupt (${e instanceof Error ? e.message : String(e)}); owed reruns unreadable, treated as none`);
    }
  }
  return out;
}
