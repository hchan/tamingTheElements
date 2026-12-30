import { describe, expect, it } from 'vitest';
import { runTool } from './tool-cli-run';

describe('tour-modes-cli', () => {
  it.each([
    [['weekly'], 'unknown mode "weekly"'],
    [['daily', '--players=god'], 'unknown player "god"'],
    [['daily', '--bogus=1'], 'unknown argument "--bogus=1"'],
    [['daily', '--from=soon'], 'bad --from date'],
    [['daily', '--from=2026-02-30', '--dates=1', '--players=masher'], 'bad --from date'],
    [['daily', '--dates=0'], 'dates: expected an integer'],
    [['ladder', '--handicap=huge'], 'unknown handicap "huge"'],
    [['ladder', '--rungs=99'], 'rung: expected an integer in [1,'],
    [['ladder', '--season=autumn'], 'bad --season "autumn"'],
    [['daily', '--rungs=2'], '--rungs is for ladder only'],
    [['survival', '--dates=1'], '--dates is for daily only'],
  ])('refuses %j', (args, why) => {
    const r = runTool('tour-modes-cli.ts', args);
    expect(r.stderr).toContain(why);
    expect(r.status).toBe(2);
  });

  it('prints one wins/fights row per date for the players asked', () => {
    const r = runTool('tour-modes-cli.ts', ['daily', '--players=masher', '--from=2026-12-31', '--dates=2']);
    expect(r.status).toBe(0);
    const rows = r.stdout.trim().split('\n');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatch(/^2026-12-31 \S+ masher=\d+\/\d+$/);
    expect(rows[1]).toMatch(/^2027-01-01 /);
  });
});
