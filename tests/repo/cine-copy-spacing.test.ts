import { describe, expect, it } from 'vitest';
import { CALL_OF_THE_TAMER_SCRIPT } from '../../src/game/cinematics/scripts/call-of-the-tamer';
import { DISTURBANCE_SCRIPT } from '../../src/game/cinematics/scripts/disturbance';
import { PRIA_SCRIPT } from '../../src/game/cinematics/scripts/pria';
import { RESTORING_BALANCE_SCRIPT } from '../../src/game/cinematics/scripts/restoring-balance';

/** Every string in a script (copy and ids alike), with its path, so a failure names the offender. */
function strings(v: unknown, path: string, out: [string, string][]): [string, string][] {
  if (typeof v === 'string') out.push([path, v]);
  else if (Array.isArray(v)) v.forEach((x, i) => strings(x, `${path}[${String(i)}]`, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) strings(x, `${path}.${k}`, out);
  return out;
}

describe('cinematic script copy spacing', () => {
  for (const s of [CALL_OF_THE_TAMER_SCRIPT, DISTURBANCE_SCRIPT, PRIA_SCRIPT, RESTORING_BALANCE_SCRIPT]) {
    it(`${s.id} has no two spaces in a row`, () => {
      const bad = strings(s, s.id, []).filter(([, t]) => / {2}/.test(t));
      expect(bad).toEqual([]);
    });
  }
});

// KNOWN-BUG:story-text-slips (fixed on purpose): the legacy lines had two words swapped, a missing article and a missing full stop.
describe('cinematic script copy slips', () => {
  it('reads "the power of the elements"', () => {
    expect(CALL_OF_THE_TAMER_SCRIPT.caption.text).toContain('wield the power of the elements:');
  });

  it('has its article and its full stop', () => {
    expect(RESTORING_BALANCE_SCRIPT.caption.text).toContain('and a chance to unravel');
    expect(DISTURBANCE_SCRIPT.caption.text).toMatch(/throughout the land\.$/);
  });
});
