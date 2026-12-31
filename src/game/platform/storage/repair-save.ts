/**
 * Puts back only the damaged values of a stored save that `migrate` rejects. Every check is `migrate` itself, run on a
 * good save holding one stored value, so the rules live in core alone.
 */
import {
  CHAPTERS,
  SAVE_LIMITS,
  migrate,
  newEmptyState,
  newEmptyStateV1,
  newLadderRecord,
  type SaveV2,
} from '@core/menu-index';
import { isRecord } from './save-store';

export interface SaveRepair {
  readonly save: SaveV2;
  /** What was put back to its default or removed, in the words shown to the player. */
  readonly reset: readonly string[];
  /** True when progress, not only a setting, was lost: a good older backup may then be the better save. */
  readonly progressLost: boolean;
}

type Fields = Record<string, unknown>;
/** Whether core accepts `value` as the field `key` of an otherwise good save of the same version. */
type Passes = (key: string, value: unknown) => boolean;

const SETTINGS = [
  ['displaySettings', 'display size'],
  ['difficulty', 'difficulty'],
  ['garrisonSortOrder', 'Garrison sort order'],
] as const;

function goodSaveOfVersion(version: unknown): Fields | undefined {
  if (version === undefined) return {}; // the oldest saves carry no version
  if (version === 1) return { ...newEmptyStateV1() };
  return version === 2 ? { ...newEmptyState() } : undefined;
}

const heroes = (n: number): string => `${String(n)} ${n === 1 ? 'hero' : 'heroes'}`;

function repairSettings(out: Fields, passes: Passes, reset: string[]): void {
  const fallback: Fields = { ...newEmptyState() };
  for (const [key, label] of SETTINGS) {
    if (passes(key, out[key])) continue;
    out[key] = fallback[key];
    reset.push(label);
  }
  const bindings = out.keyBindings;
  if (passes('keyBindings', bindings)) return;
  const good = isRecord(bindings)
    ? Object.entries(bindings).filter(([action, codes]) => passes('keyBindings', { [action]: codes }))
    : [];
  const kept = Object.fromEntries(good);
  if (good.length > 0 && passes('keyBindings', kept)) {
    out.keyBindings = kept;
    reset.push('some key bindings');
  } else {
    delete out.keyBindings; // absent means the default keys
    reset.push('key bindings');
  }
}

/** Bookkeeping times: repaired without a word, since the player never sees them. */
function repairTimes(out: Fields, passes: Passes): void {
  if (!passes('savedAt', out.savedAt)) out.savedAt = 0;
  for (const key of ['createdTime', 'lastModifiedTime']) if (!passes(key, out[key])) Reflect.deleteProperty(out, key);
  if (passes('completeTime', out.completeTime)) return;
  // Its presence says the game was completed, which must not be forgotten over a bad time.
  if (out.completeTime === null) delete out.completeTime;
  else out.completeTime = out.savedAt;
}

/** A rejected hero with its bookkeeping and experience put right, or undefined when it still cannot be kept. */
function salvageHero(hero: unknown, index: number, passes: Passes): { hero: Fields; xpReset: boolean } | undefined {
  if (!isRecord(hero)) return undefined;
  const fixed: Fields = { ...hero };
  if (typeof fixed.id !== 'string') fixed.id = `restored-${String(index)}`;
  for (const key of ['createdTime', 'lastModifiedTime']) if (!Number.isFinite(fixed[key])) Reflect.deleteProperty(fixed, key);
  if (passes('garrison', [fixed])) return { hero: fixed, xpReset: false };
  fixed.experience = 0;
  return passes('garrison', [fixed]) ? { hero: fixed, xpReset: true } : undefined;
}

