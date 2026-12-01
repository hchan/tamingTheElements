import { describe, expect, it } from 'vitest';
import { parseProbeArgs } from '../../tools/sim/wall-pin-probe';

describe('parseProbeArgs (wall-pin probe)', () => {
  it.each(['abc', '', '0', '-1', '1e2', '0x2', '1.5'])('rejects --seeds %j naming the flag', (v) => {
    const r = parseProbeArgs(['--seeds', v]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('--seeds');
  });
  it.each(['abc', '', '0', '6', '1e1'])('rejects --level %j naming the flag', (v) => {
    const r = parseProbeArgs(['--level', v]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('--level');
  });
  it('rejects a bad scripted p1 level', () => {
    const r = parseProbeArgs(['--p1', 'scripted:x']);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('--p1');
  });
  it('accepts valid values', () => {
    const r = parseProbeArgs(['--seeds', '3', '--level', '2', '--p1', 'scripted:3']);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.args).toMatchObject({ seeds: 3, level: 2, p1Level: 3 });
  });
  it('defaults', () => {
    const r = parseProbeArgs([]);
    expect(r.ok && r.args.seeds === 6 && r.args.level === 4 && r.args.p1Level === -1).toBe(true);
  });
});
