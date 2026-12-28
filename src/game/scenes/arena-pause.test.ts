import { describe, expect, it } from 'vitest';
import { pauseOnBlur, togglePause, type PauseToggleInput } from './arena-pause';

function fakes(over: Partial<PauseToggleInput> = {}) {
  const log: string[] = [];
  let paused = false;
  const driver = {
    isPausedFor: () => paused,
    pause: () => { paused = true; log.push('pause'); },
    resume: () => { paused = false; log.push('resume'); },
  };
  const input: PauseToggleInput = {
    driver, ended: false, online: false,
    keyboard: { releaseAll: () => log.push('k1') },
    second: { releaseAll: () => log.push('k2') },
    dialog: { open: () => log.push('open'), close: () => log.push('close') },
    ...over,
  };
  return { input, log, setPaused: (p: boolean) => { paused = p; } };
}

describe('togglePause', () => {
  it('does nothing without a driver, when ended, or online', () => {
    for (const over of [{ driver: undefined }, { ended: true }, { online: true }]) {
      const f = fakes(over);
      togglePause(f.input);
      expect(f.log).toEqual([]);
    }
  });
  it('pauses, releases both keyboards and opens the dialog', () => {
    const f = fakes();
    togglePause(f.input);
    expect(f.log).toEqual(['pause', 'k1', 'k2', 'open']);
  });
  it('resumes and closes the dialog when paused', () => {
    const f = fakes();
    f.setPaused(true);
    togglePause(f.input);
    expect(f.log).toEqual(['resume', 'k1', 'k2', 'close']);
  });
  it('tolerates a missing second keyboard and dialog', () => {
    const f = fakes({ second: undefined, dialog: undefined });
    togglePause(f.input);
    expect(f.log).toEqual(['pause', 'k1']);
  });
});

describe('pauseOnBlur', () => {
  const setup = (paused: boolean, isOpen: boolean, dialog = true) => {
    const target = new EventTarget();
    let toggles = 0;
    const off = pauseOnBlur(target, { isPausedFor: () => paused }, dialog ? { isOpen } : undefined, () => { toggles++; });
    const blur = (): number => { target.dispatchEvent(new Event('blur')); return toggles; };
    return { blur, off };
  };
  it('pauses a running fight when the window loses focus, until it is taken off', () => {
    const f = setup(false, false);
    expect(f.blur()).toBe(1);
    f.off();
    expect(f.blur()).toBe(1);
  });
  it('leaves a paused fight, an open dialog and a fight without a dialog alone', () => {
    expect(setup(true, false).blur()).toBe(0); // the player's pause (and ?manual=1): a toggle would resume it
    expect(setup(false, true).blur()).toBe(0);
    expect(setup(false, false, false).blur()).toBe(0);
  });
  it('pauses at once a fight that starts in a window already out of focus, since no blur will come', () => {
    let toggles = 0;
    pauseOnBlur(new EventTarget(), { isPausedFor: () => false }, { isOpen: false }, () => { toggles++; }, () => false);
    expect(toggles).toBe(1);
  });
});
