import { DEFAULT_SIM_FLAGS, SAVE_LIMITS, SIM_VERSION, characterId, type Agent, type ChapterNumber, type MatchOutcome, type MatchReport, type MatchSetup as CoreSetup, type SaveV2, type SimFlags } from '@core/menu-index';
import type { MatchSetup as UiSetup } from '@ui/screens/garrison-model';
import type { MatchEnd } from '../scenes/launch';
import { matchOutcome } from './match-outcome';
import { retryLoad } from '../platform/retry-load';

/** Legacy character names map to slugs the same way the garrison rows do. */
export function slugOf(name: string): string {
  return name.toLowerCase().replace(/ /g, '-');
}

/** Garrison selection -> sim setup: heroes in battle order (team 0) against the drawn opponents (team 1). */
export function toCoreSetup(
  ui: UiSetup,
  save: Pick<SaveV2, 'chapter' | 'difficulty'>,
  seed: number,
  flags: SimFlags = DEFAULT_SIM_FLAGS,
): CoreSetup {
  const roster = (xs: readonly { characterName: string; experience: number }[]): CoreSetup['p1'] =>
    xs.map((x) => ({ character: characterId(slugOf(x.characterName)), xp: x.experience }));
  return {
    simVersion: SIM_VERSION,
    seed,
    flags,
    chapter: Math.min(5, Math.max(1, save.chapter)) as ChapterNumber,
    difficulty: save.difficulty,
    p1: roster(ui.heroes),
    p2: roster(ui.opponents),
  };
}

/** Arena's end report -> rules input. `activeIndex` is a garrison index, not a battle-order index. */
export function toOutcome(ui: UiSetup, save: Pick<SaveV2, 'garrison'>, end: MatchEnd): MatchOutcome {
  const hero = ui.heroes[end.activeSlot];
  return {
    winner: matchOutcome(end.winner, ui.mode === 'practice' ? 'practice' : 'battle'),
    practice: ui.mode === 'practice',
    activeIndex: save.garrison.findIndex((g) => g.id === hero?.id),
    capturedIndices: end.capturedIndices,
  };
}

/** The match report plus the heroes Snagged into a full Garrison, who did not join. */
export type ResultReport = MatchReport & { readonly turnedAway?: MatchReport['captured'] };

/**
 * The rules add every Snagged hero, but a save over the limit is refused when read back (a backup is restored, or the
 * newest heroes are cut), so the ones past it are left out here. `size` is the Garrison before the match.
 */
export function capGarrison(size: number, result: { save: SaveV2; report: MatchReport }): { save: SaveV2; report: ResultReport } {
  const { save, report } = result;
  const room = Math.max(0, SAVE_LIMITS.garrisonMax - size);
  if (report.captured.length <= room) return result;
  return {
    save: { ...save, garrison: save.garrison.slice(0, size + room) },
    report: { ...report, captured: report.captured.slice(0, room), turnedAway: report.captured.slice(room) },
  };
}

/**
 * Enemy agent: the scripted AI (medium level), profiled for the enemy lead against the player's lead. It was a RandomBot
 * that stood still, which made Classic campaign fights nearly harmless. A deliberate difficulty change, view side only:
 * the agent only chooses commands, so sim hashes and goldens are untouched.
 */
export async function enemyAgent(setup: Pick<CoreSetup, 'p1' | 'p2'>): Promise<Agent> {
  const { ScriptedAI, scriptedProfileFor, getCharacter, RandomBot } = await retryLoad(() => import('@core/lazy-index'));
  const self = setup.p2[0];
  const foe = setup.p1[0];
  if (!self || !foe) return new RandomBot('p2');
  return new ScriptedAI(scriptedProfileFor(getCharacter(self.character), getCharacter(foe.character)), { id: 'campaign-ai', level: 1 });
}
