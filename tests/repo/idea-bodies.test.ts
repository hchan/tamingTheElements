import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DONE = join(__dirname, '..', '..', 'ideas', 'done');

function offenders(): string[] {
  return readdirSync(DONE)
    .filter((f) => f.endsWith('.md'))
    .filter((f) => readFileSync(join(DONE, f), 'utf8').split('\n').some((l) => l.trim() === 'TODO'))
    .sort();
}

describe('ideas/done bodies', () => {
  it('no done idea has a bare TODO line', () => {
    expect(offenders(), 'fill these ideas with real text instead of leaving TODO').toEqual([]);
  });
});
