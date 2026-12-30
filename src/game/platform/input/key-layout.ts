/**
 * What the player's keyboard prints on each key. Bindings stay physical (`KeyboardEvent.code`); only the names shown follow
 * the layout. Learnt from the browser's layout map (Chromium) and from plain key presses, and kept for the next visit.
 */
export const KEY_LAYOUT_KEY = 'tte.keyLayout';

/** The keys whose print differs between layouts. Digits, arrows and the numpad keep their names. */
const LAYOUT_CODE = /^(Key[A-Z]|Minus|Equal|Backquote|Slash|Backslash|IntlBackslash|BracketLeft|BracketRight|Semicolon|Comma|Period|Quote)$/;

/** One printable ASCII or Latin-1 character; anything else (a dead key, a Cyrillic letter) leaves the US name. */
const PRINTABLE = /^[!-~¡-ÿ]$/;

const printed = new Map<string, string>();

export function layoutLabel(code: string): string | undefined {
  const own = printed.get(code);
  if (own !== undefined || !code.startsWith('Key')) return own;
  // A letter seen on another letter key has most likely swapped with this one (AZERTY A/Q and Z/W, QWERTZ Y/Z). A guess, never stored.
  const letter = code.slice(3);
  for (const [other, label] of printed) if (label === letter && other.startsWith('Key')) return other.slice(3);
  return undefined;
}

/** The `code` of the key that types this letter, as far as learnt; else the US one. */
export function codeThatTypes(letter: string): string {
  for (const [code, label] of printed) if (label === letter && code.startsWith('Key')) return code;
  return `Key${letter}`;
}

/** Records that the key `code` types `char`; true when that changed its name. */
function learn(code: string, char: unknown): boolean {
  if (typeof char !== 'string' || !LAYOUT_CODE.test(code) || !PRINTABLE.test(char)) return false;
  const upper = char.toUpperCase();
  const label = upper.length === 1 ? upper : char;
  if (printed.get(code) === label) return false;
  // A layout prints a letter on one key only: whichever key had it before is from the old layout. Marks can be on two.
  if (label.toLowerCase() !== label.toUpperCase()) for (const [other, name] of printed) if (name === label) printed.delete(other);
  printed.set(code, label);
  return true;
}

/** The parts of a KeyboardEvent and a Window used here (the repo tests import this file without the DOM types). */
interface Press {
  readonly code: string;
  readonly key: string;
  readonly shiftKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly metaKey: boolean;
  getModifierState?(modifier: string): boolean;
}

interface Page {
  addEventListener(type: 'keydown', listener: (e: Press) => void, capture: boolean): void;
  readonly navigator: object;
}

interface LayoutKeyboard {
  readonly keyboard?: { getLayoutMap?: () => Promise<ReadonlyMap<string, string>> };
}

/**
 * Starts learning at boot. The window capture listener is added before any screen's own, so a key is named correctly by the
 * time the Key Bindings screen reads it.
 */
export function watchKeyLayout(win: Page, store: { getItem(k: string): string | null; setItem(k: string, v: string): void } | undefined): void {
  const keep = (): void => {
    try {
      store?.setItem(KEY_LAYOUT_KEY, JSON.stringify(Object.fromEntries(printed)));
    } catch {
      // Storage full or blocked: the names are learnt again next visit.
    }
  };
  try {
    const saved: unknown = JSON.parse(store?.getItem(KEY_LAYOUT_KEY) ?? '{}');
    for (const [code, char] of Object.entries(saved ?? {})) learn(code, char);
  } catch {
    // Unreadable: start from the US names.
  }
  win.addEventListener(
    'keydown',
    (e) => {
      // With a modifier held the character is not the one printed on the key (Shift, AltGr, Option).
      if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
      // Caps Lock changes what punctuation keys type (AZERTY), so then only a letter key typing a letter counts.
      if (e.getModifierState?.('CapsLock') === true && !(e.code.startsWith('Key') && /\p{L}/u.test(e.key))) return;
      if (learn(e.code, e.key)) keep();
    },
    true,
  );
  const { keyboard } = win.navigator as LayoutKeyboard;
  void keyboard
    ?.getLayoutMap?.()
    .then((layout) => {
      let changed = false;
      for (const [code, char] of layout) changed = learn(code, char) || changed;
      if (changed) keep();
    })
    .catch(() => undefined); // Refused inside some frames.
}
