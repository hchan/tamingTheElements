/**
 * Static, build-free guard: every `__TTE__` reference in src/** must sit under an
 * `import.meta.env.DEV || import.meta.env.MODE === 'test'` guard, otherwise the name leaks into the production bundle
 * (size:check red; Hud shutdown, edc7b5e00). Recognised guards, by indentation:
 *   `if (<guard>) {` ... enclosing block, `if (!(<guard>)) return;` ... rest of the enclosing function, or the guard on the line itself.
 * Comments, type declarations (`__TTE__?:`) and *.test.ts files are ignored.
 * Usage: `pnpm exec tsx tools/ci/tte-hook-guard.ts` (exit 1 with file:line on a violation).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const G = String.raw`import\.meta\.env\.DEV\s*\|\|\s*import\.meta\.env\.MODE\s*===\s*'test'`;
const GUARD = new RegExp(G);
const BLOCK_GUARD = new RegExp(String.raw`^\s*(?:\}\s*)?if\s*\(\s*${G}\s*\)\s*\{\s*$`);
const EARLY_RETURN = new RegExp(String.raw`^\s*if\s*\(\s*!\(\s*${G}\s*\)\s*\)\s*return\b`);

export interface HookViolation { file: string; line: number; text: string }

const indentOf = (s: string): number => s.length - s.trimStart().length;

/** Code part of a line without comments; empty for pure comment lines. */
function codeOf(line: string): string {
  const t = line.trim();
  if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return '';
  return line.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '');
}

export function scanSource(file: string, source: string): HookViolation[] {
  const lines = source.split('\n');
  const out: HookViolation[] = [];
  lines.forEach((raw, i) => {
    const code = codeOf(raw);
    if (!code.includes('__TTE__') || /__TTE__\??\s*:/.test(code)) return;
    if (GUARD.test(code)) return;
    let minBetween = indentOf(raw);
    let guarded = false;
    for (let j = i - 1; j >= 0 && !guarded; j--) {
      const l = lines[j] ?? '';
      if (l.trim() === '') continue;
      const g = indentOf(l);
      if (EARLY_RETURN.test(l)) guarded = minBetween >= g;
      else if (BLOCK_GUARD.test(l)) guarded = minBetween > g;
      minBetween = Math.min(minBetween, g);
    }
    if (!guarded) out.push({ file, line: i + 1, text: raw.trim() });
  });
  return out;
}

function walk(dir: string, acc: string[]): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) acc.push(p);
  }
  return acc;
}

export function scanTree(root = 'src'): HookViolation[] {
  return walk(root, []).sort().flatMap((f) => scanSource(f, readFileSync(f, 'utf8')));
}

export function formatViolations(v: HookViolation[]): string {
  return v.map((x) => `${x.file}:${String(x.line)}: unguarded __TTE__ (wrap in import.meta.env.DEV || MODE === 'test'): ${x.text}`).join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const v = scanTree();
  if (v.length > 0) {
    console.error(formatViolations(v));
    process.exit(1);
  }
  console.log('tte-hook-guard: all __TTE__ references are guarded');
}
