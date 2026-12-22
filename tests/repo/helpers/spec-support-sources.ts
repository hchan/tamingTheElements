import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const SUPPORT_IMPORT = /from\s+['"](\.{1,2}\/(?:[\w-]+\/)*support\/[\w-]+)['"]/g;
const RELATIVE_IMPORT = /from\s+['"](\.{1,2}\/(?:[\w-]+\/)*[\w-]+)['"]/g;

/**
 * Source of an e2e spec plus the source of every tests/e2e/support helper it imports, followed transitively
 * (inside a support helper any relative import is followed). `skip` drops helpers by their import path
 * (e.g. '/support/test'). Unreadable (non-.ts) imports are ignored. `read` is injectable for planted tests.
 */
export function specWithSupportSources(
  file: string,
  opts: { skip?: (rel: string) => boolean; read?: (p: string) => string } = {},
): string[] {
  const read = opts.read ?? ((p: string) => readFileSync(p, 'utf8'));
  const seen = new Set<string>([file]);
  const out: string[] = [read(file)];
  const walk = (from: string, src: string, re: RegExp): void => {
    for (const m of src.matchAll(re)) {
      const rel = m[1] ?? '';
      if (opts.skip?.(rel)) continue;
      const helper = join(dirname(from), `${rel}.ts`);
      if (seen.has(helper)) continue;
      seen.add(helper);
      let text: string;
      try {
        text = read(helper);
      } catch {
        continue;
      }
      out.push(text);
      walk(helper, text, RELATIVE_IMPORT);
    }
  };
  walk(file, out[0] ?? '', SUPPORT_IMPORT);
  return out;
}
