import type { CharacterId } from '@core/index';
import { el } from '@ui/dom';
import { titleForChapter } from '@ui/screens/titles';
import { browserStorage, createLocalSaveStore } from '../platform/storage/local-save-store';
import { createMemoryStorage } from '../platform/storage/save-store';
import { plural } from '../platform/text';
import { TOUR_CONTINUES, TOUR_STAGES, type TourRun } from './tour-model';

/** Appends the earned title ("Title: X", as in Settings) to a results card once the save has loaded; nothing when untitled. */
export async function appendEarnedTitle(
  card: HTMLElement,
  load: () => Promise<number | null> = loadSavedChapter,
): Promise<void> {
  let chapter: number | null;
  try {
    chapter = await load();
  } catch {
    return; // a failed save read leaves the card as it is (the caller does not await)
  }
  const earned = titleForChapter(chapter ?? 0);
  if (!earned) return;
  const row = el('p', 'playerTitle', `Title: ${earned}`);
  row.id = 'tourPlayerTitle';
  card.append(row);
}

async function loadSavedChapter(): Promise<number | null> {
  const store = createLocalSaveStore(browserStorage() ?? createMemoryStorage(), () => Date.now());
  const res = await store.load();
  return res.ok ? res.value.chapter : null;
}

/** The numbers and words of the World Tour ending and Game Over cards (FUN-DESIGN 2.18, WP-tour-splash-ending). Pure. */
export interface RunSummary {
  /** Stages beaten: all nine once won, else the 0-based stage the run stopped at. */
  readonly cleared: number;
  readonly total: number;
  readonly continuesUsed: number;
  readonly team: readonly string[];
  readonly lines: readonly string[];
}

export function runSummary(run: TourRun, label: (id: CharacterId) => string): RunSummary {
  const cleared = run.status === 'won' ? TOUR_STAGES : run.stage;
  const continuesUsed = TOUR_CONTINUES - run.continues;
  const team = run.hero.map(label);
  return {
    cleared,
    total: TOUR_STAGES,
    continuesUsed,
    team,
    lines: [
      `Stages cleared: ${String(cleared)} of ${String(TOUR_STAGES)}.`,
      `Continues used: ${String(continuesUsed)} of ${String(TOUR_CONTINUES)} (${plural(run.continues, 'continue')} left).`,
      `Hero team: ${team.join(', ')}.`,
    ],
  };
}
