import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import type { RedRow } from '../../tools/ci/e2e-red-inbox';
import { inboxListing } from '../../tools/ci/red-inbox-cli';

const row = (o: Partial<RedRow>): RedRow => ({ at: 't', sha: 'x', branch: 'b', lane: 'short', machine: 'pc', code: 1, files: [], worktree: 'w', ...o });
const none = resolve('.scratch', 'red-inbox-cli-show-unreadable', 'none.jsonl');

describe('red:inbox shows unreadable e2e rows (red-inbox-cli-show-unreadable)', () => {
  it('a row with unreadable shows a marker, not "empty"', () => {
    const out = inboxListing(none, [row({ unreadable: 2 })]);
    expect(out).toContain('reports unreadable: 2');
    expect(out).not.toContain('red inbox: empty');
  });
  it('a row without the field lists its files unchanged', () => {
    const out = inboxListing(none, [row({ files: ['a.spec.ts'] })]);
    expect(out).toContain('a.spec.ts');
    expect(out).not.toContain('unreadable');
  });
  it('no e2e rows keeps the old output', () => {
    expect(inboxListing(none)).toBe('red inbox: empty');
  });
});
