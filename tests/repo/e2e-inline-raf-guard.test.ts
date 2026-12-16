import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

/**
 * E2E specs use the shared two-frame helper `frames` from tests/e2e/support/wait.ts instead of inlining
 * `new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`. The files below have not been migrated yet;
 * the list only shrinks (it also holds the N-frame form, `framesN`) (a migrated file must be removed from it, and a new inline copy fails the test).
 */
const NOT_YET_MIGRATED: readonly string[] = [
  'ability-cue-shots.spec.ts',
  'action-bar-groups.spec.ts',
  'arcade-blast-blocked-shot.spec.ts',
  'arcade-defence.spec.ts',
  'arcade-floor-contrast-shots.spec.ts',
  'arcade-gems-view.spec.ts',
  'arcade-juice.spec.ts',
  'arcade-local.spec.ts',
  'arcade-pan.spec.ts',
  'arcade-stage-floors.spec.ts',
  'arcade-super.spec.ts',
  'arcade-tag.spec.ts',
  'arcade-terrain.spec.ts',
  'arcade-trap.spec.ts',
  'arcade-weather.spec.ts',
  'arcade.spec.ts',
  'arena-hint-contrast-shots.spec.ts',
  'bench-chip-markers.spec.ts',
  'bench-heal-notice.spec.ts',
  'bench-heal-pip-shot.spec.ts',
  'bench-support-real-sim.spec.ts',
  'board-contest-card.spec.ts',
  'board-move-to-fight.spec.ts',
  'callout-pop-lanes.spec.ts',
  'cc-dr-chip-shot.spec.ts',
  'cc-fx-shot.spec.ts',
  'cc-fx.spec.ts',
  'chaos-halo-floors-shot.spec.ts',
  'clash-halo-shot.spec.ts',
  'cleanse-fx.spec.ts',
  'combo-anchor.spec.ts',
  'combo-super-cutin.spec.ts',
  'crimson-fire-cue-shot.spec.ts',
  'cutin.spec.ts',
  'damage-number-shot.spec.ts',
  'danger-zone.spec.ts',
  'display-1440p.spec.ts',
  'effect-sprites-shot.spec.ts',
  'elemental-heroes-shot.spec.ts',
  'fiara-ember-moth-shot.spec.ts',
  'fire-blast-fade-shot.spec.ts',
  'floor-backgrounds.spec.ts',
  'foe-tray-shot.spec.ts',
  'fx-hurl-hoof-visibility.spec.ts',
  'fx-map-sprites.spec.ts',
  'fx-rake-colour.spec.ts',
  'ghost-bar-shot.spec.ts',
  'hazard-foe-overlap.spec.ts',
  'headless-fixed-tick-shots.spec.ts',
  'heal-fx.spec.ts',
  'hero-facing-move-shots.spec.ts',
  'hero-facing-shots.spec.ts',
  'hero-portrait-shot.spec.ts',
  'hero-scale.spec.ts',
  'hit-debris-shot.spec.ts',
  'hit-feel-capture.spec.ts',
  'hit-mark-element.spec.ts',
  'hud-labels-sf.spec.ts',
  'hud-polish-r77.spec.ts',
  'hud-text-clear.spec.ts',
  'icicles-fx-shot.spec.ts',
  'idle-aura.spec.ts',
  'idle-motif.spec.ts',
  'ko-fx-shot.spec.ts',
  'life-readout.spec.ts',
  'manual-fx-age.spec.ts',
  'nykra-void-rim.spec.ts',
  'own-element-fx.spec.ts',
  'pause-menu.spec.ts',
  'pause-reasons.spec.ts',
  'procedural-fx-shots.spec.ts',
  'pseudo3d-depth.spec.ts',
  'pseudo3d-orbit.spec.ts',
  'pseudo3d-rope.spec.ts',
  'roster24-shot.spec.ts',
  'sf-juice-shot.spec.ts',
  'signature-fx.spec.ts',
  'slot-tooltip.spec.ts',
  'stage-ambient.spec.ts',
  'stage-hazards.spec.ts',
  'stage-noise-shot.spec.ts',
  'status-dot-hot.spec.ts',
  'status-fx.spec.ts',
  'status-ring-water-slow.spec.ts',
  'status-ring.spec.ts',
  'super-band.spec.ts',
  'super-impact-shot.spec.ts',
  'tag-bench-cooldown-shot.spec.ts',
  'tag-dmg-number-shot.spec.ts',
  'tag-entry-wall.spec.ts',
  'tag-out-stinger-shot.spec.ts',
  'tour-fight-match.spec.ts',
  'tour-tile-name-size.spec.ts',
  'trap-art.spec.ts',
  'trap-slime-shot.spec.ts',
  'turn-flip-shots.spec.ts',
  'tutorial.spec.ts',
  'wipe-pop-shots.spec.ts',
];

