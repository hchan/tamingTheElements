// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
