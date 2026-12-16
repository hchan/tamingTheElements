import { describe, expect, it } from 'vitest';
import { Announcer, LowHealthWatch, type Announcement } from './announcer';

const line = (key: string, extra: Partial<Announcement> = {}): Announcement => ({ key, text: key, important: false, ...extra });

function rig(opts?: ConstructorParameters<typeof Announcer>[2]): { a: Announcer; said: string[]; at: (ms: number) => void } {
  let t = 0;
  const said: string[] = [];
  const a = new Announcer((text) => void said.push(text), () => t, opts);
  return { a, said, at: (ms) => { t = ms; } };
}

describe('Announcer default limits', () => {
  it('keeps a 1500 ms gap between spoken lines (1499 waits, 1500 speaks)', () => {
    const { a, said, at } = rig();
    a.say(line('a'));
    at(1499);
    a.say(line('b'));
    expect(said).toEqual(['a']);
    a.flush();
    expect(said).toEqual(['a']);
    at(1500);
    a.flush();
    expect(said).toEqual(['a', 'b']);
  });
  it('speaks a fresh line at exactly the gap when nothing waits', () => {
    const { a, said, at } = rig();
    a.say(line('a'));
    at(1500);
    a.say(line('b'));
    expect(said).toEqual(['a', 'b']);
  });
  it('does not repeat a key inside 6000 ms but does at exactly 6000 ms', () => {
    const { a, said, at } = rig();
    a.say(line('a'));
    at(5999);
    a.say(line('a'));
    expect(said).toEqual(['a']);
    expect(a.pending).toBe(0);
    at(6000);
    a.say(line('a'));
    expect(said).toEqual(['a', 'a']);
  });
  it('repeats a transient line at exactly 6000 ms, not before', () => {
    const { a, said, at } = rig();
    a.say(line('t', { transient: true }));
    at(5999);
    a.say(line('t', { transient: true }));
    expect(said).toEqual(['t']);
    at(6000);
    a.say(line('t', { transient: true }));
    expect(said).toEqual(['t', 't']);
  });
});

describe('LowHealthWatch thresholds', () => {
  it('fires at the default 0.25 line and not just above it', () => {
    expect(new LowHealthWatch().update(0.26)).toBe(false);
    expect(new LowHealthWatch().update(0.25)).toBe(true);
  });
  it('re-arms only above 0.4: exactly 0.4 and 0.35 stay disarmed, 0.41 re-arms', () => {
    const w = new LowHealthWatch();
    expect(w.update(0.2)).toBe(true);
    w.update(0.4);
    expect(w.update(0.2)).toBe(false);
    w.update(0.35);
    expect(w.update(0.2)).toBe(false);
    w.update(0.41);
    expect(w.update(0.2)).toBe(true);
  });
});
