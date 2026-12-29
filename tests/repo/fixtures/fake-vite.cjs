'use strict';
/* eslint-disable @typescript-eslint/no-require-imports -- a CommonJS stand-in script, not project code */
// Stand-in for vite's CLI, used by tests/repo/e2e-server.test.ts through TTE_E2E_SERVER_VITE_BIN.
//   build   writes <outDir>/index.html, exits with FAKE_BUILD_EXIT (default 0); FAKE_BUILD_HANG=1: never exits
//   preview answers 200 on localhost:<port>; EADDRINUSE on stderr + exit 1 when the port is taken;
//           FAKE_MODE=slow-first: the first instance (counted in FAKE_STATE_DIR) waits FAKE_SLOW_MS before it listens, like a
//           preview start on a starved machine
//           FAKE_MODE=slow-restart: the same, but the second instance (the restart after the first one dies) is the slow one
//           FAKE_MODE=busy-port: the port of the first instance (kept in FAKE_STATE_DIR) is "taken" for every later start, so only a new port works
//           FAKE_MODE=late-stderr: as busy-port, but the "port in use" line is written by a child that inherits stderr, after the exit
//           FAKE_MODE=held-stderr: as busy-port, and a child that inherits stderr keeps the pipe open long after the exit
//           FAKE_MODE=busy-restart: the second instance finds its port taken, as when another process grabbed it during the restart
//           FAKE_MODE=hang-first: the first instance (counted in FAKE_STATE_DIR) accepts connections and never answers
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');

const [cmd, ...args] = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const outDir = flag('--outDir');

if (cmd === 'build' && process.env.FAKE_BUILD_HANG === '1') {
  setInterval(() => {}, 1000);
} else if (cmd === 'build') {
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), '<html>fake</html>');
  process.exit(Number(process.env.FAKE_BUILD_EXIT ?? 0));
}

if (cmd === 'preview') {
  // Like vite, exit 143 on SIGTERM.
  process.on('SIGTERM', () => process.exit(143));
  let hang = false;
  let slowMs = 0;
  let instance = 0; // how many previews started before this one (counted only for the modes that need it)
  const mode = process.env.FAKE_MODE;
  if (['hang-first', 'slow-first', 'slow-restart', 'busy-restart'].includes(mode) && process.env.FAKE_STATE_DIR) {
    const counter = path.join(process.env.FAKE_STATE_DIR, 'count');
    instance = fs.existsSync(counter) ? Number(fs.readFileSync(counter, 'utf8')) : 0;
    fs.writeFileSync(counter, String(instance + 1));
    if (instance === 0 && mode === 'hang-first') hang = true;
    if ((instance === 0 && mode === 'slow-first') || (instance === 1 && mode === 'slow-restart')) slowMs = Number(process.env.FAKE_SLOW_MS ?? 0);
  }
  const busyPort = ['busy-port', 'late-stderr', 'held-stderr'].includes(mode);
  if ((busyPort || mode === 'busy-restart') && process.env.FAKE_STATE_DIR) {
    const bad = path.join(process.env.FAKE_STATE_DIR, 'badport');
    const port = String(flag('--port'));
    if (busyPort ? !fs.existsSync(bad) : instance === 1) fs.writeFileSync(bad, port);
    if (fs.existsSync(bad) && fs.readFileSync(bad, 'utf8') === port) {
      const line = `Error: listen EADDRINUSE: address already in use localhost:${port}`;
      // In this process group, so a test's cleanup reaches it.
      const keep = (script) => spawn('sh', ['-c', script], { stdio: ['ignore', 'ignore', 'inherit'] }).unref();
      if (mode === 'late-stderr') keep(`sleep 0.1; echo "${line}" >&2`);
      else process.stderr.write(`${line}\n`);
      if (mode === 'held-stderr') keep('exec sleep 30');
      process.exit(1);
    }
  }
  const server = http.createServer((req, res) => {
    if (hang) return; // accept, never answer
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end('<html>fake</html>');
  });
  server.on('error', (e) => {
    process.stderr.write(`Error: listen ${e.code}: address already in use localhost:${flag('--port')}\n`);
    process.exit(1);
  });
  setTimeout(() => server.listen(Number(flag('--port')), 'localhost'), slowMs);
} else if (cmd !== 'build') {
  process.stderr.write(`fake-vite: unknown command ${String(cmd)}\n`);
  process.exit(2);
}
