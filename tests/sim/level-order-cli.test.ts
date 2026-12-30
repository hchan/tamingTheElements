import { describe, expect, it } from 'vitest';
import { runTool } from './tool-cli-run';

describe('level-order-cli arguments', () => {
  it.each([
    [['0'], 'seeds: expected an integer'],
    [['two'], 'got two'],
    [['1.5'], 'got 1.5'],
    [['-1'], 'got -1'],
    [['1', '4'], 'unexpected extra argument "4"'],
  ])('refuses %j', (args, why) => {
    const r = runTool('level-order-cli.ts', args);
    expect(r.stderr).toContain(why);
    expect(r.status).toBe(2);
  });
});
