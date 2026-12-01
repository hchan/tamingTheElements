import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const doc = readFileSync('docs/OPTIMISTIC-CI.md', 'utf8');
const start = doc.indexOf('## Fresh coordinator session daily');
const rest = start < 0 ? '' : doc.slice(start + 5);
const end = rest.indexOf('\n## ');
const section = start < 0 ? '' : end < 0 ? rest : rest.slice(0, end);

describe('OPTIMISTIC-CI.md fresh coordinator session section', () => {
  it('exists', () => {
    expect(section.length).toBeGreaterThan(0);
  });
  it('names the daily restart and the resume commands', () => {
    expect(section).toMatch(/once a day/i);
    expect(section).toContain('pnpm coord:tick');
    expect(section).toContain('pnpm coord:show');
  });
  it('tells the coordinator to avoid big skills', () => {
    expect(section).toMatch(/avoid invoking big skills/i);
    expect(section).toMatch(/delegate/i);
  });
});