const E2E = join(ROOT, 'tests/e2e');
const HELPER = 'support/wait.ts';
const INLINE = /new Promise\(\(?r\)?\s*=>\s*requestAnimationFrame\(\(\)\s*=>\s*requestAnimationFrame\(r\)\)\)/;

/** The N-frame variant (`let n = ...; const f = () => (--n <= 0 ? r() : requestAnimationFrame(f))`): use `framesN` from support/wait.ts. */
const INLINE_N = /--n\s*<=\s*0\s*\?\s*r\(\)\s*:\s*requestAnimationFrame\(f\)/;

/** Detector: true when the source inlines a two-frame or N-frame rAF wait. */
function inlinesRaf(src: string): boolean {
  return INLINE.test(src) || INLINE_N.test(src);
}

function tsFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return tsFiles(p);
    return e.name.endsWith('.ts') ? [p] : [];
  });
}

const VISUAL = join(ROOT, 'tests/visual');

const inlined = tsFiles(E2E)
  .map((p) => relative(E2E, p))
  .filter((rel) => rel !== HELPER && inlinesRaf(readFileSync(join(E2E, rel), 'utf8')))
  .sort();

/** tests/visual specs (run by hand) use the shared helper too; no allowlist. */
const visualInlined = tsFiles(VISUAL)
  .map((p) => relative(VISUAL, p))
  .filter((rel) => inlinesRaf(readFileSync(join(VISUAL, rel), 'utf8')))
  .sort();

describe('e2e inline rAF guard', () => {
  it('detector fires on inline two-frame and N-frame waits, not on the helpers', () => {
    expect(inlinesRaf('await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));')).toBe(true);
    expect(inlinesRaf('let n = 3; const f = () => (--n <= 0 ? r() : requestAnimationFrame(f));')).toBe(true);
    expect(inlinesRaf("import { frames } from './support/wait';\nawait frames(page, 2);")).toBe(false);
    expect(inlinesRaf('await page.waitForTimeout(10);')).toBe(false);
  });

  it('scans a non-empty set of e2e files', () => {
    expect(tsFiles(E2E).length).toBeGreaterThan(50);
    expect(inlined.length).toBeGreaterThan(0);
  });

  it('no e2e file outside the allowlist inlines an rAF wait (use `frames` or `framesN` from support/wait.ts)', () => {
    expect(inlined.filter((f) => !NOT_YET_MIGRATED.includes(f))).toEqual([]);
  });

  it('no tests/visual file inlines an rAF wait (import `frames` from ../e2e/support/wait)', () => {
    expect(tsFiles(VISUAL).length).toBeGreaterThan(3);
    expect(visualInlined).toEqual([]);
  });

  it('the allowlist has no stale entries (remove a file once it is migrated)', () => {
    expect(NOT_YET_MIGRATED.filter((f) => !inlined.includes(f))).toEqual([]);
  });

  it('the shared helpers exist', () => {
    const src = readFileSync(join(E2E, HELPER), 'utf8');
    expect(src).toContain('export const frames');
    expect(src).toContain('export const framesN');
  });
});
