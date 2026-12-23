import { describe, expect, it } from 'vitest';
import { createHeldLog, HELD_HEARTBEAT_MS } from '../../tools/ci/mq-held-log';

describe('mq runner held-row log dedupe', () => {
  it('logs a held row once per state, then one heartbeat per 30 min', () => {
    const h = createHeldLog();
    const t0 = 1_700_000_000_000;
    expect(h.quiet('b')).toBe(false);
    expect(h.held('b', 13, t0, t0 - 1000, 30)[0]).toBe('mq: b held (freeze rc=13)');
    expect(h.quiet('b')).toBe(true);
    for (let i = 1; i < 10; i++) expect(h.held('b', 13, t0 + i * 120_000, t0, 30)).toEqual([]);
    const beat = h.held('b', 13, t0 + HELD_HEARTBEAT_MS, t0, 30);
    expect(beat).toHaveLength(1);
    expect(beat[0]).toMatch(/^mq: held 30 rows \(freeze rc=13\) since 20/);
    expect(h.held('b', 13, t0 + HELD_HEARTBEAT_MS + 1000, t0, 30)).toEqual([]);
  });
  it('logs again on a reason change and after clear', () => {
    const h = createHeldLog();
    expect(h.held('b', 13, 0, 0, 1)).toHaveLength(2);
    expect(h.held('b', 6, 1, 0, 1)[0]).toBe('mq: b held (merge lock rc=6)');
    h.clear('b');
    expect(h.quiet('b')).toBe(false);
    expect(h.held('b', 6, 2, 0, 1)).toHaveLength(2);
  });
  it('the runner wires it in', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('tools/ci/mq-runner.ts', 'utf8');
    expect(src).toContain('heldLog.held(');
    expect(src).toContain('heldLog.quiet(');
  });
});
