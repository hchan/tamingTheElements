---
status: done
added: 2026-12-08
sim: no
size: S
---

# One safeLocalStorage helper

Nine copies of `try { return (window|globalThis).localStorage } catch { return undefined }`. Exported one `safeLocalStorage()` from `src/game/platform/storage/local-save-store.ts` (src/ui may import src/game/platform, so no layering change); every listed copy calls it; `safeStorage` in online-quick-deps stays as an alias.

Not covered (different shapes): first-run-hint, touch-layout (typeof window guard), pad-bindings (cast), tester/session, key-bindings, settings (unguarded reads inside their own try).
