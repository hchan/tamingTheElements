// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Cmd } from '../../core';
import { closeTraining, INTRO_TICKS, openTraining } from './training-page-testkit';

/** Looking at the fight another way (a panel toggle) must not change what the dummy does. */
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: () => undefined }));
vi.mock('../fx/hitbox-overlay', () => ({ mountHitboxOverlay: () => undefined }));

afterEach(closeTraining);

describe('Training: the "Guard after hit" dummy', () => {
  it.each(['showHitboxes', 'showInputs', 'infiniteMeter'])('keeps guarding when %s is toggled', async (toggle) => {
    const t = await openTraining();
    t.choose('dummyMode', 'dummyMode', 'Dummy: Guard after hit');
    const sent = vi.spyOn(t.fight().launch.enemy as unknown as { observe(...a: unknown[]): number }, 'observe');
    const last = (): unknown => sent.mock.results.at(-1)?.value;
    t.run(INTRO_TICKS);
    t.fightFor(600, () => last() === Cmd.guard);
    t.run(100);
    expect(last()).toBe(Cmd.guard);
    t.click(toggle);
    t.run(5);
    expect(last()).toBe(Cmd.guard);
  });
});
