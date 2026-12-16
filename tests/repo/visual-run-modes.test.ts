import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { cleansOutput, VISUAL_MODES, visualPlaywrightArgs } from '../../tools/visual/run-modes';

describe('visualPlaywrightArgs', () => {
  it.each([
    ['capture', ['--project=capture', '--project=videos']],
    ['pacing', ['--project=pacing']],
    ['abilities', ['--project=abilities']],
    ['stills', ['--project=stills']],
    ['regress', ['--project=regression']],
    ['update', ['--project=regression', '--update-snapshots']],
  ])('maps %s', (mode, args) => {
    expect(visualPlaywrightArgs(mode)).toEqual(args);
  });

  it('returns undefined for an unknown mode', () => {
    expect(visualPlaywrightArgs('nope')).toBeUndefined();
    expect(visualPlaywrightArgs('')).toBeUndefined();
    expect(visualPlaywrightArgs('toString')).toBeUndefined();
  });

  it('only update passes --update-snapshots', () => {
    const withUpdate = VISUAL_MODES.filter((m) => visualPlaywrightArgs(m)?.includes('--update-snapshots') === true);
    expect(withUpdate).toEqual(['update']);
  });
});

describe('cleansOutput', () => {
  it('is true only for capture', () => {
    expect(VISUAL_MODES.filter(cleansOutput)).toEqual(['capture']);
    expect(cleansOutput('unknown')).toBe(false);
  });
});

describe('package.json visual scripts', () => {
  it('every visual:* script names a known mode', () => {
    const pkg = JSON.parse(readFileSync(resolve(__dirname, '../../package.json'), 'utf8')) as { scripts: Record<string, string> };
    const visual = Object.entries(pkg.scripts).filter(([k]) => k.startsWith('visual:'));
    expect(visual.length).toBeGreaterThan(0);
    for (const [name, cmd] of visual) {
      const m = /tools\/visual\/run\.ts (\w+)/.exec(cmd);
      expect(m, name).not.toBeNull();
      const args = visualPlaywrightArgs(m?.[1] ?? '');
      expect(Array.isArray(args) && args.length > 0 && args.every((a) => a !== ''), name).toBe(true);
    }
  });
});
