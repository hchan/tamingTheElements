import { readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { stripCssComments } from './css-source';
import { repoRoot as root } from './helpers/repo-root';

function walk(dir: string, ext: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = resolve(dir, n);
    return statSync(p).isDirectory() ? walk(p, ext) : p.endsWith(ext) ? [p] : [];
  });
}

/** Plain string-literal class args of `el('tag', 'class'...)` / `statusEl('tag', 'class')`, split on spaces. */
export function extractElClasses(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/\b(?:el|statusEl)\(\s*'[a-z0-9]+'\s*,\s*'([^']*)'/g)) {
    for (const c of (m[1] as string).split(/\s+/)) if (/^[A-Za-z_][\w-]*$/.test(c)) out.push(c);
  }
  return out;
}

/** Classes that legitimately have no `.class` rule (JS hooks, id or attribute selectors). Shrink only. */
const ALLOWLIST: Readonly<Record<string, string>> = {
  padBindings: 'selector hook for the gamepad bindings section (dom and e2e tests, pad-bindings.ts); the section needs no own styling',
  rosterPick: 'selector hook for the roster pick view (e2e keyboard spec, arcade-versus-form tests); styled via vsStage',
};

/**
 * Scope: about 60 classes in these screens had no rule when the guard was added (measured 2026-12-15), more than a short allowlist can hold,
 * so these files are not scanned yet. Backlog, shrink only: style or drop the classes, then delete the file from this list.
 */
const UNSCANNED_BACKLOG: readonly string[] = [
  'arcade-versus.ts',
  'daily-result-row.ts',
  'guide.ts',
  'help.ts',
  'hero-panel.ts',
  'menu-showcase.ts',
  'objectives.ts',
  'results.ts',
  'settings-sections.ts',
  'settings.ts',
  'team-stack.ts',
  'tour-map.ts',
  'tour-select.ts',
  'tour.ts',
];

const allScreens = walk(resolve(root, 'src/ui/screens'), '.ts').filter((f) => !/\.test\.ts$/.test(f));
const screens = allScreens.filter((f) => !UNSCANNED_BACKLOG.includes(f.slice(f.lastIndexOf('/') + 1)));
const css = walk(resolve(root, 'src/ui/styles'), '.css').map((f) => stripCssComments(readFileSync(f, 'utf8'))).join('\n');
const used = new Map<string, string>();
for (const f of screens) for (const c of extractElClasses(readFileSync(f, 'utf8'))) if (!used.has(c)) used.set(c, f.slice(root.length + 1));
const hasRule = (c: string): boolean => new RegExp(`\\.${c}(?![\\w-])`).test(css);

describe('every el() class in src/ui/screens has a CSS rule', () => {
  it('extractor finds plain, multi-class and statusEl args and skips dynamic ones', () => {
    expect(extractElClasses(`el('div', 'a b'); statusEl('p', 'c'); el('div', cls); el('div', \`x\${y}\`)`)).toEqual(['a', 'b', 'c']);
  });
  it('scans some screens', () => {
    expect(used.size).toBeGreaterThan(20);
    expect(used.has('heroLesson')).toBe(true);
  });
  it('allowlist entries are still used and still unstyled', () => {
    for (const c of Object.keys(ALLOWLIST)) {
      expect(used.has(c), `${c} no longer used: drop it`).toBe(true);
      expect(hasRule(c), `${c} now has a rule: drop it`).toBe(false);
    }
  });
  it('every backlog file still exists and still has an unstyled class', () => {
    for (const name of UNSCANNED_BACKLOG) {
      const f = allScreens.find((p) => p.endsWith(`/${name}`));
      expect(f, `${name} is gone: drop it from the backlog`).toBeDefined();
      const bad = extractElClasses(readFileSync(f as string, 'utf8')).filter((c) => !hasRule(c) && !(c in ALLOWLIST));
      expect(bad.length, `${name} is clean now: drop it from the backlog`).toBeGreaterThan(0);
    }
  });
  it('no unstyled class outside the allowlist', () => {
    const missing = [...used].filter(([c]) => !hasRule(c) && !(c in ALLOWLIST)).map(([c, f]) => `${c} (${f})`);
    expect(missing).toEqual([]);
  });
});
