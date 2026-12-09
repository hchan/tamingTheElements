import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';
const css = readFileSync(resolve(root, 'src/ui/styles/picker-min-text.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function rule(selector: string): string {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = new RegExp(`${esc}\\s*\\{([^}]*)\\}`).exec(css);
  return m?.[1] ?? '';
}

describe('Versus stack ability chips wrap instead of overflowing or clipping', () => {
  it('lets the chips wrap inside the card in #arcadePick', () => {
    const chip = rule('#menu #arcadePick .teamStack .vsAbility');
    expect(chip).toMatch(/white-space:\s*normal/);
    expect(chip).toMatch(/overflow:\s*visible/);
    expect(chip).toMatch(/overflow-wrap:\s*break-word/);
    const group = rule('#menu #arcadePick .teamStack .vsAbilities');
    expect(group).toMatch(/flex-wrap:\s*wrap/);
    expect(group).toMatch(/max-width:\s*100%/);
  });
  it('lets the flex columns shrink', () => {
    expect(rule('#menu #arcadePick .teamStack :is(.tsCol, .tsDetail, .tsRow)')).toMatch(/min-width:\s*0/);
  });
  it('leaves World Tour on the one-line ellipsis rule', () => {
    expect(css).toMatch(/:is\(#arcadePick, #tourPick\) \.teamStack \.vsAbility \{[^}]*nowrap/);
  });
});
