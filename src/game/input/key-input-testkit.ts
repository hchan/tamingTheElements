import type { KeyInput } from './key-map';

export const keyInput = (type: KeyInput['type'], code: string, over: Partial<KeyInput> = {}): KeyInput => ({
  type, code, shiftKey: false, ctrlKey: false, repeat: false, ...over,
});
