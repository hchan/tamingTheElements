import { describe, expect, it } from 'vitest';
import { AMBIENT_STATES, BLEND_FULL, type AmbientSample, type AmbientState } from '../fx/ambient-weather';
import { AMBIENT_LINES, AMBIENT_WORDS, LIGHT_LINES, ambientAnnouncer, ambientBadge, ambientHud, lightAnnouncer, lightBadge } from './ambient-badge';

const settled = (state: AmbientState): AmbientSample => ({ state, prev: state, blend: BLEND_FULL });
const NON_CLEAR = Object.values(AMBIENT_STATES).flat();

describe('ambientBadge', () => {
  it('shows for every non-clear state and hides on clear', () => {
    expect(NON_CLEAR.length).toBe(9);
    for (const st of NON_CLEAR) expect(ambientBadge(settled(st), false, false)?.label, st).toBe(`SKY ${AMBIENT_WORDS[st as keyof typeof AMBIENT_WORDS]}`);
    expect(ambientBadge(settled('clear'), false, false)).toBeUndefined();
  });
  it('the cast badge wins while a cast is active', () => {
    expect(ambientBadge(settled('rain'), true, false)).toBeUndefined();
  });
  it('is distinct from the cast badge wording and has no seconds', () => {
    expect(ambientBadge(settled('rain'), false, false)?.label).toBe('SKY RAIN');
    expect(ambientBadge(settled('rain'), false, false)?.label).not.toMatch(/\d/);
  });
  it('names the old state before the crossfade midpoint and the new one after', () => {
    expect(ambientBadge({ state: 'storm', prev: 'clear', blend: 100 }, false, false)).toBeUndefined();
    expect(ambientBadge({ state: 'storm', prev: 'clear', blend: 600 }, false, false)?.state).toBe('storm');
    expect(ambientBadge({ state: 'clear', prev: 'storm', blend: 100 }, false, false)?.state).toBe('storm');
  });
  it('a change to or from rain or wind, which act on the fight, is named at once', () => {
    for (const st of ['rain', 'wind'] as const) {
      expect(ambientBadge({ state: st, prev: 'clear', blend: 0 }, false, false), st).toEqual({ state: st, label: `SKY ${AMBIENT_WORDS[st]}`, alpha: 0.5 });
      expect(ambientBadge({ state: 'clear', prev: st, blend: 0 }, false, false), st).toBeUndefined();
      expect(ambientBadge({ state: 'fog', prev: st, blend: 0 }, false, false)?.state, st).toBe('fog');
    }
  });
  it('reduced motion keeps the badge static (full alpha mid-fade)', () => {
    const mid: AmbientSample = { state: 'fog', prev: 'clear', blend: 500 };
    expect(ambientBadge(mid, false, true)?.alpha).toBe(1);
    expect(ambientBadge(mid, false, false)?.alpha).toBeLessThan(1);
  });
});

describe('ambientAnnouncer', () => {
  it('speaks on change only, never for an opening clear', () => {
    const say = ambientAnnouncer();
    expect(say('clear')).toBeUndefined();
    expect(say('rain')?.text).toBe(AMBIENT_LINES.rain);
    expect(say('rain')).toBeUndefined();
    expect(say('clear')?.text).toBe('The sky clears.');
  });
  it('every state has a line and no line or word uses a banned player word', () => {
    for (const st of ['clear', ...NON_CLEAR] as AmbientState[]) expect(AMBIENT_LINES[st], st).toMatch(/^[A-Z][^.]*\.$/);
    expect(`${Object.values(AMBIENT_LINES).join(' ')} ${Object.values(AMBIENT_WORDS).join(' ')}`).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
});

describe('ambientHud', () => {
  it('draws the badge and speaks once per change; nothing without a sample', () => {
    const step = ambientHud();
    expect(step(undefined, false, false)).toEqual({ badge: undefined, line: undefined });
    const a = step(settled('rain'), false, false);
    expect(a.badge?.label).toBe('SKY RAIN');
    expect(a.line?.text).toBe(AMBIENT_LINES.rain);
    expect(step(settled('rain'), false, false).line).toBeUndefined();
  });
  it('a cast hides the badge and holds the line until it ends', () => {
    const step = ambientHud();
    expect(step(settled('storm'), true, false)).toEqual({ badge: undefined, line: undefined });
    expect(step(settled('storm'), false, false).line?.text).toBe(AMBIENT_LINES.storm);
  });
});

describe('light badge and announcer', () => {
  it('names DAY and NIGHT, flipping at the crossfade midpoint, hidden under a cast', () => {
    expect(lightBadge({ phase: 'day', blend: 1000 }, false, false)?.label).toBe('DAY');
    expect(lightBadge({ phase: 'night', blend: 100 }, false, false)?.label).toBe('DAY');
    expect(lightBadge({ phase: 'night', blend: 600 }, false, false)?.label).toBe('NIGHT');
    expect(lightBadge({ phase: 'night', blend: 100 }, false, true)?.label).toBe('NIGHT');
    expect(lightBadge({ phase: 'night', blend: 1000 }, true, false)).toBeUndefined();
  });
  it('speaks each flip once and nothing for the opening day', () => {
    const say = lightAnnouncer();
    expect(say('day')).toBeUndefined();
    expect(say('night')?.text).toBe(LIGHT_LINES.night);
    expect(say('night')).toBeUndefined();
    expect(say('day')?.text).toBe(LIGHT_LINES.day);
  });
});
