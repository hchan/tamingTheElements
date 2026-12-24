/** Keyboard state of the board scene without Phaser: the held codes, the codes pressed since the last frame, and a blur that drops both (the keyup of a key released while the window is unfocused never arrives). */
export class BoardKeys {
  readonly held = new Set<string>();
  private pressed: string[] = [];

  /** `repeat` (the OS auto-repeat) only keeps the key held: after a blur dropped it, it is still not a new press. */
  down(code: string, repeat = false): void {
    if (!repeat && !this.held.has(code)) this.pressed.push(code);
    this.held.add(code);
  }

  up(code: string): void {
    this.held.delete(code);
  }

  blur(): void {
    this.held.clear();
    this.pressed = [];
  }

  /** The codes newly pressed since the last call. */
  drain(): string[] {
    const out = this.pressed;
    this.pressed = [];
    return out;
  }
}
