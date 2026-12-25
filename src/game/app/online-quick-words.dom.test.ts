// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  BUSY_TEXT, CHECKING_TEXT, CONNECTING_TEXT, CONNECTION_LOST_TEXT, endText, GATEWAY_NOTICE_TEXT, GENERIC_TEXT, IDLE_TEXT, MATCHED_TEXT, netStatusText,
  ONLINE_INTRO, ONLINE_LINE_MAX, OPPONENT_AWAY_TEXT, rejectText, RESULT_DISAGREE_TEXT, UPDATE_TEXT, WAITING_PICK_TEXT,
} from './online-quick-model';
import { createQuickView, QUICK_STATUS_ID } from './online-quick-view';
import { click, rig, say, shown } from './online-quick-kit';
import type { TestWs } from '../../testing/net/fake-online-service';
import { FORBIDDEN_ONLINE_WORDS_RE as FORBIDDEN } from '@ui/forbidden-words-testkit';

const noop = (): void => undefined;

function view() {
  return createQuickView({ find: noop, cancel: noop, ready: noop, retry: noop, reload: noop, again: noop, leave: noop, report: noop });
}

describe('Online screen words', () => {
  it('has one plain intro line right under the heading', () => {
    const { root } = view();
    const intro = root.querySelector('h1')?.nextElementSibling;
    expect(intro?.tagName).toBe('P');
    expect(intro?.textContent).toBe(ONLINE_INTRO);
    expect(ONLINE_INTRO.length).toBeLessThanOrEqual(ONLINE_LINE_MAX);
    expect(ONLINE_INTRO).not.toMatch(FORBIDDEN);
  });

  it('keeps every message and subline to one short line', () => {
    const subs = Array.from(view().root.querySelectorAll('[data-sub]')).map((n) => n.getAttribute('data-sub') ?? '');
    const lines = [
      ONLINE_INTRO, IDLE_TEXT, MATCHED_TEXT, WAITING_PICK_TEXT, CHECKING_TEXT, UPDATE_TEXT, BUSY_TEXT, GENERIC_TEXT, OPPONENT_AWAY_TEXT,
      RESULT_DISAGREE_TEXT, CONNECTION_LOST_TEXT, GATEWAY_NOTICE_TEXT, rejectText('simVersion'), rejectText('roster'),
      endText(1, 0, [0, 2]), netStatusText('desync', undefined) ?? '', netStatusText('forfeit', undefined) ?? '',
      netStatusText('remote-paused', undefined) ?? '', ...subs,
    ];
    for (const l of lines) {
      expect(l.length, l).toBeLessThanOrEqual(ONLINE_LINE_MAX);
      expect(l, l).not.toMatch(FORBIDDEN);
    }
  });
});

describe('Online screen copy and Back link', () => {
  it('says "no account" and the hero pick once each, not three times', () => {
    const { root } = view();
    const text = [root.querySelector('.onlineIntro')?.textContent ?? '', IDLE_TEXT, ...Array.from(root.querySelectorAll('[data-sub]')).map((n) => n.getAttribute('data-sub') ?? '')].join(' ');
    expect(text.match(/account/gi)?.length ?? 0).toBe(1);
    expect(text.match(/random (person|player)/gi)?.length ?? 0).toBe(1);
    expect(text.match(/find an opponent/gi)?.length ?? 0).toBe(0);
    expect(ONLINE_INTRO).not.toBe(IDLE_TEXT);
  });

  it('shows one paragraph before the Find button, not an extra idle line', () => {
    const v = view();
    v.say(IDLE_TEXT);
    const status = v.root.querySelector<HTMLElement>(`#${QUICK_STATUS_ID}`);
    expect(IDLE_TEXT).toBe('');
    expect(status?.hidden).toBe(true);
    v.say(CONNECTING_TEXT);
    expect(status?.hidden).toBe(false);
  });
});

describe('a connection that closes without an error', () => {
  it('says the service closed it, not that it could not be reached, and offers Try again', async () => {
    const r = rig();
    const a = r.mount();
    click(a, 'quickFind');
    await r.h.flush();
    (r.h.svc.sockets[0] as TestWs).close(1000);
    await r.h.flush();
    expect(say(a)).toBe('The online service closed the connection. Try again.');
    expect(shown(a, 'quickRetry')).toBe(true);
    r.unmounts.forEach((u) => { u(); });
    document.body.replaceChildren();
  });
});
