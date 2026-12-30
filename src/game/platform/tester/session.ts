/**
 * Tester mode state (docs/TESTER-MODE.md). Opt-in, in memory only (never persisted: a reload turns it off) and available in
 * production builds. While it is on, saves go to a throwaway in-memory slot seeded from the real save, unless the owner
 * turns on "Keep cheat progress". Nothing here touches the sim rules: the cheats are state edits and a recorded sim flag.
 */
import type { ArenaCheat, BenchRow, SimFlags, TickCheats } from '@core/menu-index';
import { SAVE_KEY, createMemoryStorage, type SaveStore, type StorageAdapter } from '../storage/save-store';
import { createLocalSaveStore, safeLocalStorage } from '../storage/local-save-store';

export interface TesterOptions {
  /** Capture (and every other ability) usable in any chapter: sets the recorded `testerCapture` sim flag. */
  readonly allAbilities: boolean;
  /** Garrison accepts a team of 1 to 3 heroes in any chapter, so Swap is available. */
  readonly bigTeam: boolean;
  /** Zeroes the player's swap cooldown every tick. */
  readonly instantSwap: boolean;
  /** Keeps the player's team at full health. */
  readonly godMode: boolean;
  /** Shows the bench panel (current / max health with the rest ceiling) during play. */
  readonly benchHud: boolean;
  /** Writes progress to the real save instead of the throwaway slot. */
  readonly keepProgress: boolean;
  /** Arcade matches only: keeps your hyper meter full. */
  readonly arcadeMeter: boolean;
  /** Arcade matches only: no ability, dash or weather cooldowns. */
  readonly arcadeNoCooldowns: boolean;
}

export type TesterOptionKey = keyof TesterOptions;

export const DEFAULT_TESTER_OPTIONS: TesterOptions = {
  allAbilities: true,
  bigTeam: true,
  instantSwap: false,
  godMode: false,
  benchHud: true,
  keepProgress: false,
  arcadeMeter: false,
  arcadeNoCooldowns: false,
};

/** The "Full cheat" preset: every option on except keepProgress (progress stays in the throwaway slot). */
export const FULL_CHEAT_OPTIONS: TesterOptions = {
  allAbilities: true,
  bigTeam: true,
  instantSwap: true,
  godMode: true,
  benchHud: true,
  keepProgress: false,
  arcadeMeter: true,
  arcadeNoCooldowns: true,
};

export const TESTER_STORAGE_KEY = 'tte.tester';

export const CHEATS_USED_NOTE = 'Not saved: cheats were used.';

type Mem = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type Records = Pick<Storage, 'getItem' | 'setItem'>;

/** What the running Arena offers the tester panel; registered while a battle is up. */
export interface ArenaBridge {
  cheat(cheat: ArenaCheat): void;
  bench(): BenchRow[];
  /** True when the running match is Arcade (shows the Arcade toggles). */
  readonly arcade?: boolean;
}

interface Persisted {
  readonly enabled: boolean;
  readonly options: TesterOptions;
}

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

/** Parses the persisted JSON; anything malformed means "off". */
export function parsePersisted(text: string | null): Persisted {
  const off: Persisted = { enabled: false, options: DEFAULT_TESTER_OPTIONS };
  if (text === null) return off;
  try {
    const raw = JSON.parse(text) as { enabled?: unknown; options?: Record<string, unknown> } | null;
    if (raw?.enabled !== true) return off;
    const o = raw.options ?? {};
    const d = DEFAULT_TESTER_OPTIONS;
    return {
      enabled: true,
      options: {
        allAbilities: bool(o['allAbilities'], d.allAbilities),
        bigTeam: bool(o['bigTeam'], d.bigTeam),
        instantSwap: bool(o['instantSwap'], d.instantSwap),
        godMode: bool(o['godMode'], d.godMode),
        benchHud: bool(o['benchHud'], d.benchHud),
        keepProgress: bool(o['keepProgress'], d.keepProgress),
        arcadeMeter: bool(o['arcadeMeter'], d.arcadeMeter),
        arcadeNoCooldowns: bool(o['arcadeNoCooldowns'], d.arcadeNoCooldowns),
      },
    };
  } catch {
    return off;
  }
}

function browserMem(pick: () => Storage): Mem | undefined {
  try {
    return pick();
  } catch {
    return undefined;
  }
}

export class TesterSession {
  private state: Persisted;
  private readonly listeners = new Set<() => void>();
  private bridge: ArenaBridge | undefined;
  /** Holds the throwaway save; in-memory when sessionStorage is unavailable. */
  private readonly slot: Mem;
  /** Browser records a tester run has written, over the real ones; page memory only. */
  private readonly records = new Map<string, string>();
  /** Counts the changes that left cheats on, so a watch sees cheats that came and went. */
  private cheatEpoch = 0;

  constructor(
    _session: Mem | undefined,
    private readonly real: Pick<Mem, 'getItem'> | undefined,
  ) {
    this.slot = createMemoryStorage();
    this.state = { enabled: false, options: DEFAULT_TESTER_OPTIONS };
  }

  /** Cheat settings are never stored: a reload always starts with tester mode off. */
  private persist(): void {
    if (this.usesThrowawaySlot()) this.cheatEpoch++;
    for (const fn of [...this.listeners]) fn();
  }

  get enabled(): boolean {
    return this.state.enabled;
  }

  get options(): TesterOptions {
    return this.state.options;
  }

  /** Saves go to the throwaway slot: tester mode is on and "Keep cheat progress" is off. */
  usesThrowawaySlot(): boolean {
    return this.state.enabled && !this.state.options.keepProgress;
  }

