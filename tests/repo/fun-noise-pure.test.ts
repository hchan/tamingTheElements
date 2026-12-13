import { describe, expect, it } from 'vitest';
import { funNoiseOutPath, noiseLine, noiseRow, parseFunNoiseArgs } from '../../tools/ci/fun-noise-pure';

const gate = { metric: 'm', min: 1, max: 3 };

describe('noiseRow', () => {
  it('computes mean/min/max and band', () => {
    const r = noiseRow(gate, [{ m: 1 }, { m: 2 }, { m: 3 }]);
    expect(r).toEqual({ metric: 'm', band: [1, 3], values: [1, 2, 3], min: 1, mean: 2, max: 3, blocksOut: 0 });
  });
  it('counts blocks outside the band, edges inclusive', () => {
    expect(noiseRow(gate, [{ m: 0.5 }, { m: 1 }, { m: 3 }, { m: 3.5 }]).blocksOut).toBe(2);
  });
  it('treats a missing metric as NaN, counted out of band', () => {
    const r = noiseRow(gate, [{ m: 2 }, {}]);
    expect(r.values[1]).toBeNaN();
    expect(r.blocksOut).toBe(1);
  });
});

describe('parseFunNoiseArgs', () => {
  it('defaults', () => {
    expect(parseFunNoiseArgs({})).toEqual({ blocks: 4, blockSize: 8, teamSize: 1, aiLevel: 3 });
  });
  it('accepts valid values', () => {
    expect(parseFunNoiseArgs({ blocks: '2', 'block-size': '16', 'team-size': '3', 'ai-level': '5' })).toEqual({ blocks: 2, blockSize: 16, teamSize: 3, aiLevel: 5 });
  });
  it.each([
    ['blocks', 'abc'], ['blocks', '0'], ['blocks', '-1'], ['blocks', '1.5'], ['blocks', ''],
    ['block-size', 'x'], ['block-size', '0'], ['block-size', '2e1'],
    ['team-size', '5'], ['team-size', '0'], ['team-size', '1.0'],
    ['blocks', '99999999999999999999'], ['block-size', '9007199254740993'], ['blocks', 'Infinity'], ['blocks', '0x10'], ['blocks', '1e1'],
    ['ai-level', '-1'], ['ai-level', '0'], ['ai-level', '6'], ['ai-level', 'hard'],
  ])('rejects --%s %s naming the flag', (flag, v) => {
    expect(() => parseFunNoiseArgs({ [flag]: v })).toThrow(`--${flag}`);
  });
});

describe('noiseLine', () => {
  it('prints the exact line for a fixed row', () => {
    const row = noiseRow({ metric: 'abc', min: 1, max: 3 }, [{ abc: 1 }, { abc: 2 }, { abc: 4 }]);
    expect(noiseLine(2, 4, row, 3)).toBe(`2v2 ai4 ${'abc'.padEnd(20)} min 1.000 mean 2.333 max 4.000 band [1, 3] blocksOut 1/3`);
  });
  it('prints NaN for a missing metric', () => {
    const row = noiseRow(gate, [{}]);
    expect(noiseLine(1, 3, row, 1)).toContain('min NaN mean NaN max NaN');
  });
});

describe('funNoiseOutPath', () => {
  it('defaults to out/fun-noise-<ts>v<ts>-ai<level>.json', () => {
    expect(funNoiseOutPath(2, 4)).toBe('out/fun-noise-2v2-ai4.json');
  });
  it('--out wins', () => {
    expect(funNoiseOutPath(2, 4, 'x/y.json')).toBe('x/y.json');
  });
});
