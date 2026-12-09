import { describe, expect, it } from 'vitest';
import { parseTrees } from '../../tools/ci/pool-done';

const hex = (c: string): string => c.repeat(40);
const treeId = hex('a');
const missingId = hex('b');
const blobId = hex('c');
const lastId = hex('d');

/** One tree entry as git writes it: `<mode> <name>\0<20 raw hash bytes>`, read as latin1. */
const entry = (name: string, hash: number[]): string => `100644 ${name}\0${String.fromCharCode(...hash)}`;
const batch = (id: string, type: string, body: string): string => `${id} ${type} ${String(body.length)}\n${body}\n`;

const spaceNulHash = [0x20, 0x00, 0x20, 0x0a, 0x00, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
const plainHash = Array.from({ length: 20 }, (_, i) => 0x41 + i);

describe('parseTrees', () => {
  const treeBody = entry('a.md', spaceNulHash) + entry('b.txt', plainHash) + entry('c.md', spaceNulHash);

  it('lists only .md entries, even when raw hash bytes hold a space, NUL or newline', () => {
    const raw = batch(treeId, 'tree', treeBody);
    expect(parseTrees(raw, [treeId])).toEqual(new Map([[treeId, ['a', 'c']]]));
  });

  it('gives no entry for a missing id or a blob and keeps later trees aligned', () => {
    const raw = `${missingId} missing\n` + batch(blobId, 'blob', 'x.md\0 y.md\0') + batch(lastId, 'tree', treeBody);
    const res = parseTrees(raw, [missingId, blobId, lastId]);
    expect(res.has(missingId)).toBe(false);
    expect(res.has(blobId)).toBe(false);
    expect(res.get(lastId)).toEqual(['a', 'c']);
  });

  it('stops cleanly on truncated input', () => {
    expect(parseTrees('', [treeId])).toEqual(new Map());
    const full = batch(treeId, 'tree', treeBody);
    const cut = full.slice(0, full.indexOf('b.txt') + 2);
    expect(() => parseTrees(cut, [treeId])).not.toThrow();
    expect(parseTrees(cut, [treeId]).get(treeId)).toEqual(['a']);
    expect(parseTrees(`${treeId} tree 99`, [treeId])).toEqual(new Map());
  });
});
