---
status: done
added: 2026-12-31
class: chore
priority: high
---

# Licence notice for eventemitter3, bundled inside Phaser

Vite's `build.license` lists direct dependencies only, so eventemitter3 (MIT), inlined in Phaser's ESM build, shipped
without its notice.

## Outcome

The build emits `third-party-licenses-embedded.md` beside `third-party-licenses.md`, with the licence text read from the
installed package. `LICENSE` lists eventemitter3. Pinned in `tests/repo/third-party-licenses.test.ts`.

Not covered: code that Phaser's own source copies from others (earcut, simplify-js, rbush and quickselect derivatives,
psrdnoise, matter.js and the snippets inside it) also ships without its notice.

## Files

- `vite.config.ts`
- `tests/repo/third-party-licenses.test.ts`
- `LICENSE`
- `ideas/done/eventemitter3-licence-notice-1231.md`
