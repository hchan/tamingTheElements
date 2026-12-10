import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { FALLBACK_IDS, FALLBACK_LOG_ENV, fallbackLogFile } from '../../tools/ci/fallback-log';

describe('fallback-log constants', () => {
  it('pins the env var name', () => {
    expect(FALLBACK_LOG_ENV).toBe('TTE_GATE_FALLBACK_LOG');
  });
  it('pins the known ids: unique and kebab-case', () => {
    expect([...FALLBACK_IDS]).toEqual(['red-classify', 'status-fallback']);
    expect(new Set(FALLBACK_IDS).size).toBe(FALLBACK_IDS.length);
    for (const id of FALLBACK_IDS) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
});

describe('fallbackLogFile', () => {
  it('the env override wins over HOME', () => {
    expect(fallbackLogFile({ [FALLBACK_LOG_ENV]: '/x/y.jsonl', HOME: '/h' })).toBe('/x/y.jsonl');
  });
  it('defaults under HOME/claudetmp without touching the filesystem', () => {
    expect(fallbackLogFile({ HOME: '/h' })).toBe('/h/claudetmp/gate-fallbacks.jsonl');
    expect(existsSync('/h')).toBe(false);
  });
  it('is null with neither override nor HOME', () => {
    expect(fallbackLogFile({})).toBeNull();
  });
});
