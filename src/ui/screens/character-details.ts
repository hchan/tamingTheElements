import {
  ALL_ABILITIES,
  ABILITY_NAMES,
  BEATS,
  CHARACTERS,
  CHARACTER_TEXT,
  ELEMENTS,
  abilitiesFor,
  describeAbility,
  levelFromXp,
  renderAbilityDescription,
  scaledMaxHealth,
} from '@core/menu-index';
import type { AbilityDef, AbilityDefB, ChapterNumber, Element, GarrisonEntry, SaveV2 } from '@core/menu-index';
import { createSaveStore } from '../../game/platform/storage/create-save-store';
import { el } from '../dom';
import { avatarCss } from './garrison';
import type { LoadFailure } from './garrison';
import type { Screen, ScreenFactory } from './screen';

export interface AbilityView {
  readonly id: string;
  readonly name: string;
  /** One plain-text line per stat, from describe.ts. */
  readonly lines: readonly string[];
}

export interface CharacterDetailsView {
  readonly name: string;
  readonly description: string;
  readonly level: number;
  readonly xp: number;
  readonly element: Element;
  readonly alignment: string;
  readonly maxHealth: number;
  readonly speed: number;
  readonly abilities: readonly AbilityView[];
  /** Elements this character's element beats / loses to. */
  readonly strongAgainst: readonly Element[];
  readonly weakAgainst: readonly Element[];
}

const ABILITY_DEFS: ReadonlyMap<string, AbilityDef | AbilityDefB> = new Map(
  ALL_ABILITIES.map((a) => [a.id as string, a]),
);

/** Plain-text lines from the legacy HTML-ish description (no markup reaches the DOM). */
export function descriptionLines(def: AbilityDef | AbilityDefB, level: number): string[] {
  return renderAbilityDescription(describeAbility(def, level))
    .split('<br/>')
    .map((s) => s.trim())
    .filter((s) => s !== '');
}

export function elementRelations(element: Element): {
  strongAgainst: Element[];
  weakAgainst: Element[];
} {
  const beaten = BEATS[element];
  return {
    strongAgainst: beaten === undefined ? [] : [beaten],
    weakAgainst: ELEMENTS.filter((e) => BEATS[e] === element),
  };
}

type Member = Pick<GarrisonEntry, 'id' | 'characterName' | 'experience'>;

function spriteOf(entry: Member | undefined): string {
  const slug = (entry?.characterName ?? '').toLowerCase().replace(/ /g, '-');
  return CHARACTERS.find((c) => c.id === slug)?.sprite ?? 'dummyTarget';
}

export function findGarrisonEntry(
  save: { readonly garrison: readonly Member[] },
  id: string | null,
): Member | undefined {
  return id === null ? undefined : save.garrison.find((g) => g.id === id);
}

/** Pure view-model; undefined when the character name is not in the data tables. */
export function characterDetails(entry: Member, chapter: ChapterNumber): CharacterDetailsView | undefined {
  const slug = entry.characterName.toLowerCase().replace(/ /g, '-');
  const def = CHARACTERS.find((c) => c.id === slug);
  if (def === undefined) return undefined;
  const level = levelFromXp(entry.experience);
  const abilities: AbilityView[] = [];
  for (const id of abilitiesFor(def, chapter, 'player')) {
    const a = ABILITY_DEFS.get(id);
    if (a === undefined) continue;
    abilities.push({ id, name: ABILITY_NAMES.get(id) ?? id, lines: descriptionLines(a, level) });
  }
  return {
    name: CHARACTER_TEXT.get(def.id)?.name ?? entry.characterName,
    description: CHARACTER_TEXT.get(def.id)?.description ?? '',
    level,
    xp: entry.experience,
    element: def.element,
    alignment: def.alignment,
    maxHealth: scaledMaxHealth(def.maxHealth, level),
    speed: def.speed,
    abilities,
    ...elementRelations(def.element),
  };
}

export interface CharacterDetailsDeps {
  /** Reads the real save (the IndexedDB store, not the local-storage mirror); null when absent, a LoadFailure (or a rejection) when unreadable. */
  readonly load: () => Promise<SaveV2 | LoadFailure | null>;
}

const FAILED: LoadFailure = { loadFailed: true };

function browserDeps(): CharacterDetailsDeps {
  const store = createSaveStore(() => Date.now());
  return {
    load: () =>
      store.load().then(
        (r): SaveV2 | LoadFailure | null => (r.ok ? r.value : FAILED),
        (): LoadFailure => FAILED,
      ),
  };
}

export function characterDetailsScreen(deps?: CharacterDetailsDeps): ScreenFactory {
  return (param): Screen => {
    let node: HTMLElement | null = null;
    return {
      mount(container) {
        const page = el('div', 'menuPage');
        node = page;
        container.append(page);
        const backLink = (): HTMLElement => {
          const back = el('a', 'menuLink', 'Back');
          back.setAttribute('href', '#garrison');
          return back;
        };
        const draw = (save: SaveV2 | LoadFailure | null): void => {
          if (node !== page) return;
          if (save !== null && 'loadFailed' in save) {
            const status = el('div', undefined, 'Could not load your heroes. Try again.');
            status.setAttribute('role', 'status');
            const retry = el('button', undefined, 'Retry');
            retry.type = 'button';
            retry.addEventListener('click', () => {
              page.replaceChildren();
              start();
            });
            page.append(status, retry, backLink());
            return;
          }
          const entry = save === null ? undefined : findGarrisonEntry(save, param);
          const v = save === null || entry === undefined ? undefined : characterDetails(entry, save.chapter as ChapterNumber);
          if (v === undefined) {
            page.append(el('h1', 'heading', 'Unknown character'));
          } else {
            page.append(el('h1', 'heading', v.name));
            const portrait = el('div', 'garrisonAvatar detailAvatar');
            portrait.style.backgroundImage = avatarCss(spriteOf(entry));
            portrait.setAttribute('aria-hidden', 'true');
            page.append(portrait);
            if (v.description !== '') page.append(el('p', 'raceDescription', v.description));
            const stats = el('div', 'characterStats');
            stats.append(
              el('div', undefined, `Level ${String(v.level)}`),
              el('div', undefined, `XP ${String(v.xp)}`),
              el('div', `element-${v.element}`, `Element: ${v.element}`),
              el('div', undefined, `Alignment: ${v.alignment}`),
              el('div', undefined, `Health: ${String(v.maxHealth)}`),
              el('div', undefined, `Speed: ${String(v.speed)}`),
            );
            page.append(stats);
            const rel = el('div', 'characterRelations');
            rel.append(
              el('div', undefined, `Strong against: ${v.strongAgainst.join(', ') || 'none'}`),
              el('div', undefined, `Weak against: ${v.weakAgainst.join(', ') || 'none'}`),
            );
            page.append(rel);
            for (const a of v.abilities) {
              const box = el('div', 'characterAbility');
              box.append(el('h2', 'heading', a.name));
              for (const line of a.lines) box.append(el('div', undefined, line));
              page.append(box);
            }
          }
          page.append(backLink());
        };
        const d = deps ?? browserDeps();
        const start = (): void => {
          void d.load().then(draw, () => { draw(FAILED); });
        };
        start();
      },
      unmount() {
        node?.remove();
        node = null;
      },
    };
  };
}
