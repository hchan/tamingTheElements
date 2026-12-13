import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { captureSummary, visualArgs } from '../../tools/visual/run-modes';

describe('visualArgs', () => {
  it('forwards extra args after the mode projects', () => {
    expect(visualArgs(['regress', '--grep', 'foo'])).toEqual({ args: ['--project=regression', '--grep', 'foo'] });
  });
  it('returns just the projects without extras', () => {
    expect(visualArgs(['pacing'])).toEqual({ args: ['--project=pacing'] });
  });
  it('errors on an unknown mode', () => {
    expect(visualArgs(['nope', '--x'])).toHaveProperty('error');
  });
  it('returns help for --help or -h in any position, or a missing mode', () => {
    for (const argv of [['capture', '--help'], ['--help'], ['-h'], ['regress', '--grep', 'x', '-h'], ['nope', '--help'], []]) {
      expect(visualArgs(argv)).toHaveProperty('help');
      expect(visualArgs(argv)).not.toHaveProperty('args');
    }
  });
  it('run.ts handles help before the clean step', () => {
    const src = readFileSync('tools/visual/run.ts', 'utf8');
    expect(src.indexOf("'help' in parsed")).toBeGreaterThan(-1);
    expect(src.indexOf("'help' in parsed")).toBeLessThan(src.indexOf('rmSync('));
    expect(src.indexOf("'help' in parsed")).toBeLessThan(src.indexOf('spawnSync' + '('));
  });
});

describe('captureSummary', () => {
  it('lists valid entries', () => {
    const raw = JSON.stringify({ entries: [{ file: 'a.png', note: 'n' }, { file: 'b.png', note: 'm' }] });
    const lines = captureSummary(raw, '/out');
    expect(lines[0]).toContain('2 screenshots');
    expect(lines).toContain('  a.png');
    expect(lines).toContain('  b.png');
  });
  it('warns once on bad JSON', () => {
    const lines = captureSummary('{oops', '/out');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/warning/i);
  });
  it('warns on missing or non-array entries', () => {
    expect(captureSummary('{}', '/out')).toHaveLength(1);
    expect(captureSummary('{"entries":3}', '/out')[0]).toMatch(/warning/i);
    expect(captureSummary('null', '/out')[0]).toMatch(/warning/i);
  });
});
