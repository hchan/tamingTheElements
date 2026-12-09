/** Display-only floor state shared by the character views (leaf module, imports nothing). */
let brightFloor = false;
let floorElement: string | undefined;
/** The element of the floor drawn this frame (display only); Kindrel on lava and Nykra on Void get a rim light (floor-rim.ts). */
export function setFloorElement(el: string | undefined): void {
  floorElement = el;
}
/** The floor element last set (test probe only). */
export const floorElementNow = (): string | undefined => floorElement;
/** The Arena says whether the floor this frame is the bright air stage (display only; one view per scene, so a module flag is enough). */
export function setBrightFloor(on: boolean): void {
  brightFloor = on;
}
/** Whether the floor this frame is the bright air stage. */
export const brightFloorNow = (): boolean => brightFloor;
