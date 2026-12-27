// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARCADE_WORLD_BASE, ArcadeW, RoundPhase, createMatch, step } from '@core/index';
import { luminanceChipAt } from '../hud/luminance-chip';
import { arcadeSetup } from './arcade-setup';
import { stageCard as buildCard } from './tour-cards';
import { stagePick, tourFight } from './tour-match';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { FIRST_RUN_KEY } from './first-run-hint';
import { ARCADE_RACES } from './arcade-pick';
import { TOUR_KEY } from './tour-store';
import { serializeRun, startRun } from './tour-model';
import { tourScreen } from './tour';

// Replaces the retired tour-hour browser spec (archon-luminance-tour-view) without a browser.
const [A, B, C] = ARCADE_RACES;
if (!A || !B || !C) throw new Error('need three arcade races');
const TEAM = [A, B, C] as const;

const rigs: Array<{ unmount: () => void }> = [];
beforeEach(() => {
  localStorage.removeItem(FIRST_RUN_KEY);
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  );
});
afterEach(() => {
  localStorage.removeItem(FIRST_RUN_KEY);
  for (const s of rigs.splice(0)) s.unmount();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

function stageCard(stage: number): HTMLElement {
  const data = new Map<string, string>([[TOUR_KEY, serializeRun({ ...startRun(TEAM, 5), stage, continues: 3 })]]);
  const host = document.createElement('div');
  document.body.append(host);
  const screen = tourScreen({
    flags: { ...DEFAULT_UI_FLAGS, forceNoWebgl: true },
    navigate: vi.fn(),
    storage: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) },
    randomSeed: () => 99,
  });
  screen.mount(host);
  rigs.push(screen);
  document.getElementById('tourResumeRun')?.click();
  const card = document.getElementById('tourStage');
  if (!card) throw new Error('#tourStage missing');
  return card;
}

describe('World Tour stage card hour', () => {
  it.each([
    [0, 'Dawn: the air hour (scenery only)', 'dawn'],
    [6, 'Midnight: the water hour (scenery only)', 'midnight'],
  ] as const)('stage %i shows %s with a data-hour and tint', (stage, hint, hour) => {
    const card = stageCard(stage);
    expect(card.querySelector('[data-fact="hour"] .tourFactValue')?.textContent).toBe(hint);
    expect(card.dataset['hour']).toBe(hour);
    expect(card.style.getPropertyValue('--hourTint')).not.toBe('');
  });
});

describe('World Tour stage card hour matches the fight when the day phase is on', () => {
  const card = (seed: number, stage: number, dayPhase?: boolean) => {
    const run = { ...startRun(TEAM, seed), stage };
    const fight = tourFight(run);
    return { run, fight, el: buildCard(run, fight.stage, 'Stage', () => undefined, dayPhase) };
  };
  const hourText = (el: HTMLElement): string => el.querySelector('[data-fact="hour"] .tourFactValue')?.textContent ?? '';

  it('shows the hour the chip shows when the fight starts, the Void stage included', () => {
    const hours = new Set<string>();
    for (let seed = 0; seed < 4; seed++) {
      for (const stage of [0, 3, 8]) {
        const { run, fight, el } = card(seed, stage, true);
        const world = createMatch(arcadeSetup(stagePick(run, fight.stage), fight.seed));
        const at = (f: number): number => world.state.arcade[ARCADE_WORLD_BASE + f] ?? 0;
        for (let i = 0; i < 1000 && at(ArcadeW.phase) !== RoundPhase.fight; i++) step(world, [0, 0]);
        expect(at(ArcadeW.phase)).toBe(RoundPhase.fight);
        const chip = luminanceChipAt(at(ArcadeW.gameTick), fight.seed, true);
        const label = chip.label.split(':')[0] ?? '';
        expect(hourText(el), `seed ${String(seed)} stage ${String(stage)}`).toBe(`${label}: the ${String(chip.favours)} hour`);
        expect(el.dataset['hour']).toBe(label.toLowerCase().replace(' ', '-'));
        hours.add(label);
      }
    }
    expect(hours.size).toBeGreaterThan(2);
  });

  it('off (given or by default): the stage hour, and the eclipse for the Void, as scenery', () => {
    for (const flag of [false, undefined]) {
      for (let seed = 0; seed < 3; seed++) {
        expect(hourText(card(seed, 0, flag).el)).toBe('Dawn: the air hour (scenery only)');
        expect(hourText(card(seed, 8, flag).el)).toBe("Eclipse: the Void's hour (scenery only)");
      }
    }
  });
});
