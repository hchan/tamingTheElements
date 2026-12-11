import { describe, expect, it } from 'vitest';
import { CAST_PHASE_TRACE_ENABLED, cooldownTicksFor } from '../../arcade-numbers';
import { advanceGameClock, now } from '../../clock';
import { createMatch } from '../../match';
import { cooldownIdx } from '../../state';
import { ABILITY_DEFS } from '../projectile';
import { CastPhase, castPhase } from './cast-phase';
import { setup } from './terrain-testkit';
import { skipIntro } from './round-testkit';

const FIRE_BLAST = ABILITY_DEFS.find((d) => d.id === 'fire-blast') ?? ABILITY_DEFS[0];

function fresh() {
  return skipIntro(createMatch(setup(['sindarosa'], ['curomo'])));
}

function cast() {
  const w = fresh();
  w.state.abil[cooldownIdx(0, 0)] = now(w.state) + cooldownTicksFor(FIRE_BLAST as never, true) + 1;
  return w;
}

describe('cast phase (dark)', () => {
  it('ships disabled and reports nothing by default', () => {
    expect(CAST_PHASE_TRACE_ENABLED).toBe(false);
    expect(castPhase(cast().state, 0, 0)).toEqual({ phase: CastPhase.none, since: -1 });
  });

  it('flag on: walks startup, active, then recovery, then none after the cooldown', () => {
    const w = cast();
    const startup = FIRE_BLAST?.delayAfterAttackTicks ?? 0;
    const active = Math.max(1, FIRE_BLAST?.durationTicks ?? 1);
    const cd = cooldownTicksFor(FIRE_BLAST as never, true);
    const seen: number[] = [];
    for (let t = 0; t <= cd + 1; t++) {
      const p = castPhase(w.state, 0, 0, true);
      expect(p.since).toBe(t <= cd ? t : -1);
      seen.push(p.phase);
      advanceGameClock(w.state);
    }
    expect(seen[0]).toBe(startup > 0 ? CastPhase.startup : CastPhase.active);
    expect(seen[startup]).toBe(CastPhase.active);
    expect(seen[startup + active]).toBe(CastPhase.recovery);
    expect(seen[cd]).toBe(CastPhase.recovery);
    expect(seen[cd + 1]).toBe(CastPhase.none);
  });

  it('flag on: an uncast slot is none', () => {
    expect(castPhase(fresh().state, 0, 0, true).phase).toBe(CastPhase.none);
  });
});
