import { describe, expect, it } from 'vitest';
import { ARENA_WAIT_MS, arenaTimeoutDetail } from '../e2e/support/wait';

describe('arenaTimeoutDetail', () => {
  it('names load and a scene that never became Arena', () => {
    expect(arenaTimeoutDetail(12.345, { scene: 'Menu' })).toBe('load1=12.35; scene=Menu (arena scene never became active)');
    expect(arenaTimeoutDetail(1, {})).toContain('scene=unknown');
  });
  it('flags a missing arena hook', () => {
    expect(arenaTimeoutDetail(1, { scene: 'Arena', hasArena: false })).toContain('arena missing');
  });
  it('names the HUD half when rounds is up, the rounds half otherwise', () => {
    expect(arenaTimeoutDetail(3, { scene: 'Arena', hasArena: true, viewsReady: false, roundsDefined: true })).toContain('HUD scene not active');
    expect(arenaTimeoutDetail(3, { scene: 'Arena', hasArena: true, viewsReady: false, roundsDefined: false })).toContain('rounds view undefined');
  });
  it('notes a late ready and tolerates a bad load', () => {
    expect(arenaTimeoutDetail(Number.NaN, { scene: 'Arena', hasArena: true, viewsReady: true })).toBe('load1=?; viewsReady=true (became ready after the timeout)');
  });
});

describe('ARENA_WAIT_MS', () => {
  it('outlasts the 30 s action timeout but fits the 60 s default test timeout', () => {
    expect(ARENA_WAIT_MS).toBeGreaterThan(30_000);
    expect(ARENA_WAIT_MS).toBeLessThan(60_000);
  });
});
