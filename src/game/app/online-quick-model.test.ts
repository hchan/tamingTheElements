import { clientBatchEvery, ONLINE_MAX_START_INPUT_DELAY } from '../net/online-tuning';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_RESTING_SEC, type OnlineFailure } from '../net/ws/online-client';
import {
  BUSY_TEXT, CHECKING_TEXT, CONNECTING_TEXT, controlsFor, checkMatch, endText, failureView, GENERIC_TEXT, IDLE_TEXT, MATCHED_TEXT,
  CONNECTION_LOST_TEXT, netStatusText, RECONNECTING_PREFIX, OPPONENT_AWAY_TEXT, OPPONENT_LEFT_TEXT, reconnectText, REST_KEY, resetRestMemory, restStore, rejectText, UPDATE_TEXT,
  WAITING_PICK_TEXT, waitText, GATEWAY_NOTICE_TEXT, type QuickState,
} from './online-quick-model';
import { memoryStorage } from './online-quick-kit';
import { FORBIDDEN_ONLINE_WORDS_RE as FORBIDDEN } from '@ui/forbidden-words-testkit';

const STATES: readonly QuickState[] = ['idle', 'connecting', 'queued', 'matched', 'waiting-pick', 'checking', 'playing', 'ended', 'resting', 'update', 'busy', 'failed', 'unavailable'];

const match = (o: Partial<{ slot: number; inputDelay: number; batchEvery: number; simVersion: number }> = {}) => ({
  t: 'match' as const, matchId: 1, slot: 0, seed: 5, inputDelay: 2, simVersion: 86, batchEvery: 1, resumed: false, ...o,
});

describe('online quick match model', () => {
  it('shows some control in every state and Back never during a match', () => {
    expect(controlsFor('idle')).toEqual(['quickFind', 'quickBack']);
    expect(controlsFor('connecting')).toEqual(['quickCancel']);
    expect(controlsFor('queued')).toEqual(['quickCancel']);
    expect(controlsFor('matched')).toEqual(['quickReady', 'quickPick', 'quickLeave']);
    expect(controlsFor('playing')).toEqual(['quickLeave', 'quickLink']);
    expect(controlsFor('ended')).toEqual(['quickAgain', 'quickBack']);
    expect(controlsFor('update')).toEqual(['quickReload', 'quickBack']);
    expect(controlsFor('failed')).toEqual(['quickRetry', 'quickBack']);
    for (const s of STATES) expect(controlsFor(s), s).not.toHaveLength(0);
    expect(controlsFor('playing')).not.toContain('quickBack');
    expect(controlsFor('resting')).toEqual(['quickBack']);
    expect(controlsFor('update')).not.toContain('quickRetry');
    expect(controlsFor('unavailable')).toEqual(['quickBack']);
  });

  it('formats the wait as m:ss', () => {
    expect(waitText(0)).toBe('Looking for an opponent... 0:00');
    expect(waitText(12)).toBe('Looking for an opponent... 0:12');
    expect(waitText(125)).toBe('Looking for an opponent... 2:05');
  });

  it('shows no time when the service does not know the wait (0xFFFF)', () => {
    expect(waitText(0xfffe)).toBe('Looking for an opponent... 1092:14');
    expect(waitText(0xffff)).toBe('Looking for an opponent...');
  });

  it('maps failures to a state and words', () => {
    const server = (code: number): OnlineFailure => ({ kind: 'server', code, retryAfterSec: 0, status: 0 });
    expect(failureView({ kind: 'update-needed' }).state).toBe('update');
    expect(failureView(server(10)).state).toBe('update');
    // One code for both "you are already queued or playing" and "the queue is full": the words must be true of each.
    expect(failureView(server(5))).toEqual({ state: 'busy', text: 'The queue is full, or you are already waiting or playing. Try again in a minute.' });
    expect(failureView(server(8))).toEqual({ state: 'busy', text: BUSY_TEXT });
    expect(failureView(server(6))).toEqual({ state: 'failed', text: GENERIC_TEXT });
    expect(failureView(server(7)).text).toBe(GENERIC_TEXT);
    expect(failureView({ kind: 'resting', retryAfterSec: 0 }).text).toContain('about 1 h');
    expect(failureView({ kind: 'network' }).state).toBe('failed');
    expect(failureView({ kind: 'bad-response' }).state).toBe('failed');
    expect(failureView({ kind: 'not-configured' }).state).toBe('unavailable');
  });

  it('never shows the handshake field name of a rejected setup', () => {
    const reasons = ['flags', 'cheats', 'seed', 'chapter', 'difficulty', 'roster', 'malformed', 'peer-rejected', undefined];
    for (const r of reasons) expect(rejectText(r), String(r)).toBe('The two games do not match. Reload the page and try again.');
  });

  it('never shows forbidden words for any failure, server code or state text', () => {
    const fs: OnlineFailure[] = [
      { kind: 'not-configured' }, { kind: 'network' }, { kind: 'match-lost' }, { kind: 'update-needed' }, { kind: 'bad-response' },
      { kind: 'resting', retryAfterSec: 0 }, { kind: 'resting', retryAfterSec: 90 },
    ];
    for (let code = 0; code <= 14; code++) fs.push({ kind: 'server', code, retryAfterSec: 0, status: 0 });
    for (const f of fs) expect(failureView(f).text, JSON.stringify(f)).not.toMatch(FORBIDDEN);
    const words = [IDLE_TEXT, CONNECTING_TEXT, MATCHED_TEXT, WAITING_PICK_TEXT, CHECKING_TEXT, UPDATE_TEXT, BUSY_TEXT, GENERIC_TEXT,
      OPPONENT_AWAY_TEXT, OPPONENT_LEFT_TEXT, GATEWAY_NOTICE_TEXT, waitText(7), reconnectText(2), rejectText('simVersion'), rejectText('roster'), rejectText(undefined),
      endText(-1, 0, undefined), endText(0, 0, [2, 1]), endText(1, 0, [0, 2]), netStatusText('desync', undefined) ?? '',
      netStatusText('forfeit', 'timeout') ?? '', netStatusText('forfeit', undefined) ?? '', netStatusText('remote-paused', undefined) ?? '', CONNECTION_LOST_TEXT];
    for (const w of words) expect(w).not.toMatch(FORBIDDEN);
  });

  it('words the end of a match from the player side', () => {
    expect(endText(0, 0, [2, 1])).toBe('You won the match! Rounds 2-1.');
    expect(endText(0, 1, [2, 1])).toBe('Your opponent won the match. Rounds 1-2.');
    expect(endText(-1, 0, undefined)).toBe('The match was a draw.');
  });

  it('a timeout says the connection was lost and never claims a win', () => {
    const t = netStatusText('forfeit', 'timeout');
    expect(t).toBe(CONNECTION_LOST_TEXT);
    expect(t).not.toMatch(/\b(win|won)\b/i); // "no winner" is fine, a claimed win is not
    expect(t?.startsWith(RECONNECTING_PREFIX)).toBe(false);
  });

  it('caps the relay input delay for a responsive start', () => {
    const r = checkMatch(match({ inputDelay: 4, batchEvery: 3 }), 86);
    expect(r).toEqual({ ok: true, slot: 0, inputDelay: ONLINE_MAX_START_INPUT_DELAY, batchEvery: clientBatchEvery(3) });
    expect(checkMatch(match({ inputDelay: 1 }), 86)).toMatchObject({ inputDelay: 1 });
  });

  it('checks MATCH_START', () => {
    expect(checkMatch(match(), 86)).toEqual({ ok: true, slot: 0, inputDelay: 2, batchEvery: 1 });
    expect(checkMatch(match({ slot: 1, inputDelay: 0, batchEvery: 8 }), 86).ok).toBe(true);
    expect(checkMatch(match({ simVersion: 85 }), 86)).toEqual({ ok: false, failure: { kind: 'update-needed' } });
    for (const bad of [{ slot: 2 }, { inputDelay: 9 }, { inputDelay: -1 }, { inputDelay: 1.5 }, { batchEvery: 0 }, { batchEvery: 9 }]) {
      expect(checkMatch(match(bad), 86), JSON.stringify(bad)).toEqual({ ok: false, failure: { kind: 'bad-response' } });
    }
  });
});

