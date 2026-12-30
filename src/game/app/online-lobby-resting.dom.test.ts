// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { errorFrame, type TestWs } from '../../testing/net/fake-online-service';
import { click, frames, rig, run, say, shown } from './online-quick-kit';
import { LOBBY_SHOW_ID } from './online-lobby-link';
import { LOBBY_HOST_ID, LOBBY_LIST_ID } from './online-lobby-view';
import { resetRestMemory, REST_KEY } from './online-quick-model';

/** The service's "resting" ERROR (docs/ONLINE-PROTOCOL.md section 5). */
const RESTING = 0x000b;
const CREATED = Uint8Array.of(0x21, ...new TextEncoder().encode('QWE234'), 2, 88);

afterEach(() => { document.body.replaceChildren(); resetRestMemory(); });

describe('open games list: the service is switched off', () => {
  for (const hosting of [false, true]) {
    it(`says it is resting ${hosting ? 'to a player hosting a game' : 'to a player reading the list'}`, async () => {
      const r = rig(undefined, { name: () => 'Wren' });
      r.h.svc.caps = 2;
      const n = r.mount();
      click(n, LOBBY_SHOW_ID);
      await run(r, 500);
      const ws = r.h.svc.sockets[0] as TestWs;
      if (hosting) {
        click(n, LOBBY_HOST_ID);
        ws.serve(CREATED);
      }
      ws.serve(errorFrame(RESTING, 600));
      await run(r, 200);
      expect(say(n)).toContain('resting');
      expect(shown(n, 'quickFind')).toBe(false);
      expect(n.querySelector(`#${LOBBY_LIST_ID}`)).toBeNull();
      expect(n.textContent).not.toContain('Open games unavailable');
      expect(r.storage.getItem(REST_KEY)).not.toBeNull();
      expect(frames(ws, 0x27)).toBe(hosting ? 1 : 0);
      expect(ws.readyState).toBe(3);
      r.unmounts.forEach((u) => { u(); });
    });
  }

  it('says it is resting when the list cannot connect for that reason', async () => {
    const r = rig(undefined, { name: () => 'Wren' });
    r.h.svc.httpStatus = 503;
    r.h.svc.httpRetry = 600;
    const n = r.mount();
    click(n, LOBBY_SHOW_ID);
    await run(r, 500);
    expect(say(n)).toContain('resting');
    expect(n.querySelector(`#${LOBBY_SHOW_ID}`)).toBeNull();
    expect(r.storage.getItem(REST_KEY)).not.toBeNull();
    r.unmounts.forEach((u) => { u(); });
  });
});
