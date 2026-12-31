import type { CharacterId } from '@core/index';
import { getBindings, type Bindings } from '../../game/platform/input/bindings';
import { el } from '../dom';
import { heroGrid, heroPanel, type HeroPanel } from './hero-panel';
import * as model from './pick-model';
import { create as createInput, type PickInputHandlers } from './pick-input';
import { heroLife, raceLabel, shortName } from './roster-hero-info';
import { renderTiles, sideNameOf, sideWithinOf, stackRows, tagRows, VS_CURSORS_CLASS, VS_FLAGS_CLASS } from './roster-render';
import { nextCursor } from './roster-cursor';
import { teamStack, type TeamStack, type TeamStackProps } from './team-stack';

/**
 * Glue of the MvC-style hero picker (Versus; the tour joins it later): the hero grid, the numbered team stacks, the hero panel,
 * the live region and the sync with the form's (hidden) hero selects, which stay the FormData contract. The rules live in
 * `pick-model.ts`, the keys and pads in `pick-input.ts`, the stack DOM in `team-stack.ts`.
 */

export { heroLife, raceLabel, shortName };

export type SideIx = 0 | 1;

interface RosterOptions {
  readonly races: readonly CharacterId[];
  /** The form's elements by name (the hidden hero selects, `mode`). */
  readonly fields: () => Record<string, HTMLSelectElement>;
  /** Select names per side, in slot order. */
  readonly sides: readonly [readonly string[], readonly string[]];
  /** Called after the model wrote the selects (dispatches the form's change event). */
  readonly changed: () => void;
  /** A pick that changed nothing (team full, hero already on it), with the reason, so the screen can show it. */
  readonly refused?: (reason: string) => void;
  /** Starts the match (the Fight! button or key). */
  readonly fight: () => void;
  /** A picker built again: the selects whose hero the player had chosen (the rest start as suggestions). */
  readonly mine?: readonly string[];
  /** Versus: keep the hero panel hidden until the player's first own pick. */
  panelAfterPick?: boolean;
  /** The sim difficulty a side's life is shown at (a Versus handicap changes the first side's); absent = 1. */
  readonly difficulty?: (side: 0 | 1) => number;
  /** Player 1's keys in a two-player fight, read when the hero panel draws; absent: the bindings in use. */
  readonly localKeys?: () => Bindings;
  /** Random source for the Random key (tests inject a seeded one). */
  readonly rng?: () => number;
  /** DOM id of a stack row by select name (default `roster-<name>`; the tour keeps `tourSlotN`). */
  readonly rowId?: (name: string) => string;
  /** One team only (the tour): the second stack stays hidden. */
  readonly single?: boolean;
  /** Form field names for the first team's assist variants, in slot order; the stack adds hidden inputs with these names. */
  readonly assistFields?: readonly string[];
  /** A picker built again: the assist variant chosen before, per hero id. */
  readonly assist?: Readonly<Record<string, number>>;
}

interface RosterView {
  readonly node: HTMLElement;
  refresh: () => void;
  /** A hero chosen through its hidden select counts as picked. */
  confirm: (name: string) => void;
  /** The selects whose hero the player chose. */
  mine: () => string[];
  /** The assist variant chosen per hero id (empty until a chip is pressed). */
  assist: () => Record<string, number>;
  /** Slots still empty (suggestions count as filled). */
  empties: () => number;
  /** One random hero for the aimed team (the Random button). */
  randomAimed: () => void;
  /** Takes the team stacks, hero grid and panel out of reach (Tab, pointer, picker keys and pads; Start still fights). */
  setLocked: (on: boolean) => void;
  /** Speaks through the picker's live region. */
  announce: (msg: string) => void;
}

interface Ctx {
  readonly o: RosterOptions;
  readonly assist: Map<string, number>;
  readonly teams: [model.Team, model.Team];
  /** Heroes the player chose for slots that a smaller team size has closed, by select name. */
  readonly closed: Map<string, string>;
  readonly cursor: [number, number];
  aim: SideIx;
  /** Index (grid order) of the hero the panel shows. */
  focus: number;
  seeded: boolean;
  locked: boolean;
  /** Who plays at the last draw (undefined before the first). */
  local: boolean | undefined;
  readonly order: CharacterId[];
  readonly tiles: HTMLButtonElement[];
  readonly columns: () => number;
  readonly stacks: [TeamStack, TeamStack];
  readonly panel: HeroPanel;
  readonly live: HTMLElement;
  readonly node: HTMLElement;
}

