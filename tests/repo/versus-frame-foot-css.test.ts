import { describe, expect, it } from 'vitest';
import { readCssNoComments } from './css-source';

const css = readCssNoComments('src/ui/styles/main/15-picker-720p.css');

// screens-at-common-sizes-1227: at 1920x1080 only the empty foot of the Versus frame was below the fold, yet "More below" showed.
// The geometry itself is checked in tests/e2e/picker-bar.spec.ts.
describe('Versus frame foot on desktop', () => {
  const desktop = /@media \(min-width: 1001px\) and \(pointer: fine\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';

  it('drops the empty space under the fighters', () => {
    const frame = /#menu #arcadePick \.vsForm \.vsFieldset \{([^}]*)\}/.exec(desktop)?.[1] ?? '';
    expect(frame).toMatch(/margin-bottom:\s*0;/);
    expect(frame).toMatch(/padding-bottom:\s*4px;/);
  });

  it('keeps the hint lines free of outer margins', () => {
    const line = /#menu #arcadePick \.vsHints \.heroHint:not\(\[hidden\]\) \{([^}]*)\}/.exec(desktop)?.[1] ?? '';
    expect(line).toMatch(/margin-block:\s*0;/);
  });
});
