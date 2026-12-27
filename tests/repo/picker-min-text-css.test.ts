import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';
import { readCssNoComments } from './css-source';
const css = readCssNoComments('src/ui/styles/picker-min-text.css');

describe('Versus / World Tour picker text stays at least 14 px on desktop (picker QA sweep at 1280x720 and 1920x1080)', () => {
  it('floors the hero panel key hints, descriptions, group headers, chips and stack text', () => {
    const m = /([^{}]*)\{\s*font-size:\s*max\(14px,\s*var\(--pmt-em,\s*0\.85em\)\);\s*\}/.exec(css);
    expect(m, 'shared floor rule').not.toBeNull();
    for (const sel of ['.heroKey', '.heroAbilityDesc', '.heroAbilitiesTitle', '.heroStyleWord', '.heroBlurb', '.heroGroup', '.vsChip', '.tsNext', '.vsAbility',".heroTile[aria-disabled='true']::after", '.heroTileDone']) {
      expect(m?.[1], sel).toContain(sel);
    }
  });
  it('keeps the old em ratio per element (no shrink above 14 px)', () => {
    expect(css).toMatch(/\.heroAbilityDesc \{ --pmt-em: 0\.75em; \}/);
    expect(css).toMatch(/\.heroKey \{ --pmt-em: 0\.85em; \}/);
    expect(css).toMatch(/\.heroTileDone \{ --pmt-em: 0\.65em; \}/);
  });
  it('Versus tile names get a 14 px floor outside the wide-window rule', () => {
    expect(css).toMatch(/#arcadePick \.heroGrid\[data-cols\] \.heroTileName\.heroTileName \{\s*font-size:\s*max\(14px,\s*0\.85em\)/);
  });
  it('six-column tiles drop the margin and slim the stripe so long names (Sindarosa) fit (idea-b60)', () => {
    const m = /\.heroGrid\[data-cols='6'\] button\.menuButton\.heroTile \{([^}]*)\}/.exec(css);
    expect(m?.[1]).toMatch(/border-left-width:\s*3px/);
    expect(m?.[1]).toMatch(/margin-inline:\s*0/);
    expect(m?.[1]).toMatch(/padding-inline:\s*0/);
  });
  it('six-column tiles anchor the pick badges to the left edge so "You 1" is not clipped at 1280x720 (first-evening rehearsal)', () => {
    const m = /\.heroGrid\[data-cols='6'\] :is\(\.vsFlags, \.vsCursors\) \{([^}]*)\}/.exec(css);
    expect(m, 'six-column badge rule').not.toBeNull();
    expect(m?.[1]).toMatch(/left:\s*1px/);
    expect(m?.[1]).toMatch(/right:\s*auto/);
    expect(m?.[1]).toMatch(/flex-wrap:\s*wrap/);
    expect(css).toMatch(/\.heroGrid\[data-cols='6'\] \.vsChip \{[^}]*padding-inline:\s*0\.15em/);
  });
  it('stack ability chips stay one line with an ellipsis so slot 3 stays above the Fight bar at 720p', () => {
    const m = /\.teamStack \.vsAbility \{([^}]*white-space[^}]*)\}/.exec(css);
    expect(m?.[1]).toMatch(/white-space:\s*nowrap/);
    expect(m?.[1]).toMatch(/text-overflow:\s*ellipsis/);
  });
  it('is loaded by both pickers', () => {
    for (const f of ['tour.ts', 'arcade-versus.ts']) {
      expect(readFileSync(resolve(root, 'src/ui/screens', f), 'utf8')).toContain("import '../styles/picker-min-text.css';");
    }
  });
});
