import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// ideas/README.md and tools/ci/pool-check-next.ts: a bullet `- OPEN slice...` marks an idea as part-done.
// An idea moved to ideas/done with such a bullet was moved too early (twice on 2026-12-17).
const OPEN_SLICE = /^\s*[-*]\s*OPEN slice\b/;

function hasOpenSlice(text: string): boolean {
  return text.split('\n').some((l) => OPEN_SLICE.test(l));
}

const DONE_DIR = join(__dirname, '..', '..', 'ideas', 'done');

/** Offenders present on 2026-12-17. This list may only shrink: never add a file; reword or reopen the idea instead. */
const KNOWN_OFFENDERS = new Set<string>([
  'archon-adept-summons.md',
  'archon-apocalypse.md',
  'archon-board-ai.md',
  'archon-light-dark-cycle.md',
  'archon-terrain-rules.md',
  'archon-wraith-invisible.md',
  'arena-floor-art-r2-minors-rest.md',
  'bench-support-hud-feed.md',
  'careful-cleanup-of-4060-files.md',
  'check-pc-live-run-and-brief-switch.md',
  'crowd-control-animations.md',
  'dom-project-document-not-defined-flake.md',
  'dynamic-weather-during-match.md',
  'e2e-coverage-and-browsers.md',
  'e2e-full-60s-timeouts-swiftshader-shots.md',
  'efficiency-2026-11-22.md',
  'giant-heroes-size-for-speed.md',
  'idle-element-auras.md',
  'keyboard-tab-order-flake.md',
  'lobby-11-lobby-panel-polish.md',
  'mvc-training-mode-assists.md',
  'picker-bar-versus-partner-slot-red-1130.md',
  'procedural-fx-hurl-rock-hoof-crash-visibility.md',
  'qa-hit-feel-r34-r40.md',
  'red-online-result-agreed.md',
  'replays-and-training.md',
  'sf-stage-backgrounds-crowds.md',
  'sf-super-cinematics.md',
  'sf-training-mode.md',
  'solid-audit-remaining.md',
  'support-bench-hud.md',
  't8b-push-ledger-source.md',
  'terrain-chips-water-raf-starve.md',
  'test-pyramid-shift-e2e-down.md',
  'tilemap-environments.md',
  'training-frame-data-accuracy.md',
  'turn-flip-shots-owed.md',
  'weather-particle-art.md',
  'wraith-shimmer-screenshot.md',
  'wraith-veiled-echo-shot.md',
]);

const offenders = readdirSync(DONE_DIR)
  .filter((f) => f.endsWith('.md'))
  .filter((f) => hasOpenSlice(readFileSync(join(DONE_DIR, f), 'utf8')))
  .sort();

describe('ideas/done carry no OPEN slice bullet', () => {
  it('has no new offender beyond the shrink-only allow-list', () => {
    expect(offenders.filter((f) => !KNOWN_OFFENDERS.has(f))).toEqual([]);
  });

  it('allow-list has no stale entry (fixed files must be removed from it)', () => {
    expect([...KNOWN_OFFENDERS].filter((f) => !offenders.includes(f))).toEqual([]);
  });

  it('detects a planted OPEN slice line (self-test)', () => {
    expect(hasOpenSlice('## Progress\n- DONE slice: a\n- OPEN slice B (sim no): b')).toBe(true);
    expect(hasOpenSlice('  * OPEN slice: x')).toBe(true);
    expect(hasOpenSlice('- DONE slice: a\nOPEN slice mentioned in prose')).toBe(false);
  });
});
