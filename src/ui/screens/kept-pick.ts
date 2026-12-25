/**
 * What each hero picker (Versus, World Tour) showed last. Leaving a screen (a hero drill, Help, Back) builds its picker again,
 * and it must come back as it was left. Kept for the tab only, never stored.
 */
export interface KeptPick {
  /** Every select by name, disabled ones too: two players hide the computer's level, and it must still be there afterwards. */
  readonly values: Readonly<Record<string, string>>;
  /** The hero selects whose hero the player chose; every other filled slot is a suggestion. */
  readonly mine: readonly string[];
  /** The Board tick (Versus only). */
  readonly board?: boolean;
}

type Picker = 'versus' | 'tour';
const kept = new Map<Picker, KeptPick>();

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