const SIDES = [0, 1] as const;
const field = (c: Ctx, n: string): HTMLSelectElement | undefined => c.o.fields()[n];
const isLocal = (c: Ctx): boolean => field(c, 'mode')?.value === 'local';
/** Names of the side's enabled selects: the team size. */
const openOf = (c: Ctx, s: SideIx): string[] => c.o.sides[s].filter((n) => field(c, n) && !field(c, n)?.disabled);
const sideName = (c: Ctx, s: SideIx): string => sideNameOf(isLocal(c), s);
const sideWithin = (c: Ctx, s: SideIx): string => sideWithinOf(isLocal(c), s);
const announce = (c: Ctx, msg: string): void => {
  c.live.textContent = msg;
};

/** On the first build, the slots the player had chosen before are theirs again, not suggestions. */
function claimMine(c: Ctx, s: SideIx): void {
  c.o.sides[s].forEach((name, i) => {
    const hero = field(c, name)?.value;
    if (!hero || c.o.mine?.includes(name) !== true) return;
    if (i < c.teams[s].slots.length) model.setAt(c.teams[s], i, hero);
    else c.closed.set(name, hero);
  });
}

/** Before a smaller size cuts slots off, notes which of them the player had chosen. */
function noteClosing(c: Ctx, s: SideIx, size: number): void {
  c.teams[s].slots.forEach((slot, i) => {
    const name = c.o.sides[s][i] ?? '';
    if (i < size) return;
    if (slot?.mine) c.closed.set(name, slot.hero);
    else c.closed.delete(name);
  });
}

/** A slot open again is the player's own if it still holds the hero they chose and no other chosen slot has taken it. */
function reopen(c: Ctx, s: SideIx): void {
  const team = c.teams[s];
  team.slots.forEach((_, i) => {
    const name = c.o.sides[s][i] ?? '';
    const hero = c.closed.get(name);
    if (hero === undefined) return;
    c.closed.delete(name);
    if (field(c, name)?.value === hero && !team.slots.some((x) => x?.mine === true && x.hero === hero)) model.setAt(team, i, hero);
  });
}

/** Resizes each team to its enabled selects; new slots start as suggestions from the select values. */
function syncSizes(c: Ctx): void {
  for (const s of SIDES) {
    const n = openOf(c, s).length;
    const team = c.teams[s];
    if (team.slots.length === n) continue;
    noteClosing(c, s, n);
    model.setSize(team, n, c.o.sides[s].map((k) => field(c, k)?.value ?? ''));
    if (c.seeded) reopen(c, s);
    else claimMine(c, s);
    // The same preference as the match builder's partners: Pax, then Curomo, then the grid.
    const preferred = ['pax', 'curomo'].filter((h) => c.order.includes(h as CharacterId));
    if (!model.replaceRepeats(team, [...preferred, ...c.order])) continue;
    team.slots.forEach((slot, i) => {
      const sel = field(c, c.o.sides[s][i] ?? '');
      if (sel && slot) sel.value = slot.hero;
    });
  }
  if (!c.seeded && field(c, c.o.sides[0][0] ?? '')) {
    c.seeded = true;
    for (const s of SIDES) {
      const first = c.teams[s].slots[0]?.hero;
      c.cursor[s] = Math.max(0, c.order.indexOf(first as CharacterId));
    }
    c.focus = c.cursor[0];
  }
}

/** Writes the model into the selects, then tells the form. */
function writeBack(c: Ctx): void {
  for (const s of SIDES) {
    c.teams[s].slots.forEach((slot, i) => {
      const sel = field(c, c.o.sides[s][i] ?? '');
      if (sel) sel.value = slot?.hero ?? '';
    });
  }
  c.o.changed();
}

