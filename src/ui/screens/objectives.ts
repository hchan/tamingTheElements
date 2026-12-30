import { CAPTURE_HEALTH_FRACTION, advanceChapter, objectivesMet, progress } from '@core/menu-index';
import type { SaveV2 } from '@core/menu-index';
import { codeLabel, getBindings } from '../../game/platform/input/bindings';
import { getPadOverrides, padButtonFor, padButtonLabel } from '../../game/platform/input/pad-bindings';
import { padUsed } from '../../game/platform/input/pad-used';
import { createSaveStore } from '../../game/platform/storage/create-save-store';
import type { Result, SaveStore } from '../../game/platform/storage/save-store';
import { announceLater, backLink, el, navigateHash, statusEl } from '../dom';
import { focusHeading } from '../keyboard';
import { settlePresses } from '../settle-presses';
import { followSave, focusAgain } from './follow-save';
import type { Screen } from './screen';
import { titleForChapter } from './titles';

export interface ObjectivesView {
  readonly title: string;
  readonly lines: readonly string[];
  readonly canAdvance: boolean;
  readonly advanceLabel: string;
}

/**
 * The core keeps the legacy wording ("level(s)", "0 level(s)" once met and a negative count past level 5, "1 more characters"):
 * read it as English here.
 */
function plainLine(line: string): string {
  return line
    .replace(/^You need to level this elemental (?:0|-\d+) level\(s\).*$/, 'This elemental has reached level 5 - objective complete')
    .replace(/ (\d+) level\(s\)/, (_, n: string) => ` ${n} level${n === '1' ? '' : 's'}`)
    .replace(/ 1 more characters\b/, ' 1 more character');
}

/** The core lists nothing for a beaten chapter 4 (its objective met), the last chapter (no objectives) or an empty garrison. */
function nothingListed(save: SaveV2, met: boolean): readonly string[] {
  if (met) return ['The dark menace is defeated - objective complete'];
  if (save.chapter < 5) return ['No objectives at this time.'];
  return save.completeTime != null
    ? ['You completed the game!', 'You can still Enter Battleground and Enter Portal from the Garrison.']
    : ['The dark menace still awaits you on the other side of the portal ...'];
}

/** Pure view-model for the objectives screen. */
export function objectivesView(save: SaveV2 | null): ObjectivesView {
  const started = save !== null && save.chapter !== 0;
  const lines = started ? progress(save).map((l) => plainLine(l.text)) : [];
  const met = started && objectivesMet(save);
  return {
    title: started ? `Chapter ${String(save.chapter)} Objectives` : 'Current Objectives',
    lines: started && lines.length === 0 ? nothingListed(save, met) : lines,
    canAdvance: met,
    advanceLabel: 'Begin next chapter',
  };
}

export interface AbilityNotice {
  readonly title: string;
  readonly text: string;
  /** Ability sprite key (`assets/img/<key>.png`). */
  readonly sprite: string;
}

/**
 * The Snag ability notice shown on the objectives screen, with the Snag icon (sprite 'capture'). Snag is granted from
 * chapter 2 (`abilitiesFor`); the notice is headed "Snag unlocked!" in chapter 2 and stays as a reminder afterwards.
 * `keyLabel` is the live binding of the Snag slot (default C). Returns null before chapter 2.
 */
export function captureNotice(chapter: number, keyLabel: string): AbilityNotice | null {
  if (chapter < 2) return null;
  return {
    title: chapter === 2 ? 'Snag unlocked!' : 'Snag ability',
    text: `${chapter === 2 ? 'New ability gained: Snag. ' : ''}Press ${keyLabel} when the enemy is at ${String(CAPTURE_HEALTH_FRACTION * 100)}% health or less: if the shot hits and you win the fight, it joins your garrison.`,
    sprite: 'capture',
  };
}

/** Returns the save with the chapter advanced; callers should only persist it when objectivesMet. */
export function advancedSave(save: SaveV2): SaveV2 {
  return { ...save, chapter: advanceChapter(save) };
}

export interface ObjectivesDeps {
  readonly store: SaveStore;
  readonly navigate: (route: string) => void;
  /** Label of the live Capture key binding; defaults to the bindings in use. */
  readonly captureKey?: () => string;
}

/** Label for the Snag key: the first bound key, or wording for an unbound slot. */
export function snagKeyLabel(codes: readonly string[]): string {
  const first = codes[0];
  return first === undefined ? 'the Snag key (unbound)' : codeLabel(first);
}

/** The key, with the pad button that sends Snag in a story fight beside it once a pad has been used. */
function liveCaptureKey(): string {
  const key = snagKeyLabel(getBindings().capture);
  return padUsed() ? `${key} (gamepad: ${padButtonLabel(padButtonFor(getPadOverrides(), 'capture'))})` : key;
}

/** The real save is IndexedDB; the local-storage mirror is read back only when IndexedDB is empty. */
export function browserDeps(): ObjectivesDeps {
  return {
    store: createSaveStore(() => Date.now()),
    navigate: navigateHash,
  };
}

export const CAPTURE_NOTICE_ID = 'captureNotice';

function noticeBox(n: AbilityNotice): HTMLElement {
  const box = el('div', 'abilityNotice');
  box.id = CAPTURE_NOTICE_ID;
  box.setAttribute('role', 'status');
  const icon = el('img', 'abilityNoticeIcon');
  icon.src = new URL(`assets/img/${n.sprite}.png`, document.baseURI).href;
  icon.alt = '';
  icon.width = 48;
  icon.height = 48;
  const body = el('div');
  body.append(el('strong', undefined, n.title), el('div', undefined, n.text));
  box.append(icon, body);
  return box;
}

