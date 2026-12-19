import { describe, expect, it, vi } from 'vitest';
import type { Command } from '../../core';
import type { DummyMode } from './training-dummy';
import type { ClipSlot } from './training-panel-model';
import { createClipController } from './training-clip';

const a = 1 as unknown as Command;
const b = 2 as unknown as Command;
const c3 = 3 as unknown as Command;

function rig(chosen: DummyMode = 'playback') {
  const slots: ClipSlot[] = [];
  const setClip = vi.fn();
  const setMode = vi.fn();
  const host = {
    showSlot: (s: ClipSlot) => void slots.push(s),
    chosenMode: () => chosen,
    session: () => ({ setClip, setMode }),
  };
  return { ctl: createClipController(host), slots, setClip, setMode };
}

describe('clip controller recording flow', () => {
  it('record shows a recording slot and does not touch the session', () => {
    const r = rig();
    r.ctl.request('record');
    expect(r.slots).toEqual([{ phase: 'recording' }]);
    expect(r.setClip).not.toHaveBeenCalled();
    expect(r.setMode).not.toHaveBeenCalled();
  });

  it('stop after samples shows a ready slot with the tick count and pushes the exact clip and mode', () => {
    const r = rig('playback');
    r.ctl.request('record');
    r.ctl.sample(a);
    r.ctl.sample(b);
    r.ctl.sample(c3);
    r.ctl.request('stop');
    expect(r.slots.at(-1)).toEqual({ phase: 'ready', ticks: 3 });
    expect(r.setClip).toHaveBeenCalledTimes(1);
    expect(r.setClip).toHaveBeenCalledWith([a, b, c3]);
    expect(r.setMode).toHaveBeenCalledWith('playback');
  });

  it('stop with no samples leaves an empty slot and pushes an empty clip', () => {
    const r = rig('playback');
    r.ctl.request('record');
    r.ctl.request('stop');
    expect(r.slots.at(-1)).toEqual({ phase: 'empty' });
    expect(r.setClip).toHaveBeenCalledWith([]);
    expect(r.setMode).toHaveBeenCalledWith('stand');
  });

  it('stop while not recording is a no-op', () => {
    const r = rig();
    r.ctl.request('stop');
    expect(r.slots).toEqual([]);
    expect(r.setClip).not.toHaveBeenCalled();
  });

  it('samples before record or after stop are ignored', () => {
    const r = rig();
    r.ctl.sample(a);
    r.ctl.request('record');
    r.ctl.sample(b);
    r.ctl.request('stop');
    r.ctl.sample(c3);
    r.ctl.request('record');
    r.ctl.request('stop');
    expect(r.setClip.mock.calls[0]?.[0]).toEqual([b]);
    expect(r.setClip.mock.calls[1]?.[0]).toEqual([]);
  });

  it('a second stop does nothing more', () => {
    const r = rig();
    r.ctl.request('record');
    r.ctl.sample(a);
    r.ctl.request('stop');
    r.ctl.request('stop');
    expect(r.setClip).toHaveBeenCalledTimes(1);
  });

  it('auto-stops when the recorder is full and keeps exactly the limit', () => {
    const r = rig();
    r.ctl.request('record');
    for (let i = 0; i < 1499; i++) r.ctl.sample(a);
    expect(r.setClip).not.toHaveBeenCalled();
    expect(r.slots.at(-1)).toEqual({ phase: 'recording' });
    r.ctl.sample(b);
    expect(r.slots.at(-1)).toEqual({ phase: 'ready', ticks: 1500 });
    expect(r.setClip).toHaveBeenCalledTimes(1);
    const clip = r.setClip.mock.calls[0]?.[0] as Command[];
    expect(clip).toHaveLength(1500);
    expect(clip[1499]).toBe(b);
    r.ctl.sample(c3);
    expect(r.setClip).toHaveBeenCalledTimes(1);
  });

  it('record restarts: it discards a ready clip and an unfinished recording', () => {
    const r = rig();
    r.ctl.request('record');
    r.ctl.sample(a);
    r.ctl.request('record');
    r.ctl.sample(b);
    r.ctl.request('stop');
    expect(r.setClip).toHaveBeenCalledWith([b]);
    r.ctl.request('record');
    expect(r.slots.at(-1)).toEqual({ phase: 'recording' });
  });

  it('clear drops a ready clip, shows empty and pushes an empty clip with the stand mode', () => {
    const r = rig('playback');
    r.ctl.request('record');
    r.ctl.sample(a);
    r.ctl.request('stop');
    r.ctl.request('clear');
    expect(r.slots.at(-1)).toEqual({ phase: 'empty' });
    expect(r.setClip).toHaveBeenLastCalledWith([]);
    expect(r.setMode).toHaveBeenLastCalledWith('stand');
    expect(r.ctl.mode('playback')).toBe('stand');
  });

  it('clear while recording abandons the recording', () => {
    const r = rig();
    r.ctl.request('record');
    r.ctl.sample(a);
    r.ctl.request('clear');
    r.ctl.sample(b);
    r.ctl.request('stop');
    expect(r.slots.at(-1)).toEqual({ phase: 'empty' });
    expect(r.setClip).toHaveBeenCalledTimes(1);
    expect(r.setClip).toHaveBeenCalledWith([]);
  });
});

describe('clip controller mode and flush', () => {
  it('mode passes the choice through with a ready clip and falls back without one', () => {
    const r = rig();
    expect(r.ctl.mode('playback')).toBe('stand');
    expect(r.ctl.mode('guard')).toBe('guard');
    r.ctl.request('record');
    r.ctl.sample(a);
    r.ctl.request('stop');
    expect(r.ctl.mode('playback')).toBe('playback');
    expect(r.ctl.mode('counter')).toBe('counter');
  });

  it('flush pushes the current clip and mode to the session', () => {
    const r = rig('guard');
    r.ctl.flush();
    expect(r.setClip).toHaveBeenCalledWith([]);
    expect(r.setMode).toHaveBeenCalledWith('guard');
  });

  it('flush and stop do nothing without a session', () => {
    const showSlot = vi.fn();
    const ctl = createClipController({ showSlot, chosenMode: () => 'guard', session: () => undefined });
    ctl.request('record');
    ctl.sample(a);
    expect(() => {
      ctl.request('stop');
      ctl.flush();
    }).not.toThrow();
    expect(showSlot).toHaveBeenLastCalledWith({ phase: 'ready', ticks: 1 });
  });

  it('flush after a recorded clip pushes the clip and a playback mode', () => {
    const r = rig('playback');
    r.ctl.request('record');
    r.ctl.sample(a);
    r.ctl.request('stop');
    r.ctl.flush();
    expect(r.setClip).toHaveBeenCalledTimes(2);
    expect(r.setClip).toHaveBeenLastCalledWith([a]);
    expect(r.setMode).toHaveBeenLastCalledWith('playback');
  });
});
