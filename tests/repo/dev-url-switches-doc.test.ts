import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';
import { walkFiles } from './helpers/walk-files';

/** URL params read in src/game that are not dev/test switches (so the dev table need not list them). */
const EXEMPT: ReadonlyMap<string, string> = new Map([
  ['ff', 'the container of the ff flags; each flag is listed by name'],
]);

const SECTION = '## Dev and test URL switches';

/** Text-based collector; tolerant of both the `on.has('x')` and a future `ffSet(...).has('x')` form. */
export function collectSwitches(files: ReadonlyMap<string, string>): Map<string, string> {
  const found = new Map<string, string>();
  const add = (name: string, file: string): void => { if (!found.has(name)) found.set(name, file); };
  for (const [file, text] of files) {
    if (file === 'src/game/platform/flags.ts' || /\bffSet\b/.test(text)) {
      for (const m of text.matchAll(/\b(?:on|ff|\w*[fF]lags?\w*|ffSet\([^)]*\))\.has\('([A-Za-z0-9]+)'\)/g)) add(m[1] as string, file);
    }
    for (const m of text.matchAll(/\bffSet\([^)]*\)\.has\('([A-Za-z0-9]+)'\)/g)) add(m[1] as string, file);
    for (const m of text.matchAll(/\.includes\('([A-Za-z0-9]+)'\)/g)) {
      // only ff reads: the same statement or the line before mentions the ff parameter or an `on` list
      const before = text.slice(Math.max(0, m.index - 220), m.index);
      if (/'ff'|\bon\.includes|\bon\b[^;]*split/.test(before) || /on\.includes$/.test(before)) add(m[1] as string, file);
    }
    for (const m of text.matchAll(/URLSearchParams\([^)]*(?:\([^)]*\))?[^)]*\)\.(?:get|has)\('([A-Za-z0-9]+)'\)/g)) add(m[1] as string, file);
    for (const m of text.matchAll(/\b(?:q|params|query)\.(?:get|has)\('([A-Za-z0-9]+)'\)/g)) add(m[1] as string, file);
  }
  return found;
}

function docTable(): string {
  const doc = readFileSync(join(ROOT, 'docs/TESTING.md'), 'utf8');
  const start = doc.indexOf(SECTION);
  expect(start, 'docs/TESTING.md lacks the URL switches section').toBeGreaterThanOrEqual(0);
  const rest = doc.slice(start + SECTION.length);
  const end = rest.search(/\n## /);
  return end < 0 ? rest : rest.slice(0, end);
}

describe('dev and test URL switches are documented in docs/TESTING.md', () => {
  const files = new Map<string, string>();
  for (const abs of walkFiles(join(ROOT, 'src/game'), '.ts')) {
    if (!abs.endsWith('.test.ts')) files.set(abs.slice(ROOT.length + 1), readFileSync(abs, 'utf8'));
  }
  const found = collectSwitches(files);

  it('collects the known switches (the collector still sees the code)', () => {
    for (const n of ['forceNoWebgl', 'holdSplash', 'roster24', 'barGroups', 'showFps', 'manual', 'lobbyHost', 'seed']) {
      expect([...found.keys()], n).toContain(n);
    }
  });

  it('has a table row for every switch', () => {
    const table = docTable();
    const missing = [...found].filter(([n]) => !EXEMPT.has(n) && !new RegExp(`\\b${n}\\b`).test(table)).map(([n, f]) => `${n} (${f})`);
    expect(missing, 'add a row to the TESTING.md URL switches table').toEqual([]);
  });
});
