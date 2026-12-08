// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_BINDINGS } from '../platform/input/bindings';
import { HELP_LINKS } from '@ui/screens/help';
import { resolveRoute, routeTitle } from '@ui/router';
import { heldInput } from './training-input-model';
import { mountTraining, unmountTraining, type TrainingRunner } from './training';
import { TRAINING_PANEL_ID } from './training-panel-view';

const key = (type: 'keydown' | 'keyup', code: string): void => {
  document.dispatchEvent(new KeyboardEvent(type, { code }));
};

describe('heldInput', () => {
  it('is neutral with nothing held', () => {
    expect(heldInput([], DEFAULT_BINDINGS)).toMatchObject({ text: '·', spoken: 'no input' });
  });
  it('combines directions and buttons; opposing keys cancel', () => {
    expect(heldInput(['KeyD', 'KeyW', 'KeyX'], DEFAULT_BINDINGS).text).toBe('↗ + Super');
    expect(heldInput(['KeyA', 'KeyD'], DEFAULT_BINDINGS).arrow).toBe('');
  });
  it('never shows the retired word Capture', () => {
    expect(heldInput(['KeyC'], DEFAULT_BINDINGS).text).toBe('Snag');
  });
});

describe('training page', () => {
  afterEach(() => {
    unmountTraining();
    document.body.replaceChildren();
  });

  it('is routed, titled and linked from Help', () => {
    expect(resolveRoute('#training').name).toBe('training');
    expect(routeTitle('training')).toMatch(/^Training/);
    expect(HELP_LINKS.some((l) => l.route === 'training')).toBe(true);
  });

  it('mounts the panel and a live input display, and unmounts cleanly', () => {
    mountTraining(document.body);
    expect(document.querySelectorAll(`#${TRAINING_PANEL_ID} button`)).toHaveLength(7);
    const out = document.getElementById('trainingInputKeys') as HTMLElement;
    expect(out.textContent).toBe('·');
    key('keydown', 'ArrowRight');
    key('keydown', 'KeyE');
    expect(out.textContent).toBe('→ + Dash');
    key('keyup', 'ArrowRight');
    key('keyup', 'KeyE');
    expect(out.textContent).toBe('·');
    unmountTraining();
    key('keydown', 'KeyE');
    expect(out.textContent).toBe('·');
    expect(document.getElementById(TRAINING_PANEL_ID)).toBeNull();
  });
});

describe('training page when the session chunk fails to load', () => {
  const fakeRunner: TrainingRunner = () => ({
    run: () => undefined,
    stop: () => undefined,
  });
  const load = async (): Promise<typeof import('./training')> => {
    vi.resetModules();
    vi.doMock('./training-setup', () => {
      throw new Error('chunk gone');
    });
    return import('./training');
  };
  afterEach(() => {
    vi.doUnmock('./training-setup');
    document.body.replaceChildren();
  });

  it('shows an error screen while the page is mounted', async () => {
    const { createTrainingPage } = await load();
    const page = createTrainingPage(document, fakeRunner, { list: () => Promise.resolve([]) });
    document.body.append(page.root);
    await vi.waitFor(() => {
      expect(page.root.querySelector('h1')?.textContent).toBe('Training could not start');
    });
    expect(page.root.querySelector('[role="alert"] a')?.getAttribute('href')).toBe('#main');
    page.dispose();
  });

  it('shows nothing once disposed', async () => {
    const { createTrainingPage } = await load();
    const page = createTrainingPage(document, fakeRunner, { list: () => Promise.resolve([]) });
    document.body.append(page.root);
    page.dispose();
    await new Promise((r) => setTimeout(r, 20));
    expect(page.root.querySelector('[role="alert"]')).toBeNull();
    expect(page.root.querySelector('h1')?.textContent).toBe('Training');
  });
});