describe('rest store', () => {
  beforeEach(resetRestMemory);

  it('rests for the failure retry time, then clears itself', () => {
    const s = memoryStorage();
    const store = restStore(s);
    expect(store.remainingMs(1000)).toBe(0);
    store.rest({ retryAfterSec: 60 }, 1000);
    expect(store.remainingMs(1000)).toBe(60_000);
    expect(restStore(s).remainingMs(31_000)).toBe(30_000);
    expect(restStore(s).remainingMs(61_000)).toBe(0);
    expect(s.getItem(REST_KEY)).toBeNull();
  });

  it('uses the default hour for an unknown retry time', () => {
    const store = restStore(memoryStorage());
    store.rest({ retryAfterSec: 0 }, 0);
    expect(store.remainingMs(0)).toBe(DEFAULT_RESTING_SEC * 1000);
  });

  it('drops corrupt or absurd values', () => {
    const s = memoryStorage();
    s.setItem(REST_KEY, 'abc');
    expect(restStore(s).remainingMs(0)).toBe(0);
    expect(s.getItem(REST_KEY)).toBeNull();
    s.setItem(REST_KEY, String(10 * 24 * 3600 * 1000));
    expect(restStore(s).remainingMs(0)).toBe(0);
    s.setItem(REST_KEY, '');
    expect(restStore(s).remainingMs(0)).toBe(0);
  });

  it('accepts digits only: hex, exponent, signed and padded values are corrupt', () => {
    for (const bad of ['0x10', '1e3', '-5', ' 5', '5 ', '1.5', '+5']) {
      const s = memoryStorage();
      s.setItem(REST_KEY, bad);
      expect(restStore(s).remainingMs(0), bad).toBe(0);
      expect(s.getItem(REST_KEY), bad).toBeNull();
    }
    const s = memoryStorage();
    s.setItem(REST_KEY, '5000');
    expect(restStore(s).remainingMs(1000)).toBe(4000);
    expect(s.getItem(REST_KEY)).toBe('5000');
  });

  it('falls back to memory when storage throws or is missing', () => {
    const base = memoryStorage();
    const boom: Storage = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); }, removeItem: () => { throw new Error('no'); }, clear: () => { base.clear(); }, key: () => null, length: 0 };
    const a = restStore(boom);
    a.rest({ retryAfterSec: 10 }, 0);
    expect(a.remainingMs(1000)).toBe(9000);
    resetRestMemory();
    const b = restStore(undefined);
    b.rest({ retryAfterSec: 10 }, 0);
    expect(restStore(undefined).remainingMs(0)).toBe(10_000);
    b.clear();
    expect(b.remainingMs(0)).toBe(0);
  });
});
