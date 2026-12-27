import type { RenderView } from '@core/index';
import type { SoundId } from '../assets/keys';
import manifest from '../assets/manifest.generated.json';

/** Ability sprites whose legacy cast sound has a different name (read from the legacy `abilities.js`). */
const ALIAS: Readonly<Record<string, SoundId>> = {
  windCone: 'laser1',
  icicles: 'freezing',
  fireBlast: 'fireBreath',
  fireball: 'fireBreath',
  hurlRock: 'rockBullet',
  groundShock: 'rockBullet',
  tornado: 'whoosh',
  translucentFlame: 'flame',
  shardsOfIce: 'iceShard',
  circusOfSlimeIcon: 'circusOfSlime',
  fade: 'fadeOut',
  // Roster-24 batch 1 (no legacy sound: borrowed from the nearest existing cue).
  emberBite: 'stick',
  cinderSpray: 'fireCone',
  hoofCrash: 'rockBullet',
  kelpLash: 'whoosh',
  boulderRoll: 'rockBullet',
  stingingFilament: 'laser2',
  bellPulse: 'hurricane',
  // Batch 2.
  forgeGore: 'rockBullet',
  moltenHide: 'rockArmour',
  lureOrb: 'sonarBlast',
  abyssFlash: 'iceShard',
  tuskGore: 'rockBullet',
  bristleStomp: 'rockPellet',
  staticMote: 'laser2',
  skitter: 'whoosh',
  // Batch 3.
  wyrmCoil: 'rockBullet',
  scorchBreath: 'fireBreath',
  tentacleLash: 'whoosh',
  abyssalPull: 'sonarBlast',
  stoop: 'whoosh',
  talonRake: 'stick',
  sporeBurst: 'slimeBlast',
  myceliumMend: 'fireHeal',
};

const IDS: ReadonlySet<string> = new Set(manifest.sounds.map((s) => s.id));

/** The legacy cast sound of an ability, or undefined when it has none (Capture has its own event cues). */
export function castSoundFor(sprite: string): SoundId | undefined {
  if (sprite === 'capture' || sprite === '') return undefined;
  const id = ALIAS[sprite] ?? sprite;
  return IDS.has(id) ? id : undefined;
}

/**
 * Spots ability casts from the action bars (view side, so the sim and its hashes are untouched): a slot whose ready tick moved
 * forward was just used. The first sight of a slot only records it, so a swap or a match start is silent.
 */
export class CastDetector {
  private readonly seen = new Map<string, number>();
  /** Casts already heard (`slot:readyTick`): an online rollback can take one out and then put the same one back. */
  private readonly heard = new Set<string>();
  private tick = 0;
  /** Ready-again chimes, fed from the same action bars. */
  readonly ready = new ReadyDetector();

  detect(view: RenderView): SoundId[] {
    return this.detectCasts(view).map((c) => c.id);
  }

  /** As `detect`, with the casting team (for the elemental cue). */
  detectCasts(view: RenderView): { id: SoundId; team: number }[] {
    const out: { id: SoundId; team: number }[] = [];
    // A clock that went back is another match (the Arena keeps one detector): none of its casts has been heard.
    if (view.tick < this.tick) this.heard.clear();
    this.tick = view.tick;
    for (const team of [0, 1]) {
      const bar = view.actionBar(team);
      if (!bar) continue;
      bar.abilities.forEach((slot, i) => {
        const key = `${String(team)}:${String(i)}:${slot.sprite}`;
        const prev = this.seen.get(key);
        this.seen.set(key, slot.readyTick);
        if (prev === undefined || slot.readyTick <= prev) return;
        const id = castSoundFor(slot.sprite);
        const cast = `${key}:${String(slot.readyTick)}`;
        if (!id || this.heard.has(cast)) return;
        this.heard.add(cast);
        out.push({ id, team });
      });
    }
    return out;
  }
}

/** Shortest gap between two ready chimes of one slot, in ticks (50 Hz): 0.5 s. */
const READY_GAP_TICKS = 25;

/**
 * Decides when a slot's "ready again" chime plays (presentational). The first sight of a slot is silent, a slot chimes once
 * per cooldown (when `tick` reaches its ready tick after it was seen cooling), and never twice within `gap` ticks.
 */
export class ReadyChimeThrottle {
  private readonly slots = new Map<string, { ready: number; fired: boolean; last: number }>();

  constructor(private readonly gap: number = READY_GAP_TICKS) {}

  /** Feeds one slot's ready tick at `tick`; true when its chime should play now. */
  update(key: string, readyTick: number, tick: number): boolean {
    const s = this.slots.get(key);
    if (!s) {
      this.slots.set(key, { ready: readyTick, fired: true, last: -Infinity });
      return false;
    }
    if (readyTick !== s.ready) {
      s.ready = readyTick;
      s.fired = readyTick <= tick;
    }
    if (s.fired || tick < s.ready) return false;
    s.fired = true;
    if (tick - s.last < this.gap) return false;
    s.last = tick;
    return true;
  }
}

/** Spots slots turning ready from the action bars; the teams (for the pitch) of the chimes due this frame. */
export class ReadyDetector {
  private readonly throttle = new ReadyChimeThrottle();

  detect(view: RenderView): number[] {
    const out: number[] = [];
    for (const team of [0, 1]) {
      const bar = view.actionBar(team);
      if (!bar) continue;
      bar.abilities.forEach((slot, i) => {
        if (this.throttle.update(`${String(team)}:${String(i)}:${slot.sprite}`, slot.readyTick, view.tick)) out.push(team);
      });
    }
    return out;
  }
}
