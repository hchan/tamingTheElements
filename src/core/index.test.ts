import { describe, expect, it } from 'vitest';
import * as core from './index';
import { SIM_VERSION } from './index';

describe('core public API', () => {
  it('exposes a positive integer SIM_VERSION', () => {
    expect(Number.isInteger(SIM_VERSION)).toBe(true);
    expect(SIM_VERSION).toBeGreaterThan(0);
  });

  it('exports all eleven trap flags and owners', () => {
    expect(core.STONE_SHELL_ENABLED).toBeTypeOf('boolean');
    expect(core.GNARLROOT_ENABLED).toBeTypeOf('boolean');
    expect(core.SHELL_OWNER).toBe('rokcore');
    expect(core.GNARL_OWNER).toBe('treenoc');
    expect(core.CHIME_OWNER).toBe('echo');
    expect(core.DEVIL_OWNER).toBe('cyclonius');
    expect(core.FLUTTER_OWNER).toBe('fiara');
  });

  it('exports the delayed hyper data', () => {
    expect(core.DELAYED_HYPER_ENABLED).toBeTypeOf('boolean');
    expect(core.DELAYED_HYPER_WINDOW_TICKS).toBe(50);
    expect(core.DELAYED_HYPER_COST_BY_LEVEL).toHaveLength(3);
  });
});
