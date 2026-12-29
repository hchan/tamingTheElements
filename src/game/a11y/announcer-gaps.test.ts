import { METER_BARS, SimEventKind, StatusId, TrapReason } from '@core/index';
import { describe, expect, it } from 'vitest';
import { ev } from './a11y-event-kit';
import { announcementsFor, tagNotReady } from './announcer';

describe('matchEnded round score suffix', () => {
  const text = (extra: Record<string, number>): string | undefined => announcementsFor([ev(SimEventKind.matchEnded, extra)])[0]?.text;
  it('adds "Rounds X to Y." when the round score is carried', () => {
    expect(text({ winner: 0, won0: 2, won1: 1 })).toBe('Victory. You won the match. Rounds 2 to 1.');
    expect(text({ winner: 1, won0: 0, won1: 2 })).toBe('Defeat. You lost the match. Rounds 0 to 2.');
    expect(text({ winner: -1, won0: 1, won1: 1 })).toBe('The match ended in a draw. Rounds 1 to 1.');
  });
  it('reads a missing won1 as 0 and adds no suffix without won0', () => {
    expect(text({ winner: 0, won0: 2 })).toBe('Victory. You won the match. Rounds 2 to 0.');
    expect(text({ winner: 0 })).toBe('Victory. You won the match.');
  });
});

describe('tagNotReady rounding', () => {
  it('rounds up per second: 1..50 ticks is 1 second, 51 is 2 seconds', () => {
    expect(tagNotReady(50)?.text).toBe('Tag ready in 1 second.');
    expect(tagNotReady(51)?.text).toBe('Tag ready in 2 seconds.');
    expect(tagNotReady(-5)).toBeUndefined();
  });
});

describe('elementalCast with an empty or invalid element', () => {
  it('stays silent for element 0 and a negative element', () => {
    expect(announcementsFor([ev(SimEventKind.elementalCast, { team: 0, element: 0 })])).toEqual([]);
    expect(announcementsFor([ev(SimEventKind.elementalCast, { team: 0, element: -1 })])).toEqual([]);
  });
});

describe('trap broken line', () => {
  const ended = (team: number, reason: number) => announcementsFor([ev(SimEventKind.trapTriggered, { team, trap: 4, reason })]);
  it('announces a broken trap from either side, low importance, with its own key', () => {
    expect(ended(0, TrapReason.broken)).toEqual([{ key: 'trapMine4Broken', text: 'Your Gust broken.', important: false, low: true }]);
    expect(ended(1, TrapReason.broken)).toEqual([{ key: 'trapFoe4Broken', text: 'Enemy Gust broken.', important: false, low: true }]);
  });
  it('leaves doused, timeout and overlap unchanged', () => {
    expect(ended(0, TrapReason.doused)[0]?.text).toBe('Your Gust doused.');
    expect(ended(0, TrapReason.timeout)[0]?.text).toBe('Your Gust expired.');
    expect(ended(1, TrapReason.timeout)).toEqual([]);
    expect(ended(0, TrapReason.overlap)[0]?.text).toBe('Your Gust triggered.');
    expect(ended(1, TrapReason.overlap)[0]?.text).toBe('Enemy Gust triggered.');
  });
});

describe('burning pulse line', () => {
  const teamOf = (id: number): number => (id === 0 ? 0 : 1);
  const pulse = (id: number, status: number, heal: number) => announcementsFor([ev(SimEventKind.otPulse, { id, status, amount: 1, source: 1, heal })], teamOf);
  it('says "You are burning." for a burning damage pulse on your own fighter, low importance, own key', () => {
    expect(pulse(0, StatusId.burning, 0)).toEqual([{ key: 'burningMine', text: 'You are burning.', important: false, low: true }]);
  });
  it('is silent for the foe, for heal pulses and for other over-time kinds', () => {
    expect(pulse(1, StatusId.burning, 0)).toEqual([]);
    expect(pulse(0, StatusId.mending, 1)).toEqual([]);
    expect(pulse(0, StatusId.burning, 1)).toEqual([]);
    expect(pulse(0, StatusId.venom, 0)).toEqual([]);
  });
});

describe('super start and ready lines', () => {
  const teamOf = (id: number): number => (id < 2 ? 0 : 1);
  it('announces your super and the enemy super by title-cased name', () => {
    expect(announcementsFor([ev(SimEventKind.superStarted, { caster: 0, superId: 0 })], teamOf).map((a) => [a.key, a.text])).toEqual([['superMine', 'Your super: Elemental Burst.']]);
    const foe = announcementsFor([ev(SimEventKind.superStarted, { caster: 2, superId: 17 })], teamOf);
    expect(foe.map((a) => [a.key, a.text])).toEqual([['superFoe', 'Enemy super: Forge Stampede.']]);
    expect(announcementsFor([ev(SimEventKind.superStarted, { caster: 0, superId: 21 })], teamOf)[0]?.text).toBe("Your super: Wyrm's Coil.");
  });
  it('says "Super ready." when the first bar fills (one bar pays for a Super), and not again while a bar is held', () => {
    const held = [0, 0];
    const at = (bars: number, team = 0): string[] =>
      announcementsFor([ev(SimEventKind.meterLevel, { team, bars })], teamOf, undefined, undefined, false, 0, false, held).map((a) => `${a.key}:${a.text}:${String(a.important)}`);
    expect(at(1, 1)).toEqual([]); // the foe's meter stays silent
    expect(at(1)).toEqual(['superReady:Super ready.:false']);
    // Up to full, then spent bar by bar (a counter-tag spends without a Super line): a bar was held all along.
    expect([at(2), at(METER_BARS), at(2), at(1)]).toEqual([[], [], [], []]);
    expect(at(0)).toEqual([]);
    expect(at(1)).toEqual(['superReady:Super ready.:false']);
  });
  it('keeps hits and combos silent', () => {
    expect(announcementsFor([ev(SimEventKind.hitConfirmed, { team: 0 }), ev(SimEventKind.comboEnded, { team: 0 })])).toEqual([]);
  });
});

describe('the late super that hits every enemy', () => {
  const teamOf = (id: number): number => (id === 0 ? 0 : 1);
  const lines = (caster: number, hits: number, side: 0 | 1 = 0, localTwo = false) =>
    announcementsFor([ev(SimEventKind.apocalypse, { caster, hits })], teamOf, undefined, undefined, false, side, localTwo);
  it('is spoken for both sides, with its own key so a super line just before it cannot silence it', () => {
    expect(lines(0, 3)).toEqual([{ key: 'allHitMine', text: 'Your super hits all enemies.', important: false }]);
    expect(lines(1, 1)).toEqual([{ key: 'allHitFoe', text: 'Enemy super hits your whole team.', important: false }]);
  });
  it('is told from the guest side and names the players with two at one screen', () => {
    expect(lines(1, 2, 1)[0]?.text).toBe('Your super hits all enemies.');
    expect(lines(0, 2, 0, true)[0]?.text).toBe("Player 1's super hits all of Player 2's team.");
    expect(lines(1, 2, 0, true)[0]?.text).toBe("Player 2's super hits all of Player 1's team.");
  });
  it('says so when nobody took damage', () => {
    expect(lines(0, 0)[0]?.text).toBe('Your super did no damage.');
  });
});
