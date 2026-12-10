---
status: done
sim: no
size: S
added: 2026-12-08
---

# Reuse cap for inline capitalise

`cap` in src/game/platform/text.ts is re-implemented inline in src/game/app/hero-drill-steps.ts (`.map((w) => w.charAt(0).toUpperCase() + w.slice(1))`) and src/ui/screens/arcade-versus.ts (`name[0]?.toUpperCase() ?? ''` + `name.slice(1)`). Use `cap` in both; output is identical, including the empty string.

Acceptance: `grep -rn "charAt(0).toUpperCase()\|\[0\]?.toUpperCase()" src/ui src/game` returns only text.ts.
