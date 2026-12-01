import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { ideaFolders, ideaMdFiles } from './ideas-folders';

const scratch = resolve(import.meta.dirname, '../../.scratch/ideas-in-progress-missing-in-worktrees/fake-ideas');

it('a missing ideas/in-progress folder reads as empty and still counts as one of the folders', () => {
  rmSync(scratch, { recursive: true, force: true });
  for (const d of ['brainstorm', 'done', 'epics']) mkdirSync(resolve(scratch, d), { recursive: true });
  writeFileSync(resolve(scratch, 'README.md'), 'x');
  writeFileSync(resolve(scratch, 'brainstorm/a.md'), 'x');
  expect(ideaMdFiles(scratch, 'in-progress')).toEqual([]);
  expect(ideaMdFiles(scratch, 'brainstorm')).toEqual(['a.md']);
  expect(ideaFolders(scratch)).toEqual(['brainstorm', 'done', 'epics', 'in-progress']);
  rmSync(scratch, { recursive: true, force: true });
});
