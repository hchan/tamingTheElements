import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('help.css Jump to chips', () => {
  it('lays the chips out in three shrinkable columns on 800 px windows (no clipping)', () => {
    const css = readFileSync(resolve(import.meta.dirname, '../../src/ui/styles/help.css'), 'utf8');
    const m = /@media \(min-width: 521px\) and \(max-width: 900px\)[^{]*\{([\s\S]*?)\n\}/.exec(css);
    expect(m).not.toBeNull();
    expect(m?.[1]).toMatch(/\.helpJump \{\s*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/);
    expect(m?.[1]).toMatch(/\.helpJumpBtn \{\s*min-width: 0;/);
  });

  it('wraps the chips for a mouse in a short window, such as browser zoom (a vertical wheel cannot scroll a sideways row)', () => {
    const css = readFileSync(resolve(import.meta.dirname, '../../src/ui/styles/help.css'), 'utf8');
    const m = /@media \(max-height: 500px\) and \(orientation: landscape\) and \(pointer: fine\) \{([\s\S]*?)\n\}/.exec(css);
    expect(m).not.toBeNull();
    expect(m?.[1]).toMatch(/\.helpJump \{\s*flex-wrap: wrap;/);
    expect(m?.[1]).toMatch(/\.helpJump::after \{\s*display: none;/);
  });
});
