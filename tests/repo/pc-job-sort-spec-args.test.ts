import { describe, expect, it } from 'vitest';
import { sortSpecArgs } from '../../tools/ci/pc-job';

describe('sortSpecArgs', () => {
  it('sorts plain spec positionals', () => {
    expect(sortSpecArgs(['b.spec.ts', 'a.spec.ts'])).toEqual(['a.spec.ts', 'b.spec.ts']);
  });
  it('keeps the value of an option without = in place', () => {
    expect(sortSpecArgs(['--grep', 'foo', 'b.spec.ts', 'a.spec.ts'])).toEqual(['--grep', 'foo', 'a.spec.ts', 'b.spec.ts']);
  });
  it('leaves --opt=value untouched', () => {
    expect(sortSpecArgs(['--project=x', 'b.spec.ts', 'a.spec.ts'])).toEqual(['--project=x', 'a.spec.ts', 'b.spec.ts']);
  });
  it('does not let a boolean flag swallow the next spec', () => {
    expect(sortSpecArgs(['--headed', 'b.spec.ts', 'a.spec.ts'])).toEqual(['--headed', 'a.spec.ts', 'b.spec.ts']);
  });
});
