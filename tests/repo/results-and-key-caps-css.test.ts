import { describe, expect, it } from 'vitest';
import { readCssNoComments } from './css-source';

const matchEnd = readCssNoComments('src/ui/styles/match-end.css');
const polish = readCssNoComments('src/ui/styles/main/23-help-polish.css');

// Both seen in real-game screenshots (unpictured-screens-1227).
describe('results page action buttons', () => {
  // `button.menuButton` has a right margin, which pushed the column off centre and onto the panel's left edge.
  it('drop the menu button side margins, so they sit centred', () => {
    const rule = /(?:^|\n)\.matchEndActions \.menuButton \{([^}]*)\}/.exec(matchEnd)?.[1] ?? '';
    expect(rule).toMatch(/margin-inline:\s*0;/);
  });

  it('keep clear of the panel edges on desktop', () => {
    const desktop = /@media \(min-width: 481px\) and \(min-height: 481px\) \{([\s\S]*?)\n\}/.exec(matchEnd)?.[1] ?? '';
    const rule = /\.matchEndActions \{([^}]*)\}/.exec(desktop)?.[1] ?? '';
    expect(rule).toMatch(/padding-inline:\s*16px;/);
    expect(rule).toMatch(/box-sizing:\s*border-box;/);
  });
});

describe('tour card key caps', () => {
  // With no box the two tag keys read as the number "90".
  it('draws each key as its own cap', () => {
    const rule = /#menu \.tourKey kbd \{([^}]*)\}/.exec(polish)?.[1] ?? '';
    expect(rule).toMatch(/border:\s*1px solid/);
    expect(rule).toMatch(/padding:\s*0 0\.25em;/);
  });
});
