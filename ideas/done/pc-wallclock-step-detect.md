---
status: done
added: 2026-12-02
---

# PC job detects and reports a wall-clock step back

Have the PC gate job record when the clock steps back, for example by sampling the wall-clock delta (Date.now) against the monotonic delta (performance.now or hrtime) at stage boundaries and at the end, and print a `clock stepped back N s` line into the log and gate summary. Then a red caused by a clock step is diagnosable at a glance and detection can label it instead of reporting a false failure. Follow-up to gate-wallclock-step-robust.
