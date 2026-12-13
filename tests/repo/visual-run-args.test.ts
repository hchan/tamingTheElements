import { describe, expect, it } from 'vitest';

import { captureSummary, visualArgs } from '../../tools/visual/run-modes';

describe('visualArgs', () => {
  it('forwards extra args after the mode projects', () => {
    expect(visualArgs(['regress', '--grep', 'foo'])).toEqual({ args: ['--project=regression', '--grep', 'foo'] });
  });
  it('returns just the projects without extras', () => {
    expect(visualArgs(['pacing'])).toEqual({ args: ['--project=pacing'] });
  });
  it('errors on an unknown or missing mode', () => {
    expect(visualArgs(['nope', '--x'])).toHaveProperty('error');
    expect(visualArgs([])).toHaveProperty('error');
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
