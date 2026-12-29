import { describe, expect, it, vi } from 'vitest';
import { SimEventKind } from '@core/index';
import { VOLUME_KEY } from '../platform/volume-setting';
import { createArenaAudio, type GestureTarget } from './arena-audio';
import type { RefusalAudio } from './arcade-audio';
import { OUT, ev, fakeCtx, setup, synthSources, type FakeNode } from './arcade-audio-testkit';
import { AudioManager } from './audio-manager';
import { settle } from './audio-testkit';
import { SFX_MUTE_KEY, createSfx } from './sfx';

// Right sound, right moment, once, and it stops (ideas/done/sound-truth-check-1224).

const quiet: GestureTarget = { addEventListener: () => undefined, removeEventListener: () => undefined };
type Held = { state: string };

describe('the match-end sound outlives the battle', () => {
  const manager = (tail: (buffer: unknown) => boolean, muted = false) => {
    const { ctx, nodes } = fakeCtx();
    const audio = new AudioManager({ ctx, buffers: new Map([['victory', 'victory'], ['death', 'death'], ['damage', 'damage']]), muted, tail });
    void audio.unlock();
    return { audio, sources: () => nodes.filter((n) => n.kind === 'buffer') };
  };

  it('hands victory and death to the page-long player, not to the battle context', () => {
    const tail = vi.fn(() => true);
    const { audio, sources } = manager(tail);
    audio.consume([ev(SimEventKind.matchEnded, { winner: 0 }), ev(SimEventKind.matchEnded, { winner: 1 }, 101)]);
    expect(tail.mock.calls).toEqual([['victory'], ['death']]);
    expect(sources()).toHaveLength(0);
    audio.consume([ev(SimEventKind.damage, {}, 102)]);
    expect(tail).toHaveBeenCalledTimes(2);
    expect(sources()).toHaveLength(1);
  });

  it('plays it on the battle context when the page-long player cannot, and stays silent while muted', () => {
    const fallback = manager(() => false);
    fallback.audio.consume([ev(SimEventKind.matchEnded, { winner: 0 })]);
    expect(fallback.sources()).toHaveLength(1);
    const tail = vi.fn(() => true);
    manager(tail, true).audio.consume([ev(SimEventKind.matchEnded, { winner: 0 })]);
    expect(tail).not.toHaveBeenCalled();
  });

  it('the next battle stops the last one that is still playing', () => {
    const stop = vi.fn();
    createArenaAudio({ ctx: fakeCtx().ctx, buffer: () => undefined, gestures: quiet, tail: { play: () => true, stop } });
    expect(stop).toHaveBeenCalledTimes(1);
  });

  function page(saved: Record<string, string> = {}) {
    const { ctx, nodes } = fakeCtx();
    const listeners = new Map<string, Set<() => void>>();
    let hash = '#versus';
    const voiced: string[] = [];
    const fire = (t: string): void => { for (const l of [...(listeners.get(t) ?? [])]) l(); };
    const events = {
      addEventListener: (t: string, l: () => void) => void (listeners.get(t) ?? listeners.set(t, new Set()).get(t))?.add(l),
      removeEventListener: (t: string, l: () => void) => void listeners.get(t)?.delete(l),
    };
    const sfx = createSfx({
      makeContext: () => ctx as never,
      loadSynth: () => Promise.resolve({ createSynth: () => ({ play: (k: string, e: string) => voiced.push(`${k}:${e}`) > 0, active: () => 0, dispose: () => undefined }) }),
      storage: { getItem: (k: string) => saved[k] ?? null },
      target: events,
      page: { ...events, location: { get hash() { return hash; } } },
    });
    const tail = (): FakeNode | undefined => nodes.filter((n) => n.kind === 'buffer').at(-1);
    return { sfx, ctx, nodes, tail, voiced, fire, go: (h: string) => { hash = h; fire('hashchange'); }, gesture: () => { fire('pointerdown'); } };
  }

  it('plays at the effects volume and reports that it could not before the first gesture', () => {
    const p = page({ [VOLUME_KEY]: JSON.stringify({ music: 1, sfx: 0.25 }) });
    expect(p.sfx.playTail('death')).toBe(false);
    p.gesture();
    expect(p.sfx.playTail('death')).toBe(true);
    const source = p.tail();
    expect(source?.buffer).toBe('death');
    expect(source?.started).toBe(0);
    const gain = [...(source?.outs ?? [])][0] as FakeNode;
    expect(gain.gain.value).toBe(0.25);
    expect([...gain.outs]).toEqual([p.ctx.destination]);
  });

  it('plays nothing while muted', () => {
    const p = page({ [SFX_MUTE_KEY]: '1' });
    p.gesture();
    expect(p.sfx.playTail('death')).toBe(true);
    expect(p.tail()).toBeUndefined();
  });

  it('is cut by the next menu click and by going to the main menu, not by the move to the results page', async () => {
    const p = page();
    p.gesture();
    await settle();
    p.sfx.playTail('death');
    p.go('#results');
    expect(p.tail()?.stopped).toBeUndefined();
    p.go('#main');
    expect(p.tail()?.stopped).toBe(0);
    p.sfx.playTail('victory');
    p.sfx.play('click', 'water'); // a status running out in the battle clicks too: not the menu
    expect(p.tail()?.stopped).toBeUndefined();
    p.sfx.menu('click', 'water');
    expect(p.tail()?.stopped).toBe(0);
    expect(p.voiced).toEqual(['click:water', 'click:water']);
  });

  it('the page context says nothing while the window is out of focus, like the battle context', async () => {
    const p = page();
    p.gesture();
    await settle();
    p.fire('blur');
    p.sfx.play('hit', 'fire');
    p.sfx.play('cast', 'water');
    expect(p.sfx.playTail('death')).toBe(true);
    expect(p.voiced).toEqual([]);
    expect(p.tail()).toBeUndefined();
    p.fire('focus');
    p.sfx.play('hit', 'air');
    expect(p.voiced).toEqual(['hit:air']);
  });
});

