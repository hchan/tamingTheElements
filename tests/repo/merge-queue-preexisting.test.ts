import { describe, expect, it } from 'vitest';
import { failureSignatures, preexistingVerdict } from '../../tools/ci/merge-queue-pure';

const ROOT = '/w';
const lint = (file: string, msg: string): string => `${ROOT}/${file}\n  22:5  error  ${msg}  @typescript-eslint/require-await\n`;

describe('merge:queue pre-existing attribution', () => {
  it('parses eslint and tsc failures into line-free signatures', () => {
    expect(failureSignatures(lint('a.ts', 'bad'), ROOT)).toEqual(['a.ts: bad (@typescript-eslint/require-await)']);
    expect(failureSignatures(`${ROOT}/b.ts(3,4): error TS2322: nope`, ROOT)).toEqual([`${ROOT}/b.ts: TS2322: nope`.replace(`${ROOT}/`, '')]);
  });
  it('calls a failure pre-existing only when it also fails on the parent and is not in a changed file', () => {
    const old = failureSignatures(lint('old.ts', 'x'), ROOT);
    expect(preexistingVerdict({ merged: old, parent: old, changed: ['new.ts'], parentStepFailed: true }).preexisting).toBe(true);
  });
  it('a new failure in the merge is not pre-existing even when the step also fails on the parent', () => {
    const old = failureSignatures(lint('old.ts', 'x'), ROOT);
    const added = failureSignatures(lint('old.ts', 'x') + lint('tests/new.test.ts', 'y'), ROOT);
    const v = preexistingVerdict({ merged: added, parent: old, changed: ['tests/new.test.ts'], parentStepFailed: true });
    expect(v.preexisting).toBe(false);
    expect(v.newSignatures).toEqual(['tests/new.test.ts: y (@typescript-eslint/require-await)']);
  });
  it('a failure in a changed file is not pre-existing even if the same message is on the parent', () => {
    const s = failureSignatures(lint('a.ts', 'x'), ROOT);
    expect(preexistingVerdict({ merged: s, parent: s, changed: ['a.ts'], parentStepFailed: true }).preexisting).toBe(false);
  });
  it('falls back to the step result when nothing parses', () => {
    expect(preexistingVerdict({ merged: [], parent: [], changed: [], parentStepFailed: true }).preexisting).toBe(true);
    expect(preexistingVerdict({ merged: [], parent: [], changed: [], parentStepFailed: false }).preexisting).toBe(false);
  });
});
