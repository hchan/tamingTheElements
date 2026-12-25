import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mainCssGuards, mappedGuards } from '../../tools/ci/guards-for-files';
import { queueGuards } from '../../tools/ci/check-pc-scan-tests';

const ROOT = resolve(import.meta.dirname, '../..');
const PARTIAL = 'src/ui/styles/main/10-help-first-run.css';
const TOUCH = 'tests/repo/touch-css.test.ts';

describe('guards for a changed main.css partial', () => {
  it('picks the test that put main red on 2026-12-24, for the merge queue and for check:pc', () => {
    expect(mappedGuards([PARTIAL], ROOT)).toContain(TOUCH);
    expect(queueGuards([PARTIAL], undefined, ROOT)).toContain(TOUCH);
  });
  it('covers main.css itself and leaves other files alone', () => {
    const tests = { 'tests/repo/a.test.ts': 'const css = readMainCss();', 'tests/repo/b.test.ts': 'nothing' };
    expect(mainCssGuards(['src/ui/styles/main.css'], tests)).toEqual(['tests/repo/a.test.ts']);
    expect(mainCssGuards(['src/ui/styles/online-screen.css', 'src/ui/menu.ts'], tests)).toEqual([]);
  });
});
