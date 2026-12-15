import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

/** `setTimeout(r, 30)`-style real sleeps below 100 ms in a DOM test (use fake timers or await the event instead). */
const SLEEP = /setTimeout\(\s*(?:r|res|resolve)\s*,\s*\d{1,2}\s*\)/;

function domTests(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...domTests(p));
    else if (e.name.endsWith('.dom.test.ts')) out.push(relative(ROOT, p));
  }
  return out;
}

/** Files that still sleep on main. Remove an entry when its file is fixed; the test fails if a stale entry stays. */
const ALLOWLIST_MAIN = new Set<string>(ALLOW_MAIN());
function ALLOW_MAIN(): string[] {
  return [
    'src/game/app/board-open.dom.test.ts',
    'src/game/app/board-route-screens.dom.test.ts',
    'src/game/app/main.dom.test.ts',
    'src/game/app/online-route.dom.test.ts',
    'src/game/app/replay-viewer.dom.test.ts',
    'src/game/fx/super-cut.dom.test.ts',
    'src/ui/router.dom.test.ts',
    'src/ui/screens/arcade-versus-results.dom.test.ts',
    'src/ui/screens/character-details.dom.test.ts',
    'src/ui/screens/daily-result-row.dom.test.ts',
    'src/ui/screens/game-master.dom.test.ts',
    'src/ui/screens/garrison.dom.test.ts',
    'src/ui/screens/guide-lazy.dom.test.ts',
    'src/ui/screens/key-bindings-initial.dom.test.ts',
    'src/ui/screens/key-bindings.dom.test.ts',
    'src/ui/screens/objectives-focus.dom.test.ts',
    'src/ui/screens/settings-sections.dom.test.ts',
  ];
}

/**
 * Pending branches. DELETE this set (and its spread below) once each branch is merged:
 * training-dom-no-real-sleeps and dom-tests-no-real-sleeps-2. Pending entries are exempt from the stale check, so the guard is green before or after those merges.
 */
const ALLOWLIST_PENDING_BRANCHES = new Set<string>([
  'src/game/app/training.dom.test.ts', // training-dom-no-real-sleeps
  'src/game/app/arcade-setup.dom.test.ts', // dom-tests-no-real-sleeps-2
  'src/game/app/arcade-versus.dom.test.ts',
  'src/game/app/results-replay.dom.test.ts',
  'src/game/app/tour.dom.test.ts',
  'src/game/fx/super-cut-reject.dom.test.ts',
  'src/game/fx/idle-aura-view.dom.test.ts',
]);

const ALLOWLIST = new Set<string>([...ALLOWLIST_MAIN, ...ALLOWLIST_PENDING_BRANCHES]);
const files = domTests(join(ROOT, 'src'));
const sleeps = (f: string): boolean => SLEEP.test(readFileSync(join(ROOT, f), 'utf8'));

describe('dom tests avoid real sleeps under 100 ms', () => {
  it('no file outside the allowlist has setTimeout(r, N<100)', () => {
    expect(files.filter((f) => !ALLOWLIST.has(f) && sleeps(f))).toEqual([]);
  });
  it('every allowlisted file still has the pattern (remove fixed files)', () => {
    expect([...ALLOWLIST_MAIN].filter((f) => !files.includes(f) || !sleeps(f))).toEqual([]);
  });
});
