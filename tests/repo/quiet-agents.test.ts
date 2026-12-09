import { describe, expect, it } from 'vitest';
import { findQuiet, parseArgs } from '../../tools/dev/quiet-agents';

describe('quiet-agents', () => {
  const now = 1_000_000_000;
  it('lists only .output files at least N minutes old, oldest first', () => {
    const r = findQuiet(
      [
        { name: 'a1.output', mtimeMs: now - 20 * 60000 },
        { name: 'b2.output', mtimeMs: now - 5 * 60000 },
        { name: 'c3.output', mtimeMs: now - 40 * 60000 },
        { name: 'd4.txt', mtimeMs: now - 99 * 60000 },
      ],
      now,
      15,
    );
    expect(r).toEqual([
      { id: 'c3', ageMin: 40 },
      { id: 'a1', ageMin: 20 },
    ]);
  });
  it('parses --minutes, dir arg and env', () => {
    expect(parseArgs(['--minutes', '30', '/x'], {})).toEqual({ dir: '/x', minutes: 30 });
    expect(parseArgs([], { TTE_AGENT_TASKS_DIR: '/e' })).toEqual({ dir: '/e', minutes: 15 });
    expect(parseArgs(['--minutes=abc'], {}).minutes).toBe(15);
  });
  it('rejects zero, empty, negative, hex and exponent --minutes', () => {
    for (const bad of ['', '0', '0.0', '-5', '0x10', '1e3', ' ', 'Infinity', '1'.padEnd(400, '0'), '1'.padEnd(400, '0') + '.5']) {
      expect(parseArgs(['--minutes', bad], {}).minutes, `--minutes ${JSON.stringify(bad)}`).toBe(15);
      expect(parseArgs([`--minutes=${bad}`], {}).minutes, `--minutes=${JSON.stringify(bad)}`).toBe(15);
    }
    expect(parseArgs(['--minutes'], {}).minutes).toBe(15);
    expect(parseArgs(['--minutes', '7.5'], {}).minutes).toBe(7.5);
  });
  it('throws on unknown flags and treats an empty env dir as unset', () => {
    expect(() => parseArgs(['--min', '30'], {})).toThrow(/Unknown argument: --min/);
    expect(() => parseArgs(['--minutes', '--bogus'], {})).toThrow(/--bogus/);
    expect(parseArgs([], { TTE_AGENT_TASKS_DIR: '' }).dir).toBeNull();
    expect(parseArgs(['--minutes'], {}).minutes).toBe(15);
  });
});
