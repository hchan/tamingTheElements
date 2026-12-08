import { describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseIntFlag, parseProbeArgs, readJsonFile } from '../../tools/sim/stalemate-probe';

describe('stalemate-probe numeric flags', () => {
  it.each(['x', '', '0', '9', '1e0', '0x2', '-1', ' 3', '3.0', '+3'])('rejects --ai-level %j naming the flag', (raw) => {
    expect(() => parseProbeArgs({ 'ai-level': raw })).toThrow(/--ai-level/);
  });
  it.each(['x', '', '0', '3', '1e0'])('rejects --team-size %j naming the flag', (raw) => {
    expect(() => parseProbeArgs({ 'team-size': raw })).toThrow(/--team-size/);
  });
  it('accepts valid levels and defaults', () => {
    expect(parseProbeArgs({})).toEqual({ aiLevel: 3, teamSize: 1 });
    expect(parseProbeArgs({ 'ai-level': '5', 'team-size': '2' })).toEqual({ aiLevel: 5, teamSize: 2 });
    expect(parseIntFlag('ai-level', '1', 1, 5, 3)).toBe(1);
  });
});

describe('stalemate-probe readJsonFile', () => {
  it('names the flag and path for a missing file', () => {
    expect(() => readJsonFile('/nonexistent.json', 'cases')).toThrow(/--cases.*nonexistent\.json/);
  });
  it('names the flag for a non-JSON file', () => {
    const dir = resolve(__dirname, '../../.scratch');
    mkdirSync(dir, { recursive: true });
    const f = resolve(dir, 'stalemate-not-json.json');
    writeFileSync(f, 'not json');
    expect(() => readJsonFile(f, 'cases')).toThrow(/--cases/);
  });
});
