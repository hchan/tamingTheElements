import { describe, expect, it } from 'vitest';
import { TrapKind } from '@core/index';
import { TRAP_CONTRAST_DEFAULT, TRAP_CONTRAST_EARTH, trapContrast } from './trap-contrast';
import { paintTrap } from './trap-paint';

interface Call {
  fn: string;
  args: unknown[];
}
/** A Graphics stand-in that records every call (chainable). */
function recorder(): { g: never; calls: Call[] } {
  const calls: Call[] = [];
  const g: unknown = new Proxy(
    {},
    {
      get:
        (_t, fn: string) =>
        (...args: unknown[]) => {
          calls.push({ fn, args });
          return g;
        },
    },
  );
  return { g: g as never, calls };
}
const PHASE = { arm: 1, t: 1, urgency: 0 };

describe('trap decal contrast', () => {
  it('earth gets a deeper stain and a firmer outline than the other traps', () => {
    expect(trapContrast(TrapKind.spike)).toBe(TRAP_CONTRAST_EARTH);
    expect(trapContrast(TrapKind.fireBomb)).toBe(TRAP_CONTRAST_DEFAULT);
    expect(TRAP_CONTRAST_EARTH.stainAlpha).toBeGreaterThan(TRAP_CONTRAST_DEFAULT.stainAlpha);
    expect(TRAP_CONTRAST_EARTH.outlineWidth).toBeGreaterThan(TRAP_CONTRAST_DEFAULT.outlineWidth);
  });

  it('the armed earth decal paints a dark outline ellipse of the earth width and alpha under the rim', () => {
    const under = recorder();
    paintTrap(under.g, recorder().g, TrapKind.spike, 0, 0, PHASE, 1, 0xc89650);
    const i = under.calls.findIndex((c) => c.fn === 'lineStyle' && c.args[0] === TRAP_CONTRAST_EARTH.outlineWidth && c.args[1] === TRAP_CONTRAST_EARTH.outlineColor);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(under.calls[i]?.args[2]).toBe(TRAP_CONTRAST_EARTH.outlineAlpha);
    expect(under.calls[i + 1]?.fn).toBe('strokeEllipse');
    const stain = under.calls.find((c) => c.fn === 'fillStyle' && c.args[0] === 0x0c0907);
    expect(stain?.args[1]).toBe(TRAP_CONTRAST_EARTH.stainAlpha);
  });
});
