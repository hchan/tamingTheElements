import { BEFORE_RELOAD_EVENT } from '../../game/platform/reload-advice';

/**
 * What each hero picker (Versus, World Tour, Online) showed last. Leaving a screen (a hero drill, Help, Back) builds its picker again,
 * and it must come back as it was left. Kept in memory; only
 * the game's own Reload page button (the way out of a loading failure) writes it to the tab's session storage, read back once.
 */
export interface KeptPick {
  /** Every select by name, disabled ones too: two players hide the computer's level, and it must still be there afterwards. */
  readonly values: Readonly<Record<string, string>>;
  /** The hero selects whose hero the player chose; every other filled slot is a suggestion. */
  readonly mine: readonly string[];
  /** The partner assist variant chosen per hero id (Versus only). */
  readonly assist?: Readonly<Record<string, number>>;
  /** The computer fight's Team size, held while two players' 3v3 default replaces it (Versus only). */
  readonly soloSize?: string;
  /** The Board tick (Versus only). */
  readonly board?: boolean;
}

type Picker = 'versus' | 'tour' | 'online';

const CARRY_KEY = 'tte.keptPick';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const only = <T>(v: unknown, is: (x: unknown) => x is T): Record<string, T> =>
  Object.fromEntries(Object.entries(isRecord(v) ? v : {}).filter((e): e is [string, T] => is(e[1])));

const isText = (v: unknown): v is string => typeof v === 'string';
const isVariant = (v: unknown): v is number => Number.isInteger(v);

/** A stored entry as a picker can use it: whatever is damaged is left out. */
function sound(v: unknown): KeptPick | undefined {
  if (!isRecord(v) || !isRecord(v['values']) || !Array.isArray(v['mine'])) return undefined;
  const { assist, soloSize, board } = v;
  return {
    values: only(v['values'], isText),
    mine: (v['mine'] as unknown[]).filter(isText),
    ...(isRecord(assist) ? { assist: only(assist, isVariant) } : {}),
    ...(isText(soloSize) && ['1', '2', '3'].includes(soloSize) ? { soloSize } : {}),
    ...(typeof board === 'boolean' ? { board } : {}),
  };
}

/** The picks the page before this one carried over its reload, if any. */
function carried(): Map<Picker, KeptPick> {
  const out = new Map<Picker, KeptPick>();
  try {
    const raw = sessionStorage.getItem(CARRY_KEY);
    sessionStorage.removeItem(CARRY_KEY);
    for (const [picker, value] of JSON.parse(raw ?? '[]') as [Picker, unknown][]) {
      const pick = sound(value);
      if (pick) out.set(picker, pick);
    }
  } catch {
    // blocked storage or a damaged value: start fresh
  }
  return out;
}

const kept = carried();
if (typeof window !== 'undefined') {
  window.addEventListener(BEFORE_RELOAD_EVENT, () => {
    try {
      sessionStorage.setItem(CARRY_KEY, JSON.stringify([...kept]));
    } catch {
      // Blocked storage: the reload still happens, the picker starts fresh.
    }
  });
}

export const keptPick = (picker: Picker): KeptPick | undefined => kept.get(picker);
export const keepPick = (picker: Picker, pick: KeptPick): void => {
  kept.set(picker, pick);
};

/** A fresh tab, for tests that share one module instance. */
export const forgetPicks = (): void => {
  kept.clear();
};

/** The form's selects by name, read from the elements: FormData leaves disabled ones out. */
export const selectValues = (form: ParentNode): Record<string, string> =>
  Object.fromEntries([...form.querySelectorAll('select')].map((s) => [s.name, s.value]));
