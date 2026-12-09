import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { inboxPath, readInboxCounted } from '../../tools/ci/red-inbox';

const OPEN = { key: 'a', firstAt: 't1', lastAt: 't1', detail: 'd' };
const CLOSE = { key: 'a', closedAt: 't2', by: 'v' };

describe('readInboxCounted', () => {
  let dir: string;
  let file: string;
  const saved = process.env.TTE_RED_INBOX;
  beforeEach(() => {
    const base = join(process.cwd(), '.scratch', 'red-inbox-read-counted-test');
    mkdirSync(base, { recursive: true });
    dir = mkdtempSync(join(base, 'run-'));
    file = join(dir, 'inbox.jsonl');
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    if (saved === undefined) delete process.env.TTE_RED_INBOX;
    else process.env.TTE_RED_INBOX = saved;
  });

  it('returns valid rows with no torn', () => {
    writeFileSync(file, `${JSON.stringify(OPEN)}\n${JSON.stringify(CLOSE)}\n`);
    expect(readInboxCounted(file)).toEqual({ rows: [OPEN, CLOSE], torn: 0 });
  });

  it('counts torn rows instead of dropping them silently', () => {
    writeFileSync(file, '{"key":"a","fir\nnull\n{"nokey":1}\n\n');
    expect(readInboxCounted(file)).toEqual({ rows: [], torn: 3 });
  });

  it('missing file gives empty rows and torn 0', () => {
    expect(readInboxCounted(join(dir, 'absent.jsonl'))).toEqual({ rows: [], torn: 0 });
  });

  it('mixed valid and torn rows', () => {
    writeFileSync(file, `${JSON.stringify(OPEN)}\n{broken\n${JSON.stringify(CLOSE)}\n[1]\n`);
    const r = readInboxCounted(file);
    expect(r.rows).toEqual([OPEN, CLOSE]);
    expect(r.torn).toBe(2);
  });

  it('inboxPath honours TTE_RED_INBOX', () => {
    process.env.TTE_RED_INBOX = file;
    expect(inboxPath()).toBe(file);
  });
});