export function objectivesScreen(deps?: ObjectivesDeps): Screen {
  let node: HTMLElement | null = null;
  let unfollow: (() => void) | undefined;
  return {
    mount(container) {
      const d = deps ?? browserDeps();
      const page = el('div', 'menuPage');
      node = page;
      // Content is filled in after the async save load: tell assistive tech it is not final yet.
      page.setAttribute('aria-busy', 'true');
      // The heading exists before the router focuses it; its text is filled in once the save has loaded.
      const heading = el('h1', 'heading', 'Current Objectives');
      page.append(heading);
      container.append(page);
      /** What the page on screen was drawn from; null until a save has been shown. */
      let shown: string | null = null;
      const pageKey = (save: SaveV2 | null): string => JSON.stringify([save?.chapter ?? 0, objectivesView(save), (d.captureKey ?? liveCaptureKey)()]);
      /** `advancedRing` is set after Begin next chapter: whether the pressed button showed the keys' focus ring. */
      const show = (save: SaveV2 | null, advancedRing?: boolean): void => {
        const view = objectivesView(save);
        shown = pageKey(save);
        // Keep the heading node itself: the router may already have focused it, and re-attaching it would drop focus.
        for (const child of [...page.children]) if (child !== heading) child.remove();
        heading.textContent = view.title;
        page.setAttribute('aria-busy', 'false');
        const earned = titleForChapter(save?.chapter ?? 0);
        if (earned) {
          const t = el('p', 'playerTitle', `Title: ${earned}`);
          t.id = 'playerTitle';
          page.append(t);
        }
        for (const line of view.lines) page.append(el('p', 'objectiveLine', line));
        const notice = captureNotice(save?.chapter ?? 0, (d.captureKey ?? liveCaptureKey)());
        if (notice) page.append(noticeBox(notice));
        if (view.canAdvance && save !== null) {
          const btn = el('button', 'menuButton clickable', view.advanceLabel);
          btn.type = 'button';
          btn.id = 'beginChapter'; // a redraw for another tab's save finds the keyboard's place by id
          const saveStatus = el('p', 'saveStatus');
          saveStatus.id = 'saveStatus';
          saveStatus.setAttribute('role', 'status');
          btn.addEventListener('click', () => {
            // Read before disabling drops the focus: a gamepad's ring does not come back by itself.
            const ring = btn.matches(':focus-visible');
            btn.disabled = true;
            saveStatus.textContent = '';
            // Over the save as stored now, not as this screen read it; unchanged when the other tab began the chapter already.
            const advance = (latest: SaveV2): SaveV2 =>
              latest.chapter === save.chapter && objectivesMet(latest) ? advancedSave(latest) : latest;
            let next = advance(save);
            const failed: Result<SaveV2> = { ok: false, error: { kind: 'storage', message: 'save rejected' } };
            // A rejecting store is treated like a failed save so the button never stays disabled.
            void d.store.save(next, (latest) => (next = advance(latest))).catch(() => failed).then((s) => {
              // Unmounted while the save was pending: nothing to update or navigate from.
              if (node !== page) return;
              if (!s.ok) {
                btn.disabled = false;
                saveStatus.textContent = 'Could not save. Try again.';
                // Disabling the button dropped the keys to the page: hand them back, unless the player has moved on.
                if (document.activeElement === document.body) btn.focus({ focusVisible: ring });
              }
              // Chapter 2 is where Capture is gained: stay here so the notice is seen, then continue to the garrison.
              else if (next.chapter === 2) show(next, ring);
              else d.navigate('battleground');
            });
          });
          page.append(btn, saveStatus);
        }
        if (advancedRing !== undefined) {
          const go = el('a', 'menuLink', 'Continue to the Garrison');
          go.id = 'continueToGarrison';
          go.setAttribute('href', '#garrison');
          // The notice is a status region drawn already filled, which is not announced: the focused link reads it.
          if (notice) go.setAttribute('aria-describedby', CAPTURE_NOTICE_ID);
          page.append(go);
          // The clicked button was just removed: put focus on the next step instead of dropping it to the body.
          settlePresses(go); // a second press of Begin must not leave before the notice is read
          go.focus({ focusVisible: advancedRing });
        }
        page.append(backLink());
      };
      const start = (retried = false): void => {
        page.setAttribute('aria-busy', 'true');
        void d.store.load().then(
          (r): { save: SaveV2 | null } | null => (r.ok ? { save: r.value } : null),
          () => null,
        ).then((loaded) => {
          if (node !== page) return;
          if (loaded !== null) {
            show(loaded.save);
            return;
          }
          // An unreadable save is not an empty one: say so instead of showing a fresh game.
          page.setAttribute('aria-busy', 'false');
          const status = statusEl('div');
          announceLater(status, 'Could not load your progress. Try again.');
          status.id = 'loadStatus';
          const retry = el('button', undefined, 'Retry');
          retry.type = 'button';
          retry.addEventListener('click', () => {
            status.remove();
            retry.remove();
            back.remove();
            focusHeading(page); // the pressed button is gone
            start(true);
          });
          const back = backLink();
          page.append(status, retry, back);
          // Failed again: the next press is Retry, unless the player has moved on.
          if (retried && document.activeElement === heading) retry.focus();
        });
      };
      start();
      const read = () =>
        d.store.load().then(
          (r) => (r.ok ? { save: r.value } : null),
          () => null,
        );
      unfollow = followSave(read, (loaded) => {
        if (node !== page || loaded === null || shown === null || pageKey(loaded.save) === shown) return;
        focusAgain(page, () => {
          show(loaded.save);
        });
      });
    },
    unmount() {
      unfollow?.();
      node?.remove();
      node = null;
    },
  };
}
