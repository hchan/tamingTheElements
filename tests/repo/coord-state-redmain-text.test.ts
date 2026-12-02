import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { redmainText } from '../../tools/ci/coord-state';

const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });
const NOW = Date.parse('2026-12-02T12:00:00Z');
function common(content?: string): string {
  const d = mkdtempSync(join(tmpdir(), 'tte-redmain-'));
  dirs.push(d);
  mkdirSync(join(d, 'tte-gate'));
  if (content !== undefined) writeFileSync(join(d, 'tte-gate', 'redmain-status.json'), content);
  return d;
}
const status = (o: Record<string, unknown>): string => JSON.stringify({ schema: 1, ...o });

describe('redmainText', () => {
  it('shows a red state with its file:line detail, sha, rounds and age', () => {
    const out = redmainText(common(status({ state: 'needs-human', tested: 'abcdef1234567', rounds: 2, reason: 'tests/e2e/x.spec.ts:42 still red', updatedAt: '2026-12-02T11:30:00Z' })), NOW);
    expect(out).toBe('needs-human tested abcdef1 rounds 2: tests/e2e/x.spec.ts:42 still red (updated 30m ago)');
  });
  it('prints (none) for a missing file, not UNREADABLE', () => {
    expect(redmainText(common(), NOW)).toBe('(none)');
  });
  it('flags corrupt JSON and an unreadable path as UNREADABLE', () => {
    expect(redmainText(common('{oops'), NOW)).toMatch(/^UNREADABLE: /);
    const d = common();
    mkdirSync(join(d, 'tte-gate', 'redmain-status.json'));
    expect(redmainText(d, NOW)).toMatch(/^UNREADABLE: /);
  });
  it('shows an unparseable updatedAt as age unknown', () => {
    expect(redmainText(common(status({ state: 'fixing', updatedAt: 'garbage' })), NOW)).toContain('age unknown');
  });
  // KNOWN-BUG:redmain-text-silent-green
  it.fails('flags JSON with the wrong schema instead of printing idle', () => {
    for (const raw of ['{}', 'null', '[]', '{"schema":2,"state":"needs-human"}']) expect(redmainText(common(raw), NOW)).toMatch(/UNREADABLE|schema/);
  });
  // KNOWN-BUG:redmain-text-silent-green
  it.fails('marks a days-old non-idle state as stale', () => {
    expect(redmainText(common(status({ state: 'fixing', updatedAt: '2026-11-28T00:00:00Z' })), NOW)).toMatch(/STALE/i);
  });
});
