import { describe, expect, it } from 'vitest';
import { togglePause, type PauseToggleInput } from './arena-pause';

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
