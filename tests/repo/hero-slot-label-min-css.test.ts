import { describe, expect, it } from 'vitest';

import { readCssNoComments as read } from './css-source';
const fontSize = (css: string, selector: string): string | undefined => {
  const esc = selector.replace(/[.\\[\]()]/g, '\\$&');
  return new RegExp(`(?:^|\\})\\s*${esc}\\s*\\{([^}]*)\\}`, 'm').exec(css)?.[1]?.match(/font-size:\s*([^;]+);/)?.[1];
};

describe('hero tile style badge keeps the 14 px desktop floor', () => {
  it('.heroTile .heroStyle is max(14px, 13px)', () => {
    expect(fontSize(read('src/ui/styles/main/07-hero-grid.css'), '.heroTile .heroStyle')).toBe('max(14px, 13px)');
  });
  it('08 and 11 no longer carry the dead hero slot label and clear rules', () => {
    for (const f of ['src/ui/styles/main/08-hero-panel.css', 'src/ui/styles/main/11-picker-layout.css']) {
      expect(read(f)).not.toContain('.heroSlotLabel');
      expect(read(f)).not.toContain('heroSlotClear');
    }
  });
});
