// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Cmd } from '../../core';
import { teamHyperRowFor } from './training';
import { closeTraining, INTRO_TICKS, openTraining } from './training-page-testkit';
import { installMenuKeys } from '@ui/keyboard';
import { createPauseDialog } from '../a11y/pause-dialog';

/** Training mode does what it says: the real page over the real sim (training-page-testkit). */
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: () => undefined }));
vi.mock('../fx/hitbox-overlay', () => ({ mountHitboxOverlay: () => undefined }));
vi.mock('./replay-ghost', () => ({ ghostAgent: () => ({ id: 'ghost', observe: () => 0, save: () => null, load: () => undefined }) }));
// The drill's fight is scripted and about combos, not the hour: day phase damage (tested in luminance-*.test.ts) is off.
vi.mock('../../core/sim/systems/arcade/luminance', (orig) => orig<Record<string, unknown>>().then((m) => ({ ...m, LUMINANCE_SIM_ON: false })));

afterEach(closeTraining);

describe('Training: the Counter dummy', () => {
  it('hits back with an attack after being hit, not with a self-buff', async () => {
    const t = await openTraining();
    t.choose('dummyMode', 'dummyMode', 'Dummy: Counter');
    t.run(INTRO_TICKS);
    const seen = new Set<string>();
    t.fightFor(900, () => { if (t.row('frameDataFoe')) seen.add(t.text('frameDataFoe').split(':')[0] ?? ''); return false; });
    expect([...seen]).toEqual(['Foe Rock Pellet']);
  });

  it('"Punish the counter" counts only combos begun after the dummy has countered', async () => {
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
    endOfCombo(); // the dummy has not attacked yet
    expect(t.text('drillStatus')).toContain('best 0 hits of 3, cleared 0x');
    endOfCombo(); // begun after its counter
    expect(t.text('drillStatus')).not.toContain('best 0 hits');
    t.fightFor(3000, () => !t.text('drillStatus').endsWith('cleared 0x'));
    expect(t.text('drillStatus')).toContain('cleared 1x');
  });
});

describe('Training: drills against the dummy that is really there', () => {
  it('changing the Dummy row ends the drill and its forced hit-stun', async () => {
    const t = await openTraining();
    t.choose('drillCycle', 'drillStatus', 'Standing 5-hit');
    expect(t.fight().launch.setup.flags.xTrainingHitStun).toBe(true);
    t.click('dummyMode');
    expect(t.text('drillStatus')).toBe('Drill: off');
    expect(t.fight().launch.setup.flags.xTrainingHitStun).not.toBe(true);
  });

  it('a ghost replaces the dummy: the row says so, turning it on ends the drill and picking a drill turns it off', async () => {
    const t = await openTraining([{ id: 1, savedAt: 0, replay: { inputs: [[], []] } }]);
    await vi.waitFor(() => { expect(t.row('ghost')?.hasAttribute('disabled')).toBe(false); });
    t.choose('drillCycle', 'drillStatus', 'Break the guard');
    t.click('ghost');
    expect(t.text('dummyMode')).toBe('Dummy: Stand (the ghost replaces it)');
    expect(t.text('drillStatus')).toBe('Drill: off');
    t.click('drillCycle');
    expect(t.text('ghost')).toBe('Ghost: Off');
    expect(t.text('drillStatus')).toContain('Standing 3-hit');
    expect(t.text('dummyMode')).toBe('Dummy: Stand');
  });
});

describe('Training: menu and panel', () => {
  it('the pause menu offers no "Give up": there is nothing to give up, Restart stays', async () => {
    const t = await openTraining();
    expect(t.fight().launch.onConcede).toBeUndefined();
    expect(t.fight().launch.onRestart).toBeTypeOf('function');
  });

  it('Escape pauses the fight instead of leaving Training', () => {
    const navigate = vi.fn();
    const onPause = vi.fn();
    // The app installs the menu keys at boot, the match mounts its pause dialog later: same order here.
    const off = installMenuKeys(document, () => 'training', navigate);
    const press = (): void => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); };
    const dialog = createPauseDialog({ onPause, onResume: () => undefined });
    press();
    expect(navigate).not.toHaveBeenCalled();
    expect(onPause).toHaveBeenCalledTimes(1);
    dialog.destroy();
    press(); // no match to pause (still loading, or no WebGL): Escape goes back as on any screen
    expect(navigate).toHaveBeenCalledWith('#help');
    off();
  });

  it('Reset clears the readouts of the match it ended', async () => {
    const t = await openTraining();
    t.choose('dummyMode', 'dummyMode', 'Dummy: Counter');
    t.run(INTRO_TICKS);
    t.fightFor(900, () => t.row('frameDataFoe') !== null && t.text('combo') !== 'Combo: none');
    expect(t.text('combo')).not.toBe('Combo: none');
    t.click('reset');
    t.run(1);
    expect(t.text('combo')).toBe('Combo: none');
    expect(t.text('frameData')).toBe('Last move: none');
    expect(t.row('frameDataFoe')).toBeNull();
  });

  it('offers no Team hyper row in a match with no teammate to call', async () => {
    const t = await openTraining();
    expect(t.row('frameDataTeamHyper')).toBeNull();
    expect(teamHyperRowFor({ partner: 'treenoc' as never }, { enabled: true, windowTicks: 50 })?.active).toBe(50);
  });

  it('names moves as players know them', async () => {
    const t = await openTraining();
    t.run(INTRO_TICKS);
    t.run(1, Cmd.primary);
    expect(t.text('frameData')).toMatch(/^Fire Blast: Startup /);
  });

  it('keeps keyboard focus while the match updates the panel and across the clip buttons', async () => {
    const t = await openTraining();
    t.run(INTRO_TICKS);
    const next = t.row('drillCycle');
    next?.focus();
    t.run(1, Cmd.primary);
    await Promise.resolve();
    expect(t.row('drillCycle')).toBe(next);
    expect(document.activeElement).toBe(next);
    t.row('clipRecord')?.focus();
    t.click('clipRecord');
    expect(document.activeElement).toBe(t.row('clipStop'));
    await new Promise((r) => { setTimeout(r, 100); });
    t.click('clipStop');
    expect(document.activeElement).toBe(t.row('clipRecord'));
    t.row('clipClear')?.focus();
    t.click('clipClear');
    expect(document.activeElement).toBe(t.row('clipRecord'));
  });

  it('keeps its status lines in place so changes are announced; the tick countdown is not announced', async () => {
    const t = await openTraining();
    const before = ['frameData', 'combo', 'clipStatus', 'drillStatus'].map((id) => t.row(id));
    t.run(INTRO_TICKS);
    t.run(1, Cmd.primary);
    ['frameData', 'combo', 'clipStatus', 'drillStatus'].forEach((id, i) => {
      expect(t.row(id), id).toBe(before[i]);
      expect(t.row(id)?.getAttribute('role'), id).toBe('status');
    });
    expect(t.row('cancel')?.getAttribute('role')).toBeNull();
  });
});
