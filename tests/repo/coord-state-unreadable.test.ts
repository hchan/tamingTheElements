import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { pendingStatus } from '../../tools/ci/nightly-status';
import { nightlyLine, sloText } from '../../tools/ci/coord-state';

const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });
const tmp = (): string => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  const d = mkdtempSync(join(resolve('.scratch'), 'tte-coord-unr-'));
  dirs.push(d);
  mkdirSync(join(d, 'tte-gate'));
  return d;
};
const sha = 'a'.repeat(40);
const goodNight = (common: string): void => {
  writeFileSync(join(common, 'tte-gate', 'nightly-status.json'), JSON.stringify({ ...pendingStatus(sha, 'raw-1', 't'), state: 'red', finishedAt: 't', reason: '' }));
};

describe('coord-state corrupt status files read as UNREADABLE', () => {
  it('slo-status.json: corrupt is UNREADABLE, missing stays "no slo status"', () => {
    const c = tmp();
    expect(sloText(c)).toContain('no slo status');
    writeFileSync(join(c, 'tte-gate', 'slo-status.json'), '{not json');
    const out = sloText(c);
    expect(out).toContain('UNREADABLE');
    expect(out).toContain('slo-status.json');
  });
  it.each(['[]', '{}', '{"at":"t"}', '{"findings":null}', '{"findings":{}}', '{"findings":[{"stage":"gate"}]}', '{"findings":[null]}'])('slo-status.json with wrong shape %s is UNREADABLE', (body) => {
    const c = tmp();
    writeFileSync(join(c, 'tte-gate', 'slo-status.json'), body);
    const out = sloText(c);
    expect(out).toContain('UNREADABLE');
    expect(out).toContain('slo-status.json');
    expect(out).not.toContain('(ok');
  });
  it('slo-status.json: valid empty findings still reads ok', () => {
    const c = tmp();
    writeFileSync(join(c, 'tte-gate', 'slo-status.json'), '{"at":"t","findings":[]}');
    expect(sloText(c)).toBe('(ok, checked t)');
  });
  it.each(['nightly-push-status.json', 'nightly-fix-status.json'])('%s: corrupt is UNREADABLE, missing is not', (f) => {
    const c = tmp();
    goodNight(c);
    expect(nightlyLine(c, 0)).not.toContain('UNREADABLE');
    writeFileSync(join(c, 'tte-gate', f), '{not json');
    const out = nightlyLine(c, 0);
    expect(out).toContain('UNREADABLE');
    expect(out).toContain(f);
  });
});
