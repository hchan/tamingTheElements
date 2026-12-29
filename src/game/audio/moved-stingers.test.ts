import { describe, expect, it } from 'vitest';
import { LUMINANCE_PHASE_TICKS, ROLLBACK_WINDOW, SimEventKind } from '@core/index';
import { arcadeAudioState } from './arcade-audio';
import { MOVED_TICKS, MovedStingers, OPENING_PHASE_TICKS } from './arcade-cues';
import { ev, setup } from './arcade-audio-testkit';

/** Online, a rollback correction can move a once-a-round event to another tick: a new event id, but the same moment. */
describe('once-a-round stingers moved by a rollback', () => {
  it('covers the whole rollback window', () => {
    expect(MOVED_TICKS).toBe(ROLLBACK_WINDOW);
  });

  it.each([
    ['KO', SimEventKind.ko],
    ['round start', SimEventKind.roundStarted],
    ['FIGHT', SimEventKind.fight],
    ['round end', SimEventKind.roundEnded],
    ['match end', SimEventKind.matchEnded],
  ])('plays the %s stinger once when it moves, and again in a later round', (_name, kind) => {
    const s = setup();
    const at = (tick: number): number => {
      s.ctx.currentTime += 1;
      s.audio.consume([ev(kind, { team: 1, winner: 0 }, tick)]);
      return arcadeAudioState(s.audio).played;
    };
    expect(at(300)).toBe(1);
    expect(at(303), 'moved later').toBe(1);
    expect(at(303 - ROLLBACK_WINDOW), 'moved earlier').toBe(1);
    expect(at(600), 'the next one').toBe(2);
    s.dispose();
  });

  it('sounds each change of the day phase once, not the phase the match opens in', () => {
    expect(OPENING_PHASE_TICKS).toBe(LUMINANCE_PHASE_TICKS);
    const s = setup();
    const at = (tick: number, phase: number): number => {
      s.ctx.currentTime += 1;
      s.audio.consume([ev(SimEventKind.luminancePhase, { phase }, tick)]);
      return arcadeAudioState(s.audio).played;
    };
    expect(at(60, 3), 'the opening phase').toBe(0);
    expect(at(900, 4), 'the first change').toBe(1);
    expect(at(900, 4), 'the same tick again').toBe(1);
    expect(at(980, 4), 'moved past the rollback window by hit-stop').toBe(1);
    expect(at(1700, 5), 'the next change').toBe(2);
    s.dispose();
  });

  it('leaves cues that happen often alone', () => {
    const moved = new MovedStingers();
    expect(moved.repeat(ev(SimEventKind.hitConfirmed, {}, 100))).toBe(false);
    expect(moved.repeat(ev(SimEventKind.hitConfirmed, {}, 101))).toBe(false);
  });
});

describe('a result a rollback gives to the other side', () => {
  it.each(['roundEnded', 'matchEnded'] as const)('sounds %s again for the other winner, not for the same one', (name) => {
    const moved = new MovedStingers();
    const end = (winner: number, tick: number) => ev(SimEventKind[name], { winner }, tick);
    expect(moved.repeat(end(0, 500))).toBe(false);
    expect(moved.repeat(end(1, 500))).toBe(false);
    expect(moved.repeat(end(1, 503))).toBe(true);
    expect(moved.repeat(end(0, 503))).toBe(false);
  });
});
