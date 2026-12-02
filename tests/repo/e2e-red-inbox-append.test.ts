import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appendE2eRed, inboxPath, readE2eRedInbox, type RedRow } from '../../tools/ci/e2e-red-inbox';

const INFO = { machine: 'pc', lane: 'short', sha: 'abc1234' };

describe('appendE2eRed and inboxPath (e2e-red-inbox-append-test)', () => {
  let root: string;
  let inbox: string;
  let env: Record<string, string>;
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    root = resolve(mkdtempSync(join('.scratch', 'redinbox-append-')));
    inbox = join(root, 'missing-dir', 'nested', 'inbox.jsonl');
    const report = join(root, 'report.json');
    copyFileSync(join(__dirname, '../fixtures/e2e/playwright-red.json'), report);
    env = { TTE_E2E_RED_INBOX: inbox, PLAYWRIGHT_JSON_OUTPUT_FILE: report };
  });
  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(root, { recursive: true, force: true });
  });
  const lines = (): string[] => readFileSync(inbox, 'utf8').split('\n').filter((l) => l !== '');

  it('one red appends one parseable line with file:line (creating a missing dir)', () => {
    expect(existsSync(join(root, 'missing-dir'))).toBe(false);
    appendE2eRed(root, 1, INFO, env);
    expect(lines()).toHaveLength(1);
    const row = JSON.parse(lines()[0] ?? '') as RedRow;
    expect(row).toMatchObject({ code: 1, lane: 'short', machine: 'pc', sha: 'abc1234', worktree: root });
    expect(row.files).toContain('menu.spec.ts:42');
    expect(readFileSync(inbox, 'utf8').endsWith('\n')).toBe(true);
  });

  it('a red stores the failing test title aligned with files', () => {
    appendE2eRed(root, 1, INFO, env);
    const row = JSON.parse(lines()[0] ?? '') as RedRow;
    expect(row.titles).toEqual(['opens settings']);
    expect(row.files).toEqual(['menu.spec.ts:42']);
  });

  it('an old row without titles still parses', () => {
    mkdirSync(join(root, 'missing-dir', 'nested'), { recursive: true });
    const old = { at: 't', sha: 's', branch: 'b', lane: 'short', machine: 'pc', code: 1, files: ['a.spec.ts:1'], worktree: root };
    writeFileSync(inbox, `${JSON.stringify(old)}\n`);
    const rows = readE2eRedInbox(root, env);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.files).toEqual(['a.spec.ts:1']);
    expect(rows[0]?.titles).toBeUndefined();
  });

  it('two reds give two lines and the first is not overwritten', () => {
    appendE2eRed(root, 1, INFO, env);
    const first = lines()[0];
    appendE2eRed(root, 94, { ...INFO, lane: 'local' }, env);
    expect(lines()).toHaveLength(2);
    expect(lines()[0]).toBe(first);
    expect((JSON.parse(lines()[1] ?? '') as RedRow).code).toBe(94);
  });

  it('exit 0 appends nothing', () => {
    appendE2eRed(root, 0, INFO, env);
    expect(existsSync(inbox)).toBe(false);
  });

  it('an unwritable inbox is reported on stderr, not silently dropped, and does not throw', () => {
    writeFileSync(join(root, 'blocker'), 'x');
    const bad = { ...env, TTE_E2E_RED_INBOX: join(root, 'blocker', 'sub', 'inbox.jsonl') };
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    expect(() => {
      appendE2eRed(root, 1, INFO, bad);
    }).not.toThrow();
    expect(err).toHaveBeenCalledWith(expect.stringContaining('e2e-red-inbox: not written'));
  });

  it('inboxPath honours the override and otherwise ends in tte-gate/e2e-red-inbox.jsonl', () => {
    expect(inboxPath(root, env)).toBe(inbox);
    expect(inboxPath(root, {}).endsWith(join('tte-gate', 'e2e-red-inbox.jsonl'))).toBe(true);
  });
});
