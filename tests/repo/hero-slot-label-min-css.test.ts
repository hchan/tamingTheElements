import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';
const read = (f: string): string => readFileSync(resolve(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const fontSize = (css: string, selector: string): string | undefined => {
  const esc = selector.replace(/[.\\[\]()]/g, '\\$&');
  return new RegExp(`(?:^|\\})\\s*${esc}\\s*\\{([^}]*)\\}`, 'm').exec(css)?.[1]?.match(/font-size:\s*([^;]+);/)?.[1];
};

describe('hero slot label and tile style badge keep the 14 px desktop floor', () => {
  it('.heroSlotLabel is max(14px, 0.7em)', () => {
    expect(fontSize(read('src/ui/styles/main/08-hero-panel.css'), '.heroSlotLabel')).toBe('max(14px, 0.7em)');
  });
  it('.heroTile .heroStyle is max(14px, 13px)', () => {
    expect(fontSize(read('src/ui/styles/main/07-hero-grid.css'), '.heroTile .heroStyle')).toBe('max(14px, 13px)');
  });
});
