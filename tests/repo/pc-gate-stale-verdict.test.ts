import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { NOTIFY_FILE_ENV, STALE_VERDICT_HOURS, staleVerdict, type StalledInput } from '../../tools/ci/pc-gate-notify';
import { EMPTY_STATUS } from '../../tools/ci/pc-gate-logic';
import { emitStalledAlarms, type Deps } from '../../tools/ci/pc-gate';

const H = 3_600_000;
const MAIN = 'bbbbbbb1234';
const at = (h: number, m = 0): Date => new Date(2026, 11, 2, h, m);
const input = (now: Date, submitAt: number | null, over: Partial<StalledInput['status']> = {}): StalledInput => ({
  now, localOffsetMin: 0, mainSha: MAIN,
  status: { ...EMPTY_STATUS, state: 'pending', sha: 'aaaaaaa1234', lastGreenSha: 'aaaaaaa1234', pendingSince: submitAt, lastSubmitAt: submitAt, ...over },
});

describe('stale PC gate verdict alarm', () => {
  it('no alarm below the threshold, alarm at and over it', () => {
    const t0 = at(8).getTime();
    expect(staleVerdict(input(new Date(t0 + STALE_VERDICT_HOURS * H - 60_000), t0))).toBeNull();
    const a = staleVerdict(input(new Date(t0 + STALE_VERDICT_HOURS * H), t0));
    expect(a?.reason).toContain('WATCHDOG stale');
    expect(staleVerdict(input(new Date(t0 + 5 * H), t0))).not.toBeNull();
  });
  it('a verdict on main or a lastGreenSha at main ends the episode', () => {
    const t0 = at(8).getTime();
    const now = new Date(t0 + 4 * H);
    expect(staleVerdict(input(now, t0, { state: 'pass', sha: MAIN }))).toBeNull();
    expect(staleVerdict(input(now, t0, { lastGreenSha: MAIN }))).toBeNull();
    expect(staleVerdict(input(now, null))).toBeNull();
  });

  let made = '';
  afterEach(() => { if (made) rmSync(made, { recursive: true, force: true }); made = ''; });
  it('emitStalledAlarms writes one line per episode, not per tick', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    made = mkdtempSync(join(process.cwd(), '.scratch', 'stale-'));
    const file = join(made, 'q.log');
    const t0 = at(8).getTime();
    writeFileSync(join(made, 'pc-gate-status.json'), JSON.stringify(input(at(8), t0).status));
    const tick = (now: Date): Deps => ({ env: { [NOTIFY_FILE_ENV]: file }, dir: made, now: () => now, localOffsetMin: () => 0, mainSha: () => MAIN, out: () => undefined }) as unknown as Deps;
    const lines = (): string[] => (existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter((l) => l.includes('stale-verdict')) : []);
    emitStalledAlarms(tick(at(10)));
    expect(lines()).toHaveLength(0);
    emitStalledAlarms(tick(at(11, 5)));
    emitStalledAlarms(tick(at(11, 20)));
    emitStalledAlarms(tick(at(12, 20)));
    expect(lines()).toHaveLength(1);
    expect(lines()[0]).toMatch(/RED .*WATCHDOG stale/);
  });
});
