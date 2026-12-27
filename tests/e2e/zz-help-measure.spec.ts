import { test } from '@playwright/test';
import { waitForRoute } from './parity/helpers';

// Temporary (long gate): prints the Help lesson heights for several wordings. Removed before merging.
const DASH = ['A quick burst away from danger. It needs a moment to recover.', 'A quick burst; or press a direction twice. It needs a moment to recover.', 'A quick burst; or press a direction twice. Then it recovers.', 'Press it, or a direction twice. It needs a moment to recover.'];
const SUPER = ['Hits dealt or taken fill it. Cast on 1 bar; late on, hold 3 to hit all foes.', 'Hits fill it. At 1 bar, press it or both attacks; late on, hold at 3 to hit all foes.', 'Hits fill it. 1 bar: press it or both attacks. Late on, hold 3 to hit all foes.', 'Hits fill it. At 1 bar press it or both attacks. Late on, hold 3: hits all.'];
test('measure help lessons', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?seed=7#help');
  await waitForRoute(page, '#help');
  const out = await page.evaluate<string>(`(() => {
    const lis = [...document.querySelectorAll('.helpLessons .helpSteps li')];
    const h = () => document.documentElement.scrollHeight;
    const rows = lis.map((l) => { const r = l.getBoundingClientRect(); return [l.textContent.slice(0, 14), Math.round(r.left), Math.round(r.top), Math.round(r.height)].join('|'); });
    const find = (t) => lis.find((l) => l.textContent.startsWith(t + '. '));
    const set = (t, x) => { find(t).lastChild.textContent = x; };
    const res = ['NOW ' + h(), ...rows];
    ${JSON.stringify(DASH)}.forEach((d, i) => ${JSON.stringify(SUPER)}.forEach((s, j) => { set('Dash', d); set('Super', s); res.push('D' + i + ' S' + j + ' = ' + h() + ' dash ' + find('Dash').offsetHeight + ' super ' + find('Super').offsetHeight); }));
    return res.join('\\n');
  })()`);
  console.log(`MEASURE\n${out}\nEND`);
});
