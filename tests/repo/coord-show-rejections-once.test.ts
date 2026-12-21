import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { coordDir, showCoord } from '../../tools/ci/coord-state';

const note = (rc: number, b = 'wt-a'): string => `  note: rc ${String(rc)} base is behind; resolve and requeue branch ${b} ("subj")`;

describe('coord:show rejection notes print once', () => {
  it('hides a seen note, reprints for a new rc, and --all shows again', () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const common = mkdtempSync(join(resolve('.scratch'), 'rej-once-'));
    try {
      mkdirSync(coordDir(common), { recursive: true });
      const ready = (rc: number): void => {
        writeFileSync(join(coordDir(common), 'ready.md'), `- s | size:S | files: | shared: | sim:no | probe:\n${note(rc)}\n`);
      };
      const file = join(common, 'seen.json');
      const show = (all = false): string => showCoord(common, 0, join(common, 'none.json'), () => '', () => false, { file, all }).split('== ready.md ==')[1]?.split('== pc runs ==')[0] ?? '';
      ready(8);
      expect(show()).toContain('rc 8');
      const second = show();
      expect(second).not.toContain('rc 8');
      expect(second).toContain('already shown');
      ready(19);
      expect(show()).toContain('rc 19');
      expect(show(true)).toContain('rc 19');
    } finally {
      rmSync(common, { recursive: true, force: true });
    }
  });
});
