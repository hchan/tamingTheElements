import { describe, expect, it } from 'vitest';
import { BAKE_VERSION } from '../../tools/assets/bake-rig-types';
import { bakerSourceFiles, bakerSourceHash, readPin } from '../../tools/assets/bake-source-hash';

const RECORD = 'pnpm exec tsx tools/assets/bake-source-hash.ts --record';

describe('baker source pin', () => {
  it('covers the baker modules', () => {
    expect(bakerSourceFiles()).toContain('bake-rig.ts');
    expect(bakerSourceFiles()).toContain('bake-rig-render.ts');
  });

  it('baker code changed only together with a BAKE_VERSION bump (or a deliberate re-record)', () => {
    const pin = readPin();
    if (bakerSourceHash() === pin.sourceHash && pin.bakeVersion === BAKE_VERSION) return;
    const msg =
      pin.bakeVersion === BAKE_VERSION
        ? `Baker source changed but BAKE_VERSION is still ${String(BAKE_VERSION)}: stale bakes would pass \`assets:bake --check\`. Bump BAKE_VERSION in tools/assets/bake-rig-types.ts, re-bake (pnpm assets:bake), then run \`${RECORD}\`. If the change cannot alter pixels, just run \`${RECORD}\`.`
        : `BAKE_VERSION is ${String(BAKE_VERSION)} but the pin records ${String(pin.bakeVersion)}: run \`${RECORD}\` after re-baking.`;
    expect.fail(msg);
  });
});
