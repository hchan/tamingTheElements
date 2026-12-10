// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CharacterId } from '@core/index';
import { tourPickView } from './tour';

afterEach(() => {
  document.body.replaceChildren();
});

const RACES = ['sindarosa', 'rokcore', 'lavax'] as CharacterId[];

describe('tourPickView Start tour button description', () => {
  it('points aria-describedby at a #tourHint in the same root that has text once a hero is picked', () => {
    const page = tourPickView({ races: RACES, current: ['', '', ''], onStart: vi.fn() });
    document.body.append(page);
    const start = page.querySelector<HTMLButtonElement>('#tourStart');
    expect(start).not.toBeNull();
    const id = start?.getAttribute('aria-describedby');
    expect(id).toBe('tourHint');
    const hint = page.querySelector(`#${id ?? ''}`);
    expect(hint).not.toBeNull();
    const heroTile = page.querySelector<HTMLButtonElement>('.heroTile');
    heroTile?.click();
    expect(hint?.textContent).toBe('Pick 2 more heroes');
  });
});
