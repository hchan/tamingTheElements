import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { addKnownRed, type AddOpts } from '../../tools/ci/known-red-add';

const scratch = join(process.cwd(), '.scratch');
const SPEC = 'tests/e2e/a.spec.ts';
const IDEA = 'ideas/brainstorm/x.md';

let root = '';
let base: AddOpts;
const read = (): string => readFileSync(join(root, 'tools/ci/known-red.json'), 'utf8');

beforeEach(() => {
  mkdirSync(scratch, { recursive: true });
  root = mkdtempSync(join(scratch, 'known-red-add-'));
  for (const d of ['tools/ci', 'tests/e2e', 'ideas/brainstorm', 'gate']) mkdirSync(join(root, d), { recursive: true });
  writeFileSync(join(root, SPEC), '');
  writeFileSync(join(root, IDEA), '');
  writeFileSync(join(root, 'tools/ci/known-red.json'), JSON.stringify({ schema: 1, entries: [] }, null, 2) + '\n');
  writeFileSync(join(root, 'gate/nightly-status.json'), JSON.stringify({ failed: [{ file: 'tests/e2e/a.spec.ts', title: 'a thing breaks under load' }] }));
  base = { root, statusPath: join(root, 'gate/nightly-status.json'), file: SPEC, title: 'breaks under load', idea: IDEA, note: 'n', today: '2026-12-22' };
});

describe('known-red:add', () => {
  it('appends one open entry in the file format', () => {
    expect(addKnownRed(base)).toBeUndefined();
    const doc = JSON.parse(read()) as { entries: Record<string, unknown>[] };
    expect(doc.entries).toEqual([{ file: SPEC, titleIncludes: 'breaks under load', tier: 'P2', firstSeen: '2026-12-22', idea: IDEA, note: 'n', status: 'open' }]);
    expect(read()).toBe(JSON.stringify(doc, null, 2) + '\n');
  });

  it('refuses a duplicate open entry', () => {
    expect(addKnownRed(base)).toBeUndefined();
    const before = read();
    expect(addKnownRed(base)).toMatch(/already exists/);
    expect(read()).toBe(before);
  });

  it('refuses a title that matches no failure in the newest nightly status', () => {
    expect(addKnownRed({ ...base, title: 'never failed' })).toMatch(/matches no failure/);
    expect(JSON.parse(read())).toEqual({ schema: 1, entries: [] });
  });

  it('allows an unseen title with --force-unseen', () => {
    expect(addKnownRed({ ...base, title: 'never failed', forceUnseen: true, tier: 'P1' })).toBeUndefined();
    expect((JSON.parse(read()) as { entries: { tier: string }[] }).entries[0]?.tier).toBe('P1');
  });

  it('refuses a missing spec or idea', () => {
    expect(addKnownRed({ ...base, file: 'tests/e2e/none.spec.ts' })).toMatch(/spec file not found/);
    expect(addKnownRed({ ...base, idea: 'ideas/none.md' })).toMatch(/idea file not found/);
  });
});