function repairGarrison(out: Fields, passes: Passes, reset: string[]): boolean {
  const stored = out.garrison;
  if (passes('garrison', stored)) return false;
  if (!Array.isArray(stored)) {
    out.garrison = [];
    reset.push('Garrison');
    return true;
  }
  const kept: unknown[] = [];
  let xpReset = 0;
  stored.forEach((hero: unknown, i) => {
    if (passes('garrison', [hero])) {
      kept.push(hero);
      return;
    }
    const saved = salvageHero(hero, i, passes);
    if (!saved) return;
    kept.push(saved.hero);
    if (saved.xpReset) xpReset++;
  });
  const fitting = kept.slice(0, SAVE_LIMITS.garrisonMax);
  out.garrison = fitting;
  const removed = stored.length - fitting.length;
  if (removed > 0) reset.push(`${heroes(removed)} in your Garrison`);
  if (xpReset > 0) reset.push(`the experience of ${heroes(xpReset)}`);
  return removed > 0 || xpReset > 0;
}

/** One bad number in the online rating does not cost the rest of it. */
function repairLadder(stored: unknown, passes: Passes): Fields {
  const old: Fields = isRecord(stored) ? stored : {};
  const ladder: Fields = { ...old };
  for (const [key, fallback] of Object.entries(newLadderRecord())) {
    if (!passes('ladder', { ...newLadderRecord(), [key]: old[key] })) ladder[key] = fallback;
  }
  return ladder;
}

/**
 * The first chapter whose experience limit holds every hero: a win in an earlier one would cut a hero down to its limit,
 * and chapter 0 is never finished. 0 only when there is no hero to go by.
 */
function chapterFor(out: Fields): number {
  const heroes = out.garrison as SaveV2['garrison']; // already repaired
  if (heroes.length === 0) return 0;
  const last = CHAPTERS.length;
  if (out.completeTime != null) return last;
  const top = Math.max(...heroes.map((h) => h.experience));
  return CHAPTERS.find((c) => c.maxXp !== null && c.maxXp >= top)?.chapter ?? last - 1;
}

/** True when something was lost. */
function repairProgress(out: Fields, passes: Passes, reset: string[]): boolean {
  const before = reset.length;
  const chapterLost = !passes('chapter', out.chapter);
  if (chapterLost) reset.push('chapter');
  const heroesLost = repairGarrison(out, passes, reset);
  if (chapterLost) out.chapter = chapterFor(out);
  if (!passes('ladder', out.ladder)) {
    out.ladder = repairLadder(out.ladder, passes);
    reset.push('online rating');
  }
  if (!passes('tourClears', out.tourClears)) {
    out.tourClears = 0;
    reset.push('World Tour clear count');
  }
  return heroesLost || reset.length > before;
}

function repair(raw: unknown): SaveRepair | undefined {
  if (!isRecord(raw)) return undefined;
  const found = migrate(raw);
  if (found.ok || found.error.kind !== 'invalid') return undefined;
  const good = goodSaveOfVersion(raw.schemaVersion);
  if (!good) return undefined;
  const passes: Passes = (key, value) => migrate({ ...good, [key]: value }).ok;
  // With neither a chapter nor a list of heroes there is nothing of the game left to keep.
  const chapterKept = raw.chapter !== undefined && passes('chapter', raw.chapter);
  if (!chapterKept && !Array.isArray(raw.garrison)) return undefined;

  const out: Fields = { ...raw };
  const reset: string[] = [];
  repairSettings(out, passes, reset);
  repairTimes(out, passes);
  const progressLost = repairProgress(out, passes, reset);
  const result = migrate(out);
  return result.ok ? { save: result.value, reset, progressLost } : undefined;
}

/**
 * A repaired copy of an invalid stored save, or undefined when it is not one (good, newer, not a save) or nothing is left to
 * keep. Never throws and never changes `raw`.
 */
export function repairSave(raw: unknown): SaveRepair | undefined {
  try {
    return repair(raw);
  } catch {
    return undefined;
  }
}

/** The sentence for the player, or undefined when only bookkeeping was put right. */
export function repairNotice(reset: readonly string[]): string | undefined {
  if (reset.length === 0) return undefined;
  return `Part of your save was damaged, so only this was reset and the rest was kept: ${reset.join(', ')}.`;
}
