import { describe, expect, it } from 'vitest';
import { togglePause, type PauseToggleInput } from './arena-pause';

function rig(paused: boolean, over: Partial<PauseToggleInput> = {}) {
  const log: string[] = [];
  let p = paused;
  const input: PauseToggleInput = {
    driver: { isPausedFor: () => p, pause: () => { p = true; log.push('pause'); }, resume: () => { p = false; log.push('resume'); } },
    ended: false, online: false,
    keyboard: { releaseAll: () => log.push('kb') },
    second: { releaseAll: () => log.push('second') },
    dialog: { open: () => log.push('open'), close: () => log.push('close') },
    ...over,
  };
  return { input, log };
}

describe('arena-pause audit 1218ab', () => {
  it('pauses: pause, release keys in order, then open dialog', () => {
    const r = rig(false); togglePause(r.input);
    expect(r.log).toEqual(['pause', 'kb', 'second', 'open']);
  });
  it('resumes: resume, release keys, then close dialog', () => {
    const r = rig(true); togglePause(r.input);
    expect(r.log).toEqual(['resume', 'kb', 'second', 'close']);
  });
  it('does nothing when ended, online, or driverless', () => {
    for (const o of [{ ended: true }, { online: true }, { driver: undefined }]) {
      const r = rig(false, o); togglePause(r.input); expect(r.log).toEqual([]);
    }
  });
  it('tolerates absent keyboards and dialog', () => {
    const r = rig(false, { keyboard: undefined, second: undefined, dialog: undefined });
    expect(() => { togglePause(r.input); }).not.toThrow();
    expect(r.log).toEqual(['pause']);
  });
});
