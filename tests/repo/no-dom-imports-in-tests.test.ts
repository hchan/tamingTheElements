import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// tests/** is typechecked by tsconfig.node.json (lib ES2023, no DOM). A tests/ file that imports src/game or src/ui code
// that touches DOM globals pulls that code into the node project and yields hundreds of "Cannot find name 'Document'"
// errors (merge:queue rc=7). A test that needs DOM-dependent code belongs under src/ (see src/game/app/flow-reexports.test.ts).
// Adding a module here means you checked it is DOM-free, transitively.
import { repoRoot as root } from './helpers/repo-root';
const SAFE = new Set([
  'src/game/app/tour-model', 'src/game/app/tour-store', 'src/game/assets/manifest.generated.json', 'src/game/assets/sheets.generated.json', 'src/game/assets/native-facing', 'src/game/app/gem-powerups', 'src/game/fx/gem-burst', 'src/game/fx/ambient-weather', 'src/game/fx/victory-facing', 'src/game/fx/hazard-look', 'src/game/fx/trap-fx', 'src/game/assets/sheet-frames',
  'src/game/assets/sheet-spec', 'src/game/app/training-frame-trace.generated', 'src/game/audio/arcade-cues', 'src/game/platform/mute-key', 'src/game/fx/fx-font', 'src/game/audio/arena-audio', 'src/game/audio/sample-sfx',
  'src/game/cinematics/scripts/call-of-the-tamer', 'src/game/cinematics/scripts/disturbance', 'src/game/cinematics/scripts/pria',
  'src/game/cinematics/scripts/restoring-balance', 'src/game/fx/status-ring-art', 'src/game/hud/ability-icon-art',
  'src/game/hud/bars', 'src/game/hud/magic-orbs', 'src/game/hud/bench-support-markers', 'src/game/hud/cancel-window', 'src/game/hud/cc-dr-tracker', 'src/game/hud/round-result', 'src/game/net/match-end', 'src/game/hud/slim-hud', 'src/game/input/gamepad', 'src/game/input/local-two', 'src/game/net/relay', 'src/game/net/ws/chat-rules',
  'src/game/net/ws/fake-lobby-relay', 'src/game/net/ws/text-codec', 'src/game/platform/input/bindings', 'src/game/platform/splash-art',
  'src/game/platform/storage/save-store', 'src/game/platform/tester/session', 'src/game/scenes/scene-wipe', 'src/game/views/hero-scale',
  'src/game/views/opaque-span', 'src/ui/element-marks', 'src/ui/screens/help-controls', 'src/ui/screens/help-guide',
  // Online protocol pin tests: pure constants and codecs, no DOM globals (checked 2026-12-17; lobby-protocol only imports net/relay and relay-errors, online-rematch only rematch-protocol).
  'src/game/net/ws/lobby-protocol', 'src/game/net/ws/rematch-protocol', 'src/game/app/online-rematch',
  // The arena demo's match setup for the demo-hash pin; its imports are core and pure HUD helpers, no DOM globals (checked 2026-12-29).
  'src/game/scenes/arena-logic',
  // Reads the published sim version through an injected fetcher; no imports, no DOM globals (checked 2026-12-24).
  'src/game/app/online-stale-build',
  // Floor painters that draw through a passed-in Graphics (Phaser is a type-only import) and their recorder; no DOM globals (checked 2026-12-27).
  'src/game/fx/gem-shapes', 'src/game/fx/raster-gfx-testkit', 'src/game/fx/record-gfx-testkit', 'src/game/fx/terrain-pad', 'src/game/fx/terrain-props',
  'src/ui/screens/showcase-data','src/game/hud/kit-names', 'src/ui/screens/signature-traps', 'src/game/fx/cutin-gate',
  // Number copies and help strings; no imports, no DOM globals (checked 2026-12-27).
  'src/game/platform/cleanse-info',
  // Help text tables read by the words-match-rules tests; `tsc -b` stays clean with them in the node project (checked 2026-12-28).
  'src/game/platform/ability-text', 'src/game/platform/gem-guide-info', 'src/ui/screens/guide-data',
  // Which files to load and in which sound format; no DOM globals at import (checked 2026-12-28).
  'src/game/assets/load-list',
]);
const SKIP = /^tests\/(e2e|e2e-pages|visual|browser|oracle|lint\/fixtures)\//;
const IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)'((?:\.\.\/)+src\/(?:game|ui)\/[^']+)'/g;

describe('tests/** stay DOM-free', () => {
  it('imports only allowlisted pure src/game and src/ui modules', () => {
    const files = execFileSync('git', ['ls-files', 'tests'], { cwd: root, encoding: 'utf8', timeout: 30_000 })
      .split('\n')
      .filter((f) => f.endsWith('.ts') && !SKIP.test(f) && !f.endsWith('no-dom-imports-in-tests.test.ts'));
    expect(files.length, 'scan listed no files').toBeGreaterThan(0);
    const offenders: string[] = [];
    for (const f of files) {
      for (const m of readFileSync(resolve(root, f), 'utf8').matchAll(IMPORT)) {
        const target = (m[1] ?? '').replace(/^(\.\.\/)+/, '');
        if (!SAFE.has(target)) offenders.push(`${f} imports ${target}`);
      }
    }
    expect(offenders, 'move the test under src/ or add the module to SAFE after checking it is DOM-free').toEqual([]);
  });

  it('every SAFE entry resolves on disk', () => {
    const missing = [...SAFE].filter(
      (e) => ![`${e}.ts`, `${e}.json`, e].some((c) => existsSync(resolve(root, c))),
    );
    expect(missing, 'remove SAFE entries that do not exist').toEqual([]);
  });
});
