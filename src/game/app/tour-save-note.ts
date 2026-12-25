import { el } from '@ui/dom';
import type { TourRun } from './tour-model';
import { TOUR_KEY, saveRun, type TourStorage } from './tour-store';

/** What the World Tour cards say when the run cannot be saved or read, or when another tab changed it. */
export const TOUR_NOTE_ID = 'tourSaveNote';
export const TOUR_NOT_SAVED = 'Not saved: browser storage is blocked or full. Keep this tab open to keep your tour.';
export const TOUR_OTHER_TAB = 'Your World Tour was changed in another tab. Reload this page to avoid overwriting it.';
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

/** One mounted Tour's saving: writes the run and remembers what the player has to be told. */
export class TourSaveState {
  private unsaved = false;
  private otherTab = false;
  private unreadable = false;
  private stop: (() => void) | undefined;

  constructor(private readonly storage: TourStorage | undefined) {}

  save(run: TourRun): void {
    this.unsaved = !saveRun(this.storage, run);
    this.unreadable = false;
  }

  /** On mount. A stored run that did not load is noted and left as it is. `current` is the view on screen. */
  open(loaded: TourRun | undefined, current: () => HTMLElement | undefined): void {
    this.unreadable = !loaded && this.hasStoredRun();
    const changed = (e: StorageEvent): void => {
      if (e.key !== TOUR_KEY) return;
      this.otherTab = true;
      const view = current();
      if (view) this.mark(view);
    };
    window.addEventListener('storage', changed);
    this.stop = () => { window.removeEventListener('storage', changed); };
  }

  close(): void {
    this.stop?.();
    this.stop = undefined;
  }

  mark(card: HTMLElement): void {
    const text = this.unsaved ? TOUR_NOT_SAVED : this.otherTab ? TOUR_OTHER_TAB : this.unreadable ? TOUR_UNREADABLE : undefined;
    if (text !== undefined && !PLAY_VIEWS.includes(card.id)) addTourNote(card, text);
  }

  private hasStoredRun(): boolean {
    try {
      return (this.storage?.getItem(TOUR_KEY) ?? null) !== null;
    } catch {
      return false;
    }
  }
}
