---
status: done
sim: no
size: S
added: 2026-12-08
---

# flow-screens mount assertions

src/game/app/flow-screens.dom.test.ts "mounts and unmounts the objectives, settings, key-binding and replay screens" only asserted not.toThrow(). Assert the host gains children, each screen renders distinct text, and unmount empties the host; also assert the battleground redirect leaves the host empty.

What shipped: the screens test asserts host children after mount, per-screen heading text (distinct output), and an empty host after unmount; the battleground redirect test also checks the host is empty. Unmount does clear the host, so no bug idea. Each assertion was verified to fail with the matching mount/unmount stubbed in flow.ts (reverted).
