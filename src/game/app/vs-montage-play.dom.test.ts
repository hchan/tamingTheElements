// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { matchEndMontagePlan, vsMontagePlan, type MontageHero } from './vs-montage';
import { playMontage, type Schedule } from './vs-montage-play';

/** Fake clock: tasks run in time order when advanced; cancel removes a task. */
function fakeClock() {
  let now = 0;
  const tasks: Array<{ at: number; fn: () => void; live: boolean }> = [];
  const schedule: Schedule = (fn, ms) => {
    const t = { at: now + ms, fn, live: true };
    tasks.push(t);
    return () => { t.live = false; };
  };
  const advance = (to: number) => {
    now = to;
    for (const t of tasks.filter((x) => x.live && x.at <= to).sort((a, b) => a.at - b.at)) { t.live = false; t.fn(); }
  };
  return { schedule, advance, pending: () => tasks.filter((t) => t.live).length };
}
const hero = (id: string, element: string): MontageHero => ({ id, element });
const plan = () => vsMontagePlan([hero('a', 'fire')], [hero('x', 'air')], 'earth', false);

describe('playMontage', () => {
  it('applies each step at its start time', () => {
    const node = document.createElement('div');
    const c = fakeClock();
    playMontage(node, plan(), { schedule: c.schedule });
    c.advance(0);
    expect(node.dataset.montageStep).toBe('backdrop');
    expect(node.dataset.montageSlot).toBe('team');
    expect(node.dataset.montageElement).toBe('earth');
    c.advance(599);
    expect(node.dataset.montageStep).toBe('backdrop');
    c.advance(600);
    expect(node.dataset).toMatchObject({ montageStep: 'reveal', montageSide: 'left', montageHero: 'a', montageElement: 'fire' });
    expect(node.classList.contains('montage-step-reveal')).toBe(true);
    expect(node.classList.contains('montage-step-backdrop')).toBe(false);
    c.advance(1050);
    expect(node.dataset).toMatchObject({ montageSide: 'right', montageHero: 'x', montageElement: 'air' });
    c.advance(1500);
    expect(node.dataset.montageStep).toBe('intro');
    expect(node.dataset.montageHero).toBeUndefined();
    expect(node.dataset.montageSlot).toBeUndefined();
  });
  it('cancel stops pending steps and is idempotent', () => {
    const node = document.createElement('div');
    const c = fakeClock();
    const cancel = playMontage(node, plan(), { schedule: c.schedule });
    c.advance(600);
    cancel();
    cancel();
    expect(c.pending()).toBe(0);
    c.advance(5000);
    expect(node.dataset.montageStep).toBe('reveal');
    expect(node.dataset.montageSide).toBe('left');
  });
  it('plays the untimed reduced-motion still at once', () => {
    const node = document.createElement('div');
    const c = fakeClock();
    playMontage(node, vsMontagePlan([hero('a', 'fire')], [hero('x', 'air')], 'fire', true), { schedule: c.schedule });
    c.advance(0);
    expect(node.dataset.montageStep).toBe('intro');
    expect(c.pending()).toBe(0);
  });
  it('plays a match-end plan and an empty plan', () => {
    const node = document.createElement('div');
    const c = fakeClock();
    playMontage(node, matchEndMontagePlan('win', hero('a', 'water')), { schedule: c.schedule });
    c.advance(0);
    expect(node.dataset).toMatchObject({ montageStep: 'backdrop', montageSlot: 'win', montageElement: 'water' });
    c.advance(600);
    expect(node.dataset.montageStep).toBe('intro');
    const other = document.createElement('div');
    playMontage(other, [], { schedule: c.schedule })();
    expect(other.dataset.montageStep).toBeUndefined();
  });
});
