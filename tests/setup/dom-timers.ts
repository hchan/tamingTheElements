// A timer left by a test file must not run after it: in happy-dom `window` is the Node global and `setTimeout` is
// Node's own, so teardown cancels neither, and a late callback fails the whole run with "window is not defined".
// This afterAll is registered before the file's own hooks, so it runs after them. Fake timers are not affected (they
// replace these functions and put them back); requestAnimationFrame is happy-dom's own, which teardown does cancel.
import { afterAll } from 'vitest';
import { guardTimers } from './guard-timers';

// Node-environment files (most of the core project) have no page to lose.
if ('window' in globalThis) afterAll(guardTimers(globalThis));
