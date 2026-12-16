import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
// @ts-expect-error .mts helper outside src
import { parseSnagTrapMode } from '../../tools/sim/snag-trap-mode.mts';

describe('parseSnagTrapMode', () => {
  it.each(['snag', 'teams', 'partners'])('accepts %s', (m) => {
    expect(parseSnagTrapMode([m, '2', '4', 'out.json'])).toEqual({ ok: true, mode: m });
  });
  it.each([undefined, '', 'snagg', '--bogus-zz', 'Snag'])('rejects mode %j', (m) => {
    const r = parseSnagTrapMode([m]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.usage).toMatch(/usage/);
  });
  it('rejects a flag-like output path', () => {
    expect(parseSnagTrapMode(['snag', '4', '--bogus']).ok).toBe(false);
    expect(parseSnagTrapMode(['teams', '2', '4', '--bogus']).ok).toBe(false);
    expect(parseSnagTrapMode(['partners', '2', '4', '--x']).ok).toBe(false);
  });
  it('CLI exits 2 with usage on stderr for a bad mode', () => {
    const r = spawnSync('npx', ['tsx', 'tools/sim/snag-trap-teams.mts', '--bogus-zz'], { encoding: 'utf8', timeout: 180_000 });
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/usage/);
    expect(r.stdout).not.toMatch(/done/);
  });
});
