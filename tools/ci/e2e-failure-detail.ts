/**
 * Wires `failuresFromJson` + `renderFailureSummary` (e2e-report.ts) into the router's end of run. A red e2e must show its
 * cause (spec file:line, first error lines, console errors), not only a stage. Pure core plus one thin fs reader.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { failuresFromJson, renderFailureSummary } from './e2e-report';

/** Pure: the summary text for a Playwright JSON report text; '' when it is unparseable or holds no failed or flaky test. */
export function summaryFromJsonText(text: string, opts: { readonly ranOn?: string } = {}): string {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return '';
  }
  if (typeof json !== 'object' || json === null) return '';
  const details = failuresFromJson(json as Parameters<typeof failuresFromJson>[0]);
  return details.length === 0 ? '' : renderFailureSummary(details, opts);
}

/** Candidate result files: the env override, then fetched PC results (`.scratch/remote-e2e/<id>/results.json`) newer than `sinceMs`. */
export function resultFiles(env: Readonly<Record<string, string | undefined>>, cwd: string, sinceMs: number): string[] {
  const out: string[] = [];
  const o = env['PLAYWRIGHT_JSON_OUTPUT_FILE'];
  if (o) out.push(o);
  const root = join(cwd, '.scratch', 'remote-e2e');
  if (existsSync(root)) {
    const fresh = readdirSync(root)
      .map((id) => join(root, id, 'results.json'))
      .filter((f) => existsSync(f) && statSync(f).mtimeMs >= sinceMs)
      .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
    if (fresh[0]) out.push(fresh[0]);
  }
  return out;
}

/** After a failed router run: print the failure summary to `err` (exit 0 prints nothing). Never throws. Returns whether it printed. */
export function printFailureSummary(code: number, env: Readonly<Record<string, string | undefined>>, cwd: string, sinceMs: number, err: { write(s: string): unknown }): boolean {
  if (code === 0) return false;
  try {
    for (const f of resultFiles(env, cwd, sinceMs)) {
      if (!existsSync(f)) continue;
      const s = summaryFromJsonText(readFileSync(f, 'utf8'));
      if (s) {
        err.write(`${s}\n`);
        return true;
      }
    }
  } catch {
    /* the summary is a courtesy; the exit code stays the router's */
  }
  return false;
}
