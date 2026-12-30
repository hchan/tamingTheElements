// @vitest-environment happy-dom
import type { RenderView } from '@core/index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { browserTourStorage } from './tour-store';
import { tourScreen } from './tour';

/**
 * The season ends while a Ladder fight is running.
 * Real screen, match builder, clock reads and localStorage records; only Phaser, the arena decorations and the date are faked.
 */
const h = vi.hoisted(() => ({ launches: [] as unknown[] }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: () => undefined }));
vi.mock('./tour-preload', () => ({
  preloadBattleModules: async () => ({
    arcadeSetup: await import('./arcade-setup'),
    phaserConfig: {
      createGame: (_host: unknown, launch: unknown) => {
        h.launches.push(launch);
        return { destroy: () => undefined, events: { once: (_e: string, f: () => void) => { f(); } } };
      },
    },
  }),
}));

const rigs: Array<{ unmount: () => void }> = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  localStorage.clear();
  h.launches.length = 0;
});
afterEach(() => {
  for (const s of rigs.splice(0)) s.unmount();
  document.body.replaceChildren();
  localStorage.clear();
  vi.useRealTimers();
});

const at = (iso: string): void => { vi.setSystemTime(new Date(iso)); };
const $ = (sel: string): HTMLElement => {
  const e = document.querySelector<HTMLElement>(sel);
  if (!e) throw new Error(`${sel} missing`);
  return e;
};

function openChallenges(): void {
  const host = document.createElement('div');
  document.body.append(host);
  const screen = tourScreen({ flags: { ...DEFAULT_UI_FLAGS }, navigate: vi.fn(), storage: browserTourStorage(), randomSeed: () => 7 });
  screen.mount(host);
  rigs.push(screen);
  $('#tourChallenges').click();
}

async function launched(count: number): Promise<ArenaLaunch> {
  await vi.waitFor(() => { expect(h.launches.length).toBe(count); });
  return h.launches[count - 1] as ArenaLaunch;
}

function finish(launch: ArenaLaunch, winner: 0 | 1): void {
  const view = {
    tick: 1500,
    arcade: () => undefined,
    forEachCharacter: (f: (c: unknown) => void) => { f({ id: 0, team: 0, hp: 50, maxHp: 100, flags: 0 }); },
  } as unknown as RenderView;
  launch.arcadeView?.({} as never, view, () => 1);
  launch.onEnd?.({ winner, activeSlot: 0, capturedIndices: [] });
}

describe('a Ladder fight that runs past the end of its season', () => {
  it('says which season it counted for, beside a card showing the new one', async () => {
    at('2026-12-31T23:59:00Z');
    openChallenges();
    $('#tourLadder').click();
    const fight = await launched(1);
    at('2027-01-01T00:01:00Z');
    finish(fight, 0);
    expect($('#tourChallengesCard').textContent).toContain('Ladder 2027-S1:');
    expect($('.dailyResultNote').textContent).toBe('Up a rung! The season changed during the fight: this counted for 2026-S4.');
  });
});
