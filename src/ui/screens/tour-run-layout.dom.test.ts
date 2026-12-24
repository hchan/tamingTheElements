// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { tourStageChip } from './tour';
import { mapLayout, tourMapView } from './tour-map';

/**
 * Four layout faults seen in the screenshots of a whole World Tour run at 1280x720 (tour-full-run-check-1224). happy-dom has no
 * layout, so each test pins the style that fixes it.
 */
const readCss = async (path: string): Promise<string> => {
  const fsSpecifier = 'node:fs';
  const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as {
    readFileSync: (p: string, encoding: 'utf8') => string;
  };
  return readFileSync(path, 'utf8');
};

describe('World Tour run layout', () => {
  it('puts the fight stage chip in the right corner: the action bar starts at the left edge and ends near x 1030 of 1280', () => {
    const chip = tourStageChip(2, 9, 3);
    expect(chip.style.left).toBe('');
    expect(chip.style.right).toBe('8px');
  });

  it('keeps the first map label whole: "1 Air (Cleared)" is centred 30 units from the edge and is wider than that', () => {
    const svg = tourMapView(mapLayout(['air', 'earth'], 1, false), true).querySelector('svg');
    expect(svg?.style.overflow).toBe('visible');
  });

  it('never breaks a teammate name mid-word in the stage card ("SINDAROS / A")', async () => {
    const css = await readCss('public/assets/css/tour-stage-fit.css');
    const rule = /#tourStage \.tsTeam \.tsMine \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toContain('min-width: min-content');
  });

  it('dims the dead Continue button on the last defeat card (it looked the same as a live one)', async () => {
    const css = await readCss('src/ui/styles/tour-pick.css');
    const rule = /#tourLost button\.menuButton:disabled \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toContain('opacity');
  });
});
