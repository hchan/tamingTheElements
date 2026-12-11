import { describe, expect, it } from 'vitest';
import { MARKER_GREP_ARGS } from '../../tools/ci/mq-markers';

describe('MARKER_GREP_ARGS', () => {
  it('uses grep -nE', () => {
    expect([MARKER_GREP_ARGS[0], MARKER_GREP_ARGS[1]]).toEqual(['grep', '-nE']);
  });

  it('pattern matches start-of-line markers followed by a space', () => {
    const re = new RegExp(MARKER_GREP_ARGS[2]);
    expect(re.test('<<<<<<< HEAD')).toBe(true);
    expect(re.test('>>>>>>> main')).toBe(true);
  });

  it('pattern rejects separators, missing space and indented markers', () => {
    const re = new RegExp(MARKER_GREP_ARGS[2]);
    expect(re.test('=======')).toBe(false);
    expect(re.test('<<<<<<<HEAD')).toBe(false);
    expect(re.test(' <<<<<<< x')).toBe(false);
  });
});
