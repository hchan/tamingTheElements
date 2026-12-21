import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AI_EASY, AI_HARD, AI_NORMAL, ARCADE_AI_FATIGUE_FLOOR_PM, ARCADE_AI_FATIGUE_STEP_PM, ARCADE_AI_HARD_EASED_FATIGUE_FLOOR_PM,
  ARCADE_AI_HARD_EASED_KNOBS, ARCADE_AI_KNOBS, type ArcadeAiLevel,
} from './arcade-ai-knobs';

afterEach(() => {
  vi.doUnmock('./arcade-ai-knobs');
  vi.resetModules();
});

describe('arcade-ai-ease (ease flag mocked off; live since SIM_VERSION 172)', () => {
  const levels: ArcadeAiLevel[] = [AI_EASY, AI_NORMAL, AI_HARD];

  const load = async (): Promise<typeof import('./arcade-ai-ease')> => {
    vi.resetModules();
    vi.doMock('./arcade-ai-knobs', (orig) => orig<typeof import('./arcade-ai-knobs')>().then((k) => ({ ...k, ARCADE_AI_HARD_EASE_ON: false })));
    return import('./arcade-ai-ease');
  };

  it('knobsFor and fatigueFloor return each level own row, Hard included', async () => {
    const { knobsFor, fatigueFloor } = await load();
    for (const l of levels) {
      expect(knobsFor(l)).toEqual(ARCADE_AI_KNOBS[l]);
      expect(fatigueFloor(l)).toBe(ARCADE_AI_FATIGUE_FLOOR_PM[l]);
    }
    expect(knobsFor(AI_HARD)).not.toBe(ARCADE_AI_HARD_EASED_KNOBS);
    expect(fatigueFloor(AI_HARD)).toBe(400);
  });

  it('easedFatigueScale drops 120 pm per threat and stops exactly at the level floor', async () => {
    const { easedFatigueScale } = await load();
    expect(ARCADE_AI_FATIGUE_STEP_PM).toBe(120);
    expect(easedFatigueScale(AI_NORMAL, 0)).toBe(1000);
    expect(easedFatigueScale(AI_NORMAL, 1)).toBe(880);
    expect(easedFatigueScale(AI_NORMAL, 4)).toBe(520);
    expect(easedFatigueScale(AI_NORMAL, 5)).toBe(500);
    expect(easedFatigueScale(AI_HARD, 4)).toBe(520);
    expect(easedFatigueScale(AI_HARD, 5)).toBe(400);
    expect(easedFatigueScale(AI_HARD, 50)).toBe(400);
    expect(easedFatigueScale(AI_EASY, 50)).toBe(1000);
  });
});

describe('arcade-ai-ease (ease flag on)', () => {
  it('swaps only the Hard row and floor for the eased ones', () => {
    vi.resetModules();
    vi.doMock('./arcade-ai-knobs', (orig) => orig<typeof import('./arcade-ai-knobs')>().then((k) => ({ ...k, ARCADE_AI_HARD_EASE_ON: true })));
    return import('./arcade-ai-ease').then((m) => {
    expect(m.knobsFor(AI_HARD)).toEqual(ARCADE_AI_HARD_EASED_KNOBS);
    expect(m.knobsFor(AI_NORMAL)).toEqual(ARCADE_AI_KNOBS[AI_NORMAL]);
    expect(m.knobsFor(AI_EASY)).toEqual(ARCADE_AI_KNOBS[AI_EASY]);
    expect(m.fatigueFloor(AI_HARD)).toBe(ARCADE_AI_HARD_EASED_FATIGUE_FLOOR_PM);
    expect(m.fatigueFloor(AI_NORMAL)).toBe(500);
    expect(m.easedFatigueScale(AI_HARD, 4)).toBe(520);
    expect(m.easedFatigueScale(AI_HARD, 5)).toBe(ARCADE_AI_HARD_EASED_FATIGUE_FLOOR_PM);
    expect(m.easedFatigueScale(AI_HARD, 50)).toBe(ARCADE_AI_HARD_EASED_FATIGUE_FLOOR_PM);
    });
  });
});
