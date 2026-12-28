// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import { objectivesScreen } from './objectives';
import { fakeStore } from './settings-kit';

let host: HTMLElement | null = null;
afterEach(() => {
  host?.remove();
  host = null;
});

function mount(store: ReturnType<typeof fakeStore>): HTMLElement {
  const page = document.createElement('div');
  host = page;
  document.body.append(page);
  objectivesScreen({ store, navigate: () => undefined, captureKey: () => 'C' }).mount(page);
  return page;
}

async function retryButton(page: HTMLElement): Promise<HTMLButtonElement> {
  await vi.waitFor(() => {
    expect(page.querySelector('#loadStatus')).not.toBeNull();
  });
  const retry = page.querySelector('button');
  if (!retry) throw new Error('retry missing');
  return retry;
}

it('Retry that works leaves focus on the heading, not on the page body', async () => {
  const store = fakeStore({ ...newEmptyState(), chapter: 3 });
  const good = store.loadResult;
  store.loadResult = { ok: false, error: { kind: 'storage', message: 'x' } };
  const page = mount(store);
  const retry = await retryButton(page);
  store.loadResult = good;
  retry.focus();
  retry.click();
  await vi.waitFor(() => {
    expect(page.querySelector('h1')?.textContent).toBe('Chapter 3 Objectives');
  });
  expect(document.activeElement).toBe(page.querySelector('h1'));
});

it('Retry that fails again leaves focus on the new Retry', async () => {
  const store = fakeStore();
  store.loadResult = { ok: false, error: { kind: 'storage', message: 'x' } };
  const page = mount(store);
  const first = await retryButton(page);
  first.focus();
  first.click();
  await vi.waitFor(() => {
    expect(store.loads).toBe(2);
    expect(page.querySelector('#loadStatus')).not.toBeNull();
  });
  expect(document.activeElement).toBe(await retryButton(page));
});

it('a chapter that could not be saved gives the focus back to Begin next chapter', async () => {
  // Chapter 1's objective is met: the button is offered.
  const store = fakeStore({ ...newEmptyState(), chapter: 1, garrison: [{ id: 'a', experience: 5, characterName: 'Fiara' }] });
  store.saveResult = { ok: false, error: { kind: 'storage', message: 'x' } };
  const page = mount(store);
  await vi.waitFor(() => {
    expect(page.querySelector('button')).not.toBeNull();
  });
  const button = page.querySelector('button');
  if (!button) throw new Error('button missing');
  button.focus();
  button.click();
  // A browser drops focus from a control that is disabled; happy-dom does not (and will not blur a disabled one).
  button.disabled = false;
  button.blur();
  button.disabled = true;
  expect(document.activeElement).toBe(document.body);
  await vi.waitFor(() => {
    expect(page.querySelector('#saveStatus')?.textContent).not.toBe('');
  });
  expect(document.activeElement).toBe(button);
});

it('keeps the focused heading node when the save loads (chapter 3)', async () => {
  const s: SaveV2 = { ...newEmptyState(), chapter: 3 };
  const store = fakeStore(s);
  host = document.createElement('div');
  document.body.append(host);
  objectivesScreen({ store, navigate: () => undefined, captureKey: () => 'C' }).mount(host);
  const h1 = host.querySelector('h1');
  if (!h1) throw new Error('heading missing before load');
  h1.tabIndex = -1;
  h1.focus(); // as the router does
  expect(document.activeElement).toBe(h1);
  await vi.waitFor(() => {
    expect(h1.textContent).toBe('Chapter 3 Objectives');
  });
  expect(host.querySelector('h1')).toBe(h1);
  expect(document.activeElement).toBe(h1);
});
