import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, posix } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';

// A module under src/game or src/ui that only tests import is dead code that still looks live. This guard fails
// when such a module appears, and when an allowlisted one gains a production importer (stale entry).
const all = execFileSync('git', ['ls-files', 'src', 'tests'], {
  cwd: root,
  encoding: 'utf8',
  timeout: 30_000,
})
  .split('\n')
  .filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.d.ts'));
const isTest = (f: string): boolean =>
  f.startsWith('tests/') || f.startsWith('src/testing/') || /\.(test|spec)\.tsx?$/.test(f);
// A test kit/rig/helper that only tests use is not a production importer either (kits may import other kits).
const isKit = (f: string): boolean => /(?:testkit|test-kit|test-helpers|-kit|-rig)\.tsx?$/.test(f);
const candidates = all.filter(
  (f) => !isTest(f) && (f.startsWith('src/game/') || f.startsWith('src/ui/')),
);
const exts = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];
const set = new Set(all);

function resolveSpec(from: string, spec: string): string | undefined {
  let base: string;
  if (spec.startsWith('@game/')) base = `src/game/${spec.slice(6)}`;
  else if (spec.startsWith('@ui/')) base = `src/ui/${spec.slice(4)}`;
  else if (spec.startsWith('.')) base = posix.join(dirname(from), spec);
  else return undefined;
  base = base.replace(/\.js$/, '');
  return exts.map((e) => base + e).find((p) => set.has(p));
}

