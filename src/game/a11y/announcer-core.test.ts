import { SimEventKind } from '@core/index';
import { describe, expect, it } from 'vitest';
import { ev } from './a11y-event-kit';
import { Announcer, announcementsFor, type Announcement, type AnnouncerOptions } from './announcer';

const line = (key: string, extra: Partial<Announcement> = {}): Announcement => ({ key, text: key, important: false, ...extra });

function rig(opts: AnnouncerOptions = {}) {
  let t = 0;
  const spoken: [string, boolean][] = [];
  const a = new Announcer((text, assertive) => void spoken.push([text, assertive]), () => t, opts);
  return { a, spoken, at: (ms: number) => void (t = ms) };
}

describe('Announcer', () => {
  it('speaks the first line at once, polite', () => {
    const { a, spoken } = rig();
    a.say(line('x'));
    expect(spoken).toEqual([['x', false]]);
  });

  it('folds waiting lines into an important line and empties the queue', () => {
    const { a, spoken, at } = rig();
    a.say(line('a'));
    at(100);
    a.say(line('b'));
    a.say(line('c'));
    expect(a.pending).toBe(2);
    a.say(line('end', { important: true }));
    expect(spoken[1]).toEqual(['b c end', true]);
    expect(a.pending).toBe(0);
  });

  it('honours custom gap, repeat window and queue cap', () => {
    const { a, spoken, at } = rig({ minGapMs: 10, repeatMs: 50, maxQueue: 1 });
    a.say(line('a'));
    at(10);
    a.say(line('b'));
    expect(spoken.map((s) => s[0])).toEqual(['a', 'b']);
    at(12); // inside the 10 ms gap since 'b', so c and d wait and the cap of 1 keeps only d
    a.say(line('c'));
    a.say(line('d'));
    expect(a.queued).toEqual(['d']);
    at(30);
    a.say(line('a'));
    expect(a.queued).toEqual(['d']); // 'a' repeated inside 50 ms is dropped
  });

  it('repeats a key once a custom repeat window has passed', () => {
    const { a, spoken, at } = rig({ minGapMs: 10, repeatMs: 50 });
    a.say(line('a'));
    at(49);
    a.say(line('a'));
    expect(spoken).toHaveLength(1);
    at(50);
    a.say(line('a'));
    expect(spoken).toHaveLength(2);
  });

  it('flush does nothing when empty or inside the gap, then releases the oldest line', () => {
    const { a, spoken, at } = rig();
    a.flush();
    a.say(line('a'));
    at(10);
    a.say(line('b'));
    a.flush();
    expect(spoken).toHaveLength(1);
    at(1600);
    a.flush();
    expect(spoken.map((s) => s[0])).toEqual(['a', 'b']);
  });

  it('a transient line skips the gap but not the repeat window', () => {
    const { a, spoken, at } = rig();
    a.say(line('a'));
    at(5);
    a.say(line('t', { transient: true }));
    expect(spoken.map((s) => s[0])).toEqual(['a', 't']);
    at(10);
    a.say(line('t', { transient: true }));
    expect(spoken).toHaveLength(2);
    expect(a.pending).toBe(0);
  });
});

describe('announcementsFor', () => {
  it('says "steps in" after a death and "Tagged in" otherwise', () => {
    expect(announcementsFor([ev(SimEventKind.swapped, { to: 1, team: 0 })], () => 0, () => 'Pax')[0]?.text).toBe('Tagged in Pax.');
    const out = announcementsFor([ev(SimEventKind.died, { team: 0 }), ev(SimEventKind.swapped, { to: 1, team: 0 })], () => 0, () => 'Pax');
    expect(out.map((o) => o.text)).toEqual(['Your elemental was defeated.', 'Pax steps in.']);
  });

  it('skips swapped when a tagIn for the same entity exists, and when the name is unknown', () => {
    const names = (): string => 'Pax';
    expect(announcementsFor([ev(SimEventKind.swapped, { to: 1 }), ev(SimEventKind.tagIn, { to: 1 })], () => 0, names)).toEqual([]);
    expect(announcementsFor([ev(SimEventKind.swapped, { to: 1 })])).toEqual([]);
  });

  it('suppresses the died line when the tag view announces the same death', () => {
    expect(announcementsFor([ev(SimEventKind.died, { team: 0 }), ev(SimEventKind.tagIn, { from: 0, to: 1 })])).toEqual([]);
  });

  it('makes the match result important and distinguishes win, loss and draw', () => {
    const text = (winner: number): string => announcementsFor([ev(SimEventKind.matchEnded, { winner })])[0]?.text ?? '';
    expect(text(0)).toBe('Victory. You won the match.');
    expect(text(1)).toBe('Defeat. You lost the match.');
    expect(text(-1)).toBe('The match ended in a draw.');
    expect(announcementsFor([ev(SimEventKind.matchEnded, { winner: 0 })])[0]?.important).toBe(true);
  });

  it('words cleanse by side and amount', () => {
    const t = (team: number, cleared: number): string => announcementsFor([ev(SimEventKind.cleanse, { team, cleared })])[0]?.text ?? '';
    expect(t(0, 2)).toBe('You cleansed 2 debuffs.');
    expect(t(0, 0)).toBe('You cleansed, nothing was on you.');
    expect(t(1, 1)).toBe('Enemy cleansed 1 debuff.');
    expect(t(1, 0)).toBe('Enemy cleansed, nothing was on them.');
  });

  it('says water elemental clears by count and other elements by effect', () => {
    const t = (element: number, cleared = 0): string => announcementsFor([ev(SimEventKind.elementalCast, { element, cleared, team: 0 })])[0]?.text ?? '';
    expect(t(1)).toBe('Your Ember: attack up.');
    expect(t(4)).toBe('Your Gale: speed up.');
    expect(t(2, 2)).toBe('Your Tidecall: 2 debuffs cleared.');
    expect(t(2, 0)).toBe('Your Tidecall: nothing to clear.');
  });
});
