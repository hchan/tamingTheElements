import { describe, expect, it } from 'vitest';
import { FIELD_KEYS, FIELD_LINE_RE, HEADING_RE } from '../../tools/ci/scout-format';

describe('HEADING_RE', () => {
  it('captures the slug from a plain heading', () => {
    expect(HEADING_RE.exec('## my-slug')?.[1]).toBe('my-slug');
  });
  it('captures the slug from a backticked heading', () => {
    expect(HEADING_RE.exec('## `my-slug`')?.[1]).toBe('my-slug');
  });
  it('rejects a level-3 heading', () => {
    expect(HEADING_RE.test('### x')).toBe(false);
  });
  it('rejects uppercase slugs', () => {
    expect(HEADING_RE.test('## My-Slug')).toBe(false);
  });
  it('rejects a slug starting with a dash', () => {
    expect(HEADING_RE.test('## -x')).toBe(false);
  });
  it('rejects a heading with more than one word', () => {
    expect(HEADING_RE.test('## a b')).toBe(false);
  });
});

describe('FIELD_LINE_RE', () => {
  it('matches a plain field line and captures key and value', () => {
    const m = FIELD_LINE_RE.exec('files: a.ts');
    expect([m?.[1], m?.[2]]).toEqual(['files', 'a.ts']);
  });
  it('matches a bulleted field line', () => {
    const m = FIELD_LINE_RE.exec('- goal: x');
    expect([m?.[1], m?.[2]]).toEqual(['goal', 'x']);
  });
  it('matches blocked-by with an empty value', () => {
    const m = FIELD_LINE_RE.exec('blocked-by:');
    expect([m?.[1], m?.[2]]).toEqual(['blocked-by', '']);
  });
  it('rejects pool (a FIELD_KEYS member, but not in the regex: current behaviour)', () => {
    expect(FIELD_KEYS).toContain('pool');
    expect(FIELD_LINE_RE.test('pool: x')).toBe(false);
  });
  it('rejects unknown keys', () => {
    expect(FIELD_LINE_RE.test('notes: x')).toBe(false);
  });
});
