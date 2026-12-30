// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newEmptyState } from '@core/menu-index';
import { garrisonScreen } from '@ui/screens/garrison';
import { createSaveStore } from '../platform/storage/create-save-store';
import { SAVE_KEY } from '../platform/storage/save-store';

afterEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
});

const member = (id: string, characterName: string) => ({ id, characterName, experience: 0, createdTime: 1, lastModifiedTime: 1 });

function store(): void {
  localStorage.setItem(SAVE_KEY, JSON.stringify({ ...newEmptyState(), chapter: 1, garrison: [member('a', 'Fiara'), member('a', 'Treenoc')] }));
}

describe('a stored save where two heroes share one id', () => {
  it('lets the Garrison pick either of them on its own', async () => {
    store();
    const host = document.createElement('div');
    document.body.append(host);
    garrisonScreen()(null).mount(host);
    const rows = (): HTMLElement[] => [...host.querySelectorAll<HTMLElement>('.garrisonRow')];
    await vi.waitFor(() => { expect(rows()).toHaveLength(2); });
    rows().find((r) => r.textContent.includes('Treenoc'))?.click();
    expect(rows().filter((r) => r.getAttribute('aria-pressed') === 'true')).toHaveLength(1);
    expect(host.querySelector('.teamSlot')?.textContent).toContain('Treenoc');
  });

  it('hands a write over the stored save the same ids as the read', async () => {
    store();
    const saves = createSaveStore(() => 2);
    const read = await saves.load();
    if (!read.ok) throw new Error(read.error.kind);
    const ids = read.value.garrison.map((g) => g.id);
    expect(new Set(ids).size).toBe(2);
    let latest: string[] = [];
    await saves.save(read.value, (stored) => {
      latest = stored.garrison.map((g) => g.id);
      return stored;
    });
    expect(latest).toEqual(ids);
  });
});
