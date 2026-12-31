import { beforeEach, describe, expect, it } from 'vitest';
import type { StorageAdapter } from '../platform/storage/save-store';
import { dropNotes, hasNote, mergeNotes, newNoteId, putNote, readNotes, removeNote, type Note } from './tour-clear-notes';

const KEY = 'tte.pendingTourClear';

function storage(initial?: string) {
  const data = new Map<string, string>(initial === undefined ? [] : [[KEY, initial]]);
  const fail = { set: false, remove: false };
  const writes = { count: 0 };
  const marks: StorageAdapter = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      if (fail.set) throw new Error('quota');
      writes.count++;
      data.set(k, v);
    },
    removeItem: (k) => {
      if (fail.remove) throw new Error('blocked');
      writes.count++;
      data.delete(k);
    },
  };
  return { marks, data, fail, writes };
}

const note = (id: string, over: Partial<Note> = {}): Note => ({ id, from: 0, wins: 1, game: 7, refused: false, ...over });
const ids = (s: ReturnType<typeof storage> | undefined) => readNotes(s?.marks).map((n) => n.id).sort();

beforeEach(() => { dropNotes(undefined); });

describe('reading what is stored', () => {
  it('has nothing for an empty or unreadable store', () => {
    for (const raw of [undefined, '', 'not json', 'null', '[]', '"x"', '7']) expect(readNotes(storage(raw).marks)).toEqual([]);
    expect(readNotes(undefined)).toEqual([]);
  });

  it('reads the earlier single object shape', () => {
    expect(readNotes(storage('{"from":3}').marks)).toEqual([{ id: 'single', from: 3, wins: 1, game: undefined, refused: false }]);
  });

  it('skips damaged entries and keeps the good ones', () => {
    const bad = [null, [], { id: 1, from: 0 }, { id: 'f', from: '0' }, { id: 'w0', from: 0, wins: 0 }, { id: 'w1.5', from: 0, wins: 1.5 }, { id: 'ws', from: 0, wins: '2' }, { id: 'nofrom' }];
    const good = { id: 'ok', from: null, wins: 2, game: 'x', refused: 1 };
    expect(readNotes(storage(JSON.stringify([...bad, good])).marks)).toEqual([{ id: 'ok', from: null, wins: 2, game: undefined, refused: true }]);
  });
});

describe('putNote and removeNote', () => {
  it('replaces an entry by id and leaves the other tab entry alone', () => {
    const s = storage();
    expect(putNote(s.marks, note('a'))).toBe(true);
    putNote(s.marks, note('b'));
    putNote(s.marks, note('a', { wins: 3, refused: true }));
    expect(readNotes(s.marks)).toEqual([note('b'), note('a', { wins: 3, refused: true })]);
    expect(hasNote(s.marks, 'a')).toBe(true);
    expect(hasNote(s.marks, 'z')).toBe(false);
  });

  it('marking refused does not grow the stored text', () => {
    const s = storage();
    putNote(s.marks, note('a'));
    const before = s.data.get(KEY)?.length;
    putNote(s.marks, note('a', { refused: true }));
    expect(s.data.get(KEY)?.length).toBe(before);
  });

  it('removes one entry, then the key, and does not write for a repeat or unknown id', () => {
    const s = storage();
    putNote(s.marks, note('a'));
    putNote(s.marks, note('b'));
    removeNote(s.marks, 'a');
    expect(ids(s)).toEqual(['b']);
    removeNote(s.marks, 'b');
    expect(s.data.has(KEY)).toBe(false);
    const n = s.writes.count;
    removeNote(s.marks, 'b');
    removeNote(s.marks, 'never');
    expect(s.writes.count).toBe(n);
  });

  it('holds an entry storage refuses, and writes it once storage takes it', () => {
    const s = storage();
    s.fail.set = true;
    expect(putNote(s.marks, note('a'))).toBe(false);
    expect(ids(s)).toEqual(['a']);
    expect(s.data.has(KEY)).toBe(false);
    s.fail.set = false;
    expect(putNote(s.marks, note('a', { wins: 2 }))).toBe(true);
    s.data.delete(KEY); // another tab took it
    expect(readNotes(s.marks)).toEqual([]);
  });

  it('a refused update wins over the older stored copy until another tab takes that copy', () => {
    const s = storage();
    putNote(s.marks, note('a'));
    s.fail.set = true;
    expect(putNote(s.marks, note('a', { refused: true }))).toBe(true);
    expect(readNotes(s.marks)).toEqual([note('a', { refused: true })]);
    s.data.delete(KEY);
    expect(readNotes(s.marks)).toEqual([]);
    expect(readNotes(s.marks)).toEqual([]);
  });

  it('keeps held entries per storage, and for a page with no storage', () => {
    const a = storage();
    const b = storage();
    a.fail.set = true;
    putNote(a.marks, note('a'));
    expect(ids(b)).toEqual([]);
    expect(putNote(undefined, note('u'))).toBe(false);
    expect(ids(undefined)).toEqual(['u']);
    removeNote(undefined, 'u');
    expect(ids(undefined)).toEqual([]);
    expect(ids(a)).toEqual(['a']);
  });

  it('does not throw when storage refuses a removal', () => {
    const s = storage();
    putNote(s.marks, note('a'));
    s.fail.remove = true;
    expect(() => { removeNote(s.marks, 'a'); dropNotes(s.marks); }).not.toThrow();
    expect(ids(s)).toEqual(['a']);
  });
});

describe('mergeNotes', () => {
  it('writes nothing when there is nothing to merge', () => {
    const s = storage();
    const into = note('a');
    expect(mergeNotes(s.marks, into, [])).toBe(into);
    expect(s.writes.count).toBe(0);
  });

  it('adds the wins into one entry in one write, keeping unrelated entries', () => {
    const s = storage();
    for (const n of [note('a'), note('b', { wins: 2 }), note('keep')]) putNote(s.marks, n);
    s.fail.set = true;
    putNote(s.marks, note('held', { wins: 4 })); // only the page has this one
    s.fail.set = false;
    const n = s.writes.count;
    const merged = mergeNotes(s.marks, note('a'), [note('b', { wins: 2 }), note('held', { wins: 4 })]);
    expect(merged.wins).toBe(7);
    expect(s.writes.count).toBe(n + 1);
    expect(ids(s)).toEqual(['a', 'keep']);
    expect(readNotes(s.marks).find((x) => x.id === 'a')?.wins).toBe(7);
  });

  it('moves nothing when storage refuses or is absent', () => {
    const s = storage();
    putNote(s.marks, note('a'));
    putNote(s.marks, note('b'));
    s.fail.set = true;
    const into = note('a');
    expect(mergeNotes(s.marks, into, [note('b')])).toBe(into);
    expect(ids(s)).toEqual(['a', 'b']);
    putNote(undefined, note('b'));
    expect(mergeNotes(undefined, into, [note('b')])).toBe(into);
    expect(ids(undefined)).toEqual(['b']);
  });
});

describe('dropNotes and newNoteId', () => {
  it('forgets stored and held entries, also when called twice', () => {
    const s = storage();
    putNote(s.marks, note('a'));
    s.fail.set = true;
    putNote(s.marks, note('b'));
    dropNotes(s.marks);
    dropNotes(s.marks);
    expect(ids(s)).toEqual([]);
    expect(s.data.has(KEY)).toBe(false);
  });

  it('makes distinct ids', () => {
    expect(new Set(Array.from({ length: 50 }, newNoteId)).size).toBe(50);
  });
});