function stackProps(c: Ctx, s: SideIx): TeamStackProps {
  const local = isLocal(c);
  return {
    side: local ? `Player ${String(s + 1)}` : s === 0 ? 'You' : 'Computer',
    label: local ? `Player ${String(s + 1)} heroes` : s === 0 ? 'Your heroes' : 'Computer heroes',
    rows: stackRows(c, s, local),
    aimed: c.aim === s,
    ready: c.teams[s].ready,
    ...(s === 0 && c.o.assistFields ? { assistFields: c.o.assistFields, assistChoices: c.assist, onAssist: c.o.changed } : {}),
    onRowClick: (i) => {
      rowClick(c, s, i);
    },
    onRowRemove: (i) => {
      removeRow(c, s, i);
    },
  };
}

/** A Ready is given for one kind of fight: changing who plays takes both back (against the computer nobody readies). */
function dropReadyOnModeChange(c: Ctx): void {
  const local = isLocal(c);
  if (c.local === local) return;
  c.local = local;
  for (const s of SIDES) c.teams[s].ready = false;
}

function refresh(c: Ctx): void {
  syncSizes(c);
  dropReadyOnModeChange(c);
  if (!isLocal(c) && c.aim === 1 && model.allMine(c.teams[1])) c.aim = 0;
  for (const s of SIDES) c.stacks[s].update(stackProps(c, s));
  tagRows(c);
  renderTiles(c, isLocal(c));
  // The hero panel waits for the player's first own pick (suggested heroes do not count), so the screen has one primary action.
  if (c.o.panelAfterPick === true) c.panel.node.hidden = !c.teams.some((t) => t.slots.some((x) => x?.mine === true));
  const shown = c.order[c.focus];
  const size = String(openOf(c, 0).length);
  const difficulty = String(c.o.difficulty?.(c.aim) ?? 1);
  // A Team-size or handicap change shows another life for the same hero, so it redraws too.
  const data = c.panel.node.dataset;
  if (shown && (data['hero'] !== shown || data['teamSize'] !== size || data['difficulty'] !== difficulty || data['local'] !== String(isLocal(c)))) {
    data['hero'] = shown;
    data['teamSize'] = size;
    data['difficulty'] = difficulty;
    data['local'] = String(isLocal(c));
    c.panel.show(shown);
  }
}

/** Applies a model result: writes the selects and announces it. */
function applied(c: Ctx, s: SideIx, r: model.LockResult, id: string): boolean {
  const msg = r.ok ? `${sideName(c, s)} picked ${shortName(id)} for slot ${String(r.index + 1)}.` : r.message.replace(id, shortName(id));
  announce(c, msg);
  if (r.ok) writeBack(c);
  else c.o.refused?.(msg);
  refresh(c);
  return r.ok;
}

function lockFor(c: Ctx, s: SideIx, i: number): boolean {
  const id = c.order[i];
  if (!id) return false;
  c.cursor[s] = i;
  c.focus = i;
  const whose = isLocal(c) ? `${sideName(c, s)}'s team` : s === 1 ? "the computer's team" : 'your team';
  return applied(c, s, model.lock(c.teams[s], id, whose), id);
}

/** A tile click or Enter: fills the aimed team; after the computer's team is done the aim goes back to Player 1, announced. */
function clickTile(c: Ctx, i: number): void {
  const s = c.aim;
  if (!lockFor(c, s, i) || s === 0 || !model.allMine(c.teams[s])) return;
  c.aim = 0;
  announce(c, `${c.live.textContent} Aim is back on ${sideWithin(c, 0)}.`);
  refresh(c);
}

function removeRow(c: Ctx, s: SideIx, i: number): void {
  const slot = c.teams[s].slots[i];
  if (!slot?.mine) return;
  model.removeAt(c.teams[s], i);
  c.aim = s;
  announce(c, `${shortName(slot.hero)} removed from slot ${String(i + 1)}.`);
  writeBack(c);
  refresh(c);
}

