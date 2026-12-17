---
status: done
added: 2026-12-17
priority: high
sim: no
size: S
---

# Art verdict files must not live in imgWorkArea/sheets/<sprite>/

The Treenoc verdict and contact sheet were first committed under imgWorkArea/sheets/treenoc/, which made `pnpm assets:sheets` exit 1 ("not <sprite>/<action>/<dir>/<NN>.png"). Moved to imgWorkArea/verdicts/treenoc-shadow-strip/. Rule: written art-director verdicts go under imgWorkArea/verdicts/<slug>/.
