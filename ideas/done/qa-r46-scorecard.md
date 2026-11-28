---
status: done
added: 2026-11-14
---

Closed as stale: point-in-time QA scorecard of an old dev build, superseded by later QA rounds (same as qa-r10-scorecard-and-status); open items were re-filed as separate ideas.

# QA r46 scorecard (HEAD eb1c44c0, dev server, headless Chromium SwiftShader)

Scores 0-5 vs Street Fighter / MvC (r45 was 3.5 / 3.5 / 4).
- Fun: 3.5 (=). No sim change. Echo hurricane and Wispera steal hits give a clear number, burst and STUN chip; Fiara, Morblass and Pax strikes in the frames sampled show no contact mark.
- Graphics: 3.5 (=). Stages (lava, ice, desert) and super starbursts are strong; Wispera has visibly crunchy low-res edges and Echo is faint on the pale floor. Menu is still the luminous gold-on-indigo look with dragon backdrop.
- Readability: 3.5 (-0.5). The new picker is clear (melee/ranged badge works) but names clip on phone, and the phone first-run hint still covers the arena upper-left.

Covered: menu (all five entries, clicked), Play, Versus (1v1), Online, Settings, Help, picker at 1920x1080 / 1280x720 / 667x375 / 390x844, four 1v1 matches (Echo v Treenoc on Air, Morblass v Lavax on Water, Wispera v Cyclonius on Earth, Fiara v Ishimi on Fire), phone 667x375 fight with touch controls, reduced motion desktop and phone. Page errors: 0.
Not covered: 2v2/3v3, Tour fights, Online handshake, e2e suite (not run this round).
