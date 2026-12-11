import { describe, expect, it } from 'vitest';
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
  it('flag off schedules no steps', () => {
    const s = fakeScheduler();
    const node = document.createElement('h1');
    const off = wireVsMontage(node, SIN, PAX, { flags: { vsMontage: false }, stage: 'fire', montage: s, reducedMotion: () => false });
    expect(s.pending).toHaveLength(0);
    expect(() => { off(); }).not.toThrow();
    expect(node.dataset.montageStep).toBeUndefined();
  });

  it('flag on plays steps in order', () => {
    const s = fakeScheduler();
    const node = document.createElement('h1');
    wireVsMontage(node, SIN, PAX, { flags: { vsMontage: true }, stage: 'fire', montage: s, reducedMotion: () => false });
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
    const off = wireVsMontage(node, SIN, PAX, { flags: { vsMontage: true }, stage: 'fire', montage: s, reducedMotion: () => false });
    off();
    expect(s.pending).toHaveLength(0);
    s.run();
    expect(node.dataset.montageStep).toBeUndefined();
  });

  it('reduced motion plays the static plan', () => {
    const s = fakeScheduler();
    const node = document.createElement('h1');
    wireVsMontage(node, SIN, PAX, { flags: { vsMontage: true }, stage: 'fire', montage: s, reducedMotion: () => true });
    expect(s.pending).toHaveLength(1);
    s.run();
    expect(node.dataset.montageStep).toBe('intro');
  });
});

describe('wireMatchEndMontage', () => {
  const on = { vsMontage: true };
  it('flag off schedules no steps', () => {
    const s = fakeScheduler();
    const node = document.createElement('h1');
    const off = wireMatchEndMontage(node, 'win', SIN, { flags: { vsMontage: false }, montage: s, reducedMotion: () => false });
    expect(s.pending).toHaveLength(0);
    expect(() => { off(); }).not.toThrow();
  });

  it('flag on plays backdrop then intro in order', () => {
    const s = fakeScheduler();
    const node = document.createElement('h1');
    wireMatchEndMontage(node, 'win', SIN, { flags: on, montage: s, reducedMotion: () => false });
    const times = s.pending.map((p) => p.ms);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    const seen: string[] = [];
    for (const p of [...s.pending]) { p.fn(); seen.push(node.dataset.montageStep ?? ''); }
    expect(seen).toEqual(['backdrop', 'intro']);
  });

  it('cancel stops pending steps', () => {
    const s = fakeScheduler();
    const node = document.createElement('h1');
    const off = wireMatchEndMontage(node, 'lose', PAX, { flags: on, montage: s, reducedMotion: () => false });
    off();
    expect(s.pending).toHaveLength(0);
    s.run();
    expect(node.dataset.montageStep).toBeUndefined();
  });

  it('reduced motion plays the static plan', () => {
    const s = fakeScheduler();
    const node = document.createElement('h1');
    wireMatchEndMontage(node, 'win', SIN, { flags: on, montage: s, reducedMotion: () => true });
    expect(s.pending).toHaveLength(1);
    s.run();
    expect(node.dataset.montageStep).toBe('intro');
  });

  it('draw has no backdrop', () => {
    const s = fakeScheduler();
    const node = document.createElement('h1');
    wireMatchEndMontage(node, 'draw', undefined, { flags: on, montage: s, reducedMotion: () => false });
    const seen: string[] = [];
    for (const p of [...s.pending]) { p.fn(); seen.push(node.dataset.montageStep ?? ''); }
    expect(seen).toEqual(['intro']);
  });
});
