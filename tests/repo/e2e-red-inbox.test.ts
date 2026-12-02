import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { writeE2eResult } from '../../tools/ci/e2e-route';
import { inboxListing } from '../../tools/ci/red-inbox-cli';
import { readE2eRedInbox } from '../../tools/ci/e2e-red-inbox';

describe('e2e red inbox (e2e-red-inbox)', () => {
  let root: string;
  let inbox: string;
  const saved = { inbox: process.env['TTE_E2E_RED_INBOX'], json: process.env['PLAYWRIGHT_JSON_OUTPUT_FILE'] };
  const restore = (k: string, v: string | undefined): void => {
    if (v === undefined) Reflect.deleteProperty(process.env, k);
    else process.env[k] = v;
  };
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    root = resolve(mkdtempSync(join('.scratch', 'redinbox-')));
    inbox = join(root, 'gate', 'e2e-red-inbox.jsonl');
    process.env['TTE_E2E_RED_INBOX'] = inbox;
    const report = join(root, 'report.json');
    copyFileSync(join(__dirname, '../fixtures/e2e/playwright-red.json'), report);
    process.env['PLAYWRIGHT_JSON_OUTPUT_FILE'] = report;
  });
  afterEach(() => {
    restore('TTE_E2E_RED_INBOX', saved.inbox);
    restore('PLAYWRIGHT_JSON_OUTPUT_FILE', saved.json);
    rmSync(root, { recursive: true, force: true });
  });

  it('exit 1 appends one row with code, lane, machine and failing file:line', () => {
    writeE2eResult(root, 1, { machine: 'pc', lane: 'short' });
    const rows = readE2eRedInbox(root);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ code: 1, lane: 'short', machine: 'pc', worktree: root });
    expect(rows[0]?.files[0]).toContain('menu.spec.ts:42');
    expect(rows[0]?.files.length).toBeLessThanOrEqual(10);
    expect(typeof rows[0]?.sha).toBe('string');
    expect(Number.isNaN(Date.parse(rows[0]?.at ?? ''))).toBe(false);
  });

  it('exit 0 appends no row', () => {
    writeE2eResult(root, 0, { machine: 'pc', lane: 'short' });
    expect(existsSync(inbox)).toBe(false);
  });

  it('two reds append two lines', () => {
    writeE2eResult(root, 1, { machine: 'pc', lane: 'short' });
    writeE2eResult(root, 94, { machine: 'mac', lane: 'local' });
    expect(readFileSync(inbox, 'utf8').trim().split('\n')).toHaveLength(2);
  });

  it('an unwritable inbox path does not throw and still writes the result file', () => {
    writeFileSync(join(root, 'blocker'), 'x');
    process.env['TTE_E2E_RED_INBOX'] = join(root, 'blocker', 'sub', 'inbox.jsonl');
    expect(() => {
      writeE2eResult(root, 1, { machine: 'pc', lane: 'short' });
    }).not.toThrow();
    expect(existsSync(join(root, '.scratch', 'e2e-result.json'))).toBe(true);
  });

  it('red inbox listing counts torn and keyless lines and shows them', () => {
    const f = join(root, 'torn-inbox.jsonl');
    writeFileSync(f, '{"key":"a","firstAt":"t","lastAt":"t","detail":"d"}\n{"key":"b","fir\n{"nokey":1}\n');
    const out = inboxListing(f);
    expect(out).toContain('a  since t');
    expect(out).toContain('2 unreadable inbox line(s)');
    writeFileSync(f, '{"key":"a","firstAt":"t","lastAt":"t","detail":""}\n');
    expect(inboxListing(f)).toBe('a  since t');
    expect(inboxListing(join(root, 'none.jsonl'))).toBe('red inbox: empty');
  });
});
