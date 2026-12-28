// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { guideContent } from './guide';
import { helpScreen } from './help';
import { ARENA_HAZARD_INTRO, ARENA_HAZARD_SAFETY, ARENA_HAZARDS, ARENA_WEATHER_TURNS } from './help-guide';

describe('where players read about hazards and a turning arena', () => {
  it('Help "Reading the arena" lists every stage hazard and says a Weather turns the arena', () => {
    const root = document.createElement('div');
    helpScreen().mount(root);
    const text = root.querySelector('.helpArena')?.textContent ?? '';
    for (const line of [...ARENA_HAZARD_INTRO, ...ARENA_HAZARDS, ...ARENA_HAZARD_SAFETY, ...ARENA_WEATHER_TURNS]) expect(text).toContain(line);
  });

  it('the Guide weather section says a Weather turns the arena and what the hour does to damage', () => {
    const root = document.createElement('div');
    guideContent().mount(root);
    const intro = root.querySelector('#guideWeatherHeading')?.parentElement?.querySelector('.guideIntro')?.textContent ?? '';
    expect(intro).toContain(ARENA_WEATHER_TURNS.join(' '));
    expect(intro).toContain('The hour gives one element +10% damage, its opposite -5%.');
  });
});