  /** Where save readers should look right now. */
  saveStorage(real: Pick<Mem, 'getItem'>): Pick<Mem, 'getItem'> {
    return this.usesThrowawaySlot() ? this.slot : real;
  }

  /**
   * Where the records kept outside the save (Survival, Daily, Ladder, Bonus Stage) are read and written. While cheating,
   * writes stay in page memory and reads see them over the real store.
   */
  recordStorage(real: Records | undefined): Records | undefined {
    if (!real || !this.usesThrowawaySlot()) return real;
    return {
      getItem: (key) => this.records.get(key) ?? real.getItem(key),
      setItem: (key, value) => void this.records.set(key, value),
    };
  }

  /** Watches from now: true once cheats have been on since, never while "Keep cheat progress" is on. */
  cheatWatch(): () => boolean {
    const from = this.usesThrowawaySlot() ? -1 : this.cheatEpoch;
    return () => !this.state.options.keepProgress && from !== this.cheatEpoch;
  }

  /**
   * True when a run that used cheats would now reach the player's real records, so nothing is written. While cheats are
   * still on it is false: those writes go to the throwaway slot and page memory.
   */
  barsRecords(cheated: boolean | undefined): boolean {
    return cheated === true && !this.usesThrowawaySlot() && !this.state.options.keepProgress;
  }

  /** `recordStorage` for a run: one that used cheats reads the real store and writes nowhere once cheats are off. */
  runRecordStorage(real: Mem | undefined, cheated: boolean | undefined): Mem | undefined {
    if (!real || !this.barsRecords(cheated)) return real;
    return { getItem: (key) => real.getItem(key), setItem: () => undefined, removeItem: () => undefined };
  }

  /** The throwaway slot as a StorageAdapter (same key as the real save, different storage). */
  slotStorage(): StorageAdapter {
    return this.slot;
  }

  /** Copies the real save into the throwaway slot (a missing real save clears the slot). */
  reseed(): void {
    this.records.clear();
    const text = this.real?.getItem(SAVE_KEY) ?? null;
    if (text === null) this.slot.removeItem(SAVE_KEY);
    else this.slot.setItem(SAVE_KEY, text);
  }

  /** The throwaway slot's save text, or null when there is none. */
  slotText(): string | null {
    return this.slot.getItem(SAVE_KEY);
  }

  /** Turns tester mode on (no-op when it already is) and seeds the throwaway slot from the real save. */
  enable(): void {
    if (this.state.enabled) return;
    this.state = { enabled: true, options: DEFAULT_TESTER_OPTIONS };
    this.reseed();
    this.persist();
  }

  /** Turns it off and discards the throwaway slot. */
  disable(): void {
    this.state = { enabled: false, options: DEFAULT_TESTER_OPTIONS };
    this.slot.removeItem(SAVE_KEY);
    this.records.clear();
    this.bridge = undefined;
    this.persist();
  }

  setOption(key: TesterOptionKey, value: boolean): void {
    if (!this.state.enabled) return;
    this.state = { enabled: true, options: { ...this.state.options, [key]: value } };
    this.persist();
  }

  /** Applies the Full cheat preset: every option on, "keep progress" off (so the real save is never written). */
  applyFullCheat(): void {
    if (!this.state.enabled) return;
    this.state = { enabled: true, options: FULL_CHEAT_OPTIONS };
    this.persist();
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  /** Sim flags for a new match: `base` plus `testerCapture` when "all abilities" is on. Unchanged when tester mode is off. */
  simFlags(base: SimFlags): SimFlags {
    return this.state.enabled && this.state.options.allAbilities ? { ...base, testerCapture: true } : base;
  }

  /** Per-tick cheats for the running match (all off when tester mode is off). */
  tickCheats(): TickCheats {
    const o = this.state.options;
    return this.state.enabled
      ? { godMode: o.godMode, instantSwap: o.instantSwap, arcadeMeter: o.arcadeMeter, arcadeNoCooldowns: o.arcadeNoCooldowns }
      : { godMode: false, instantSwap: false, arcadeMeter: false, arcadeNoCooldowns: false };
  }

  attachArena(bridge: ArenaBridge): () => void {
    this.bridge = bridge;
    this.persist();
    return () => {
      if (this.bridge === bridge) {
        this.bridge = undefined;
        this.persist();
      }
    };
  }

  get arena(): ArenaBridge | undefined {
    return this.bridge;
  }
}

/** The app-wide session: state is never stored and the throwaway slot is in memory; localStorage is only the seed. */
export const tester = new TesterSession(
  browserMem(() => globalThis.sessionStorage),
  browserMem(() => globalThis.localStorage),
);

/** A SaveStore that follows the session: the real store normally, the throwaway slot while cheating. */
export interface TesterAwareStore extends SaveStore {
  readonly real: SaveStore;
}

export function createTesterStore(real: SaveStore, session: TesterSession, now: () => number): TesterAwareStore {
  const slot = createLocalSaveStore(session.slotStorage(), now);
  const cur = (): SaveStore => (session.usesThrowawaySlot() ? slot : real);
  return {
    real,
    load: () => cur().load(),
    save: (state, rebase) => cur().save(state, rebase),
    clear: () => cur().clear(),
    exportJson: () => cur().exportJson(),
    importJson: (text) => cur().importJson(text),
  };
}

/** Stands in for blocked localStorage: an empty save. */
const EMPTY_READER: Pick<Storage, 'getItem'> = { getItem: () => null };

/** Save storage for the synchronous menu readers (main menu, garrison, settings). */
export function activeSaveStorage(): Pick<Storage, 'getItem'> {
  return tester.saveStorage(safeLocalStorage() ?? EMPTY_READER);
}
