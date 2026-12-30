// @vitest-environment happy-dom
// "Training options" in the pause menu holds the fight: a panel choice that needs a fresh match waits for Resume.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPauseDialog, type PauseDialog } from '../a11y/pause-dialog';
import { closeTraining, openTraining } from './training-page-testkit';

vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: () => undefined }));
vi.mock('../fx/hitbox-overlay', () => ({ mountHitboxOverlay: () => undefined }));

let dialog: PauseDialog | undefined;
afterEach(() => {
  dialog?.destroy();
  dialog = undefined;
  closeTraining();
  document.body.replaceChildren();
});

/** The fight's own pause menu, opened on its "Training options". */
async function pausedOnOptions() {
  const t = await openTraining();
  const d = createPauseDialog({ onResume: () => { d.close(); }, onRestart: () => { t.fight().launch.onRestart?.(); } });
  dialog = d;
  d.open();
  document.getElementById('pauseTraining')?.click();
  return { t, d, first: t.fight().launch };
}
const hitStun = (t: Awaited<ReturnType<typeof openTraining>>): boolean | undefined => t.fight().launch.setup.flags.xTrainingHitStun;

describe('Training options in the pause menu', () => {
  it('a drill that needs a fresh match waits for Resume', async () => {
    const { t, d, first } = await pausedOnOptions();
    t.choose('drillCycle', 'drillStatus', 'Standing 5-hit');
    expect(t.fight().launch).toBe(first);
    d.close();
    expect(t.fight().launch).not.toBe(first);
    expect(hitStun(t)).toBe(true);
  });

  it('cycling on past that drill leaves the running match alone', async () => {
    const { t, d, first } = await pausedOnOptions();
    t.choose('drillCycle', 'drillStatus', 'Break the guard');
    d.close();
    expect(t.fight().launch).toBe(first);
  });

  it('"Reset position" waits for Resume too', async () => {
    const { t, d, first } = await pausedOnOptions();
    t.click('reset');
    expect(t.fight().launch).toBe(first);
    d.close();
    expect(t.fight().launch).not.toBe(first);
  });

  it('"Reset position" is not forgotten when the drills are cycled past one that needs a fresh match', async () => {
    const { t, d, first } = await pausedOnOptions();
    t.click('reset');
    t.choose('drillCycle', 'drillStatus', 'Break the guard');
    d.close();
    expect(t.fight().launch).not.toBe(first);
    expect(hitStun(t)).not.toBe(true);
  });

  it('Restart takes the waiting choice with it, once', async () => {
    const { t, d } = await pausedOnOptions();
    t.choose('drillCycle', 'drillStatus', 'Standing 5-hit');
    document.getElementById('pauseBack')?.click();
    document.getElementById('pauseRestart')?.click();
    const restarted = t.fight().launch;
    expect(hitStun(t)).toBe(true);
    d.close();
    expect(t.fight().launch).toBe(restarted);
  });

  it('leaving Training drops the waiting choice', async () => {
    const { t, d, first } = await pausedOnOptions();
    t.choose('drillCycle', 'drillStatus', 'Standing 5-hit');
    closeTraining();
    d.close();
    expect(t.fight().launch).toBe(first);
  });
});
