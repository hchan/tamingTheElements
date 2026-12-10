---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Tab wrap skips CSS-hidden stops

`reachable()` in src/ui/tab-wrap.ts only skips stops inside [hidden]/[inert]. A display:none stop (a.menuLink.helpBackTop in short landscape, first stop of the help screen) still counts, so Tab from the last stop calls focus() on it and nothing happens. Fix: also skip when `el.checkVisibility?.() === false`. Test in src/ui/tab-wrap.dom.test.ts with a stub checkVisibility.
