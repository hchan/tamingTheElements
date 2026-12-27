import { beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import type { AssistTeamView } from '@core/index';
import { DEFAULT_BINDINGS, rebind } from '../platform/input/bindings';
import { notePadUsed, resetPadUsed } from '../platform/input/pad-used';
import { ASSIST_OWNER_KEY, type AssistOwner } from './assist-owner';

interface FakeText { text: string; visible: boolean }
const texts: FakeText[] = [];
vi.mock('./hud-ctx', () => ({
  hudText: () => {
    const t = {
      text: '',
      visible: false,
      setOrigin: () => t,
      setText: (s: string) => { t.text = s; return t; },
      setColor: () => t,
      setAlpha: () => t,
      setVisible: (v: boolean) => { t.visible = v; return t; },
      setPosition: () => t,
    };
    texts.push(t);
    return t;
  },
}));

const { AssistIndicator, assistChips, assistKeys } = await import('./assist-indicator');

const v = (o: Partial<AssistTeamView> = {}): AssistTeamView => ({ phase: 0, readyIn: 0, assistant: -1, pressPending: false, ...o });
/** Ready, cooling, entering, staying. */
const STATES = [v(), v({ readyIn: 101 }), v({ phase: 1 }), v({ phase: 2 })];
/** G taken by another action: the keyboard agent no longer reads it for the assist. */
const G_TAKEN = rebind(DEFAULT_BINDINGS, 'slot4', ['KeyG']);

beforeEach(() => {
  resetPadUsed();
  texts.length = 0;
});

describe('assistKeys', () => {
  it('names G under the default bindings', () => {
    expect(assistKeys(DEFAULT_BINDINGS, false)).toBe('G');
  });
  it('never names G while another action claims it', () => {
    expect(assistKeys(G_TAKEN, false)).toBe('');
    expect(assistKeys(G_TAKEN, true)).toBe('flick right stick');
  });
  it('adds the stick flick once a pad is in use', () => {
    expect(assistKeys(DEFAULT_BINDINGS, true)).toBe('G or flick right stick');
  });
});

describe('assistChips with the live player', () => {
  const words = (team: number, keys: string): string[][] => STATES.map((s) => assistChips([s, s], { team, keys }).map((c) => c.text));

  it('names the keys on their own chip in every state, never on the computer chip', () => {
    expect(words(0, 'G')).toEqual([
      ['ASSIST ok · G', 'ASSIST ok'],
      ['ASSIST 3s · G', 'ASSIST 3s'],
      ['ASSIST IN · G', 'ASSIST IN'],
      ['ASSIST ON · G', 'ASSIST ON'],
    ]);
    expect(words(1, 'G')[0]).toEqual(['ASSIST ok', 'ASSIST ok · G']);
  });
  it('keeps the plain words with nothing to name, and nothing at all with assists off', () => {
    expect(words(0, '')[0]).toEqual(['ASSIST ok', 'ASSIST ok']);
    expect(assistChips([], { team: 0, keys: 'G' })).toEqual([]);
  });
});

describe('AssistIndicator', () => {
  function indicator(owner: AssistOwner | undefined): InstanceType<typeof AssistIndicator> {
    const registry = { get: (k: string) => (k === ASSIST_OWNER_KEY ? owner : undefined) };
    return new AssistIndicator({ registry } as unknown as Phaser.Scene);
  }
  const drawn = (): string[] => texts.filter((t) => t.visible).map((t) => t.text);

  it('follows a rebind and the first pad press during the fight', () => {
    let bindings = DEFAULT_BINDINGS;
    const i = indicator({ team: 0, bindings: () => bindings });
    i.draw([v(), v()], false);
    expect(drawn()).toEqual(['ASSIST ok · G', 'ASSIST ok']);
    bindings = G_TAKEN;
    i.draw([v(), v()], false);
    expect(drawn()).toEqual(['ASSIST ok', 'ASSIST ok']);
    notePadUsed();
    i.draw([v(), v()], false);
    expect(drawn()).toEqual(['ASSIST ok · flick right stick', 'ASSIST ok']);
  });
  it('names no key with no live player (a replay) and draws nothing with assists off', () => {
    const i = indicator(undefined);
    i.draw([v(), v()], false);
    expect(drawn()).toEqual(['ASSIST ok', 'ASSIST ok']);
    i.draw([], false);
    expect(drawn()).toEqual([]);
  });
});
