import { describe, expect, it } from 'vitest';
import { caseTitles, droppedCases } from '../../tools/ci/dropped-test-cases';

const BASE = ["it('a', () => {});", "  it.fails('b', () => {});", 'test("c", () => {});'].join('\n');

describe('droppedCases', () => {
  it('lists titles', () => {
    expect(caseTitles(BASE)).toEqual(['a', 'b', 'c']);
  });
  it('flags a case lost in a conflict resolution', () => {
    expect(droppedCases(BASE, "it('a', () => {});\ntest(\"c\", () => {});")).toEqual(['b']);
  });
  it('does not flag added cases or a reorder', () => {
    expect(droppedCases(BASE, `it('new', () => {});\n${BASE}`)).toEqual([]);
    expect(droppedCases(BASE, [...BASE.split('\n')].reverse().join('\n'))).toEqual([]);
  });
  it('flags a lost duplicate title', () => {
    expect(droppedCases("it('x', f);\nit('x', f);", "it('x', f);")).toEqual(['x']);
  });
});
