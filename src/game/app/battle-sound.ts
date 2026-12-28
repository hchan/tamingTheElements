import { ASH_MAW_ENABLED, BRINE_LEECH_ENABLED, GRAVE_TUSKS_ENABLED, RIME_URCHIN_ENABLED, ROLL_ENABLED, RoundPhase, type RenderView } from '@core/index';
import type Phaser from 'phaser';
import type { ArenaAudio } from '../audio/arena-audio';
import { localSideOf } from '../platform/local-side';
import { retryLoad } from '../platform/retry-load';

/** The HP fraction of `side`'s active hero during a fight (1 otherwise), for the low-life heartbeat. View-only read. */
function activeLife(v: RenderView, side: 0 | 1): number {
  const ar = v.arcade();
  if (!ar || ar.phase !== RoundPhase.fight) return 1;
  const id = ar.active(side);
  let life = 1;
  v.forEachCharacter((c) => {
    if (c.id === id && c.maxHp > 0) life = c.hp / c.maxHp;
  });
  return life;
}

/**
 * Puts the Arcade audio layers (their own lazy chunk) on the battle's sound as it is now: the synth cues of a fight.
 * Local fights and online matches share it; "mine" is the side the Arena published for this screen.
 */
export function mountBattleSound(arena: Phaser.Scene & { readonly audio?: ArenaAudio }, v: RenderView): void {
  const held = arena.audio;
  const side = localSideOf(arena);
  void retryLoad(() => import('../audio/arcade-audio')).then((m) => { m.mountArcadeAudio(arena, held, () => v.arcade()?.sudden === true, () => activeLife(v, side), v, (id) => v.arcade()?.superJump(id) === true, (id) => ROLL_ENABLED && v.arcade()?.roll(id) === true, () => v.arcade(), BRINE_LEECH_ENABLED, GRAVE_TUSKS_ENABLED, RIME_URCHIN_ENABLED, ASH_MAW_ENABLED, () => v.tick); }, () => undefined); // optional audio: continue silently if its chunk fails
}
