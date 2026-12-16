/** Typed `#id` lookup shared by the dom tests: the caller names the element type, a missing id throws. */
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- test helper: the caller names the element type
export const byIdAs = <T extends HTMLElement = HTMLElement>(id: string, root: ParentNode = document): T => {
  const e = root.querySelector<T>(`#${id}`);
  if (!e) throw new Error(`#${id} missing`);
  return e;
};