const SPEC = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"]([^'"]+)['"]/g;
const prodImporters = new Map<string, number>();
for (const f of all) {
  if (isTest(f) || isKit(f)) continue;
  for (const m of readFileSync(`${root}/${f}`, 'utf8').matchAll(SPEC)) {
    const target = resolveSpec(f, m[1] ?? '');
    if (target && target !== f) prodImporters.set(target, (prodImporters.get(target) ?? 0) + 1);
  }
}

// path -> one-line reason it has no production importer.
const ALLOWED: Record<string, string> = {
  'src/game/app/hidden-mmr.ts':
    'dark helper, not wired yet (parked by ideas/done/wow-matchmaking-hidden-mmr.md)',
  'src/game/app/mode-scaling.ts':
    'dark helper, not wired yet (parked by ideas/done/wow-resilience-pvp-scaling.md)',
  'src/game/fx/cover-line.ts':
    'dark helper, not wired yet (parked by ideas/done/wow-line-of-sight-and-pillars.md)',
  'src/game/hud/hit-tier-label.ts':
    'dark helper, not wired yet (parked by ideas/done/sf-light-medium-heavy.md)',
  'src/game/hud/stun-bar-geometry.ts':
    'dark helper, not wired yet (parked by ideas/done/stun-bar-hud-geometry.md)',
  'src/game/app/main.ts': 'entry point, loaded by index.html',
  'src/game/a11y/a11y-event-kit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/app/aria-idrefs-testkit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/app/solo-second-pad-testkit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/app/training-arena-testkit.ts':
    'test helper (kit/rig): the Training page driven by the real Arena tick, imported only by tests by design',
  'src/game/app/first-run-hint-kit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/app/arcade-versus-test-helpers.ts':
    'test helper (kit/rig), imported only by tests by design',
  'src/game/app/tutorial-sim-testkit.ts':
    'test helper (kit/rig): headless player of the lessons and hero drills, imported only by tests by design',
  'src/game/app/training-page-testkit.ts':
    'test helper (kit/rig), imported only by tests by design',
  'src/game/app/replay-viewer-testkit.ts':
    'test helper (kit/rig), imported only by tests by design',
  'src/game/app/replay-viewer-mocks-testkit.ts':
    'test helper (kit/rig), imported only by tests by design',
  'src/game/app/online-links-kit.ts':
    'test helper (kit/rig): two whole Online players for rematch, rejoin and hidden-tab cases, imported only by tests by design',
  'src/game/app/online-cues-testkit.ts':
    'test helper (kit/rig): the cues of two Online screens under rollback, imported only by tests by design',
  'src/game/app/online-new-moves-kit.ts':
    'test helper (kit/rig): two Online peers over a bad link, imported only by tests by design',
  'src/game/fx/cc-view-painters-testkit.ts':
    'test helper (kit/rig), imported only by tests by design',
  'src/game/fx/trap-paint-testkit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/net/ws/fake-lobby-relay.ts': 'test fake, imported only by test kits by design',
  'src/game/app/flow-kit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/app/menu-walk-kit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/app/career-walk-kit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/app/career-model-kit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/app/story-walk-kit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/app/menu-walk-check-kit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/app/lobby-link-testkit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/app/online-quick-kit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/scenes/fake-arena-phaser-testkit.ts':
    'test helper (kit/rig), imported only by tests by design',
  'src/game/scenes/random-fight-testkit.ts':
    'test helper (kit/rig), imported only by tests by design',
  'src/game/scenes/random-fight-checks-testkit.ts':
    'test helper (kit/rig), imported only by tests by design',
  'src/game/scenes/random-fight-window-testkit.ts':
    'test helper (kit/rig), imported only by tests by design',
  'src/game/scenes/random-fight-moments-testkit.ts':
    'test helper (kit/rig), imported only by tests by design',
  'src/game/scenes/round-end-testkit.ts':
    'test helper (kit/rig), imported only by tests by design',
  'src/game/audio/arcade-audio-testkit.ts':
    'test helper (kit/rig), imported only by tests by design',
  'src/game/audio/audio-testkit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/fx/defence-view-rig.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/fx/event-fx-test-helpers.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/fx/record-gfx-testkit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/fx/raster-gfx-testkit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/fx/terrain-view-testkit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/hud/action-bar-testkit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/hud/action-bar-view-kit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/input/key-input-testkit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/game/platform/memory-store-kit.ts':
    'test helper (kit/rig), imported only by tests by design',
  'src/game/scenes/board-scene-testkit.ts':
    'test helper (kit/rig), imported only by tests by design',
  'src/game/views/pose-layer-test-kit.ts':
    'test helper (kit/rig), imported only by tests by design',
  'src/game/views/pose-math-kit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/ui/dom-nav-kit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/ui/forbidden-words-testkit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/ui/screens/arcade-versus-kit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/ui/screens/settings-kit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/ui/screens/splash-backdrop-testkit.ts':
    'test helper (kit/rig), imported only by tests by design',
  'src/ui/screens/tour-testkit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/ui/translator-kit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/ui/tab-wrap-kit.ts': 'test helper (kit/rig), imported only by tests by design',
  'src/ui/typed-byid-testkit.ts': 'test helper (kit/rig), imported only by tests by design',
};

describe('no src/game or src/ui module is imported only by tests', () => {
  it('has no new test-only module', () => {
    const orphans = candidates.filter((f) => !prodImporters.has(f) && !(f in ALLOWED));
    expect(
      orphans,
      'Module in src/game or src/ui is imported only by tests. Fix: import it from a production module (wire it in), or delete it. If it is a deliberate dark helper or test kit, add it to ALLOWED in this test with a reason.',
    ).toEqual([]);
  });
  it('has no stale allowlist entry', () => {
    const stale = Object.keys(ALLOWED).filter((f) => !set.has(f) || prodImporters.has(f));
    expect(
      stale,
      'Stale ALLOWED entry: the file is gone or now has a production importer. Fix: remove that path from ALLOWED in this test.',
    ).toEqual([]);
  });
  it('names an existing ideas/ or docs/ file in every dark-helper reason', () => {
    const bad = Object.entries(ALLOWED)
      .filter(([, r]) => r.startsWith('dark helper') && !r.startsWith('deliberate'))
      .filter(([, r]) => {
        const paths = r.match(/\b(?:ideas|docs)\/[\w./-]+\.md\b/g) ?? [];
        return paths.length === 0 || !paths.every((p) => existsSync(`${root}/${p}`));
      })
      .map(([f]) => f);
    expect(
      bad,
      'A "dark helper" ALLOWED reason must name the existing ideas/ or docs/ .md file that parked it.',
    ).toEqual([]);
  });
});
