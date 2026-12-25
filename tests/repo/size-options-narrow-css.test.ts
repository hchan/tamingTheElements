import { describe, expect, it } from 'vitest';

import { readCssNoComments } from './css-source';

/* size-options-truth-check-1224: faults seen in real-browser pictures at other Display Sizes, window sizes and browser zoom.
   These pin the rules only; whether a screen really fits is something only a browser can show (jsdom has no layout). */
const tour = readCssNoComments('src/ui/styles/tour-pick.css');
const compact = readCssNoComments('src/ui/styles/picker-compact.css');
const controls = readCssNoComments('src/ui/styles/main/02-menu-controls.css');
const help = readCssNoComments('src/ui/styles/main/23-help-polish.css');

describe('pickers and Replay Viewer at other sizes', () => {
  it('World Tour picker is never narrower than 1200px when the window has it (smaller Display Sizes clipped hero names)', () => {
    expect(tour).toMatch(/#menu #tourPick \{\s*max-width: min\(100%, max\(44em, 1200px\)\);\s*\}/);
  });

  it('Versus option buttons wrap inside their column at every width', () => {
    const base = compact.slice(0, compact.indexOf('@media'));
    expect(base).toMatch(/#menu #arcadePick \.vsOptGrid \.vsSegmented \{[^}]*flex-wrap: wrap;/);
    expect(compact).not.toMatch(/\.vsSegmented[^{}]*\{[^}]*flex-wrap: nowrap/);
  });

  it('Versus hero grid has three columns between 1001 and 1239px', () => {
    expect(compact).toMatch(
      /@media \(min-width: 1001px\) and \(max-width: 1239px\) \{\s*#menu #arcadePick \.heroGrid\[data-cols='6'\] \{\s*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/,
    );
  });

  it('Replay Viewer bar stops short of the share buttons and scrolls in a short window', () => {
    const block = /@media \(max-height: 500px\) \{\s*#replayViewer \.replayBar \{([^}]*)\}/.exec(controls)?.[1];
    expect(block, 'short-window replay bar rule').toBeDefined();
    expect(block).toMatch(/max-height: calc\(100dvh - 128px\);/);
    expect(block).toMatch(/overflow-y: auto;/);
    expect(block).toMatch(/box-sizing: border-box;/);
  });

  it('hero panel name row wraps instead of running off the panel', () => {
    const block = /#menu \.heroHead \{([^}]*)\}/.exec(help)?.[1];
    expect(block).toMatch(/flex-wrap: wrap;/);
    expect(block).toMatch(/min-width: 0;/);
  });
});
