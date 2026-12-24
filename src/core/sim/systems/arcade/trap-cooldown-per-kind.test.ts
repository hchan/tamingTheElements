import { describe, expect, it } from 'vitest';
import { TRAP_CAST_TICKS, TRAP_COOLDOWN_TICKS } from '../../../data/arcade';
import {
  CHIME_COOLDOWN_TICKS, CHIME_OWNER, DEVIL_COOLDOWN_TICKS, DEVIL_OWNER, FLUTTER_COOLDOWN_TICKS, FLUTTER_OWNER, GNARL_COOLDOWN_TICKS, GNARL_OWNER,
  LAVA_COOLDOWN_TICKS, LAVA_OWNER, LEECH_COOLDOWN_TICKS, LEECH_OWNER, MAW_COOLDOWN_TICKS, MAW_OWNER, SHELL_COOLDOWN_TICKS, SHELL_OWNER,
  SLIME_COOLDOWN_TICKS, SLIME_OWNER, TUSK_COOLDOWN_TICKS, TUSK_OWNER, URCHIN_COOLDOWN_TICKS, URCHIN_OWNER,
} from '../../../data/arcade-traps';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { createMatch } from '../../match';
import { ArcadeE } from '../../state';
import { SETUP } from '../../../agents/scripted-ai/arcade-test-kit';
import { skipIntro } from './round-testkit';
import { inTrapRecovery, trapCooldownTicks } from './stun';

const KINDS: readonly (readonly [string, number])[] = [
  [GNARL_OWNER, GNARL_COOLDOWN_TICKS], [FLUTTER_OWNER, FLUTTER_COOLDOWN_TICKS], [DEVIL_OWNER, DEVIL_COOLDOWN_TICKS],
  [SHELL_OWNER, SHELL_COOLDOWN_TICKS], [TUSK_OWNER, TUSK_COOLDOWN_TICKS], [CHIME_OWNER, CHIME_COOLDOWN_TICKS],
  [URCHIN_OWNER, URCHIN_COOLDOWN_TICKS], [MAW_OWNER, MAW_COOLDOWN_TICKS], [LEECH_OWNER, LEECH_COOLDOWN_TICKS],
  [LAVA_OWNER, LAVA_COOLDOWN_TICKS], [SLIME_OWNER, SLIME_COOLDOWN_TICKS],
];

const duel = (hero: string) => skipIntro(createMatch({
  ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
  p1: [{ character: characterId(hero), xp: 1 }], p2: [{ character: characterId('fiara'), xp: 1 }],
})).state;

describe('trapCooldownTicks per dark kind', () => {
  it.each(KINDS)('%s: own cooldown only with its flag on', (hero, ticks) => {
    const s = duel(hero);
    const thorn = hero === GNARL_OWNER; // Gnarlroot keeps its own positional flag
    expect(trapCooldownTicks(s, 0, thorn, { [hero]: true })).toBe(ticks);
    expect(trapCooldownTicks(s, 0, false, { [hero]: false })).toBe(TRAP_COOLDOWN_TICKS);
    expect(trapCooldownTicks(s, 0)).toBe(hero === 'pax' || hero === 'lavax' || hero === 'sindarosa' || hero === 'morblass' || hero === 'curomo' || hero === 'cyclonius' || hero === 'treenoc' || hero === 'echo' || hero === 'rokcore' ? ticks : TRAP_COOLDOWN_TICKS); // defaults: every dark flag is off (lavax lava since 167, pax tusks live since 161, sindarosa maw since 162, morblass urchin since 163, curomo leech since 165, cyclonius devil since 169)
    // the lock window ends TRAP_CAST_TICKS after the cast, whatever the cooldown
    s.arcade[ArcadeE.trapReadyAt] = now(s) + ticks;
    expect(inTrapRecovery(s, 0, thorn, { [hero]: true })).toBe(true);
    s.arcade[ArcadeE.trapReadyAt] = now(s) + ticks - TRAP_CAST_TICKS;
    expect(inTrapRecovery(s, 0, thorn, { [hero]: true })).toBe(false);
  });
  it('a hero with no dark kind keeps the default', () => {
    expect(trapCooldownTicks(duel('fiara'), 0, true, { [FLUTTER_OWNER]: false })).toBe(TRAP_COOLDOWN_TICKS);
  });
});
