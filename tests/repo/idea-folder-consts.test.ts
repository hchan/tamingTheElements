import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { IDEA_FOLDERS as MOVE_FOLDERS } from '../../tools/ci/idea-move';
import { IDEA_DIRS } from '../../tools/ci/pool-main-ideas';
import { IDEA_FOLDERS as SNAPSHOT_FOLDERS } from '../../tools/ci/progress-snapshot';
import { ideaFolders } from './ideas-folders';

const ROOT = resolve(__dirname, '../..');

describe('idea folder lists agree across tools', () => {
  it('idea-move IDEA_FOLDERS equals pool-main-ideas IDEA_DIRS', () => {
    expect([...MOVE_FOLDERS]).toEqual([...IDEA_DIRS]);
    expect([...IDEA_DIRS]).toEqual(['brainstorm', 'in-progress', 'done']);
  });

  it('progress-snapshot IDEA_FOLDERS is that list plus epics', () => {
    expect([...SNAPSHOT_FOLDERS]).toEqual([...IDEA_DIRS, 'epics']);
  });

  it('every listed folder exists under ideas/', () => {
    const real = ideaFolders(resolve(ROOT, 'ideas'));
    for (const f of SNAPSHOT_FOLDERS) expect(real).toContain(f);
  });
});
