import { afterEach, describe, expect, it, vi } from 'vitest';
import { pauseAside } from '@game/a11y/pause-aside';

function page(panelAttrs: Record<string, string> = {}): { backdrop: HTMLElement; panel: HTMLElement } {
  const backdrop = document.createElement('div');
  const panel = document.createElement('div');
  for (const [k, v] of Object.entries(panelAttrs)) panel.setAttribute(k, v);
  panel.innerHTML = '<button disabled>off</button><button id="first">on</button>';
  document.body.append(backdrop, panel);
  return { backdrop, panel };
}

describe('pauseAside', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('hides the pause dialog and makes the panel the modal, focusing its first usable button', () => {
    const { backdrop, panel } = page();
    pauseAside(backdrop, panel, () => undefined);
    expect(backdrop.style.display).toBe('none');
    expect(backdrop.inert).toBe(true);
    expect(panel.getAttribute('role')).toBe('dialog');
    expect(panel.getAttribute('aria-modal')).toBe('true');
    expect(panel.getAttribute('aria-label')).toBe('Options');
    expect(document.activeElement?.id).toBe('first');
    expect(panel.lastElementChild?.id).toBe('pauseBack');
    expect((panel.lastElementChild as HTMLElement).dataset['keep']).toBe('');
  });

  it('keeps a name the panel already has', () => {
    const labelled = page({ 'aria-labelledby': 'h' });
    pauseAside(labelled.backdrop, labelled.panel, () => undefined);
    expect(labelled.panel.hasAttribute('aria-label')).toBe(false);
    const named = page({ 'aria-label': 'Training' });
    pauseAside(named.backdrop, named.panel, () => undefined);
    expect(named.panel.getAttribute('aria-label')).toBe('Training');
  });

  it('calls back from its button and puts everything back on end', () => {
    const { backdrop, panel } = page({ role: 'region' });
    const onBack = vi.fn();
    const aside = pauseAside(backdrop, panel, onBack);
    panel.querySelector<HTMLButtonElement>('#pauseBack')?.click();
    expect(onBack).toHaveBeenCalledTimes(1);
    aside.end();
    expect(panel.querySelector('#pauseBack')).toBeNull();
    expect(panel.getAttribute('role')).toBe('region');
    expect(panel.hasAttribute('aria-modal')).toBe(false);
    expect(panel.hasAttribute('aria-label')).toBe(false);
    expect(backdrop.inert).toBe(false);
    expect(backdrop.style.display).toBe('');
  });
});