function rowClick(c: Ctx, s: SideIx, i: number): void {
  if (c.teams[s].slots[i]?.mine) {
    removeRow(c, s, i);
    return;
  }
  c.aim = s;
  announce(c, `Next pick goes to ${sideWithin(c, s)}.`);
  refresh(c);
}

function moveCursor(c: Ctx, s: SideIx, dx: number, dy: number): void {
  const n = c.order.length;
  const cur = c.cursor[s];
  const next = nextCursor(cur, n, c.columns(), dx, dy);
  c.cursor[s] = next;
  c.focus = next;
  refresh(c);
  const id = c.order[next];
  const tile = c.tiles[next];
  if (tile) {
    // Keyboard focus is Player 1's: Enter presses whatever has it.
    if (s === 0) tile.focus({ preventScroll: true });
    tile.scrollIntoView({ block: 'nearest' });
  }
  if (id) announce(c, `${sideName(c, s)}: ${raceLabel(id)}`);
}

function cancelPick(c: Ctx, s: SideIx): void {
  const team = c.teams[s];
  const was = team.ready;
  const i = model.cancel(team);
  announce(c, was ? `${sideName(c, s)} ${!isLocal(c) && s === 0 ? 'are' : 'is'} not ready.` : i >= 0 ? `Slot ${String(i + 1)} is empty again.` : 'Nothing to cancel.');
  writeBack(c);
  refresh(c);
}

function randomPick(c: Ctx, s: SideIx): void {
  const r = model.randomFill(c.teams[s], c.order, c.o.rng ?? Math.random);
  const id = r.ok ? (c.teams[s].slots[r.index]?.hero ?? '') : '';
  const k = c.order.indexOf(id as CharacterId);
  if (k >= 0) {
    c.cursor[s] = k;
    c.focus = k;
  }
  applied(c, s, r, id);
}

/** The pick key: lock the hero under the cursor; on a finished team it readies (two players) or fights (the computer). */
function pickKey(c: Ctx, s: SideIx): void {
  const action = model.pickKeyAction(c.teams[s], !isLocal(c));
  if (action === 'lock') {
    lockFor(c, s, c.cursor[s]);
    return;
  }
  if (action === 'fight') {
    c.o.fight();
    return;
  }
  const team = c.teams[s];
  team.ready = !team.ready;
  announce(c, `${sideName(c, s)} is ${team.ready ? 'ready' : 'not ready'}.`);
  refresh(c);
  if (c.teams[0].ready && c.teams[1].ready) {
    announce(c, 'Both players are ready. Fight!');
    c.o.fight();
  }
}

/** Keys and pads; the listeners go away once the page was shown and then removed. */
const listening = new Set<{ readonly node: HTMLElement; readonly off: () => void }>();

