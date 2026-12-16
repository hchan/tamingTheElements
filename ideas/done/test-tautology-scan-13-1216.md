---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Tautology scan 13 (dom tests)

Scope: tour, hero-panel, arcade-versus, objectives dom tests. Replaced bare `not.toBeNull()` checks with text, class or attribute assertions (5 strengthened): tour picker heading and Start label, Resume button label, styleBadge icon class and badge class, arcade keys hint text, continue-to-Garrison href. Each proven failing-first by mutating the production file then `git checkout -- <file>`.
