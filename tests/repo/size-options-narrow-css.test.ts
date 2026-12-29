import { describe, expect, it } from 'vitest';

import { readCssNoComments } from './css-source';

/* size-options-truth-check-1224: faults seen in real-browser pictures at other Display Sizes, window sizes and browser zoom.
   These pin the rules only; whether a screen really fits is something only a browser can show (jsdom has no layout). */
const tour = readCssNoComments('src/ui/styles/tour-pick.css');
const compact = readCssNoComments('src/ui/styles/picker-compact.css');
const controls = readCssNoComments('src/ui/styles/main/02-menu-controls.css');
const help = readCssNoComments('src/ui/styles/main/23-help-polish.css');
const dnd = readCssNoComments('src/ui/styles/main/09-picker-dnd.css');
const layout = readCssNoComments('src/ui/styles/main/11-picker-layout.css');
const firstRun = readCssNoComments('src/ui/styles/main/10-help-first-run.css');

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
    // Two fifths, not all but 128px: the arena is sized to end where the bar starts, so the bar cap is the arena floor.
    expect(block).toMatch(/max-height: 40dvh;/);
    expect(block).toMatch(/overflow-y: auto;/);
    expect(block).toMatch(/box-sizing: border-box;/);
  });

  it('hero panel name row wraps instead of running off the panel', () => {
    const block = /#menu \.heroHead \{([^}]*)\}/.exec(help)?.[1];
    expect(block).toMatch(/flex-wrap: wrap;/);
    expect(block).toMatch(/min-width: 0;/);
  });
});

/* size-access-leftovers-1227: the 640x360 (200% zoom) faults and the badge poke. */
describe('short and narrow windows', () => {
  it('the two-column Versus stage outranks the six-per-row rule, which made the Computer stack 84px wide', () => {
    expect(dnd).toMatch(/@media \(max-width: 1000px\) \{\s*#menu #arcadePick \.vsStage \{\s*grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\);/);
  });

  it('Versus hero grid has three columns up to 880px', () => {
    expect(compact).toMatch(
      /@media \(max-width: 880px\) \{\s*#menu #arcadePick \.heroGrid\[data-cols='6'\] \{\s*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/,
    );
  });

  it('the SUGGESTED tag fits its Versus row', () => {
    expect(compact).toMatch(/#menu #arcadePick \.teamStack \.tsRow \{\s*gap: 0\.35em;\s*padding-inline: 0\.3em;/);
  });

  it('the picker bar is one slim row with a short More cue', () => {
    const block = layout.slice(layout.indexOf('@media (max-height: 500px) and (max-width: 700px)'));
    expect(block).toMatch(/justify-content: flex-start;/);
    expect(block).toMatch(/content: 'More \\25BE' \/ '';/);
  });

  it('the first-fight card puts Got it beside the heading, clear of the fullscreen toggle', () => {
    const block = firstRun.slice(firstRun.indexOf('@media (max-height: 500px)'));
    expect(block).toMatch(/grid-template-columns: auto auto 1fr;/);
    expect(block).toMatch(/\.firstRunHint \.firstRunDone \{\s*grid-column: 2;\s*grid-row: 1;/);
  });

  it('the Replay Viewer bar is slim: small text and the heading on the buttons row', () => {
    const base = controls.slice(controls.indexOf('#replayViewer .replayBar {'), controls.indexOf('#storeNotice'));
    expect(base).toMatch(/^#replayViewer \.replayBar \{[^}]*font-size: max\(14px, 0\.75em\);/);
    expect(base).toMatch(/#replayViewer \.replayBar \.heading \{\s*width: auto;/);
  });
});
