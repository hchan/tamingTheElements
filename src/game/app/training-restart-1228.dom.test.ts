// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeTraining, INTRO_TICKS, openTraining } from './training-page-testkit';

/** What a fresh start in Training must forget: the clip being replaced, and the last fight's counter. */
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: () => undefined }));
vi.mock('../fx/hitbox-overlay', () => ({ mountHitboxOverlay: () => undefined }));
// The drill's fight is scripted and about combos, not the hour: day phase damage is off (as in training-truth).
vi.mock('../../core/sim/systems/arcade/luminance', (orig) => orig<Record<string, unknown>>().then((m) => ({ ...m, LUMINANCE_SIM_ON: false })));

afterEach(closeTraining);

describe('Training: a fresh start', () => {
  it('"Record dummy" again stops the old clip: the dummy stands while the new one is recorded', async () => {
    const t = await openTraining();
    const dummy = (): { getMode(): string } => t.fight().launch.enemy as unknown as { getMode(): string };
    t.choose('dummyMode', 'dummyMode', 'Dummy: Playback');
    t.click('clipRecord');
    t.run(30);
    t.click('clipStop');
    expect(dummy().getMode()).toBe('playback');
    t.click('clipRecord');
    expect(t.text('dummyMode')).toBe('Dummy: Playback (no clip yet: record one)');
    expect(dummy().getMode()).toBe('stand');
    t.run(30);
    t.click('clipStop');
    expect(dummy().getMode()).toBe('playback');
  });

  it.each(['Reset position', 'Restart'])('"Punish the counter" does not count a counter from before %s', async (how) => {
    const t = await openTraining();
    t.choose('drillCycle', 'drillStatus', 'Punish the counter');
    t.run(INTRO_TICKS);
    const endOfCombo = (): void => {
      let began = false;
      t.fightFor(600, () => {
        const hits = t.fight().view.arcade()?.comboHits[0] ?? 0;
        began ||= hits > 0;
        return began && hits === 0;
      });
      expect(began).toBe(true);
    };
    endOfCombo();
    t.fightFor(600, () => t.row('frameDataFoe') !== null); // the dummy hits back: the next combo would be a punish
    expect(t.row('frameDataFoe')).not.toBeNull();
    if (how === 'Restart') t.fight().launch.onRestart?.();
    else t.click('reset');
    t.run(INTRO_TICKS);
    endOfCombo(); // the dummy of this fight has not attacked
    expect(t.text('drillStatus')).toContain('best 0 hits of 3');
  });
});
