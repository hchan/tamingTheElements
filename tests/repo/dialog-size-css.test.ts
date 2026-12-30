import { describe, expect, it } from 'vitest';
import { readCssNoComments } from './css-source';

/** Dialogs mounted on `document.body` are outside `#app`, so each has to apply Settings > Display > Size itself. */
const base = readCssNoComments('src/ui/styles/main/01-base.css');
const block = (file: string, selector: string): string =>
  new RegExp(`^\\${selector} \\{([^}]*)\\}`, 'm').exec(readCssNoComments(`src/ui/styles/${file}`))?.[1] ?? '';

describe.each([
  ['the confirm dialog', 'in-page-dialog.css', '.askBackdrop'],
  ['the online "Leave the match?" prompt', 'online-leave.css', '.onlineLeavePrompt'],
])('%s and the Size setting', (_name, file, selector) => {
  it('takes the same font size as the menus, Size setting included', () => {
    const app = /--app-font: ([^;]+);/.exec(base)?.[1];
    expect(app).toContain('var(--ui-scale)');
    expect(block(file, selector)).toContain(`font-size: ${String(app)};`);
  });
});

describe('the online "Leave the match?" prompt at a large size', () => {
  it('widens with its text and scrolls rather than leave the window', () => {
    const prompt = block('online-leave.css', '.onlineLeavePrompt');
    expect(prompt).toContain('width: min(22.5em, 90vw);');
    expect(prompt).toContain('max-height: 80dvh;');
    expect(prompt).toContain('overflow-y: auto;');
  });
});
