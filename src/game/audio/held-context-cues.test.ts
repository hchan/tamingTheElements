import { describe, expect, it, vi } from 'vitest';
import { AudioManager } from './audio-manager';
import { settle } from './audio-testkit';
import { createSfx, type SfxDeps } from './sfx';

/** A context as on a page without user activation: `resume` stays pending and the state stays suspended. */
function heldContext() {
  const started: unknown[] = [];
  const node = () => ({ gain: { value: 1 }, buffer: null as unknown, connect() {}, disconnect() {}, start() { started.push(this.buffer); } });
  const ctx = {
    state: 'suspended', currentTime: 0, destination: {},
    resume: vi.fn(() => new Promise<void>(() => {})),
    createGain: node, createBufferSource: node,
  };
  return { ctx, started };
}

async function pageSfx() {
  const held = heldContext();
  const listeners = new Map<string, () => void>();
  const play = vi.fn();
  const sfx = createSfx({
    makeContext: () => held.ctx as unknown as ReturnType<SfxDeps['makeContext']>,
    loadSynth: () => Promise.resolve({ createSynth: () => ({ play, active: () => 0, dispose() {} }) }),
    storage: undefined,
    target: { addEventListener: (t, l) => { listeners.set(t, l); }, removeEventListener: () => {} },
  });
  listeners.get('keydown')?.(); // Escape: a keydown, but no user activation
  await settle();
  return { ...held, sfx, play };
}

describe('cues while the context is held suspended', () => {
  it('drops menu cues, and plays again once the context runs', async () => {
    const t = await pageSfx();
    t.sfx.play('click', 'water');
    t.sfx.menu('confirm', 'fire');
    expect(t.play).not.toHaveBeenCalled();
    t.ctx.state = 'running';
    t.sfx.play('click', 'water');
    expect(t.play).toHaveBeenCalledTimes(1);
  });

  it('leaves the match-end sound to the caller', async () => {
    const t = await pageSfx();
    expect(t.sfx.playTail('end')).toBe(false);
    expect(t.started).toEqual([]);
  });

  it('drops battle cues while the unlock is pending, and a later gesture asks to resume again', () => {
    const { ctx, started } = heldContext();
    const audio = new AudioManager({ ctx, buffers: new Map([['cast', 'b']]) });
    void audio.unlock();
    audio.playSfx('cast');
    expect(started).toEqual([]);
    expect(audio.isUnlocked).toBe(true); // the stage music starts on this
    void audio.unlock();
    expect(ctx.resume).toHaveBeenCalledTimes(2);
    ctx.state = 'running';
    audio.playSfx('cast');
    expect(started).toEqual(['b']);
  });
});
