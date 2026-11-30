import { describe, expect, it } from 'vitest';
import { EXIT_INVALID_JSON, invalidJsonFiles, isCheckedJsonPath, jsonFilesToCheck } from '../../tools/ci/merge-queue-pure';
import { resolveBrief } from '../../tools/ci/mq-runner-pure';
import { RC_TABLE } from '../../tools/ci/mq-rc';
import { rcMeaning } from '../../tools/ci/mq-wait-pure';

describe('exit 10 wiring', () => {
  it('jsonFilesToCheck drops deleted and unchecked files', () => {
    expect(jsonFilesToCheck(['tools/ci/a.json', 'tools/ci/gone.json', 'src/x.ts'], (p) => p !== 'tools/ci/gone.json')).toEqual(['tools/ci/a.json']);
  });
  it('runner brief and wait report know rc 10', () => {
    expect(resolveBrief('b', 's', EXIT_INVALID_JSON, '')).toContain('invalid JSON');
    expect(rcMeaning(EXIT_INVALID_JSON)).toBe('invalid JSON (main reset)');
  });
  it('EXIT_INVALID_JSON differs from every other EXIT_* constant', () => {
    const others = RC_TABLE.filter((e) => e.name !== 'EXIT_INVALID_JSON').map((e) => e.code);
    expect(others.length).toBeGreaterThan(3);
    expect(others).not.toContain(EXIT_INVALID_JSON);
  });
});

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
