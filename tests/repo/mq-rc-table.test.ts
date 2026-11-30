import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as rc from '../../tools/ci/mq-rc';
import { EXIT_MARKERS as markersViaRunner, rcWithMarkers, parseMarkerGrep } from '../../tools/ci/mq-markers';
import { EXIT_DELETED_TESTS as delViaPure } from '../../tools/ci/merge-queue-pure';
import { resolveBrief } from '../../tools/ci/mq-runner-pure';
import { rcMeaning } from '../../tools/ci/mq-wait-pure';

describe('merge-queue rc table (one meaning per number)', () => {
  it('every EXIT_* constant is in the table exactly once, with a unique code and unique meaning', () => {
    const consts = Object.entries(rc).filter(([k, v]) => k.startsWith('EXIT_') && typeof v === 'number');
    expect(rc.RC_TABLE.map((e) => e.name).sort()).toEqual(consts.map(([k]) => k).sort());
    for (const [k, v] of consts) expect(rc.RC_TABLE.filter((e) => e.code === v && e.name === k)).toHaveLength(1);
    expect(new Set(rc.RC_TABLE.map((e) => e.code)).size).toBe(rc.RC_TABLE.length);
    expect(new Set(rc.RC_TABLE.map((e) => e.meaning)).size).toBe(rc.RC_TABLE.length);
  });
  it('rc 5 is conflict markers and rc 9 is deleted tests, everywhere', () => {
    expect(rcMeaning(5)).toBe('conflict markers');
    expect(rcMeaning(9)).toBe('deletes test files');
    expect(markersViaRunner).toBe(5);
    expect(delViaPure).toBe(9);
    expect(rcWithMarkers(0, parseMarkerGrep('a:1:x'))).toBe(5);
    expect(resolveBrief('b', 's', 5, '')).toContain('conflict markers');
    expect(resolveBrief('b', 's', 9, '')).toBe('');
  });
  it('the new codes 14-17 keep every older meaning (0 ok, 4, 5, 7, 10, 11, 13) and are documented', () => {
    expect([0, 4, 5, 7, 10, 11, 13].map((c) => rc.rcEntry(c)?.name)).toEqual(['EXIT_MERGED', 'EXIT_CONFLICT', 'EXIT_MARKERS', 'EXIT_NEW_RED', 'EXIT_INVALID_JSON', 'EXIT_HEAD_NOT_MAIN', 'EXIT_PC_FROZEN']);
    expect([rc.EXIT_HEAD_MOVED, rc.EXIT_THREW, rc.EXIT_MERGED_PREEXISTING_RED, rc.EXIT_DIRTY_MAIN]).toEqual([14, 15, 16, 17]);
    expect(rcMeaning(16)).toBe('merged (pre-existing red)');
    expect(rcMeaning(15)).toBe('merge threw (aborted)');
  });
  it('merge-queue.ts returns only table constants (no bare non-zero return codes)', () => {
    expect(readFileSync('tools/ci/merge-queue.ts', 'utf8')).not.toMatch(/\breturn [1-9]\d*;/);
  });
});
