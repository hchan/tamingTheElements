import { describe, expect, it } from 'vitest';
import { DEFAULT_SIM_FLAGS, SIM_VERSION, characterId, createMatch, isCheatHeader, step, type MatchSetup } from '@core/index';
import { PlaytestRecorder } from './playtest-recorder';

const SETUP: MatchSetup = {
  simVersion: SIM_VERSION,
  seed: 7,
  flags: DEFAULT_SIM_FLAGS,
  chapter: 1,
  difficulty: 1,
  p1: [{ character: characterId('lavax'), xp: 20 }],
  p2: [{ character: characterId('pax'), xp: 20 }],
};
const IDLE: readonly [number, number] = [0, 0];

const play = (rec: PlaytestRecorder, ticks: number, world = createMatch(SETUP)): ReturnType<typeof createMatch> => {
  for (let i = 0; i < ticks; i++) {
    rec.record(world, IDLE);
    step(world, IDLE);
  }
  return world;
};

describe('PlaytestRecorder', () => {
  it('finish is undefined when nothing was recorded', () => {
    expect(new PlaytestRecorder(SETUP).finish()).toBeUndefined();
  });

  it('records ticks and a header without the cheats flag by default', () => {
    const rec = new PlaytestRecorder(SETUP);
    play(rec, 30);
    const r = rec.finish();
    expect(r?.header.tickCount).toBe(30);
    expect(r ? isCheatHeader(r.header) : true).toBe(false);
  });

  it('invalidate drops the recording in a normal match, even for later ticks', () => {
    const rec = new PlaytestRecorder(SETUP);
    const w = play(rec, 10);
    rec.invalidate();
    play(rec, 5, w);
    expect(rec.finish()).toBeUndefined();
  });

  it('in tester mode the replay is kept and flagged cheats, and invalidate does not drop it', () => {
    const rec = new PlaytestRecorder(SETUP, true);
    play(rec, 10);
    rec.invalidate();
    const r = rec.finish();
    expect(r?.header.tickCount).toBe(10);
    expect(r ? isCheatHeader(r.header) : false).toBe(true);
  });

  it('refuses a second world', () => {
    const rec = new PlaytestRecorder(SETUP);
    play(rec, 1);
    expect(() => {
      rec.record(createMatch(SETUP), IDLE);
    }).toThrow('PlaytestRecorder records one world');
  });

  it('an invalidated recorder ignores a different world instead of throwing', () => {
    const rec = new PlaytestRecorder(SETUP);
    play(rec, 1);
    rec.invalidate();
    expect(() => {
      rec.record(createMatch(SETUP), IDLE);
    }).not.toThrow();
    expect(rec.finish()).toBeUndefined();
  });
});
