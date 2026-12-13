import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ideaMdFiles } from './ideas-folders';

/** Done ideas carry `added: YYYY-MM-DD` too (open ideas: ideas-added-date.test.ts). */
const dir = resolve(import.meta.dirname, '../../ideas');

describe('ideas/done added date', () => {
  it('every done idea has an added: YYYY-MM-DD line', () => {
    const files = ideaMdFiles(dir, 'done');
    expect(files.length).toBeGreaterThan(0);
    const bad = files.filter((f) => !/^added: \d{4}-\d{2}-\d{2}$/m.test(readFileSync(resolve(dir, 'done', f), 'utf8')));
    expect(bad).toEqual([]);
  });
});
