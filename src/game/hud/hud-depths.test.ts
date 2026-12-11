import { describe, expect, it } from 'vitest';
import { CHROME_BACK, CHROME_FRONT, HUD_LABEL, HUD_NOTICE, HUD_TEXT } from './hud-depths';

describe('hud-depths', () => {
  it('orders the layers back to front', () => {
    expect(CHROME_BACK).toBeLessThan(CHROME_FRONT);
    expect(CHROME_FRONT).toBeLessThan(HUD_TEXT);
    expect(HUD_TEXT).toBeLessThan(HUD_LABEL);
    expect(HUD_LABEL).toBeLessThan(HUD_NOTICE);
  });
});
