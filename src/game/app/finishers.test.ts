import { describe, expect, it } from 'vitest';
import type { CharacterId, MatchSetup, RenderView } from '@core/index';
import { trackFinishers } from './finishers';

/** A scene emitter as Phaser's: `once` handlers run on the first emit only. */
function emitter() {
  const subs: { event: string; fn: () => void; once: boolean }[] = [];
  return {
    on: (event: string, fn: () => void) => subs.push({ event, fn, once: false }),
    once: (event: string, fn: () => void) => subs.push({ event, fn, once: true }),
    off: (event: string, fn: () => void) => {
      const i = subs.findIndex((s) => s.event === event && s.fn === fn);
      if (i >= 0) subs.splice(i, 1);
    },
    emit(event: string): void {
      for (const s of subs.filter((x) => x.event === event)) {
        if (s.once) subs.splice(subs.indexOf(s), 1);
        s.fn();
      }
    },
    listeners: (event: string): number => subs.filter((s) => s.event === event).length,
  };
}

const members = (...ids: string[]) => ids.map((character) => ({ character: character as CharacterId }));
const setup = { p1: members('a', 'b'), p2: members('c', 'd') } as unknown as MatchSetup;
const leads = ['leadOne', 'leadTwo'] as unknown as [CharacterId, CharacterId];

/** `active[team]` is the entity id in play, -1 for none; `gone` drops the arcade view altogether. */
function world() {
  const state = { active: [0, 2], gone: false };
  const view = { arcade: () => (state.gone ? undefined : { active: (team: number) => state.active[team] }) } as unknown as RenderView;
  return { state, view };
}

describe('trackFinishers', () => {
  it('remembers the last hero each side had in play once the side is wiped out', () => {
    const { state, view } = world();
    const ev = emitter();
    const read = trackFinishers(ev, view, setup);
    ev.emit('postupdate');
    state.active = [1, 3];
    ev.emit('postupdate');
    state.active = [-1, -1];
    ev.emit('postupdate');
    expect(read(leads)).toEqual(['b', 'd']);
  });

  it('keeps one side while the other changes, and gives the same answer when read twice', () => {
    const { state, view } = world();
    const read = trackFinishers(emitter(), view, setup);
    expect(read(leads)).toEqual(['a', 'c']);
    state.active = [1, -1];
    expect(read(leads)).toEqual(['b', 'c']);
    state.gone = true;
    expect(read(leads)).toEqual(['b', 'c']);
  });

  it('falls back to the leads for a side never seen, without sticking to them', () => {
    const { state, view } = world();
    state.active = [-1, 9]; // nobody, and an id outside the roster
    const read = trackFinishers(emitter(), view, setup);
    expect(read(leads)).toEqual(leads);
    state.active = [1, -1];
    expect(read(leads)).toEqual(['b', 'leadTwo']);
  });

  it('reads the view at read time even with no scene events', () => {
    const { state, view } = world();
    const read = trackFinishers(undefined, view, setup);
    state.active = [1, 3];
    expect(read(leads)).toEqual(['b', 'd']);
  });

  it.each(['shutdown', 'destroy'])('stops watching frames on %s and keeps what it saw', (end) => {
    const { state, view } = world();
    const ev = emitter();
    const read = trackFinishers(ev, view, setup);
    ev.emit('postupdate');
    expect(ev.listeners('postupdate')).toBe(1);
    ev.emit(end);
    expect(ev.listeners('postupdate')).toBe(0);
    ev.emit(end === 'shutdown' ? 'destroy' : 'shutdown');
    state.active = [1, 3];
    ev.emit('postupdate'); // a late frame after teardown
    state.gone = true;
    expect(read(leads)).toEqual(['a', 'c']);
  });

  it('removes only its own frame listener', () => {
    const ev = emitter();
    ev.on('postupdate', () => undefined);
    trackFinishers(ev, world().view, setup);
    ev.emit('shutdown');
    expect(ev.listeners('postupdate')).toBe(1);
  });
});
