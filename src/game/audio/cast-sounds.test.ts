import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES } from '@core/index';
import legacySounds from '../../../tests/fixtures/legacy/ability-sounds.json';
import type { RenderView } from '@core/index';
import { CastDetector, READY_MIN_COOLDOWN_TICKS, ReadyChimeThrottle, ReadyDetector, castSoundFor } from './cast-sounds';

function viewWith(ready: number, sprite = 'fireBlast', tick = 0): RenderView {
  return {
    tick,
    actionBar: (team: number) => (team === 0 ? { abilities: [{ sprite, readyTick: ready, cooldownTicks: 30 }] } : undefined),
  } as unknown as RenderView;
}

describe('castSoundFor', () => {
  it('uses the legacy sound of an ability, by alias or by its own name', () => {
    expect(castSoundFor('fireBlast')).toBe('fireBreath');
    expect(castSoundFor('hurricane')).toBe('hurricane');
    expect(castSoundFor('fade')).toBe('fadeOut');
  });
  it('is silent for Capture (it has event cues) and unknown sprites', () => {
    expect(castSoundFor('capture')).toBeUndefined();
    expect(castSoundFor('nope')).toBeUndefined();
  });
});

describe('CastDetector', () => {
  it('stays silent on first sight, plays when the ready tick moves forward, then not while it cools down', () => {
    const d = new CastDetector();
    expect(d.detect(viewWith(0))).toEqual([]);
    expect(d.detect(viewWith(0))).toEqual([]);
    expect(d.detect(viewWith(30))).toEqual(['fireBreath']);
    expect(d.detect(viewWith(30))).toEqual([]);
    expect(d.detect(viewWith(60))).toEqual(['fireBreath']);
  });

  it('does not play a cast again when an online rollback takes it out and puts the same one back', () => {
    const d = new CastDetector();
    d.detect(viewWith(0));
    expect(d.detect(viewWith(30))).toEqual(['fireBreath']);
    expect(d.detect(viewWith(0))).toEqual([]); // corrected: no cast after all
    expect(d.detect(viewWith(30))).toEqual([]); // corrected again: the cast already heard
    expect(d.detect(viewWith(42))).toEqual(['fireBreath']); // a later one is its own cast
    expect(d.detect(viewWith(30))).toEqual([]);
    expect(d.detect(viewWith(42))).toEqual([]);
  });

  it('a cast an online rollback moves a few ticks later sounds once', () => {
    const d = new CastDetector();
    d.detect(viewWith(0));
    expect(d.detect(viewWith(30))).toEqual(['fireBreath']);
    expect(d.detect(viewWith(33))).toEqual([]); // the same cast, pressed three ticks later than predicted
    expect(d.detect(viewWith(63))).toEqual(['fireBreath']);
  });

  it('plays the same ready tick again in the next match on the same detector (rematch, replay watched again)', () => {
    const d = new CastDetector();
    d.detect(viewWith(0, 'fireBlast', 1));
    expect(d.detect(viewWith(30, 'fireBlast', 2))).toEqual(['fireBreath']);
    expect(d.detect(viewWith(0, 'fireBlast', 1))).toEqual([]);
    expect(d.detect(viewWith(30, 'fireBlast', 2))).toEqual(['fireBreath']);
  });

  it('detectCasts reports the casting team with the sound', () => {
    const d = new CastDetector();
    d.detectCasts(viewWith(0));
    expect(d.detectCasts(viewWith(30))).toEqual([{ id: 'fireBreath', team: 0 }]);
  });
});

const ROSTER_24_SPRITES = ['emberBite', 'cinderSpray', 'hoofCrash', 'kelpLash', 'boulderRoll', 'stingingFilament', 'bellPulse', 'forgeGore', 'moltenHide', 'lureOrb', 'abyssFlash', 'tuskGore', 'bristleStomp', 'staticMote', 'skitter', 'wyrmCoil', 'scorchBreath', 'tentacleLash', 'abyssalPull', 'stoop', 'talonRake', 'sporeBurst', 'myceliumMend'];

describe('cast sounds per ability vs legacy abilities.js', () => {
  it('every roster-24 ability has a cast sound', () => {
    for (const sprite of ROSTER_24_SPRITES) expect(castSoundFor(sprite), sprite).toEqual(expect.any(String));
  });

  const legacy = legacySounds.sounds as Record<string, string | null>;
  const sprites = [...new Set(ALL_ABILITIES.map((a) => a.sprite))].filter((s) => !ROSTER_24_SPRITES.includes(s));

  it('covers every legacy ability and no more (fixture and data agree on the sprite set)', () => {
    expect(sprites.sort()).toEqual(Object.keys(legacy).sort());
  });

  for (const sprite of Object.keys(legacy)) {
    it(`${sprite} plays its legacy cast sound`, () => {
      const expected = legacy[sprite];
      // Capture's sound is played from its own event cues, not the action-bar watch.
      expect(castSoundFor(sprite)).toBe(sprite === 'capture' ? undefined : (expected ?? undefined));
    });
  }
});

