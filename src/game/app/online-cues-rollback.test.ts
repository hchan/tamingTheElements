import { describe, expect, it } from 'vitest';
import { createFakePair } from '../../testing/net/fake-transport';
import { measureMatch, tallyTable, type CueStyle, type Tally } from './online-cues-testkit';

/** Cues shown from one event that is handed on once: a rollback that hands it on late must not lose them. */
const NEVER_LOST = [
  'defence:dashed', 'defence:guarded', 'defence:parried', 'defence:perfectDodge', 'clash:clash', 'terrain:projectileBlocked',
  'weather:weatherChanged', 'round:roundStarted', 'round:fight', 'round:ko', 'round:roundEnded', 'stinger:ko', 'event:tagIn',
];

describe('cues under rollback', () => {
  it('measures', () => {
    const tallies = new Map<string, Tally>();
    const missed: string[] = [];
    const from = Number(import.meta.env['TTE_CUE_FROM'] ?? 1);
    const n = Number(import.meta.env['TTE_CUE_MATCHES'] ?? 3);
    let rollbacks = 0;
    let ticks = 0;
    let diverged = 0;
    const started = Date.now();
    for (let seed = from; seed < from + n; seed++) {
      const run = measureMatch(createFakePair, seed, Number(import.meta.env['TTE_CUE_TICKS'] ?? 6000), tallies, missed, (import.meta.env['TTE_CUE_STYLE'] ?? 'mixed') as CueStyle);
      rollbacks += run.rollbacks;
      ticks += run.ticks;
      diverged += run.diverged;
    }
    console.info(tallyTable(tallies));
    const listed = new Map<string, number>();
    console.info(missed.filter((m) => {
      const label = m.split(' ')[0] as string;
      listed.set(label, (listed.get(label) ?? 0) + 1);
      return !label.startsWith('event:') && (listed.get(label) as number) <= 3;
    }).join('\n'));
    console.info(`matches ${String(n)} ticks ${String(ticks)} rollbacks ${String(rollbacks)} unfinished ${String(diverged)} faults ${String(missed.length)} seconds ${String((Date.now() - started) / 1000)}`);
    expect(ticks).toBeGreaterThan(0);
    expect(rollbacks).toBeGreaterThan(0);
    expect(diverged).toBe(0);
    for (const label of NEVER_LOST) expect(tallies.get(label)?.never ?? 0, label).toBe(0);
  }, 280_000);
});
