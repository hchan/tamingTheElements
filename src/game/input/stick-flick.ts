/** Right-stick (axes 2/3) flick detector: fires once when the stick leaves the deadzone, re-arms inside it. Pure; dark until bound. */
export const STICK_FLICK_DEADZONE = 0.4;

export interface StickFlick {
  /** Feed one frame of axes 2 and 3; true only on the frame the stick leaves the deadzone. */
  update(x: number, y: number): boolean;
}

export function createStickFlick(deadzone: number = STICK_FLICK_DEADZONE): StickFlick {
  let armed = true;
  return {
    update(x, y) {
      const out = Math.abs(x) > deadzone || Math.abs(y) > deadzone;
      if (!out) {
        armed = true;
        return false;
      }
      if (!armed) return false;
      armed = false;
      return true;
    },
  };
}
