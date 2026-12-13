// Local online-play measurement (`pnpm online:measure`): two lockstep sessions over WebSocketTransport, RelayCore, InMemoryStore and a
// loopback sender on a virtual clock. Numbers are labelled 'measurement (local harness, virtual clock)'; see docs/ONLINE-MEASURE.md.
// pnpm online:measure [--ticks 3000] [--batch-every 1] [--profile ideal|typical|bad] [--latency ms] [--jitter ms] [--dup pct]
//   [--reorder pct] [--loss pct] [--delay 2] [--rollback <contract value>] [--seed 11] [--no-catch-up] [--json]
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { formatReport, measureMatch, PROFILES, type LinkProfile } from '../src/testing/net/online-measure';
import { ROLLBACK_WINDOW } from '../src/core/net/limits';

/** Largest accepted --ticks (20 000 s of match at 50 Hz); --ticks 0 is rejected (nothing to measure). */
export const MAX_TICKS = 1_000_000;

export async function main(argv: readonly string[]): Promise<number> {
  try {
    const { values } = parseArgs({
      args: [...argv],
      options: {
        ticks: { type: 'string', default: '3000' },
        'batch-every': { type: 'string', default: '1' },
        profile: { type: 'string', default: 'typical' },
        latency: { type: 'string' },
        jitter: { type: 'string' },
        dup: { type: 'string' },
        reorder: { type: 'string' },
        loss: { type: 'string' },
        delay: { type: 'string' },
        rollback: { type: 'string', default: String(ROLLBACK_WINDOW) },
        seed: { type: 'string', default: '11' },
        'no-catch-up': { type: 'boolean', default: false },
        json: { type: 'boolean', default: false },
      },
    });
    const INT_FLAGS: readonly string[] = ['ticks', 'batch-every', 'delay', 'rollback', 'seed'];
    const PCT_FLAGS: readonly string[] = ['dup', 'reorder', 'loss'];
    const num = (k: keyof typeof values, fallback?: number): number => {
      const raw = values[k];
      if (raw === undefined && fallback !== undefined) return fallback;
      const isInt = INT_FLAGS.includes(k);
      const shape = isInt ? /^\d+$/ : /^\d+(\.\d+)?$/;
      if (typeof raw !== 'string' || !shape.test(raw)) throw new Error(`bad --${k}`);
      const v = Number(raw);
      if (isInt && !Number.isSafeInteger(v)) throw new Error(`bad --${k}`);
      if (k === 'ticks' && (v < 1 || v > MAX_TICKS)) throw new Error(`bad --${k}`);
      if (!Number.isFinite(v) || (PCT_FLAGS.includes(k) && v > 100) || (k === 'batch-every' && v < 1)) throw new Error(`bad --${k}`);
      return v;
    };
    const base = Object.hasOwn(PROFILES, values.profile)
      ? (PROFILES as Readonly<Record<string, LinkProfile | undefined>>)[values.profile]
      : undefined;
    if (base === undefined) throw new Error(`unknown --profile ${values.profile} (${Object.keys(PROFILES).join(', ')})`);
    const profile: LinkProfile = {
      latencyMs: num('latency', base.latencyMs),
      jitterMs: num('jitter', base.jitterMs),
      dupPct: num('dup', base.dupPct),
      reorderPct: num('reorder', base.reorderPct),
      lossPct: num('loss', base.lossPct),
    };
    const report = await measureMatch({
      ticks: num('ticks'),
      batchEvery: num('batch-every'),
      rollbackWindow: num('rollback'),
      netSeed: num('seed'),
      catchUp: !values['no-catch-up'],
      profile,
      ...(values.delay === undefined ? {} : { inputDelay: num('delay') }),
    });
    console.log(values.json ? JSON.stringify(report, null, 2) : formatReport(report));
    return report.finalHashEqual ? 0 : 1;
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    return 2;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  void main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
