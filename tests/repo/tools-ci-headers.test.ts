import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const TOOLS = join(__dirname, '..', '..', 'tools');
// tools/ itself, tools/ci and the non-art tool dirs; art subdirectories of tools/assets are not scanned.
const DIRS = ['', 'ci', 'dev', 'coord', 'qa', 'bench', 'gpu-queue', 'sim', 'assets', 'gen', 'oracle', 'relay-conformance', 'visual'];

describe('tools header comments', () => {
  it('every scanned tools/**/*.ts has a comment in its first 3 lines', () => {
    const missing = DIRS.flatMap((d) =>
      readdirSync(join(TOOLS, d))
        .filter((f) => f.endsWith('.ts'))
        .map((f) => join(d, f)),
    ).filter((f) => {
      const head = readFileSync(join(TOOLS, f), 'utf8').split('\n').slice(0, 3);
      return !head.some((l) => /^\s*(\/\/|\/\*)/.test(l));
    });
    expect(missing).toEqual([]);
  });
});
