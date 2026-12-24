import { describe, expect, it } from 'vitest';
import { Cmd } from '../../sim/commands';
import { TrapKind } from '../../data/arcade';
import { SHELL_OWNER } from '../../data/arcade-traps';
import { ARCADE_AI_SHELL_ON, ARCADE_AI_SHELL_WITHIN, shellPlantWanted } from './arcade-shell';

const own = { kind: TrapKind.spike, x: 0, y: 0, own: true, armIn: 0, left: 100 };
// Mirrors the call site in arcade.ts: a wanted shell plants (Cmd.trap), else nothing.
const press = (...a: Parameters<typeof shellPlantWanted>): number => (shellPlantWanted(...a) ? Cmd.trap : 0);

describe('shellPlantWanted', () => {
  it('is live by default (SIM_VERSION 177)', () => {
    expect(ARCADE_AI_SHELL_ON).toBe(true);
    expect(shellPlantWanted(SHELL_OWNER, 5, [])).toBe(true);
  });
  it('plants on an incoming shot with both flags on', () => {
    expect(press(SHELL_OWNER, ARCADE_AI_SHELL_WITHIN, [], true, true)).toBe(Cmd.trap);
  });
  it('does not plant with no shot, a late shot, either flag off, another hero or an own live shell', () => {
    expect(press(SHELL_OWNER, undefined, [], true, true)).toBe(0);
    expect(press(SHELL_OWNER, ARCADE_AI_SHELL_WITHIN + 1, [], true, true)).toBe(0);
    expect(press(SHELL_OWNER, 5, [], false, true)).toBe(0);
    expect(press(SHELL_OWNER, 5, [], true, false)).toBe(0);
    expect(press('fiara', 5, [], true, true)).toBe(0);
    expect(press(SHELL_OWNER, 5, [own], true, true)).toBe(0);
    expect(press(SHELL_OWNER, 5, [{ ...own, own: false }], true, true)).toBe(Cmd.trap);
  });
});
