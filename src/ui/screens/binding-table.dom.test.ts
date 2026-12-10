// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { bindingTable } from './binding-table';

describe('bindingTable', () => {
  it('builds a keyBindingTable with a screen-reader-only caption first', () => {
    const table = bindingTable('Keyboard bindings');
    expect(table.tagName).toBe('TABLE');
    expect(table.className).toBe('keyBindingTable');
    const caption = table.firstElementChild;
    expect(caption?.tagName).toBe('CAPTION');
    expect(caption?.className).toBe('srOnly');
    expect(caption?.textContent).toBe('Keyboard bindings');
  });
  it('adds no thead when headers are omitted', () => {
    const table = bindingTable('No headers');
    expect(table.querySelector('thead')).toBeNull();
    expect(table.querySelectorAll('th').length).toBe(0);
    expect(table.children.length).toBe(1);
  });
  it('renders one scope=col th per header inside thead after the caption', () => {
    const table = bindingTable('Pad', ['Action', 'Button']);
    expect([...table.children].map((c) => c.tagName)).toEqual(['CAPTION', 'THEAD']);
    const rows = table.querySelectorAll('thead > tr');
    expect(rows.length).toBe(1);
    const ths = [...table.querySelectorAll<HTMLTableCellElement>('thead > tr > th')];
    expect(ths.map((t) => t.textContent)).toEqual(['Action', 'Button']);
    expect(ths.every((t) => t.scope === 'col' && t.getAttribute('scope') === 'col')).toBe(true);
  });
  it('treats an empty headers array as present: an empty header row', () => {
    const table = bindingTable('Empty', []);
    expect(table.querySelectorAll('thead > tr').length).toBe(1);
    expect(table.querySelectorAll('th').length).toBe(0);
  });
  it('returns an independent table per call', () => {
    expect(bindingTable('a')).not.toBe(bindingTable('a'));
  });
});
