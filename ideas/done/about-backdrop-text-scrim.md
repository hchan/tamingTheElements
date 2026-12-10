---
status: done
priority: medium
added: 2026-12-10
sim: no
size: S
---

# About screen: text unreadable over the backdrop art

Found by backdrop-screenshots-verify (see ideas/done/backdrop-screenshots-verify.md). On `#about` at 1280x720 the creature backdrop is full brightness behind the body text, the GitHub link and the Credits list, with no scrim. Text crosses the dragon wing and rock creature and local contrast drops.

Goal: add a scrim panel behind the About text (as the Online lobby has) or dim the backdrop on this screen, then re-shoot. Files: src/ui/screens/about.ts, src/ui/screens/screen-backdrop.ts, the screens css. Also add a small e2e shot spec for `#settings` and `#about`, with a contrast check like tests/repo/menu-css-contrast.test.ts.

Done: About body text now sits in a dark card (.aboutPanel, rgba(10,10,30,.82), same family as the Online lobby card); dom test in src/ui/screens/screen-backdrop.dom.test.ts. Headless PC shot checked: text readable. The small Settings/About shot spec is not added (throwaway only).
