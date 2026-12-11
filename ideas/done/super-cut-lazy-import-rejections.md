---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Lazy chunk imports in super-cut.ts and idle-aura-view.ts need rejection handlers

`import('./super-view')`, `import('./cutin-view')` (super-cut.ts) and `import('./own-element-view')` (idle-aura-view.ts, arcade views)
are `void`ed with no rejection handler; a failed chunk is an unhandled rejection mid-battle. Add `, () => undefined` (cosmetic, silent
failure is fine), as shock-parts.ts does. Tests mock the module so the import rejects.
