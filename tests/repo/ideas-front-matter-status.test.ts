import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ideaMdFiles } from './ideas-folders';

/** Idea front matter status matches its folder (brainstorm=idea, in-progress, done); `status: brainstorm` once blocked pool:check claims. */
const dir = resolve(import.meta.dirname, '../../ideas');
const WANT: Record<string, string> = {
  brainstorm: 'idea',
  'in-progress': 'in-progress',
  done: 'done',
};

/** Returns a problem string, or '' when the file text is fine for the folder. done/ files without front matter are skipped (81 legacy). */
export function statusProblem(folder: string, text: string): string {
  const front = /^---\n([\s\S]*?)\n---/.exec(text)?.[1];
  if (front === undefined) return folder === 'done' ? '' : 'no front matter';
  const got = [...front.matchAll(/^status:[ \t]*(.*?)[ \t]*$/gm)].map((m) => m[1] ?? '');
  if (got.length !== 1) return `${String(got.length)} status lines, want exactly one`;
  return got[0] === WANT[folder]
    ? ''
    : `status \`${got[0] ?? ''}\`, want \`${WANT[folder] ?? ''}\``;
}

describe('ideas/ front matter status', () => {
  it('flags a bad fixture', () => {
    expect(
      statusProblem('brainstorm', '---\nstatus: brainstorm\nadded: 2026-12-17\n---\n'),
    ).toMatch(/want `idea`/);
    expect(statusProblem('brainstorm', '---\nadded: 2026-12-17\n---\n')).toMatch(/0 status/);
    expect(statusProblem('in-progress', '# no front matter')).toBe('no front matter');
    expect(statusProblem('brainstorm', '---\nstatus: idea\n---\n')).toBe('');
  });
  for (const folder of Object.keys(WANT)) {
    it(`every ${folder} idea has the matching status`, () => {
      const files = ideaMdFiles(dir, folder);
      if (folder === 'brainstorm') expect(existsSync(resolve(dir, folder))).toBe(true); // may be empty; a moved path must not pass
      const bad = files
        .map((f) => [f, statusProblem(folder, readFileSync(resolve(dir, folder, f), 'utf8'))])
        .filter(([, p]) => p !== '')
        .map(([f, p]) => `ideas/${folder}/${String(f)}: ${String(p)}`);
      expect(bad).toEqual([]);
    });
  }
});
