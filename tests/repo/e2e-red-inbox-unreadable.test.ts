import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appendE2eRed, readE2eRedInbox } from '../../tools/ci/e2e-red-inbox';

describe('e2e red inbox unreadable reports (e2e-red-inbox-unreadable-report-silent)', () => {
  const dir = resolve('.scratch', 'redinbox-unreadable');
  const env = (report: string): Record<string, string> => ({ PLAYWRIGHT_JSON_OUTPUT_FILE: report, TTE_E2E_RED_INBOX: join(dir, 'inbox.jsonl') });
  const info = { machine: 'pc', lane: 'short', sha: 'x' };
  beforeEach(() => {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it('one corrupt report warns on stderr naming the path', () => {
    const bad = join(dir, 'bad.json');
    writeFileSync(bad, '{not json');
    const w = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    appendE2eRed(dir, 1, info, env(bad));
    expect(w.mock.calls.map((c) => String(c[0])).join('')).toContain(`unreadable report ${bad}`);
  });

  it('all reports corrupt is marked unreadable, unlike a report with no reds', () => {
    const bad = join(dir, 'bad.json');
    writeFileSync(bad, '{not json');
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    appendE2eRed(dir, 1, info, env(bad));
    const clean = join(dir, 'clean.json');
    writeFileSync(clean, JSON.stringify({ suites: [] }));
    appendE2eRed(dir, 1, info, env(clean));
    const rows = readE2eRedInbox(dir, env(bad));
    expect(rows[0]).toMatchObject({ files: [], unreadable: 1 });
    expect(rows[1]?.files).toEqual([]);
    expect(rows[1]).not.toHaveProperty('unreadable');
  });

  it('a valid report is unchanged and silent', () => {
    const ok = join(dir, 'ok.json');
    copyFileSync(join(__dirname, '../fixtures/e2e/playwright-red.json'), ok);
    const w = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    appendE2eRed(dir, 1, info, env(ok));
    const row = readE2eRedInbox(dir, env(ok))[0];
    expect(row?.files[0]).toContain('menu.spec.ts:42');
    expect(row).not.toHaveProperty('unreadable');
    expect(w).not.toHaveBeenCalled();
  });
});
