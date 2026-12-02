import { describe, expect, it } from 'vitest';
import { parseArgs } from '../../tools/ci/e2e-route-args';
import { buildSpec } from '../../tools/ci/e2e-route-remote';
import { scratchPathsIn, specScratchDirs } from '../../tools/ci/e2e-route-fetch-dirs';

const cwd = process.cwd();

describe('e2e router fetches the .scratch dirs a routed spec writes', () => {
  it('derives the chat-screenshot spec output dir from its real source', () => {
    expect(specScratchDirs(['tests/e2e/chat-screenshot.spec.ts'], cwd)).toContain('.scratch/chat-screenshot-verify');
  });

  it('drops pc-shots and remote-e2e, dedupes, ignores non-spec args', () => {
    const src = "a('.scratch/pc-shots/x.png'); b('.scratch/remote-e2e'); c(`.scratch/shots/a.png`); d('.scratch/shots/b.png')";
    expect(scratchPathsIn(src)).toEqual(['.scratch/shots']);
    const files: Record<string, string> = { '/w/a.spec.ts': src };
    expect(specScratchDirs(['a.spec.ts', '--grep', 'x', 'missing.spec.ts'], '/w', (p) => {
      const f = files[p];
      if (f === undefined) throw new Error('ENOENT');
      return f;
    })).toEqual(['.scratch/shots']);
  });

  it('buildSpec carries the derived dirs in the job fetch list when the caller adds them', () => {
    const p = parseArgs(['run', '--', 'tests/e2e/chat-screenshot.spec.ts']);
    expect(p.rest).toEqual(['tests/e2e/chat-screenshot.spec.ts']);
    const spec = buildSpec({ ...p, fetch: [...p.fetch, ...specScratchDirs(p.rest, cwd)] }, '20260101-000000-short-abc123', 'short', { sha: 'a'.repeat(40) } as never);
    expect(spec.fetch).toContain('.scratch/chat-screenshot-verify');
  });
});
