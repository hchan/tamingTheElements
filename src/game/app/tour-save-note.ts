import { el } from '@ui/dom';
import { TOUR_INTRO_UNSAVED } from '@ui/screens/tour';
import { watchStoredKey } from '../platform/storage/watch-stored-key';
import type { TourRun } from './tour-model';
import { TOUR_KEY, clearRun, heldText, loadRun, saveRun, type TourStorage } from './tour-store';

/** What the World Tour cards say when the run cannot be saved or read, or when another tab changed it. */
export const TOUR_NOTE_ID = 'tourSaveNote';
export const TOUR_NOT_SAVED = 'Not saved: browser storage is blocked or full. Keep this tab open to keep your tour.';
export const TOUR_OTHER_TAB = 'Your World Tour was changed in another tab. Reload this page to avoid overwriting it.';
export const TOUR_RELOADED = 'Your World Tour was changed in another tab. This is it as saved now.';
export const TOUR_UNREADABLE = 'Your saved World Tour could not be read. Picking a team starts a new one.';
export const TOUR_TITLE_NOT_SAVED = 'Your World Tour win could not be added to your save.';

/** Views that are being played, not read: a note would move what the player is aiming at. */
const PLAY_VIEWS = ['battle', 'bonusStage'];

/** Puts a note under the card's heading; a card that already has one gets the new words. */
export function addTourNote(card: HTMLElement, text: string): void {
  const old = card.querySelector(`#${TOUR_NOTE_ID}`);
  if (old) {
    old.textContent = text;
    return;
  }
  const note = el('p', undefined, text);
  note.id = TOUR_NOTE_ID;
  note.setAttribute('role', 'alert');
  const heading = card.querySelector('h1');
  if (heading) heading.after(note);
  else card.prepend(note);
}

/** One mounted Tour's saving: reads and writes the run and remembers what the player has to be told. */
export class TourSaveState {
  private unsaved = false;
  private otherTab: string | undefined;
  private unreadable = false;
  /** The stored text as this page last read or wrote it. */
  private seen: string | null = null;
  private stop: (() => void) | undefined;

  constructor(private readonly storage: TourStorage | undefined) {}

  save(run: TourRun): void {
    this.unsaved = !saveRun(this.storage, run);
    this.unreadable = false;
    this.seen = this.stored();
  }

  clear(): void {
    clearRun(this.storage);
    this.seen = this.stored();
  }

  /** The stored run. One that does not load is noted and left as it is. */
  read(): TourRun | undefined {
    this.seen = this.stored();
    const run = loadRun(this.storage);
    this.unreadable = !run && this.seen !== null;
    this.unsaved = heldText(this.storage, TOUR_KEY) !== undefined;
    return run;
  }

  /** True when another tab has written or forgotten the run since: this page's copy is old, so it must not write or play it. */
  stale(): boolean {
    if (this.stored() === this.seen) return false;
    this.otherTab = TOUR_RELOADED;
    return true;
  }

  /** On mount. `current` is the view on screen. */
  open(current: () => HTMLElement | undefined): void {
    this.stop = watchStoredKey(TOUR_KEY, () => {
      this.otherTab = TOUR_OTHER_TAB;
      const view = current();
      if (view) this.mark(view);
    });
  }

  close(): void {
    this.stop?.();
    this.stop = undefined;
  }

  mark(card: HTMLElement): void {
    // The team picker promises a save: not when storage is blocked (none at all) or has refused this run.
    const intro = this.unsaved || !this.storage ? card.querySelector<HTMLElement>('.tourIntro') : null;
    if (intro) intro.textContent = intro.title = TOUR_INTRO_UNSAVED;
    const text = this.unsaved ? TOUR_NOT_SAVED : (this.otherTab ?? (this.unreadable ? TOUR_UNREADABLE : undefined));
    if (text === undefined || PLAY_VIEWS.includes(card.id)) return;
    addTourNote(card, text);
    if (text === TOUR_RELOADED) this.otherTab = undefined; // said on the card it redrew, not on every one after
  }

  private stored(): string | null {
    try {
      return this.storage?.getItem(TOUR_KEY) ?? null;
    } catch {
      return null;
    }
  }
}
