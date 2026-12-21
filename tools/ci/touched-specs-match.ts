/**
 * Pure matching helpers for the touched-spec selector (split out of `touched-specs.ts`, which re-exports the public
 * ones): glob matching, `--grep` building, spec-stem lookup, orphan detection and CLI number parsing. No I/O.
 */
import { posix } from 'node:path';

export const SPEC_RE = /\.spec\.ts$/;

/** Glob to RegExp: `**` (any depth), `*` (no slash), `?`, `{a,b}`. Everything else is literal. */
export function globToRegExp(glob: string): RegExp {
  let out = '';
  let braces = 0;
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i] as string;
    if (c === '*') {
      if (glob[i + 1] === '*') {
        if (glob[i + 2] === '/') {
          out += '(?:.*/)?';
          i += 2;
        } else {
          out += '.*';
          i += 1;
        }
      } else out += '[^/]*';
    } else if (c === '?') out += '[^/]';
    else if (c === '{') {
      out += '(?:';
      braces++;
    } else if (c === '}' && braces > 0) {
      out += ')';
      braces--;
    } else if (c === ',' && braces > 0) out += '|';
    else out += c.replace(/[.+^$()|[\]\\{}]/g, '\\$&');
  }
  return new RegExp(`^${out}$`);
}

const reCache = new Map<string, RegExp>();
export function matches(globs: string[], file: string): boolean {
  return globs.some((g) => {
    let re = reCache.get(g);
    if (!re) {
      re = globToRegExp(g);
      reCache.set(g, re);
    }
    return re.test(file);
  });
}

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** One `--grep` regex over the full Playwright title (which starts with the spec path): `@smoke` plus these specs. */
export function grepFor(specs: string[]): string {
  if (specs.length === 0) return '@smoke';
  return `@smoke|(^| )(${[...specs].sort().map(escapeRe).join('|')})( |$)`;
}

export const stemOf = (file: string): string => {
  const base = posix.basename(file);
  const dot = base.indexOf('.');
  return dot > 0 ? base.slice(0, dot) : base;
};
export const specStem = (spec: string): string => posix.basename(spec).replace(SPEC_RE, '');

/** Specs named `<stem>.spec.ts` or `<stem>-*.spec.ts`, anywhere under tests/e2e. */
export function stemSpecs(stem: string, allSpecs: string[]): string[] {
  return allSpecs.filter((s) => {
    const b = specStem(s);
    return b === stem || b.startsWith(`${stem}-`);
  });
}

/** Specs that no rule reaches: not in any area row or broadAlways, and no `src` file stem selects them. */
export function orphanSpecs(allSpecs: string[], rules: { broadAlways: string[]; areas: { specs: string[] }[] }, srcFiles: string[]): string[] {
  const reached = new Set<string>(rules.broadAlways);
  for (const a of rules.areas) for (const s of a.specs) reached.add(s);
  for (const f of srcFiles) for (const s of stemSpecs(stemOf(f), allSpecs)) reached.add(s);
  return allSpecs.filter((s) => !reached.has(s)).sort();
}

export const maxOrphans = 5;

/** One-line failure text naming each orphan spec and where to map it; empty when within the limit. */
export function orphanMessage(orphans: string[], max = maxOrphans): string {
  if (orphans.length <= max) return '';
  return `Orphan e2e specs (${String(orphans.length)} > max ${String(max)}): ${orphans.join(', ')}. Map them in tools/ci/touched-specs.json (areas[].specs or broadAlways).`;
}

/** Strict positive integer for a CLI flag; throws a usage error naming the flag. */
export function parsePositive(flag: string, raw: string | number | undefined): number {
  const text = String(raw);
  if (!/^\d+$/.test(text) || Number(text) <= 0 || Number(text) > Number.MAX_SAFE_INTEGER) throw new Error(`usage: ${flag} needs a positive integer, got ${JSON.stringify(text)}`);
  return Number(text);
}

/** Source text without block comments and `//` line comments (a `//` right after `:` is a URL and stays). */
export function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/** Does the code of `src` (comments ignored) mention `dir`? A spec may name a directory in a comment. */
export const mentionsDir = (src: string, dir: string): boolean => stripComments(src).includes(dir);