describe('ReadyChimeThrottle', () => {
  it('is silent on first sight, chimes once when the cooldown ends, not again', () => {
    const t = new ReadyChimeThrottle();
    expect(t.update('0:0:a', 100, 50)).toBe(false); // first sight, cooling
    expect(t.update('0:0:a', 100, 99)).toBe(false);
    expect(t.update('0:0:a', 100, 100)).toBe(false); // the first-sight cooldown stays silent
    expect(t.update('0:0:a', 200, 100)).toBe(false); // cast: cooling
    expect(t.update('0:0:a', 200, 199)).toBe(false);
    expect(t.update('0:0:a', 200, 200)).toBe(true);
    expect(t.update('0:0:a', 200, 201)).toBe(false);
  });
  it('a reset to an already-ready slot (new round) is silent', () => {
    const t = new ReadyChimeThrottle();
    t.update('k', 0, 0);
    t.update('k', 500, 10);
    expect(t.update('k', 0, 20)).toBe(false);
    expect(t.update('k', 0, 21)).toBe(false);
  });
  it('still chimes when an online rollback shows late that the cooldown has just ended', () => {
    const t = new ReadyChimeThrottle();
    t.update('k', 0, 0);
    t.update('k', 40, 10);
    expect(t.update('k', 36, 38)).toBe(true); // the cast was four ticks earlier than predicted
    expect(t.update('k', 36, 39)).toBe(false);
  });
  it('holds a per-slot minimum gap and keeps slots independent', () => {
    const t = new ReadyChimeThrottle();
    t.update('a', 0, 0);
    t.update('b', 0, 0);
    t.update('a', 10, 1);
    expect(t.update('a', 10, 10)).toBe(true);
    t.update('a', 20, 11); // recast at once
    expect(t.update('a', 20, 20)).toBe(false); // 10 ticks after the last chime
    t.update('b', 15, 5);
    expect(t.update('b', 15, 15)).toBe(true);
  });
});

describe('ReadyDetector', () => {
  it('reports the team of a slot that turned ready', () => {
    const d = new ReadyDetector();
    const v = (ready: number, tick: number): RenderView => ({ tick, actionBar: (team: number) => (team === 1 ? { tick, abilities: [{ sprite: 'x', readyTick: ready, cooldownTicks: READY_MIN_COOLDOWN_TICKS }] } : undefined) }) as unknown as RenderView;
    expect(d.detect(v(0, 0))).toEqual([]);
    expect(d.detect(v(40, 1))).toEqual([]);
    expect(d.detect(v(40, 40))).toEqual([1]);
    expect(d.detect(v(40, 41))).toEqual([]);
  });

  it('times the chime on the game clock of the ready ticks, not the view tick that runs on through freezes', () => {
    const d = new ReadyDetector();
    // 500 ticks of hit-stop and super freezes so far.
    const v = (ready: number, clock: number): RenderView => ({ tick: clock + 500, actionBar: (team: number) => (team === 0 ? { tick: clock, abilities: [{ sprite: 'x', readyTick: ready, cooldownTicks: READY_MIN_COOLDOWN_TICKS }] } : undefined) }) as unknown as RenderView;
    d.detect(v(0, 0));
    expect(d.detect(v(140, 100))).toEqual([]);
    expect(d.detect(v(140, 139))).toEqual([]);
    expect(d.detect(v(140, 140))).toEqual([0]);
  });
});

describe('ReadyDetector minimum cooldown', () => {
  const LONG = READY_MIN_COOLDOWN_TICKS;
  const SHORT = LONG - 1;

  /**
   * A cast at game tick 100, then every frame until well past ready; the game ticks the chime was heard on. At game tick `at` a
   * rollback moves the ready tick by `shift`. Each of the first `frozen` game ticks is held for 3 frames (hit-stop).
   */
  function heard(cooldownTicks: number, { shift = 0, at = 0, frozen = 0 } = {}): number[] {
    const d = new ReadyDetector();
    const out: number[] = [];
    let frame = 0;
    const feed = (readyTick: number, clock: number): void => {
      const bar = { tick: clock, abilities: [{ sprite: 'x', readyTick, cooldownTicks }] };
      const view = { tick: frame++, actionBar: (team: number) => (team === 0 ? bar : undefined) } as unknown as RenderView;
      if (d.detect(view).length > 0) out.push(clock);
    };
    feed(0, 99);
    let ready = 101 + cooldownTicks;
    for (let clock = 100; clock < 121 + cooldownTicks; clock++) {
      if (clock === at) ready += shift;
      for (let held = clock < 100 + frozen ? 3 : 1; held > 0; held--) feed(ready, clock);
    }
    return out;
  }

  it('is silent after a short cooldown, moved by a rollback and with hit-stop or not', () => {
    expect(heard(SHORT)).toEqual([]);
    expect(heard(SHORT, { shift: -4, at: 120 })).toEqual([]);
    expect(heard(SHORT, { frozen: 30 })).toEqual([]);
  });

  it('chimes once after a long cooldown, with hit-stop ticks in between too', () => {
    expect(heard(LONG)).toEqual([101 + LONG]);
    expect(heard(LONG, { frozen: 30 })).toEqual([101 + LONG]);
  });

  it('still chimes once after a long cooldown a rollback moved, seen early or only after it was over', () => {
    expect(heard(LONG, { shift: -4, at: 120 })).toEqual([97 + LONG]);
    expect(heard(LONG, { shift: 4, at: 120, frozen: 30 })).toEqual([105 + LONG]);
    expect(heard(LONG, { shift: -4, at: 99 + LONG })).toEqual([99 + LONG]);
  });
});
