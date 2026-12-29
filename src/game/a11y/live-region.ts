export interface LiveRegion {
  speak(text: string, assertive: boolean): void;
  destroy(): void;
}

/** How long an assertive line stays in its region before it is cleared (ms), so "Fight!" does not sit there for the whole match. */
const ASSERTIVE_CLEAR_MS = 4000;

/** Visually hidden polite and assertive regions. Text is re-inserted so an identical line is read again. */
export function createLiveRegion(
  doc: Document = document,
  defer: (fn: () => void) => void = (fn) => void setTimeout(fn, 30),
  clearLater: (fn: () => void, ms: number) => void = (fn, ms) => void setTimeout(fn, ms),
): LiveRegion {
  const make = (id: string, role: 'status' | 'alert', live: 'polite' | 'assertive'): HTMLElement => {
    const n = doc.createElement('div');
    n.id = id;
    n.className = 'srOnly';
    n.setAttribute('role', role);
    n.setAttribute('aria-live', live);
    n.setAttribute('aria-atomic', 'true');
    doc.body.append(n);
    return n;
  };
  const polite = make('liveRegion', 'status', 'polite');
  const assertive = make('liveRegionAssertive', 'alert', 'assertive');
  let alive = true;
  let spoken = 0;
  return {
    speak(text, isAssertive) {
      const target = isAssertive ? assertive : polite;
      target.textContent = '';
      const mine = isAssertive ? ++spoken : spoken;
      defer(() => {
        if (!alive) return;
        target.textContent = text;
        // Read once, then emptied (unless a newer assertive line replaced it meanwhile).
        if (isAssertive) clearLater(() => { if (alive && spoken === mine) target.textContent = ''; }, ASSERTIVE_CLEAR_MS);
      });
    },
    destroy() {
      alive = false;
      polite.remove();
      assertive.remove();
    },
  };
}
