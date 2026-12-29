import { describe, expect, it, vi } from 'vitest';
import { wireMatchEndMontage, wireVsMontage } from './vs-montage-wire';
import type { Schedule } from './vs-montage-play';
import type { CharacterId } from '@core/index';

const SIN = 'sindarosa' as CharacterId;
const PAX = 'pax' as CharacterId;

function fakeScheduler(): { schedule: Schedule; pending: Array<{ fn: () => void; ms: number }>; run: () => void } {
  const pending: Array<{ fn: () => void; ms: number }> = [];
  const schedule: Schedule = (fn, ms) => {
    const item = { fn, ms };
    pending.push(item);
    return () => { const i = pending.indexOf(item); if (i >= 0) pending.splice(i, 1); };
  };
  return { schedule, pending, run: () => { for (const p of [...pending].sort((a, b) => a.ms - b.ms)) { pending.splice(pending.indexOf(p), 1); p.fn(); } } };
}

describe('wireVsMontage', () => {
  it('plays on the real clock with no flag and no injected deps', () => {
    vi.useFakeTimers();
    const versus = document.createElement('h1');
    const end = document.createElement('h1');
    wireVsMontage(versus, SIN, PAX, { stage: 'fire' });
    wireMatchEndMontage(end, 'win', SIN);
    vi.runAllTimers();
    vi.useRealTimers();
    expect(versus.dataset.montageStep).toBe('intro');
    expect(end.dataset.montageStep).toBe('intro');
  });

  it('plays steps in order', () => {
    const s = fakeScheduler();
    const node = document.createElement('h1');
    wireVsMontage(node, SIN, PAX, { stage: 'fire', montage: s, reducedMotion: () => false });
    expect(s.pending.length).toBeGreaterThanOrEqual(3);
    const times = s.pending.map((p) => p.ms);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    const seen: string[] = [];
    for (const p of [...s.pending]) { p.fn(); seen.push(node.dataset.montageStep ?? ''); }
    expect(seen[0]).toBe('backdrop');
    expect(seen.at(-1)).toBe('intro');
  });

  it('cancel stops pending steps', () => {
    const s = fakeScheduler();
    const node = document.createElement('h1');
    const off = wireVsMontage(node, SIN, PAX, { stage: 'fire', montage: s, reducedMotion: () => false });
    off();
    expect(s.pending).toHaveLength(0);
    s.run();
    expect(node.dataset.montageStep).toBeUndefined();
  });

  it('reduced motion plays the static plan', () => {
    const s = fakeScheduler();
    const node = document.createElement('h1');
    wireVsMontage(node, SIN, PAX, { stage: 'fire', montage: s, reducedMotion: () => true });
    expect(s.pending).toHaveLength(1);
    s.run();
    expect(node.dataset.montageStep).toBe('intro');
  });
});

describe('wireVsMontage card', () => {
  it('names both leads with their art after the heading, reduced motion too, and cancel removes it', () => {
    const host = document.createElement('div');
    const node = document.createElement('h1');
    host.append(node);
    const off = wireVsMontage(node, SIN, PAX, { stage: '', montage: fakeScheduler(), reducedMotion: () => true });
    expect([...host.querySelectorAll('.montageName')].map((n) => n.textContent)).toEqual(['Sindarosa', 'Pax']);
    expect([...host.querySelectorAll('.montageElement')].map((n) => n.textContent)).toEqual(['fire', 'earth']);
    expect([...host.querySelectorAll<HTMLImageElement>('.montageArt')].map((i) => i.getAttribute('src'))).toEqual([
      '/assets/img/map/sindarosaLarge.png',
      '/assets/img/map/paxLarge.png',
    ]);
    off();
    expect(host.querySelector('.montageVs')).toBeNull();
  });
});

describe('wireVsMontage card in a mirror fight', () => {
  const plates = (local?: boolean, foe: CharacterId = SIN): string[] => {
    const host = document.createElement('div');
    const node = document.createElement('h1');
    host.append(node);
    wireVsMontage(node, SIN, foe, { stage: '', montage: fakeScheduler(), reducedMotion: () => true, ...(local === undefined ? {} : { local }) });
    return [...host.querySelectorAll('.montageFighter')].map((f) => f.querySelector('.montageWho')?.textContent ?? '');
  };

  it('says who plays each side when both names are the same', () => {
    expect(plates()).toEqual(['You', 'Computer']);
    expect(plates(true)).toEqual(['Player 1', 'Player 2']);
  });

  it('adds nothing when the two names already tell the sides apart', () => {
    expect(plates(false, PAX)).toEqual(['', '']);
  });
});

describe('wireMatchEndMontage', () => {
  it('plays backdrop then intro in order', () => {
    const s = fakeScheduler();
    const node = document.createElement('h1');
    wireMatchEndMontage(node, 'win', SIN, { montage: s, reducedMotion: () => false });
    const times = s.pending.map((p) => p.ms);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    const seen: string[] = [];
    for (const p of [...s.pending]) { p.fn(); seen.push(node.dataset.montageStep ?? ''); }
    expect(seen).toEqual(['backdrop', 'intro']);
  });

  it('cancel stops pending steps', () => {
    const s = fakeScheduler();
    const node = document.createElement('h1');
    const off = wireMatchEndMontage(node, 'lose', PAX, { montage: s, reducedMotion: () => false });
    off();
    expect(s.pending).toHaveLength(0);
    s.run();
    expect(node.dataset.montageStep).toBeUndefined();
  });

  it('reduced motion plays the static plan', () => {
    const s = fakeScheduler();
    const node = document.createElement('h1');
    wireMatchEndMontage(node, 'win', SIN, { montage: s, reducedMotion: () => true });
    expect(s.pending).toHaveLength(1);
    s.run();
    expect(node.dataset.montageStep).toBe('intro');
  });

  it('draw has no backdrop', () => {
    const s = fakeScheduler();
    const node = document.createElement('h1');
    wireMatchEndMontage(node, 'draw', undefined, { montage: s, reducedMotion: () => false });
    const seen: string[] = [];
    for (const p of [...s.pending]) { p.fn(); seen.push(node.dataset.montageStep ?? ''); }
    expect(seen).toEqual(['intro']);
  });
});
