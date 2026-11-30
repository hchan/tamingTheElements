import { describe, expect, it } from 'vitest';
import { invalidJsonFiles, isCheckedJsonPath } from '../../tools/ci/merge-queue-pure';

describe('merge:queue JSON validation', () => {
  it('names a ledger with a trailing comma', () => {
    const msgs = invalidJsonFiles([{ path: 'tools/ci/owed-reruns.json', text: '{"a":[1,],}' }]);
    expect(msgs).toHaveLength(1);
    expect(msgs[0]).toContain('tools/ci/owed-reruns.json');
  });
  it('accepts valid JSON and ignores unchecked paths', () => {
    expect(invalidJsonFiles([{ path: 'tools/ci/x.json', text: '{"a":1}' }, { path: 'package.json', text: '{,' }])).toEqual([]);
  });
  it('checks tools/ci and tests/fixtures only', () => {
    expect(isCheckedJsonPath('tests/fixtures/balance/a.json')).toBe(true);
    expect(isCheckedJsonPath('tools/ci/sub/a.json')).toBe(false);
  });
});
