import { describe, expect, it } from 'vitest';
import { MATCH_RECORD_TTL_MS } from './constants';
import {
  asJson,
  CONN_TTL_MS,
  KEEP,
  MAX_PENDING_HASHES,
  sessKey,
  structuredCopy,
} from './core-types';

describe('relay core-types helpers', () => {
  it('structuredCopy deep-copies so mutating the copy leaves the original alone', () => {
    const orig = { a: [1, 2, { b: 'x' }], n: null };
    const copy = structuredCopy(orig);
    expect(copy).toEqual(orig);
    expect(copy).not.toBe(orig);
    expect(copy.a).not.toBe(orig.a);
    (copy.a[2] as { b: string }).b = 'changed';
    expect((orig.a[2] as { b: string }).b).toBe('x');
  });

  it('sessKey namespaces session ids as decimal strings', () => {
    expect(sessKey(0)).toBe('sess:0');
    expect(sessKey(4294967295)).toBe('sess:4294967295');
    expect(sessKey(1)).not.toBe(sessKey(11));
  });

  it('KEEP is a unique symbol distinct from undefined (delete) and any value', () => {
    expect(typeof KEEP).toBe('symbol');
    expect(KEEP).not.toBe(undefined);
  });

  it('asJson is an identity cast', () => {
    const v = { k: 1 };
    expect(asJson(v)).toBe(v);
  });

  it('connection records live as long as match records and the hash backlog is bounded', () => {
    expect(CONN_TTL_MS).toBe(MATCH_RECORD_TTL_MS);
    expect(MAX_PENDING_HASHES).toBe(64);
  });
});
