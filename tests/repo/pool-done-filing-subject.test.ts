import { describe, expect, it } from 'vitest';
import { isFilingSubject } from '../../tools/ci/pool-done';

describe('isFilingSubject', () => {
  it('matches a bare `File x` subject', () => { expect(isFilingSubject('File x (slug)')).toBe(true); });
  it('matches `Idea: x` and `Ideas: x`', () => {
    expect(isFilingSubject('Idea: x (slug)')).toBe(true);
    expect(isFilingSubject('Ideas: x (slug)')).toBe(true);
  });
  it('matches repeated `Merge Merge follow-up filing`', () => {
    expect(isFilingSubject('Merge Merge follow-up filing (slug)')).toBe(true);
    expect(isFilingSubject('Merge follow-up filing (slug)')).toBe(true);
  });
  it('matches `Merge Idea: x`', () => { expect(isFilingSubject('Merge Idea: x (slug)')).toBe(true); });
  it('accepts an optional leading sha (7 to 40 hex) and surrounding whitespace', () => {
    expect(isFilingSubject('1a835c7 File x (slug)')).toBe(true);
    expect(isFilingSubject(`${'a'.repeat(40)} Merge Merge follow-up filing (slug)`)).toBe(true);
    expect(isFilingSubject('  File x (slug)  ')).toBe(true);
  });
  it('is case-insensitive', () => {
    expect(isFilingSubject('FILE x')).toBe(true);
    expect(isFilingSubject('idea: x')).toBe(true);
    expect(isFilingSubject('merge MERGE Follow-Up Filing')).toBe(true);
  });
  it('does not match a normal fix or merge subject', () => {
    expect(isFilingSubject('Fix y (slug)')).toBe(false);
    expect(isFilingSubject('1a835c739 Fix y (slug)')).toBe(false);
    expect(isFilingSubject('Merge slug (slug)')).toBe(false);
    expect(isFilingSubject('Unit-test file handling (slug)')).toBe(false);
  });
  it('does not match without the separating space or the filing words', () => {
    expect(isFilingSubject('Filex')).toBe(false);
    expect(isFilingSubject('Idea:x')).toBe(false);
    expect(isFilingSubject('follow-up filing')).toBe(false);
    expect(isFilingSubject('abc12 File x')).toBe(false);
  });
});