function bindInput(c: Ctx): void {
  // A view whose page was removed before it saw a key (a stale listener would swallow the key's default) stops now.
  for (const v of listening) {
    if (v.node.isConnected) continue;
    v.off();
    listening.delete(v);
  }
  let seen = false;
  let off = (): void => undefined;
  const gone = (): boolean => {
    if (c.node.isConnected) {
      seen = true;
      return false;
    }
    if (seen) off();
    return true;
  };
  const on = (s: SideIx, fn: () => void): void => {
    if (gone() || (s === 1 && !isLocal(c))) return;
    fn();
  };
  const choose = (s: SideIx, fn: () => void): void => {
    if (!c.locked) on(s, fn);
  };
  // Against the computer the one player's keys and pad act on the aimed team, as a tile click and the Random button do.
  const teamFor = (s: SideIx): SideIx => (isLocal(c) ? s : c.aim);
  const handlers: PickInputHandlers = {
    move: (s, dx, dy) => { choose(s, () => { moveCursor(c, s, dx, dy); }); },
    pick: (s) => { choose(s, () => { if (teamFor(s) === s) pickKey(c, s); else clickTile(c, c.cursor[s]); }); },
    cancel: (s) => { choose(s, () => { cancelPick(c, teamFor(s)); }); },
    random: (s) => { choose(s, () => { randomPick(c, teamFor(s)); }); },
    fight: () => { on(0, () => { c.o.fight(); }); },
    escape: () => undefined,
  };
  off = createInput(handlers);
  listening.add({ node: c.node, off: () => { off(); } });
  const watch = (): void => {
    if (gone()) return;
    requestAnimationFrame(watch);
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(watch);
}

/** Adds the cursor and pick-chip slots to a grid tile and wires hover, focus and click. */
function decorateTile(t: HTMLButtonElement, i: number, ctx: () => Ctx): void {
  const flags = el('span', VS_FLAGS_CLASS);
  flags.hidden = true;
  const cur = el('span', VS_CURSORS_CLASS);
  cur.setAttribute('aria-hidden', 'true');
  t.append(flags, cur);
  const look = (): void => {
    const c = ctx();
    if (c.focus === i) return;
    c.focus = i;
    refresh(c);
  };
  t.addEventListener('pointerenter', look);
  // Keyboard focus and the WASD cursor stay together: tabbing to a tile puts Player 1's cursor on it.
  t.addEventListener('focus', () => {
    const c = ctx();
    if (c.cursor[0] !== i) {
      c.cursor[0] = i;
      c.focus = i;
      refresh(c);
      return;
    }
    look();
  });
  t.addEventListener('click', () => {
    clickTile(ctx(), i);
  });
}

const BLANK: TeamStackProps = { side: '', rows: [], aimed: false, ready: false, onRowClick: () => undefined, onRowRemove: () => undefined };

export function rosterView(o: RosterOptions): RosterView {
  const heroes = heroGrid({ races: o.races, onTile: (t, _id, i) => { decorateTile(t, i, () => c); } });
  const node = el('div', 'rosterPick vsStage');
  const live = el('p', 'srOnly');
  live.setAttribute('role', 'status');
  const panel = heroPanel(undefined, (id) => heroLife(id, Math.max(1, openOf(c, 0).length), o.difficulty?.(c.aim) ?? 1), undefined,
    () => (isLocal(c) ? o.localKeys?.() : undefined) ?? getBindings());
  const stacks: [TeamStack, TeamStack] = [teamStack(BLANK), teamStack(BLANK)];
  stacks[0].el.classList.add('vsSide', 'vsSide1');
  stacks[1].el.classList.add('vsSide', 'vsSide2');
  if (o.single === true) stacks[1].el.style.display = 'none';
  // DOM order = screen order (stack 1, grid, panel, stack 2); the CSS grid areas place them.
  node.append(stacks[0].el, heroes.grid, panel.node, stacks[1].el, live);
  const c: Ctx = {
    o, assist: new Map(Object.entries(o.assist ?? {})), teams: [model.createTeam(0), model.createTeam(0)], closed: new Map(), cursor: [0, Math.min(1, heroes.order.length - 1)], aim: 0, focus: 0, seeded: false, locked: false, local: undefined,
    order: heroes.order, tiles: heroes.tiles, columns: heroes.columns, stacks, panel, live, node,
  };
  bindInput(c);
  return {
    node,
    refresh: () => { refresh(c); },
    // A chosen hero in a slot the size has closed stays chosen, also for a picker built again.
    mine: () => SIDES.flatMap((s) => o.sides[s].filter((name, i) => c.teams[s].slots[i]?.mine === true || c.closed.has(name))),
    empties: () => c.teams.reduce((n, t) => n + t.slots.filter((x) => x === null).length, 0),
    assist: () => Object.fromEntries(c.assist),
    randomAimed: () => { randomPick(c, c.aim); },
    setLocked: (on) => {
      c.locked = on;
      // Not `node`: the live region must stay readable.
      for (const e of [stacks[0].el, heroes.grid, panel.node, stacks[1].el]) e.toggleAttribute('inert', on);
    },
    announce: (msg) => { announce(c, msg); },
    confirm: (name) => {
      const s: SideIx = o.sides[0].includes(name) ? 0 : 1;
      const v = field(c, name)?.value ?? '';
      model.setAt(c.teams[s], o.sides[s].indexOf(name), v);
      const k = c.order.indexOf(v as CharacterId);
      if (k >= 0) {
        c.cursor[s] = k;
        if (s === c.aim) c.focus = k;
      }
    },
  };
}
