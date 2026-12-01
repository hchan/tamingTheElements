/** The commit a router job actually ran vs the one requested (idea e2e-router-print-run-sha): a PC run of an older sha once looked like proof of a fix. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The sha the job recorded (status.json, else meta.json, in the fetched job dir), or undefined when none was recorded. */
export function ranShaOf(dir: string): string | undefined {
  for (const f of ['status.json', 'meta.json']) {
    const p = join(dir, f);
    if (!existsSync(p)) continue;
    try {
      const s = (JSON.parse(readFileSync(p, 'utf8')) as { sha?: unknown }).sha;
      if (typeof s === 'string' && /^[0-9a-f]{7,40}$/.test(s)) return s;
    } catch {
      /* unreadable file: try the next */
    }
  }
  return undefined;
}

export const shaMismatch = (requested: string, ran: string | undefined): boolean => ran !== undefined && !(requested.startsWith(ran) || ran.startsWith(requested));

/** One line for stdout: both shas, and a `sha mismatch` marker the builder result can copy. */
export function shaLine(requested: string, ran: string | undefined): string {
  const r = requested.slice(0, 7);
  if (ran === undefined) return `e2e sha: requested ${r}, ran unknown (job recorded no sha)\n`;
  return shaMismatch(requested, ran) ? `e2e sha: requested ${r}, ran ${ran.slice(0, 7)} -- sha mismatch: this run is NOT proof for ${r}\n` : `e2e sha: requested ${r}, ran ${ran.slice(0, 7)}\n`;
}
