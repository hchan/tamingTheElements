// @vitest-environment happy-dom
// A drill forces the Dummy (and turns the ghost off) only while it runs: what the player had chosen comes back.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountTraining, unmountTraining } from './training';
import { closeTraining, openTraining } from './training-page-testkit';

vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: () => undefined }));
vi.mock('../fx/hitbox-overlay', () => ({ mountHitboxOverlay: () => undefined }));
vi.mock('./replay-ghost', () => ({ ghostAgent: () => ({ id: 'ghost', observe: () => 0, save: () => null, load: () => undefined }) }));

afterEach(() => {
  closeTraining();
  unmountTraining();
  document.body.replaceChildren();
});

const row = (id: string): HTMLElement => {
  const e = document.querySelector<HTMLElement>(`[data-row="${id}"]`);
  if (!e) throw new Error(`no row ${id}`);
  return e;
};
const text = (id: string): string => row(id).textContent;
/** Clicks "Next drill" until the status line starts with `want`. */
const drillTo = (want: string): void => {
  for (let k = 0; k < 8 && !text('drillStatus').startsWith(want); k++) row('drillCycle').click();
  expect(text('drillStatus').startsWith(want), text('drillStatus')).toBe(true);
};

describe('Training: what a drill forced goes back', () => {
  it('cycling the drills back to off restores the Dummy chosen before', () => {
    mountTraining(document.body);
    row('dummyMode').click();
    const chosen = text('dummyMode');
    drillTo('Punish the counter');
    expect(text('dummyMode')).toBe('Dummy: Counter');
    drillTo('Drill: off');
    expect(text('dummyMode')).toBe(chosen);
  });

  it('leaving Training during a drill comes back with the Dummy chosen before', () => {
    mountTraining(document.body);
    row('dummyMode').click();
    const chosen = text('dummyMode');
    drillTo('Punish the counter');
    row('infiniteMeter').click();
    unmountTraining();
    mountTraining(document.body);
    expect(text('dummyMode')).toBe(chosen);
    expect(text('infiniteMeter')).toBe('Infinite meter: On');
    expect(text('drillStatus')).toBe('Drill: off');
  });

  it('a Dummy picked by hand during a drill stays, also after leaving', () => {
    mountTraining(document.body);
    drillTo('Break the guard');
    row('dummyMode').click();
    const picked = text('dummyMode');
    expect(text('drillStatus')).toBe('Drill: off');
    expect(picked).not.toBe('Dummy: Stand');
    unmountTraining();
    mountTraining(document.body);
    expect(text('dummyMode')).toBe(picked);
  });

  it('the ghost a drill turned off comes back when the drills go off', async () => {
    const t = await openTraining([{ id: 1, savedAt: 0, replay: { inputs: [[], []] } }]);
    await vi.waitFor(() => { expect(t.row('ghost')?.hasAttribute('disabled')).toBe(false); });
    t.click('ghost');
    const ghost = t.text('ghost');
    t.choose('drillCycle', 'drillStatus', 'Punish the counter');
    expect(t.text('ghost')).toBe('Ghost: Off');
    t.choose('drillCycle', 'drillStatus', 'Drill: off');
    expect(t.text('ghost')).toBe(ghost);
    expect(t.text('dummyMode')).toBe('Dummy: Stand (the ghost replaces it)');
  });

  it('a ghost turned on by hand ends the drill and leaves the earlier Dummy under it', async () => {
    const t = await openTraining([{ id: 1, savedAt: 0, replay: { inputs: [[], []] } }]);
    await vi.waitFor(() => { expect(t.row('ghost')?.hasAttribute('disabled')).toBe(false); });
    t.choose('drillCycle', 'drillStatus', 'Break the guard');
    t.click('ghost');
    expect(t.text('drillStatus')).toBe('Drill: off');
    expect(t.text('dummyMode')).toBe('Dummy: Stand (the ghost replaces it)');
  });
});
