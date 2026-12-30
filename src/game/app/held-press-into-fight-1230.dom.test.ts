// @vitest-environment happy-dom
// A held Space or Enter that pressed a control or sent a chat line must not turn into an attack as it auto-repeats.
import { afterEach, describe, expect, it } from 'vitest';
import { Cmd, type ObservationView } from '@core/index';
import { createPauseDialog, type PauseDialog } from '../a11y/pause-dialog';
import { KeyboardAgent } from '../input/keyboard-agent';
import type { OnlineClient } from '../net/ws/online-client';
import { DEFAULT_BINDINGS } from '../platform/input/bindings';
import { mountOnlineChat, type OnlineChat } from './online-chat';

class FakeClient {
  onChat: () => void = () => undefined;
  onChatError: () => void = () => undefined;
  chatSupported(): boolean { return true; }
  sendChat(): number { return 0; }
}

const view = {} as ObservationView;
const ATTACKS = Cmd.primary | Cmd.secondary;
let chat: OnlineChat | undefined;
let dialog: PauseDialog | undefined;
let detach: (() => void) | undefined;

function agent(): KeyboardAgent {
  const a = new KeyboardAgent({ capturable: () => true, bindings: DEFAULT_BINDINGS, arcade: true, cheatsEnabled: false });
  detach = a.attach(window);
  return a;
}

function send(type: 'keydown' | 'keyup', code: string, repeat = false, target: EventTarget = document.activeElement ?? document.body): void {
  const key = code === 'Space' ? ' ' : code;
  target.dispatchEvent(new KeyboardEvent(type, { code, key, repeat, bubbles: true, cancelable: true }));
}

afterEach(() => {
  detach?.();
  chat?.destroy();
  dialog?.destroy();
  chat = dialog = detach = undefined;
  document.body.replaceChildren();
});

describe('a key held since it pressed something outside the fight', () => {
  it('Enter that sent an online chat line does not attack as it repeats, nor reopen the chat', () => {
    const parent = document.body.appendChild(document.createElement('div'));
    chat = mountOnlineChat(parent, () => 0);
    chat.attach(new FakeClient() as unknown as OnlineClient);
    chat.show('playing');
    const a = agent();
    parent.querySelector<HTMLElement>('#chatToggle')?.click();
    const input = parent.querySelector<HTMLInputElement>('#chatInput') as HTMLInputElement;
    input.focus();
    input.value = 'hello';
    send('keydown', 'Enter');
    expect(document.activeElement).toBe(document.body); // sent, and the keys are the fight's again
    send('keydown', 'Enter', true);
    send('keydown', 'Enter', true);
    expect(a.observe(view) & ATTACKS).toBe(0);
    expect(document.activeElement).toBe(document.body);
    send('keyup', 'Enter');
    send('keydown', 'Enter');
    expect(a.observe(view) & ATTACKS).not.toBe(0);
  });

  for (const code of ['Enter', 'Space']) {
    it(`${code} that pressed Resume does not attack as it repeats`, () => {
      const a = agent();
      dialog = createPauseDialog({ onResume: () => dialog?.close(), onPause: () => undefined });
      dialog.open();
      a.releaseAll();
      send('keydown', code);
      document.querySelector<HTMLElement>('#pauseResume')?.click();
      send('keydown', code, true);
      expect(a.observe(view) & ATTACKS).toBe(0);
    });

    it(`${code} held in the fight across a focus loss is still held as it repeats`, () => {
      const a = agent();
      send('keydown', code);
      window.dispatchEvent(new Event('blur'));
      send('keydown', code, true);
      expect(a.observe(view) & ATTACKS).not.toBe(0);
    });
  }
});
