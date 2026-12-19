import { describe, expect, it } from 'vitest';
import { allMine, cancel, complete, createTeam, heroes, lock, missing, pickKeyAction, randomFill, removeAt, setAt, setSize } from './pick-model';

describe('pick-model audit 1218aa', () => {
  it('setSize floors, clamps negatives, fills suggestions and clears ready', () => {
    const t = createTeam(2.9, ['a', 'b', 'c']);
    expect(t.slots).toEqual([{ hero: 'a', mine: false }, { hero: 'b', mine: false }]);
    t.ready = true;
    setSize(t, 3);
    expect(t.ready).toBe(false);
    expect(t.slots[2]).toBeNull();
    setSize(t, -4);
    expect(t.slots).toEqual([]);
    expect(complete(t)).toBe(false);
    expect(allMine(t)).toBe(false);
  });

  it('lock fills first non-mine slot, swaps a suggested duplicate and reports messages', () => {
    const t = createTeam(3, ['a', 'b', 'c']);
    const r = lock(t, 'c');
    expect(r).toEqual({ ok: true, index: 0, message: 'c locked in slot 1' });
    expect(heroes(t)).toEqual(['c', 'b', 'a']);
    expect(lock(t, 'c')).toEqual({ ok: false, index: -1, message: 'c is already on your team' });
    lock(t, 'x');
    lock(t, 'y');
    expect(missing(t)).toBe(0);
    expect(lock(t, 'z').message).toBe('Team full: press Fight!, or remove a hero first');
    t.ready = true;
    expect(lock(t, 'q')).toEqual({ ok: false, index: -1, message: 'Team is ready; cancel first' });
  });

  it('cancel un-readies first then empties the last mine slot; removeAt/setAt edges', () => {
    const t = createTeam(3);
    lock(t, 'a');
    lock(t, 'b');
    t.ready = true;
    expect(cancel(t)).toBe(-1);
    expect(t.ready).toBe(false);
    expect(cancel(t)).toBe(1);
    expect(heroes(t)).toEqual(['a', '', '']);
    expect(cancel(createTeam(2))).toBe(-1);
    const one = createTeam(2);
    lock(one, 'k');
    expect(cancel(one)).toBe(0);
    expect(heroes(one)).toEqual(['', '']);
    const u = createTeam(3, ['p', 'q', 'r']);
    u.ready = true;
    removeAt(u, 3);
    removeAt(u, -1);
    expect(u.ready).toBe(true);
    removeAt(u, 0);
    expect(u.ready).toBe(false);
    expect(u.slots).toEqual([{ hero: 'q', mine: false }, { hero: 'r', mine: false }, null]);
    u.ready = true;
    setAt(u, 3, 'z');
    setAt(u, -1, 'z');
    expect(u.ready).toBe(true);
    setAt(u, 2, 'z');
    expect(u.slots[2]).toEqual({ hero: 'z', mine: true });
    expect(u.ready).toBe(false);
    setAt(u, 2, '');
    expect(u.slots[2]).toBeNull();
  });

  it('pickKeyAction and randomFill pick correctly', () => {
    const t = createTeam(1);
    expect(pickKeyAction(t, true)).toBe('lock');
    lock(t, 'a');
    expect(pickKeyAction(t, true)).toBe('fight');
    expect(pickKeyAction(t, false)).toBe('ready');
    const u = createTeam(2);
    expect(randomFill(u, ['a', 'b', 'c'], () => 0.999).message).toBe('c locked in slot 1');
    expect(randomFill(createTeam(2), ['a', 'b', 'c'], () => 1.5).message).toBe('c locked in slot 1');
    expect(randomFill(createTeam(1), ['a', 'b', 'c'], () => 0.5).message).toBe('b locked in slot 1');
    expect(randomFill(createTeam(1), ['a'], () => -3).message).toBe('a locked in slot 1');
    const full = createTeam(1);
    lock(full, 'a');
    expect(randomFill(full, ['a'], () => 0)).toEqual({ ok: false, index: -1, message: 'No hero left to pick' });
  });
});
