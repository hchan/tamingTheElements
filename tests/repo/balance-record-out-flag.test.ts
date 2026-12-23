import { describe, expect, it } from 'vitest';
import { main, recordTargetPath } from '../../tools/sim/balance';

// Regression: `balance --record --out <path>` overwrote the committed baseline instead of writing to <path>.
describe('balance --record target path', () => {
  it('writes to --out when given, never the baseline', () => {
    expect(recordTargetPath('.scratch/x.json', 'tests/fixtures/balance/baseline.json')).toBe('.scratch/x.json');
  });
  it('keeps the baseline path by default', () => {
    expect(recordTargetPath(undefined, 'tests/fixtures/balance/baseline.json')).toBe('tests/fixtures/balance/baseline.json');
  });
  it('refuses an unknown flag with exit 2 before any sim run', () => {
    expect(main(['--record', '--outt', 'x.json'])).toBe(2);
  });
});
