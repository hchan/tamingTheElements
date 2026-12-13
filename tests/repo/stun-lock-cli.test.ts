import { spawnSync } from 'node:child_process';
import { parseTeamSize } from '../../tools/sim/stun-lock';
import { describe, expect, it } from 'vitest';

const run = (...args: string[]) =>
  spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/sim/stun-lock.ts', ...args], { encoding: 'utf8', timeout: 120000 });

describe('tools/sim/stun-lock.ts --ai-level', () => {
  it('rejects an AI level outside 1..5 with exit 2', () => {
    const r = run('--ai-level', '6');
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--ai-level');
  });
});

describe('tools/sim/stun-lock.ts --team-size', () => {
  it.each(['3', 'abc', '02'])('rejects --team-size %s with exit 2 naming the flag', (v) => {
    const r = run('--team-size', v);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--team-size');
    expect(r.stdout).toBe('');
  });

  it.each([[undefined, 1], ['1', 1], ['2', 2]] as const)('parseTeamSize(%s) is %i', (raw, size) => {
    expect(parseTeamSize(raw)).toBe(size);
  });
});
