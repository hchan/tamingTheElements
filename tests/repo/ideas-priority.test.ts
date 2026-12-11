import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ideaMdFiles } from './ideas-folders';

/** Open ideas (brainstorm, in-progress) carry exactly one `priority: high|medium|low` front matter line (ideas/README.md). */
const dir = resolve(import.meta.dirname, '../../ideas');
const VALUES = ['high', 'medium', 'low'];
const priorities = (path: string): string[] => {
  const front = /^---\n([\s\S]*?)\n---/.exec(readFileSync(path, 'utf8'))?.[1] ?? '';
  return [...front.matchAll(/^priority:[ \t]*(.*?)[ \t]*$/gm)].map((m) => m[1] ?? '');
};

describe('ideas/ priority', () => {
  for (const folder of ['brainstorm', 'in-progress']) {
    it.each(ideaMdFiles(dir, folder))(`${folder}/%s has exactly one priority line`, (f) => {
      const got = priorities(resolve(dir, folder, f));
      expect(
        got.length === 1 && VALUES.includes(got[0] ?? ''),
        `ideas/${folder}/${f} has ${got.length === 0 ? 'no priority line' : `priority line(s) \`${got.join('`, `')}\``}; fix: put exactly one lowercase \`priority: high\`, \`priority: medium\` or \`priority: low\` line in the front matter; see ideas/README.md.`,
      ).toBe(true);
    });
  }
});
