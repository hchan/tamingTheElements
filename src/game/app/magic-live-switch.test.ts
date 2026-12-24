import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SIM_FLAGS, characterId } from '@core/index';
import { DEMO_SETUP, demoMatch } from '../scenes/arena-logic';
import type { ArcadePick } from './arcade-pick';
import { arcadeSetup } from './arcade-setup';

// The game's match setups must read `MAGIC_ENABLED` (not a literal that happens to match it), so both values are injected.
const magic = vi.hoisted(() => ({ on: false }));
vi.mock('../../core/data/arcade-magic', async (orig) => {
  const real = await orig<typeof import('../../core/data/arcade-magic')>();
  return { ...real, get MAGIC_ENABLED() { return magic.on; } };
});

const pick: ArcadePick = { player: characterId('sindarosa'), enemy: characterId('pax'), level: 'normal' };

describe.each([false, true])('magic live switch %s', (on) => {
  beforeEach(() => { magic.on = on; });

  it('sets withMagic in the Arcade launch setup', () => {
    expect(arcadeSetup(pick, 1).flags.withMagic).toBe(on);
  });

  it('sets withMagic in the Arcade dev demo and leaves the plain demo alone', () => {
    expect(demoMatch(DEMO_SETUP, null, true).flags.withMagic).toBe(on);
    expect(demoMatch(DEMO_SETUP, null, false).flags.withMagic).toBe(false);
  });

  it('never changes the default flags', () => {
    expect(DEFAULT_SIM_FLAGS.withMagic).toBe(false);
  });
});
