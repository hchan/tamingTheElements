import { describe, expect, it } from 'vitest';
import { osLocalMinutes } from '../../tools/ci/os-local-clock';

const fb = new Date(2026, 11, 1, 3, 4);
describe('osLocalMinutes', () => {
  it('reads minutes since midnight from the pinned runner', () => {
    expect(osLocalMinutes(() => '0830\n', fb)).toBe(510);
    expect(osLocalMinutes(() => '2359', fb)).toBe(1439);
  });
  it('falls back to the Date on garbage, out-of-range or a throwing runner', () => {
    expect(osLocalMinutes(() => 'nope', fb)).toBe(184);
    expect(osLocalMinutes(() => '2560', fb)).toBe(184);
    expect(osLocalMinutes(() => { throw new Error('no date'); }, fb)).toBe(184);
  });
  it('the real OS command returns a valid minute of day', () => {
    const m = osLocalMinutes();
    expect(m).toBeGreaterThanOrEqual(0);
    expect(m).toBeLessThan(1440);
  });
});