describe('a match-end sound already playing stops with the rest (ideas/done/match-end-sound-blur-mute-1229)', () => {
  it('is cut when the window loses focus or the tab is hidden', () => {
    const { ctx, nodes } = fakeCtx();
    const listeners = new Map<string, () => void>();
    const events = {
      addEventListener: (t: string, l: () => void) => void listeners.set(t, l),
      removeEventListener: () => undefined,
    };
    const sfx = createSfx({
      makeContext: () => ctx as never,
      loadSynth: () => new Promise(() => undefined),
      storage: undefined,
      target: events,
      page: { ...events, location: { hash: '#results' } },
    });
    listeners.get('pointerdown')?.();
    sfx.playTail('death');
    const source = nodes.filter((n) => n.kind === 'buffer').at(-1);
    expect(source?.stopped).toBeUndefined();
    listeners.get('blur')?.();
    expect(source?.stopped).toBe(0);
  });

  it('is cut by muting in the battle, not by unmuting', () => {
    const stop = vi.fn();
    const arena = createArenaAudio({
      ctx: fakeCtx().ctx,
      buffer: () => undefined,
      gestures: quiet,
      storage: { getItem: () => null, setItem: () => undefined },
      tail: { play: () => true, stop },
    });
    stop.mockClear(); // the new battle's own cut of the last one's sound
    arena?.audio.handleInputEffect({ kind: 'toggleMute' });
    expect(stop).toHaveBeenCalledTimes(1);
    arena?.audio.handleInputEffect({ kind: 'toggleMute' });
    expect(stop).toHaveBeenCalledTimes(1);
  });
});

describe('a battle started from a menu click is heard from its first tick', () => {
  const start = (state: string) => {
    const { ctx } = fakeCtx();
    (ctx as unknown as Held).state = state;
    return createArenaAudio({ ctx, buffer: () => 'x', gestures: quiet })?.audio;
  };

  it('needs no further key press when the browser already runs audio', () => {
    expect(start('running')?.isUnlocked).toBe(true);
  });

  it('still waits for a gesture while the browser holds the context', () => {
    expect(start('suspended')?.isUnlocked).toBe(false);
  });
});

describe('nothing is saved up while the context is held (window out of focus)', () => {
  it('drops samples instead of starting them on a stopped clock, and never replays them', () => {
    const { audio, ctx, started } = setup();
    (ctx as unknown as Held).state = 'suspended';
    audio.consume([ev(SimEventKind.damage)]);
    audio.playSfx('whoosh');
    expect(started).toEqual([]);
    (ctx as unknown as Held).state = 'running';
    audio.consume([ev(SimEventKind.damage), ev(SimEventKind.damage, {}, 101)]);
    expect(started).toEqual(['damage']);
  });

  it('drops the synth cues too: hits, stingers, refusals, chimes, heartbeat and the hold tone', () => {
    const { audio, ctx, nodes } = setup({ life: 0.1 });
    (ctx as unknown as Held).state = 'interrupted';
    audio.consume([ev(SimEventKind.hitConfirmed), ev(SimEventKind.ko, {}, 101)]);
    const hung = audio as RefusalAudio;
    hung.refuse?.();
    hung.abilityReady?.(0);
    hung.healed?.(true);
    hung.holdRise?.(0.5);
    expect(synthSources(nodes.slice(OUT))).toEqual([]);
    (ctx as unknown as Held).state = 'running';
    hung.refuse?.();
    expect(synthSources(nodes.slice(OUT)).length).toBeGreaterThan(0);
  });
});
