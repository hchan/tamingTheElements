// Pure row builder for tools/ci/fun-noise.ts: block values, mean/min/max and out-of-band count for one metric.
export interface NoiseRow {
  metric: string;
  band: [number, number];
  values: number[];
  min: number;
  mean: number;
  max: number;
  blocksOut: number;
}

export function noiseRow(gate: { metric: string; min: number; max: number }, per: readonly Record<string, number>[]): NoiseRow {
  const v = per.map((p) => p[gate.metric] ?? Number.NaN);
  const mean = v.reduce((a, x) => a + x, 0) / v.length;
  return {
    metric: gate.metric,
    band: [gate.min, gate.max],
    values: v,
    min: Math.min(...v),
    mean,
    max: Math.max(...v),
    blocksOut: v.filter((x) => !(x >= gate.min && x <= gate.max)).length,
  };
}
