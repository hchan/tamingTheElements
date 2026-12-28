import { expect, test } from '@playwright/test';
import { waitForArena } from './support/wait';

// TEMPORARY (fight-sound-check-1227): the battle context's level when Ice Shock is cast, with the music off.
test('sound probe', async ({ page }) => {
  page.on('console', (m) => { if (m.text().startsWith('SND ')) console.log(m.text()); });
  await page.addInitScript(`(() => {
    const S = window.__snd = { peaks: [] };
    const connect = AudioNode.prototype.connect;
    const taps = new Map();
    AudioNode.prototype.connect = function (dest, ...rest) {
      if (!(dest instanceof AudioDestinationNode)) return connect.call(this, dest, ...rest);
      const ctx = this.context;
      if (!taps.has(ctx)) {
        const i = taps.size; S.peaks[i] = 0;
        const tap = ctx.createGain(); taps.set(ctx, tap);
        const sp = ctx.createScriptProcessor(1024, 2, 2); tap.__sp = sp;
        sp.onaudioprocess = (ev) => { for (let c = 0; c < 2; c++) for (const v of ev.inputBuffer.getChannelData(c)) if (Math.abs(v) > S.peaks[i]) S.peaks[i] = Math.abs(v); };
        const mute = ctx.createGain(); mute.gain.value = 0;
        connect.call(tap, ctx.destination); connect.call(tap, sp); connect.call(sp, mute); connect.call(mute, ctx.destination);
      }
      connect.call(this, taps.get(ctx), ...rest); return dest;
    };
    for (const G of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) for (const m of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'clear']) if (G && G.prototype[m]) G.prototype[m] = function () {};
  })()`);
  await page.goto('/?seed=7#settings');
  await page.locator('#volume-music').fill('0');
  await page.goto('/?seed=7&manual=1&ff=arcade,audio#arcade');
  await page.getByLabel('Your race').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('wispera');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.keyboard.press('Shift');
  const peaks = await page.evaluate<number[]>(`(async () => {
    window.__TTE__.arena.stepLive(100);
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await wait(1500);
    window.__snd.peaks.fill(0);
    window.__TTE__.sfxLog = [];
    const start = AudioBufferSourceNode.prototype.start;
    const files = [];
    AudioBufferSourceNode.prototype.start = function (...a) { if (this.buffer && this.buffer.duration !== 0.5) files.push(+this.buffer.duration.toFixed(3)); return start.apply(this, a); };
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', bubbles: true }));
    window.__TTE__.arena.stepLive(3);
    await wait(1500);
    console.log('SND cast ' + JSON.stringify({ files, log: window.__TTE__.sfxLog }));
    return window.__snd.peaks;
  })()`);
  console.log(`SND ice-peaks ${JSON.stringify(peaks)}`);
  expect(Math.max(...peaks)).toBeGreaterThan(0.2);
});
