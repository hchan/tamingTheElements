---
status: done
added: 2026-12-13
priority: low
---

# e2e preview server helper

Four specs (online-quick, online-lobby-live, min-text-shots, chat-screenshot) repeated build, freePort, `vite preview` spawn and waitUp.
Moved into `tests/e2e/support/preview-server.ts` (`startPreview(outDir, env?)` returns `{ origin, stop }`). The early-exit race lives in
`tests/e2e/support/child-exit.ts` (no Playwright import) so `tests/repo/e2e-preview-server.test.ts` covers it: a preview that exits at
once now rejects naming the exit code instead of timing out after 60 s. online-p2-action-bar and online-result (which used the pnpm wrapper, so a kill could leave the
server alive) were migrated too, so the helper is the only place that spawns the preview.
