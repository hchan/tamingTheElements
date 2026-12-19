import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(p, 'utf8');
const doc = read('docs/ACCESSIBILITY.md');
const pathsIn = (prefix: string): string[] =>
  [...new Set([...doc.matchAll(/`([A-Za-z0-9_./-]+\.(?:ts|css|json|md|html))`/g)].map((m) => m[1] as string))].filter((p) => p.startsWith(prefix));

describe('docs/ACCESSIBILITY.md claims', () => {
  it('every src/ file named in the doc exists', () => {
    const paths = pathsIn('src/');
    expect(paths.length).toBeGreaterThan(20);
    const missing = paths.filter((p) => !existsSync(p));
    expect(missing).toEqual([]);
  });

  it('every tests/, tools/ and docs/ file named in the doc exists', () => {
    const missing = [...pathsIn('tests/'), ...pathsIn('tools/'), ...pathsIn('docs/')].filter((p) => !existsSync(p));
    expect(missing).toEqual([]);
  });

  it('the a11y module files exist', () => {
    for (const f of ['announcer.ts', 'canvas-label.ts', 'pause-dialog.ts', 'a11y.test.ts']) {
      expect(doc, f).toContain(`src/game/a11y/${f}`);
      expect(existsSync(`src/game/a11y/${f}`), f).toBe(true);
    }
  });

  it('pnpm commands named in the doc exist in package.json', () => {
    const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
    const names = [...new Set([...doc.matchAll(/pnpm (?:run )?([a-z][a-z0-9:-]*)/g)].map((m) => m[1] as string))];
    const builtin = new Set(['exec', 'install', 'add', 'dlx', 'run']);
    for (const n of names.filter((x) => !builtin.has(x))) expect(pkg.scripts[n], `script ${n}`).toBeTruthy();
  });

  it('is a non-trivial doc with a top-level heading', () => {
    expect(doc.split('\n')[0]).toMatch(/^# /);
    expect(doc.length).toBeGreaterThan(5000);
  });
});
