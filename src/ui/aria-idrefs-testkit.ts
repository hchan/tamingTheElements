import { expect } from 'vitest';

const IDREF_ATTRS = ['aria-labelledby', 'aria-describedby', 'aria-controls'] as const;

/** Test helper: every aria-labelledby/describedby/controls id on `root` or below resolves (inside `root`) to an element with non-empty text. Returns the ids checked. */
export function expectIdrefsResolve(root: Element): string[] {
  const checked: string[] = [];
  const holders = [root, ...root.querySelectorAll('*')];
  for (const holder of holders) {
    for (const attr of IDREF_ATTRS) {
      for (const id of (holder.getAttribute(attr) ?? '').split(/\s+/).filter(Boolean)) {
        const target = root.id === id ? root : root.querySelector(`[id="${id}"]`);
        expect(target, `${attr}="${id}" resolves`).not.toBeNull();
        expect(target?.textContent.trim() ?? '', `#${id} has text`).not.toBe('');
        checked.push(id);
      }
    }
  }
  return checked;
}
