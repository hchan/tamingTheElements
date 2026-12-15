---
status: done
added: 2026-12-15
priority: low
---

# Sweep unused eslint-disable directives

Ran `eslint --report-unused-disable-directives src tests/e2e` on main 269f244e8 (about 4 min, exit 0, empty output).
Finding: no unused directives in src or tests/e2e, including the candidates src/game/app/main.dom.test.ts,
src/game/app/online-chat-view.dom.test.ts and src/ui/tester/panel.dom.test.ts. No code change needed.
