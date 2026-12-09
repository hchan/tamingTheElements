import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HASH_INTERVAL } from '../../src/core/replay/format';
import { TICK_MS } from '../../src/core/data/types';
import { SimEventKind } from '../../src/core/sim/events';
import { MAX_ENTITIES } from '../../src/core/sim/state';
import { repoRoot as ROOT } from './helpers/repo-root';

/** The driver imports a settings module that may touch the DOM, so its constants are read from the source text. */
function driverConst(src: string, name: string): number {
  const m = new RegExp(`export const ${name} = (\\d+);`).exec(src);
  if (!m) throw new Error(`${name} not found in fixed-step-driver.ts`);
  return Number(m[1]);
}

/** STEP_MS is either a literal or an alias of the core TICK_MS; resolve both to a number. */
function stepMs(src: string): number {
  if (/export const STEP_MS = TICK_MS;/.test(src)) return TICK_MS;
  return driverConst(src, 'STEP_MS');
}

interface Live {
  maxFrameMs: number;
  maxSteps: number;
  stepMs: number;
  maxEntities: number;
  hashInterval: number;
  maxKind: number;
}

/** Returns the doc phrases that do not carry the live value (empty when the doc is in sync). */
function stale(doc: string, v: Live): string[] {
  const need: Array<[string, string]> = [
    ['frame clamp', `clamps each frame to ${String(v.maxFrameMs)} ms`],
    ['steps per frame', `runs at most ${String(v.maxSteps)} ticks of ${String(v.stepMs)} ms per frame`],
    ['acc clamp', `clamp(dt, 0, ${String(v.maxFrameMs)}ms)`],
    ['max entities', `MAX_ENTITIES = ${String(v.maxEntities)}`],
    ['hash interval', `HASH_INTERVAL = ${String(v.hashInterval)}`],
    ['top event kind', `59..${String(v.maxKind)}`],
  ];
  return need.filter(([, s]) => !doc.includes(s)).map(([n]) => n);
}

const doc = readFileSync(join(ROOT, 'docs/ARCHITECTURE.md'), 'utf8').replace(/\s+/g, ' ');
const driver = readFileSync(join(ROOT, 'src/game/loop/fixed-step-driver.ts'), 'utf8');
const live: Live = {
  maxFrameMs: driverConst(driver, 'MAX_FRAME_MS'),
  maxSteps: driverConst(driver, 'MAX_STEPS_PER_FRAME'),
  stepMs: stepMs(driver),
  maxEntities: MAX_ENTITIES,
  hashInterval: HASH_INTERVAL,
  maxKind: Math.max(...Object.values(SimEventKind)),
};

describe('docs/ARCHITECTURE.md numbers match the code', () => {
  it('states the live loop, entity, hash and event-kind numbers', () => {
    expect(stale(doc, live)).toEqual([]);
  });

  it('catches a changed value (mutation proof)', () => {
    expect(stale(doc, { ...live, maxFrameMs: live.maxFrameMs + 1 })).toEqual(['frame clamp', 'acc clamp']);
    expect(stale(doc, { ...live, maxSteps: live.maxSteps + 1 })).toEqual(['steps per frame']);
    expect(stale(doc, { ...live, stepMs: live.stepMs + 1 })).toEqual(['steps per frame']);
    expect(stale(doc, { ...live, maxEntities: live.maxEntities + 1 })).toEqual(['max entities']);
    expect(stale(doc, { ...live, hashInterval: live.hashInterval + 1 })).toEqual(['hash interval']);
    expect(stale(doc, { ...live, maxKind: live.maxKind + 1 })).toEqual(['top event kind']);
  });
});
