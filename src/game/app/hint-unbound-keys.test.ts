import { describe, expect, it } from 'vitest';
import { ARCADE_SNAG_SLOT } from '@core/index';
import { DEFAULT_BINDINGS, type Bindings } from '../platform/input/bindings';
import { firstRunLines, firstRunShortLine } from './first-run-hint';
import { tourKeysDesktop } from './tour-controls';

/** An action whose keys were all taken by others (Key Bindings can leave it empty) is not named while another key does the same. */
const noSnagKey: Bindings = { ...DEFAULT_BINDINGS, capture: [] };
const noCleanseKey: Bindings = { ...DEFAULT_BINDINGS, cleanse: [] };

describe('first-fight card with an action left unbound', () => {
  it.each([0, 1])('names only the attack key that throws Snag (box %i)', (slot) => {
    for (const text of [firstRunLines(noSnagKey, true, slot).join(' '), firstRunShortLine(noSnagKey, true, true, undefined, slot)]) {
      expect(text).toContain('Snag');
      expect(text).not.toContain('unbound');
    }
  });

  it('says Snag is unbound when nothing throws it', () => {
    expect(firstRunLines(noSnagKey, true).join(' ')).toContain('Snag with unbound');
  });

  it('names the extra Cleanse key when the main one is gone', () => {
    expect(firstRunLines(noCleanseKey).join(' ')).toContain('press \\ to Cleanse');
  });
});

describe('the World Tour stage card with an action left unbound', () => {
  const chips = (b: Bindings, lead: string) => tourKeysDesktop(b, lead, true).flat();

  it('names the extra Cleanse key', () => {
    expect(chips(noCleanseKey, 'fiara').find((c) => c.action === 'Cleanse')?.keys).toEqual(['\\']);
  });

  it('shows no unbound cap beside the attack key that throws Snag', () => {
    const lead = Object.keys(ARCADE_SNAG_SLOT)[0] ?? '';
    const snag = chips(noSnagKey, lead).find((c) => c.action === 'Snag');
    expect(snag?.keys).toHaveLength(1);
    expect(snag?.keys).not.toContain('unbound');
  });
});
