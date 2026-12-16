// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { dailyResultRow } from './screens/daily-result-row';

// Case found missing by mutation probing (ideas/done/mutation-probe-ui-helpers-1216.md).
describe('ui helper mutation probes 2 (dom)', () => {
  it('dailyResultRow: an empty note string still renders its note paragraph', () => {
    const row = dailyResultRow('line', () => Promise.resolve(), '');
    expect(row.querySelector('.dailyResultNote')).not.toBeNull();
    expect(dailyResultRow('line', () => Promise.resolve()).querySelector('.dailyResultNote')).toBeNull();
  });
});
