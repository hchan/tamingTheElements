// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { errorFrame, type TestWs } from '../../testing/net/fake-online-service';
import { OPPONENT_LEFT_TEXT, resetRestMemory } from './online-quick-model';
import { click, rig, run, say, type Rig } from './online-quick-kit';

/** The service's "internal" ERROR: it leaves the link up (docs/ONLINE-PROTOCOL.md section 5). */
const INTERNAL = 0x000c;

beforeEach(() => { resetRestMemory(); });
afterEach(() => { document.body.replaceChildren(); });

/** Two screens paired, both on the hero pick. */
async function paired(r: Rig): Promise<[HTMLElement, HTMLElement]> {
  const a = r.mount();
  const b = r.mount();
  click(a, 'quickFind');
  await r.h.flush();
  click(b, 'quickFind');
  await r.h.flush();
  r.h.svc.wire(r.h.svc.sockets[0] as TestWs, r.h.svc.sockets[1] as TestWs);
  await run(r, 100);
  return [a, b];
}

describe('online hero pick: the service sends one player an error', () => {
  for (const readyFirst of [false, true]) {
    it(`tells the opponent, who ${readyFirst ? 'had pressed Ready' : 'was still picking'}`, async () => {
      const r = rig();
      const [a, b] = await paired(r);
      if (readyFirst) click(b, 'quickReady');
      await run(r, 100);
      (r.h.svc.sockets[0] as TestWs).serve(errorFrame(INTERNAL));
      await run(r, 500);
      expect(say(b)).toBe(OPPONENT_LEFT_TEXT);
      expect(say(a)).toContain('The online service had a problem.');
      click(a, 'quickRetry'); // the player who got the error can search again
      await run(r, 200);
      expect(say(a)).toContain('Looking for an opponent');
      r.unmounts.forEach((u) => { u(); });
    });
  }
});
