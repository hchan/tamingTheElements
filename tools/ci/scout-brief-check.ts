/**
 * Scout output check: every proposed brief slug must carry its `pool:check` result
 * (run without --claim), and a slug whose exit was 10/11/12 must be marked dropped/blocked.
 * Line format: `- <slug> ... pool:check exit <N>` (then `dropped` or `blocked` for 10/11/12).
 * Usage: tsx tools/ci/scout-brief-check.ts <scout-output.md>  (exit 1 on problems)
 */
import { readFileSync } from 'node:fs';

const BLOCK_EXITS = new Set([10, 11, 12]);

export function scoutBriefProblems(text: string): string[] {
  const out: string[] = [];
  for (const line of text.split('\n')) {
    const m = /^\s*[-*]\s+`?([a-z0-9][a-z0-9-]*)`?/.exec(line);
    if (!m) continue;
    const slug = m[1] as string;
    const r = /pool:check\s+exit\s+(\d+)/i.exec(line);
    if (!r) { out.push(`${slug}: no pool:check result`); continue; }
    if (BLOCK_EXITS.has(Number(r[1])) && !/\b(dropped|blocked)\b/i.test(line)) out.push(`${slug}: exit ${r[1]} but not marked dropped/blocked`);
  }
  return out;
}

if (process.argv[1]?.endsWith('scout-brief-check.ts')) {
  const file = process.argv[2];
  if (!file) { console.error('usage: scout-brief-check.ts <file>'); process.exit(2); }
  const problems = scoutBriefProblems(readFileSync(file, 'utf8'));
  for (const p of problems) console.log(p);
  process.exit(problems.length ? 1 : 0);
}
