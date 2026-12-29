"""unittest for ctl.py with a fake pueue, fake nvidia-smi and fake gpu-queue.py. No network, no GPU, no real pueue.
Run: python3 -m unittest discover -s tools/gpu-queue"""
import argparse, contextlib, fcntl, io, json, os, shutil, signal, subprocess, sys, tarfile, tempfile, time, unittest
from contextlib import redirect_stdout, redirect_stderr
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import ctl  # noqa: E402

TD = os.path.join(HERE, "testdata")
FAKE_GQ = """import os, sys
if "--dry-run" in sys.argv:
    print("eta 1h")
    sys.exit(int(os.environ.get("FAKE_DRY_RC", "0")))
sys.exit(int(os.environ.get("FAKE_GQ_RC", "0")))
"""


def tar_bytes(files):
    b = io.BytesIO()
    with tarfile.open(fileobj=b, mode="w") as tf:
        for n, data in files.items():
            ti = tarfile.TarInfo(n)
            ti.size = len(data)
            tf.addfile(ti, io.BytesIO(data))
    return b.getvalue()


def rd(path):
    with open(path) as f:
        return f.read()


def wr(path, text):
    with open(path, "w") as f:
        f.write(text)


REAL_RUN = subprocess.run
_FAKE_SRC = {n: compile(rd(os.path.join(TD, f"fake_{n}.py")), f"fake_{n}.py", "exec") for n in ("pueue", "pueued")}


def _fake_run(cmd, *a, **kw):
    """Run the fake pueue/pueued/nvidia-smi in-process (no interpreter start per call); everything else is real."""
    exe = os.path.basename(str(cmd[0])) if cmd else ""
    if cmd and str(cmd[0]) in (os.environ.get("TTE_JOBS_PUEUE"), os.environ.get("TTE_JOBS_PUEUED")):
        out, err, rc = io.StringIO(), io.StringIO(), 0
        old = sys.argv
        sys.argv = [str(cmd[0])] + [str(c) for c in cmd[1:]]
        try:
            with redirect_stdout(out), redirect_stderr(err):
                exec(_FAKE_SRC[exe], {"__name__": "__main__"})
        except SystemExit as e:
            rc = e.code if isinstance(e.code, int) else (0 if e.code is None else 1)
        finally:
            sys.argv = old
        return subprocess.CompletedProcess(cmd, rc, out.getvalue(), err.getvalue())
    if cmd and str(cmd[0]) == os.environ.get("TTE_JOBS_NVSMI") and "FAKE_APPS_RAW" not in os.environ:
        if any("query-compute-apps" in str(c) for c in cmd):
            return subprocess.CompletedProcess(cmd, 0, "1234, 3000\n" if os.environ.get("FAKE_APPS") else "", "")
        return subprocess.CompletedProcess(cmd, 0, f"12, 1000, 8188, {os.environ.get('FAKE_TEMP', '50')}, 40.5\n", "")
    return REAL_RUN(cmd, *a, **kw)


# run-raw waits with os.waitid. Linux (the PC) has it, macOS's own /usr/bin/python3 does not. Test the feature, not the version.
needs_waitid = unittest.skipUnless(hasattr(os, "waitid"), "this python3 has no os.waitid, which ctl.py run-raw needs")


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="ctltest-")
        self.addCleanup(shutil.rmtree, self.tmp, True)
        self.home = os.path.join(self.tmp, "home")
        os.makedirs(os.path.join(self.home, "bin"))
        for n, v in (("token", "tok"), ("admin.token", "adm")):
            wr(os.path.join(self.home, n), v)
        shutil.copy(os.path.join(TD, "fake_pueue.py"), os.path.join(self.tmp, "pueue"))
        shutil.copy(os.path.join(TD, "fake_pueued.py"), os.path.join(self.tmp, "pueued"))
        wr(os.path.join(self.home, "bin", "gpu-queue.py"), FAKE_GQ)
        self.proc = os.path.join(self.tmp, "proc")
        os.makedirs(self.proc)
        self.setproc(avail_kb=16 * 1024 * 1024)
        self.state = os.path.join(self.tmp, "pueue-state.json")
        env = {"TTE_JOBS_HOME": self.home, "TTE_JOBS_PUEUE": os.path.join(self.tmp, "pueue"),
               "TTE_JOBS_PUEUED": os.path.join(self.tmp, "pueued"), "FAKE_PUEUE_STATE": self.state,
               "TTE_JOBS_NVSMI": os.path.join(TD, "fake_nvidia_smi.sh"), "TTE_JOBS_PROC": self.proc,
               "TTE_JOBS_PY": sys.executable, "TTE_JOBS_NO_WATCHDOG": "1", "TTE_JOBS_FAKE_FREE_GB": "100",
               "TTE_JOBS_NOW": "2026-11-18T12:00:00", "TTE_JOBS_GRACE": "0", "FAKE_TEMP": "50"}
        p = mock.patch.dict(os.environ, env)
        p.start()
        self.addCleanup(p.stop)
        r = mock.patch.object(ctl.subprocess, "run", _fake_run)
        r.start()
        self.addCleanup(r.stop)

    def setproc(self, avail_kb):
        wr(os.path.join(self.proc, "meminfo"), f"MemTotal: 33554432 kB\nMemAvailable: {avail_kb} kB\n")
        wr(os.path.join(self.proc, "loadavg"), "0.50 0.40 0.30 1/200 999\n")

    def call(self, argv, stdin=b"tok\n"):
        out, err = io.StringIO(), io.StringIO()
        with redirect_stdout(out), redirect_stderr(err):
            rc = ctl.main(argv, io.BytesIO(stdin))
        lines = [l for l in out.getvalue().splitlines() if l.startswith("{")]
        return rc, (json.loads(lines[-1]) if lines else {}), err.getvalue()

    def submit(self, owner="a", queue=None, now=False, tok=b"tok\n"):
        q = json.dumps(queue or {"jobs": [{"bulk": False}]}).encode()
        argv = ["submit", "--owner", owner] + (["--now"] if now else [])
        return self.call(argv, tok + tar_bytes({"queue.json": q}))

    def pstate(self):
        with open(self.state) as f:
            return json.load(f)

    def save_pstate(self, s):
        wr(self.state, json.dumps(s))

    def set_status(self, tid, status):
        s = self.pstate()
        s["tasks"][str(tid)]["status"] = status
        self.save_pstate(s)


class AtomicWrite(Base):
    """Concurrent writers of one record must never raise (fixed meta.json.tmp raced: FileNotFoundError, jobs lost rc 93)."""

    def test_concurrent_write_meta_same_job(self):
        import threading
        errs = []

        def work(n):
            try:
                for i in range(150):
                    ctl.write_meta({"id": "race1", "owner": "a", "state": "queued", "created": 1, "n": n * 1000 + i})
            except BaseException as e:  # noqa: BLE001
                errs.append(repr(e))

        ts = [threading.Thread(target=work, args=(n,)) for n in range(6)]
        for t in ts:
            t.start()
        for t in ts:
            t.join()
        self.assertEqual(errs, [])
        self.assertEqual(ctl.read_meta("race1")["id"], "race1")
        self.assertEqual([n for n in os.listdir(ctl.jdir("race1")) if n.endswith(".tmp")], [])

    def test_no_fixed_tmp_name_and_cleanup_on_failure(self):
        src = open(os.path.join(HERE, "ctl.py")).read()
        for fixed in ("meta.json.tmp", "pause.json.tmp"):
            self.assertNotIn(fixed, src)
        d = os.path.join(self.tmp, "x")
        os.makedirs(d)
        with self.assertRaises(TypeError):
            ctl.atomic_json(os.path.join(d, "a.json"), {"bad": object()})
        self.assertEqual(os.listdir(d), [])


class ReconcileStaleWrite(Base):
    """reconcile reads meta, the runner then writes a final result: reconcile's write must be dropped (rc 93 lost jobs)."""

    def stale_case(self, pueue_kind_done, final):
        _, o, _ = self.submit("a")
        stale = ctl.read_meta(o["id"])  # what reconcile read
        fin = dict(stale, state=final, rc=0)
        ctl.write_meta(fin)  # runner writes after reconcile's read
        if pueue_kind_done:
            self.set_status(stale["tid"], {"Done": "Success"})
        else:
            s = self.pstate(); s["tasks"] = {}; self.save_pstate(s)
        ctl.reconcile(metas=[stale])
        return ctl.read_meta(o["id"]), fin

    def test_vanished_task_does_not_clobber_final(self):
        got, fin = self.stale_case(False, "done")
        self.assertEqual(got, fin)

    def test_done_task_does_not_mark_lost_over_final(self):
        got, fin = self.stale_case(True, "done")
        self.assertEqual(got, fin)

    def test_unchanged_record_still_reconciled(self):
        _, o, _ = self.submit("a")
        s = self.pstate(); s["tasks"] = {}; self.save_pstate(s)
        ctl.reconcile()
        self.assertEqual(ctl.read_meta(o["id"])["state"], "lost")


class Clock(unittest.TestCase):
    def test_window(self):
        from datetime import datetime as D
        for h, want in ((22, False), (23, True), (3, True), (6, True), (7, False), (12, False)):
            self.assertEqual(ctl.window_open(D(2026, 11, 18, h, 30)), want, h)

    def test_next_window(self):
        from datetime import datetime as D
        self.assertEqual(ctl.next_window_start(D(2026, 11, 18, 12, 5)), D(2026, 11, 18, 23, 0))
        self.assertEqual(ctl.next_window_start(D(2026, 11, 18, 2, 5)), D(2026, 11, 18, 2, 5))


class Auth(Base):
    def test_bad_token(self):
        self.assertEqual(self.call(["status"], b"nope\n")[0], 77)

    def test_no_server_token(self):
        os.remove(os.path.join(self.home, "token"))
        self.assertEqual(self.call(["status"])[0], 97)

    def test_admin_verbs_need_admin_token(self):
        self.assertEqual(self.call(["pause"])[0], 77)
        self.assertEqual(self.call(["pause"], b"tok wrong\n")[0], 77)
        self.assertEqual(self.call(["pause"], b"tok adm\n")[0], 0)

    def test_version_needs_no_token(self):
        rc, o, _ = self.call(["version"], b"")
        self.assertEqual((rc, o["proto"]), (0, ctl.PROTO))


class Init(Base):
    def test_init_creates_tokens_once(self):
        shutil.rmtree(self.home)
        rc, o, _ = self.call(["init"], b"")
        self.assertEqual((rc, o["initialized"]), (0, True))
        self.assertNotEqual(o["token"], o["admin"])
        self.assertEqual(os.stat(os.path.join(self.home, "token")).st_mode & 0o777, 0o600)
        with open(os.path.join(self.home, "pueue.yml")) as f:
            self.assertIn("unix_socket_path", f.read())
        self.assertFalse(self.call(["init"], b"")[1]["initialized"])
        rc, o2, _ = self.call(["init", "--rotate"], b"")
        self.assertNotEqual(o2["token"], o["token"])
        self.assertEqual(self.call(["status"], f"{o2['token']}\n".encode())[0], 0)
        self.assertEqual(self.call(["status"], f"{o['token']}\n".encode())[0], 77)


class InitAtomic(Base):
    def test_failed_write_keeps_old_tokens(self):
        before = {n: open(os.path.join(self.home, n)).read() for n in ("token", "admin.token")}
        real = os.replace
        calls = []

        def boom(a, b):
            calls.append(b)
            if os.path.basename(b) == "admin.token":
                raise OSError("disk full")
            real(a, b)
        with mock.patch.object(ctl.os, "replace", boom), self.assertRaises(OSError):
            self.call(["init", "--rotate"], b"")
        self.assertEqual(open(os.path.join(self.home, "admin.token")).read(), before["admin.token"])
        self.assertEqual([n for n in os.listdir(self.home) if n.endswith(".tmp")], [])

    def test_torn_config_not_left(self):
        os.remove(os.path.join(self.home, "token"))
        real = ctl.atomic_text

        def boom(path, text, mode=0o644):
            if path.endswith("pueue.yml"):
                raise OSError("disk full")
            return real(path, text, mode)
        with mock.patch.object(ctl, "atomic_text", boom), self.assertRaises(OSError):
            self.call(["init"], b"")
        self.assertFalse(os.path.exists(os.path.join(self.home, "pueue.yml")))

    def test_missing_pueued_is_exit_97(self):
        with mock.patch.dict(os.environ, {"TTE_JOBS_PUEUED": "/nonexistent/pueued"}), \
                mock.patch.object(ctl, "pq_state", lambda: None), mock.patch.object(ctl.subprocess, "run", REAL_RUN):
            with self.assertRaises(ctl.Exit) as c:
                ctl.ensure()
        self.assertEqual(c.exception.code if hasattr(c.exception, "code") else c.exception.args[0], 97)


class Submit(Base):
    def test_queues_and_reports_place(self):
        rc, o, _ = self.submit("a")
        self.assertEqual((rc, o["place"], o["ahead"]), (0, 1, 0))
        rc, o2, _ = self.submit("b")
        self.assertEqual(o2["place"], 2)
        t = self.pstate()["tasks"][str(o["tid"])]
        self.assertEqual((t["group"], t["label"]), ("gpu", "a"))
        self.assertIn("run-gpu " + o["id"], t["command"])
        self.assertNotIn("delay", t)

    def test_groups_created(self):
        self.submit()
        self.assertTrue({"gpu", "cpu-short", "cpu-full"} <= set(self.pstate()["groups"]))

    def test_disk_low_refused(self):
        os.environ["TTE_JOBS_FAKE_FREE_GB"] = "9.9"
        rc, _, err = self.submit()
        self.assertEqual(rc, 97)
        self.assertIn("disk low", err)
        self.assertEqual(os.listdir(ctl.jobs_dir()), [])

    def test_bulk_outside_window_delayed_to_2300(self):
        rc, o, _ = self.submit(queue={"jobs": [{"bulk": True}]})
        self.assertEqual(o["start"], "2026-11-18 23:00:00")
        self.assertEqual(self.pstate()["tasks"][str(o["tid"])]["delay"], "2026-11-18 23:00:00")

    def test_bulk_inside_window_not_delayed(self):
        os.environ["TTE_JOBS_NOW"] = "2026-11-18T01:00:00"
        rc, o, _ = self.submit(queue={"jobs": [{"bulk": True}]})
        self.assertEqual(o["start"], "now")

    def test_now_needs_admin(self):
        self.assertEqual(self.submit(now=True)[0], 77)
        rc, o, _ = self.submit(queue={"jobs": [{"bulk": True}]}, now=True, tok=b"tok adm\n")
        self.assertEqual((rc, o["start"]), (0, "now"))

    def test_invalid_queue_exit_6_and_cleanup(self):
        os.environ["FAKE_DRY_RC"] = "6"
        self.addCleanup(os.environ.pop, "FAKE_DRY_RC", None)
        self.assertEqual(self.submit()[0], 6)
        self.assertEqual(os.listdir(ctl.jobs_dir()), [])

    def test_missing_queue_json(self):
        rc, _, _ = self.call(["submit", "--owner", "a"], b"tok\n" + tar_bytes({"x": b"1"}))
        self.assertEqual(rc, 6)

    def test_path_traversal_refused(self):
        rc, _, err = self.call(["submit", "--owner", "a"], b"tok\n" + tar_bytes({"../evil": b"1"}))
        self.assertEqual(rc, 2)
        self.assertFalse(os.path.exists(os.path.join(self.home, "evil")))

    def test_bad_owner(self):
        self.assertEqual(self.submit("a b;rm")[0], 2)


class Remove(Base):
    def mk(self, jid, **kw):
        os.makedirs(os.path.join(self.home, "jobs", jid, "sub"), exist_ok=True)
        wr(os.path.join(self.home, "jobs", jid, "sub", "f"), "x")
        ctl.write_meta({"id": jid, "owner": "a", "state": "done", "created": 1, **kw})
        return os.path.join(self.home, "jobs", jid)

    def test_yes_without_referenced_is_refused_and_deletes_nothing(self):
        d = self.mk("j1")
        rc, _, err = self.call(["remove", "--owner", "a", "--yes", "j1"])
        self.assertEqual(rc, 2)
        self.assertIn("--yes needs --referenced", err)  # the old ctl also exits 2 (argparse); only the new verb says this
        self.assertTrue(os.path.isdir(d))

    def test_referenced_id_is_refused_78(self):
        d = self.mk("j1")
        self.assertEqual(self.call(["remove", "--owner", "a", "--yes", "--referenced=j1", "j1"])[0], 78)
        self.assertEqual(self.call(["remove", "--owner", "a", "--referenced=j1", "j1"])[0], 78)
        self.assertTrue(os.path.isdir(d))

    def test_dry_run_keeps_and_yes_removes(self):
        d = self.mk("j1")
        rc, o, _ = self.call(["remove", "--owner", "a", "j1"])
        self.assertEqual((rc, o["removed"]), (0, False))
        self.assertTrue(os.path.isdir(d))
        rc, o, _ = self.call(["remove", "--owner", "a", "--yes", "--referenced=", "j1"])
        self.assertEqual((rc, o["removed"]), (0, True))
        self.assertFalse(os.path.exists(d))

    def test_follower_joining_before_the_lock_is_refused(self):
        d = self.mk("j1")
        real = ctl.queue_lock

        class Racing:  # a submit-raw dedupe wins the lock first and adds a follower
            def __enter__(self_):
                m = ctl.read_meta("j1")
                m["followers"] = {"b": 1}
                ctl.write_meta(m)
                return real().__enter__()

            def __exit__(self_, *a):
                return False

        with mock.patch.object(ctl, "queue_lock", Racing):
            rc, _, err = self.call(["remove", "--owner", "a", "--yes", "--referenced=", "j1"])
        self.assertEqual(rc, 2)
        self.assertIn("shared with other owners", err)
        self.assertTrue(os.path.isdir(d))

    def _racer(self, follower):
        """Real two-process race: this process holds queue.lock (flock) while a second process runs `remove --yes`. The child prints
        CHECKED after its pre-lock checks passed, so it is about to block on the lock; then the follower (or nothing) is added and the
        lock released. Every wait is a bounded select/communicate, no sleeps."""
        import fcntl, select
        d = self.mk("j1")
        code = ("import sys, ctl\nreal = ctl.remove_checks\n"
                "def rc(a):\n    m = real(a)\n    print('CHECKED', flush=True)\n    return m\n"
                "ctl.remove_checks = rc\n"
                "sys.exit(ctl.main(['remove', '--owner', 'a', '--yes', '--referenced=', 'j1'], sys.stdin.buffer))\n")
        fd = os.open(os.path.join(self.home, "queue.lock"), os.O_CREAT | os.O_RDWR, 0o600)
        fcntl.flock(fd, fcntl.LOCK_EX)
        tok = os.path.join(self.home, "stdin.tok")  # a file as stdin: no pipe to close, so communicate() cannot hit a closed file
        wr(tok, "tok\n")
        with open(tok, "rb") as stdin_f:
            proc = subprocess.Popen([sys.executable, "-c", code], cwd=HERE, env=dict(os.environ), stdin=stdin_f,
                                    stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        try:
            self.assertTrue(select.select([proc.stdout], [], [], 30)[0], "child never finished its first check")
            self.assertEqual(proc.stdout.readline().strip(), "CHECKED")
            self.assertIsNone(proc.poll())  # blocked on the lock, not finished
            self.assertTrue(os.path.isdir(d))
            if follower:
                m = ctl.read_meta("j1")
                m["followers"] = {"b": 1}
                ctl.write_meta(m)
        finally:
            fcntl.flock(fd, fcntl.LOCK_UN)
            os.close(fd)
        try:
            out, err = proc.communicate(timeout=30)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.communicate()
            self.fail("child did not finish after the lock was released")
        return d, proc.returncode, out, err

    def test_two_process_follower_present_at_lock_time_is_refused(self):
        d, rc, out, err = self._racer(follower=True)
        self.assertEqual(rc, 2, err)
        self.assertIn("shared with other owners", err)
        self.assertNotIn('"removed": true', out)
        self.assertTrue(os.path.isfile(os.path.join(d, "meta.json")))
        self.assertTrue(os.path.isfile(os.path.join(d, "sub", "f")))  # never half-deleted

    def test_two_process_without_follower_removes_after_lock_release(self):
        d, rc, out, err = self._racer(follower=False)
        self.assertEqual(rc, 0, err)
        self.assertIn('"removed": true', out)
        self.assertFalse(os.path.exists(d))

    def test_failed_delete_is_not_reported_removed(self):
        d = self.mk("j1")
        with mock.patch.object(ctl.shutil, "rmtree", side_effect=PermissionError(13, "Permission denied")):
            rc, o, err = self.call(["remove", "--owner", "a", "--yes", "--referenced=", "j1"])
        self.assertEqual(rc, 1)
        self.assertNotIn("removed", o)
        self.assertTrue(os.path.isdir(d))

    def test_dir_still_present_after_rmtree_is_an_error(self):
        d = self.mk("j1")
        with mock.patch.object(ctl.shutil, "rmtree", lambda p: None):
            rc, o, _ = self.call(["remove", "--owner", "a", "--yes", "--referenced=", "j1"])
        self.assertEqual(rc, 1)
        self.assertNotIn("removed", o)


class OwnershipAndList(Base):
    def test_cancel_not_yours_77(self):
        _, o, _ = self.submit("a")
        self.assertEqual(self.call(["cancel", "--owner", "b", o["id"]])[0], 77)
        self.assertIn(str(o["tid"]), self.pstate()["tasks"])

    def test_force_needs_admin(self):
        _, o, _ = self.submit("a")
        self.assertEqual(self.call(["cancel", "--owner", "b", "--force", o["id"]])[0], 77)
        self.assertEqual(self.call(["cancel", "--owner", "b", "--force", o["id"]], b"tok adm\n")[0], 0)
        self.assertEqual(self.pstate()["tasks"], {})

    def test_admin_cancel_other_owner_logs_one_line(self):
        _, o, _ = self.submit("a")
        self.assertEqual(self.call(["cancel", "--owner", "b", o["id"]], b"tok adm\n")[0], 77)  # no --force: still not yours
        self.assertEqual(self.call(["cancel", "--owner", "b", "--force", o["id"]])[0], 77)  # no admin token
        self.assertFalse(os.path.exists(os.path.join(ctl.home(), "admin-cancel.log")))
        rc, r, _ = self.call(["cancel", "--owner", "b", "--force", o["id"]], b"tok adm\n")
        self.assertEqual((rc, r["state"]), (0, "cancelled"))
        lines = rd(os.path.join(ctl.home(), "admin-cancel.log")).splitlines()
        self.assertEqual(len(lines), 1)
        self.assertIn(f"by=b id={o['id']} owner=a", lines[0])

    def test_cancel_queued_removes(self):
        _, o, _ = self.submit("a")
        rc, r, _ = self.call(["cancel", "--owner", "a", o["id"]])
        self.assertEqual((rc, r["state"]), (0, "cancelled"))
        self.assertEqual(self.pstate()["tasks"], {})

    def test_cancel_running_sigterm_then_kill(self):
        _, o, _ = self.submit("a")
        self.set_status(o["tid"], "Running")
        self.assertEqual(self.call(["cancel", "--owner", "a", o["id"]])[0], 0)
        log = self.pstate()["log"]
        self.assertIn(["kill", "--signal", "sigterm", str(o["tid"])], log)
        self.assertIn(["kill", str(o["tid"])], log)  # grace 0: escalated

    def test_list_only_own_unless_all(self):
        self.submit("a"); self.submit("b")
        rows = self.call(["list", "--owner", "a"])[1]["jobs"]
        self.assertEqual([r["owner"] for r in rows], ["a"])
        rows = self.call(["list", "--all"])[1]["jobs"]
        self.assertEqual(sorted(r["owner"] for r in rows), ["a", "b"])
        self.assertEqual(sorted(r["place"] for r in rows), [1, 2])

    def test_vanished_task_marked_lost(self):
        _, o, _ = self.submit("a")
        s = self.pstate(); s["tasks"] = {}; self.save_pstate(s)
        rows = self.call(["list", "--owner", "a"])[1]["jobs"]
        self.assertEqual(rows[0]["state"], "lost")

    def test_log_reconciles_vanished_task(self):
        _, o, _ = self.submit("a")
        s = self.pstate(); s["tasks"] = {}; self.save_pstate(s)
        rc, out, _ = self.call(["log", o["id"]])
        self.assertEqual(out["state"], "lost")

    def test_reorder_admin(self):
        _, a, _ = self.submit("a"); _, b, _ = self.submit("b")
        self.assertEqual(self.call(["reorder", "--before", a["id"], b["id"]])[0], 77)
        self.assertEqual(self.call(["reorder", "--before", a["id"], b["id"]], b"tok adm\n")[0], 0)
        rows = {r["id"]: r["place"] for r in self.call(["list", "--all"])[1]["jobs"]}
        self.assertEqual((rows[b["id"]], rows[a["id"]]), (1, 2))


class Status(Base):
    def test_load_view(self):
        self.submit("a")
        rc, o, _ = self.call(["status"])
        self.assertEqual(rc, 0)
        self.assertEqual(o["gpu"]["temp"], 50.0)
        self.assertEqual(o["load"], [0.5, 0.4, 0.3])
        self.assertEqual(o["mem"]["avail_kb"], 16 * 1024 * 1024)
        self.assertEqual(o["disk_free_gb"], 100.0)
        self.assertFalse(o["window_open"])
        self.assertEqual(len(o["lanes"]["gpu"]["queued"]), 1)
        self.assertEqual(o["lanes"]["cpu-short"], {"running": [], "queued": []})

    def paused_group(self, g, info, pause=None):
        self.submit("a")
        s = self.pstate()
        s["groups"][g] = info
        self.save_pstate(s)
        ctl.save_pause(pause or {})
        return self.call(["status"])[1]["lanes"]

    def test_pause_without_a_recorded_reason_is_flagged_and_left_alone(self):
        lanes = self.paused_group("gpu", {"status": "Paused"}, {"ram": False})
        self.assertIs(lanes["gpu"].get("paused_unrecorded"), True)
        self.assertNotIn("paused_unrecorded", lanes["cpu-full"])
        self.assertFalse(any(a[:1] == ["start"] for a in self.pstate()["log"]))  # status is read-only

    def test_cpu_pause_without_a_recorded_reason_is_flagged(self):
        lanes = self.paused_group("cpu-full", {"paused": True}, {"admin": True})  # admin holds only the gpu lane
        self.assertIs(lanes["cpu-full"].get("paused_unrecorded"), True)

    def test_recorded_gpu_holds_are_not_flagged(self):
        for reason in ("thermal", "ram", "admin"):
            with self.subTest(reason):
                lanes = self.paused_group("gpu", {"status": "Paused"}, {reason: True})
                self.assertNotIn("paused_unrecorded", lanes["gpu"])

    def test_recorded_cpu_holds_are_not_flagged(self):
        for reason in ("thermal", "ram", "hot", "cpu_ram"):
            with self.subTest(reason):
                lanes = self.paused_group("cpu-short", {"status": "Paused"}, {reason: True})
                self.assertNotIn("paused_unrecorded", lanes["cpu-short"])


class Watchdog(Base):
    def setUp(self):
        super().setUp()
        self.submit("a")
        self.set_status(0, "Running")

    def log(self):
        return self.pstate()["log"]

    def test_thermal_kills_pauses_then_resumes_below_75(self):
        os.environ["TTE_JOBS_FAKE_TEMP"] = "84"
        self.addCleanup(os.environ.pop, "TTE_JOBS_FAKE_TEMP", None)
        p = ctl.watchdog_tick(1000)
        self.assertTrue(p["thermal"])
        self.assertIn(["kill", "--group", "gpu"], self.log())
        # killed job is requeued with a delay (retry-wait -> queued by reconcile)
        self.assertEqual(ctl.read_meta(os.listdir(ctl.jobs_dir())[0])["state"], "queued")
        self.assertTrue(any(a[0] == "enqueue" and "--delay" in a for a in self.log()))
        os.environ["TTE_JOBS_FAKE_TEMP"] = "78"  # hysteresis: still blocked
        self.assertTrue(ctl.watchdog_tick(1015)["thermal"])
        self.assertNotIn(["start", "--group", "gpu"], self.log())
        os.environ["TTE_JOBS_FAKE_TEMP"] = "70"
        p = ctl.watchdog_tick(1030)
        self.assertFalse(p["thermal"])
        self.assertIn(["start", "--group", "gpu"], self.log())
        self.assertFalse(any(a[:1] == ["start"] and a[1].isdigit() for a in self.log() if len(a) > 1))

    def test_82_degrees_no_action(self):
        os.environ["TTE_JOBS_FAKE_TEMP"] = "82"
        self.addCleanup(os.environ.pop, "TTE_JOBS_FAKE_TEMP", None)
        self.assertFalse(ctl.watchdog_tick(1000).get("thermal"))
        self.assertNotIn(["kill", "--group", "gpu"], self.log())

    def test_ram_needs_30s_then_pauses_with_wait(self):
        self.setproc(3 * 1024 * 1024)
        ctl.watchdog_tick(1000)
        ctl.watchdog_tick(1020)
        self.assertNotIn(["pause", "--group", "gpu", "--wait"], self.log())
        ctl.watchdog_tick(1031)
        self.assertIn(["pause", "--group", "gpu", "--wait"], self.log())
        self.setproc(5 * 1024 * 1024)  # between 4 and 6 GB: stay paused
        self.assertTrue(ctl.watchdog_tick(1100)["ram"])
        self.setproc(7 * 1024 * 1024)
        self.assertFalse(ctl.watchdog_tick(1115)["ram"])
        self.assertIn(["start", "--group", "gpu"], self.log())

    def test_ram_blip_does_not_pause(self):
        self.setproc(3 * 1024 * 1024)
        ctl.watchdog_tick(1000)
        self.setproc(7 * 1024 * 1024)
        ctl.watchdog_tick(1010)
        self.setproc(3 * 1024 * 1024)
        ctl.watchdog_tick(1035)
        self.assertNotIn(["pause", "--group", "gpu", "--wait"], self.log())

    def test_admin_pause_blocks_auto_resume(self):
        self.call(["pause"], b"tok adm\n")
        ctl.watchdog_tick(1000)
        self.assertNotIn(["start", "--group", "gpu"], self.log())
        self.call(["resume"], b"tok adm\n")
        self.assertIn(["start", "--group", "gpu"], self.log())

    def test_resume_blocked_while_thermal(self):
        os.environ["TTE_JOBS_FAKE_TEMP"] = "90"
        self.addCleanup(os.environ.pop, "TTE_JOBS_FAKE_TEMP", None)
        ctl.watchdog_tick(1000)
        self.call(["pause"], b"tok adm\n")
        self.call(["resume"], b"tok adm\n")
        self.assertNotIn(["start", "--group", "gpu"], self.log())

    def test_cpu_lanes_follow_thermal_and_ram_without_kill(self):
        os.environ["TTE_JOBS_FAKE_TEMP"] = "84"
        self.addCleanup(os.environ.pop, "TTE_JOBS_FAKE_TEMP", None)
        ctl.watchdog_tick(1000)
        for g in ("cpu-short", "cpu-full"):
            self.assertIn(["pause", "--group", g, "--wait"], self.log())
            self.assertNotIn(["kill", "--group", g], self.log())
        os.environ["TTE_JOBS_FAKE_TEMP"] = "78"  # thermal hysteresis holds
        ctl.watchdog_tick(1015)
        self.assertNotIn(["start", "--group", "cpu-short"], self.log())
        os.environ["TTE_JOBS_FAKE_TEMP"] = "70"
        ctl.watchdog_tick(1030)
        for g in ("cpu-short", "cpu-full"):
            self.assertIn(["start", "--group", g], self.log())

    def test_cpu_start_gate_above_80_only(self):
        os.environ["TTE_JOBS_FAKE_TEMP"] = "81"
        self.addCleanup(os.environ.pop, "TTE_JOBS_FAKE_TEMP", None)
        ctl.watchdog_tick(1000)
        self.assertIn(["pause", "--group", "cpu-full", "--wait"], self.log())
        self.assertNotIn(["pause", "--group", "gpu", "--wait"], self.log())
        os.environ["TTE_JOBS_FAKE_TEMP"] = "80"
        ctl.watchdog_tick(1015)
        self.assertIn(["start", "--group", "cpu-full"], self.log())

    def test_ram_pauses_cpu_lanes(self):
        self.setproc(3 * 1024 * 1024)
        ctl.watchdog_tick(1000)
        ctl.watchdog_tick(1031)
        self.assertIn(["pause", "--group", "cpu-short", "--wait"], self.log())
        self.setproc(7 * 1024 * 1024)
        ctl.watchdog_tick(1115)
        self.assertIn(["start", "--group", "cpu-short"], self.log())

    def set_group_paused(self, g, paused=True):
        s = self.pstate()
        s["groups"].setdefault(g, {})["paused"] = paused
        self.save_pstate(s)

    def test_cpu_group_paused_without_flag_is_started(self):
        for g in ("cpu-short", "cpu-full", "cpu-unit"):
            self.set_group_paused(g)
        self.assertFalse(ctl.watchdog_tick(1000).get("cpu_paused"))
        for g in ("cpu-short", "cpu-full", "cpu-unit"):
            self.assertIn(["start", "--group", g], self.log())

    def test_cpu_group_paused_real_pueue_status_field(self):
        s = self.pstate()
        s["groups"]["cpu-short"] = {"status": "Paused"}
        self.save_pstate(s)
        ctl.watchdog_tick(1000)
        self.assertIn(["start", "--group", "cpu-short"], self.log())

    def test_running_cpu_groups_are_not_started(self):
        ctl.watchdog_tick(1000)
        self.assertFalse(any(a[:1] == ["start"] and a[2] in ("cpu-short", "cpu-full", "cpu-unit") for a in self.log()))

    def test_cpu_group_paused_under_hold_is_not_started(self):
        os.environ["TTE_JOBS_FAKE_TEMP"] = "84"
        self.addCleanup(os.environ.pop, "TTE_JOBS_FAKE_TEMP", None)
        ctl.watchdog_tick(1000)
        ctl.watchdog_tick(1001)
        self.assertFalse(any(a[:1] == ["start"] and a[2] in ("cpu-short", "cpu-full", "cpu-unit") for a in self.log()))

    def test_admin_pause_leaves_cpu_lanes(self):
        self.call(["pause"], b"tok adm\n")
        ctl.watchdog_tick(1000)
        self.assertFalse(any(a[:1] == ["pause"] and a[2] in ("cpu-short", "cpu-full") for a in self.log()))

    def gpu_starts(self):
        return self.log().count(["start", "--group", "gpu"])

    def test_gpu_group_paused_without_flag_is_started(self):
        for info in ({"paused": True}, {"status": "Paused"}):
            with self.subTest(info):
                s = self.pstate()
                s["groups"]["gpu"] = dict(info)
                s["log"] = []
                self.save_pstate(s)
                ctl.save_pause({"ram": False})
                ctl.watchdog_tick(1000)
                self.assertEqual(self.gpu_starts(), 1)
                self.assertFalse(any(a[:1] == ["start"] and a[1].isdigit() for a in self.log()))

    def test_gpu_group_paused_under_a_recorded_hold_is_not_started(self):
        for reason, temp, avail_gb in (("admin", "50", 16), ("thermal", "78", 16), ("ram", "50", 5)):
            with self.subTest(reason):
                self.set_group_paused("gpu")
                self.setproc(avail_gb * 1024 * 1024)
                ctl.save_pause({reason: True})
                with mock.patch.dict(os.environ, {"TTE_JOBS_FAKE_TEMP": temp}):
                    ctl.watchdog_tick(1000)
                self.assertEqual(self.gpu_starts(), 0)
                self.assertTrue(ctl.pause_state()[reason])

    def test_gpu_group_is_not_started_while_hot_or_under_the_ram_floor(self):
        for name, temp, avail_gb in (("ram", "50", 3), ("hot", "81", 16)):  # neither is a recorded gpu hold (yet)
            with self.subTest(name):
                self.set_group_paused("gpu")
                self.setproc(avail_gb * 1024 * 1024)
                with mock.patch.dict(os.environ, {"TTE_JOBS_FAKE_TEMP": temp}):
                    ctl.watchdog_tick(1000)
                self.assertEqual(self.gpu_starts(), 0)

    def test_failed_gpu_start_is_retried_on_the_next_tick(self):
        for flags in ({"paused_by_us": True}, {}):
            with self.subTest(flags):
                self.set_group_paused("gpu")
                ctl.save_pause(flags)
                real, calls = ctl.pq, []

                def pq(*a, check=True):
                    if a == ("start", "--group", "gpu"):
                        calls.append(a)
                        if len(calls) == 1:
                            return subprocess.CompletedProcess(a, 1, "", "daemon busy")
                    return real(*a, check=check)
                with mock.patch.object(ctl, "pq", pq):
                    self.assertTrue(ctl.watchdog_tick(1000)["paused_by_us"])
                    self.assertFalse(ctl.watchdog_tick(1015)["paused_by_us"])
                self.assertEqual(len(calls), 2)
                self.assertFalse(self.pstate()["groups"]["gpu"]["paused"])

    def admin_mid_tick(self, verb):
        """Run the admin `verb` after the tick has taken its pause.json snapshot, before it saves."""
        real = ctl.reap_queued

        def reap(st, ts):
            self.assertEqual(self.call([verb], b"tok adm\n")[0], 0)
            return real(st, ts)
        with mock.patch.object(ctl, "reap_queued", reap):
            ctl.watchdog_tick(1000)

    def test_admin_pause_made_mid_tick_is_neither_undone_nor_lost(self):
        for flags in ({"paused_by_us": True}, {}):
            with self.subTest(flags):
                self.set_group_paused("gpu")  # the tick sees a paused group and would start it
                ctl.save_pause(flags)
                before = self.gpu_starts()
                self.admin_mid_tick("pause")
                self.assertTrue(ctl.pause_state()["admin"])
                self.assertEqual(self.gpu_starts(), before)
                self.assertTrue(self.pstate()["groups"]["gpu"]["paused"])

    def test_admin_resume_made_mid_tick_is_not_overwritten(self):
        self.call(["pause"], b"tok adm\n")
        self.admin_mid_tick("resume")
        self.assertFalse(ctl.pause_state()["admin"])
        self.assertFalse(self.pstate()["groups"]["gpu"]["paused"])

    def test_every_pause_json_writer_holds_the_pause_lock(self):
        def locked():
            fd = os.open(os.path.join(self.home, "pause.lock"), os.O_CREAT | os.O_RDWR, 0o600)
            try:
                fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                return False
            except OSError:
                return True
            finally:
                os.close(fd)
        real, held = ctl.save_pause, []

        def save(p):
            held.append(locked())
            real(p)
        with mock.patch.object(ctl, "save_pause", save):
            for writer in (lambda: self.call(["pause"], b"tok adm\n"), lambda: self.call(["resume"], b"tok adm\n"),
                           ctl.hold_cpu_if_low, lambda: ctl.watchdog_tick(1000)):
                n = len(held)
                writer()
                self.assertGreater(len(held), n)
        self.assertEqual(held, [True] * len(held))

    def test_heartbeat_in_status(self):
        ctl.watchdog_tick(time.time())
        self.assertLess(self.call(["status"])[1]["watchdog_age_s"], 5)


class Stop(Exception):
    pass


MAIN_TAIL = 'if __name__ == "__main__":\n    sys.exit(main())\n'


class SelfReload(Base):
    """The long-running watchdog replaces itself once gpu:setup has rewritten ctl.py."""

    def setUp(self):
        super().setUp()
        self.src = os.path.join(self.tmp, "ctl.py")
        self.code = rd(ctl.__file__)
        wr(self.src, self.code)

    def loop(self, *writes):
        """Run the watchdog loop on the copy; writes[i] replaces it during tick i (None: untouched). Returns ticks and execs."""
        events, todo = [], list(writes)
        wr(self.src, self.code)

        def tick():
            if not todo:
                raise Stop
            events.append("tick")
            text = todo.pop(0)
            if text is not None:
                wr(self.src, text)

        def execv(path, argv):
            events.append((path, argv))
            raise Stop
        with contextlib.suppress(FileNotFoundError):
            os.unlink(os.path.join(self.home, "watchdog.lock"))  # an earlier loop left its flock behind
        with mock.patch.object(ctl, "__file__", self.src), mock.patch.object(ctl, "watchdog_tick", tick), \
                mock.patch.object(ctl, "gc"), mock.patch.object(ctl.time, "sleep"), mock.patch.object(ctl.os, "execv", execv):
            with self.assertRaises(Stop):
                ctl.cmd_watchdog(argparse.Namespace(once=False))
        return events

    def execed(self):
        return (sys.executable, [sys.executable, self.src, "watchdog"])

    def test_unchanged_file_keeps_the_process(self):
        self.assertEqual(self.loop(None, None), ["tick", "tick"])

    def test_changed_file_is_execed_between_ticks(self):
        self.assertEqual(self.loop(self.code.replace("PROTO = 1", "PROTO = 1  # v2"), None), ["tick", self.execed()])

    def test_half_written_file_waits_for_the_rest(self):
        new = self.code.replace("PROTO = 1", "PROTO = 1  # v2")
        half = new.split("def build_parser")[0]  # compiles, but the main block has not arrived
        compile(half, "half", "exec")
        self.assertEqual(self.loop(half, new, None), ["tick", "tick", self.execed()])

    def test_broken_file_is_not_execed(self):
        self.assertEqual(self.loop("def (:\n" + MAIN_TAIL, None), ["tick", "tick"])

    def test_real_process_execs_the_new_file_and_takes_the_lock_again(self):
        marker, beat = os.path.join(self.tmp, "reloaded"), os.path.join(self.home, "watchdog.beat")
        p = subprocess.Popen([sys.executable, self.src, "watchdog"], env=dict(os.environ, TTE_JOBS_TICK_S="0.05"),
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.addCleanup(p.wait, 10)
        self.addCleanup(p.kill)

        def wait_for(path):
            deadline = time.time() + 10
            while not os.path.exists(path) and time.time() < deadline and p.poll() is None:
                time.sleep(0.02)
            self.assertTrue(os.path.exists(path), f"{os.path.basename(path)} never appeared (rc {p.poll()})")
        wait_for(beat)
        self.assertTrue(self.code.endswith(MAIN_TAIL))
        ctl.atomic_text(self.src, self.code.replace(
            MAIN_TAIL, MAIN_TAIL.replace("    sys.exit", f"    atomic_text({marker!r}, str(os.getpid()))\n    sys.exit")))
        wait_for(marker)
        os.unlink(beat)
        wait_for(beat)  # the new image ticks, so it got the lock the old image held
        self.assertEqual(rd(marker), str(p.pid))
        self.assertIsNone(p.poll())
        fd = os.open(os.path.join(self.home, "watchdog.lock"), os.O_RDWR)
        self.addCleanup(os.close, fd)
        with self.assertRaises(OSError):
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)


class RunGpu(Base):
    def run_with(self, rc, now="2026-11-18T12:00:00"):
        os.environ["TTE_JOBS_NOW"] = now
        os.environ["FAKE_GQ_RC"] = str(rc)
        self.addCleanup(os.environ.pop, "FAKE_GQ_RC", None)
        _, o, _ = self.submit("a")
        self.call(["list", "--all"])
        self.assertEqual(ctl.main(["run-gpu", o["id"]], io.BytesIO()), rc)
        return ctl.read_meta(o["id"])

    def test_ok(self):
        self.assertEqual(self.run_with(0)["state"], "done")

    def test_rc2_retries_at_2300(self):
        m = self.run_with(2)
        self.assertEqual(m["state"], "retry-wait")
        self.assertEqual(time.strftime("%H:%M", time.localtime(m["retry_at"])), "23:00")

    def test_rc3_retries_in_10_minutes(self):
        m = self.run_with(3)
        self.assertEqual(m["state"], "retry-wait")
        self.assertEqual(round(m["retry_at"] - time.mktime(time.strptime("2026-11-18 12:00", "%Y-%m-%d %H:%M"))), 600)

    def test_other_rc_fails(self):
        self.assertEqual(self.run_with(1)["state"], "failed")

    def test_gives_up_after_6_retries(self):
        os.environ["FAKE_GQ_RC"] = "3"
        self.addCleanup(os.environ.pop, "FAKE_GQ_RC", None)
        _, o, _ = self.submit("a")
        for _ in range(ctl.MAX_RETRIES + 1):
            ctl.main(["run-gpu", o["id"]], io.BytesIO())
        self.assertEqual(ctl.read_meta(o["id"])["state"], "failed")

    def test_reconcile_requeues_retry_when_pueue_task_done(self):
        m = self.run_with(3)
        self.set_status(m["tid"], {"Done": "Failed"})
        self.call(["list", "--all"])
        log = self.pstate()["log"]
        self.assertIn(["restart", "--in-place", "--stashed", str(m["tid"])], [[str(x) for x in a] for a in log if a[0] == "restart"])
        self.assertTrue(any(a[0] == "enqueue" and "--delay" in a for a in log))
        self.assertEqual(ctl.read_meta(m["id"])["state"], "queued")


class Retention(Base):
    def test_gc_removes_only_final_older_than_14_days(self):
        _, old, _ = self.submit("a"); _, fresh, _ = self.submit("a"); _, live, _ = self.submit("a")
        for jid, state, age in ((old["id"], "done", 15), (fresh["id"], "done", 13), (live["id"], "queued", 40)):
            m = ctl.read_meta(jid)
            m.update(state=state, created=time.time() - age * 86400)
            m.pop("finished", None)
            ctl.write_meta(m)
        self.assertEqual(ctl.gc(), [old["id"]])
        self.assertFalse(os.path.exists(ctl.jdir(old["id"])))
        self.assertTrue(os.path.exists(ctl.jdir(fresh["id"])))
        self.assertTrue(os.path.exists(ctl.jdir(live["id"])))

    def test_recent_fetch_extends_retention(self):
        _, o, _ = self.submit("a")
        m = ctl.read_meta(o["id"])
        m.update(state="done", created=time.time() - 30 * 86400, fetched=time.time())
        ctl.write_meta(m)
        self.assertEqual(ctl.gc(), [])


class RawJobs(Base):
    def setUp(self):
        super().setUp()
        self.off = os.path.join(self.tmp, "off")
        p = mock.patch.dict(os.environ, {"TTE_OFFLOAD_HOME": self.off, "TTE_JOBS_RAW_GRACE": "2"})
        p.start()
        self.addCleanup(p.stop)

    def raw(self, jid="j1", script="exit 0\n", lane="cpu-full", extra=None, owner="a", tok=b"tok\n", prio=None):
        files = {"./job.sh": script.encode(), **(extra or {})}
        more = ["--priority", prio] if prio else []
        return self.call(["submit-raw", "--owner", owner, "--lane", lane, *more, jid], tok + tar_bytes(files))

    def places(self):
        rows = self.call(["list", "--all"])[1]["jobs"]
        return {r["id"]: r["place"] for r in rows}

    def test_raw_submit_under_ram_floor_is_held_not_failed(self):
        self.setproc(3 * 1024 * 1024 - 1024)  # 3 GB - 1 MB, below the 4096 MB floor
        rc, o, _ = self.raw("low")
        self.assertEqual(rc, 0)
        self.assertIn(["pause", "--group", "cpu-full", "--wait"], self.pstate()["log"])  # paused before the add: nothing starts
        self.assertEqual(ctl.read_meta("raw-low")["state"], "queued")
        held = self.call(["status"])[1]["held"]
        self.assertEqual(held, "held: free RAM 3071 MB < floor 4096 MB")

    def test_raw_submit_above_ram_floor_is_not_held(self):
        self.setproc(8 * 1024 * 1024)
        self.assertEqual(self.raw("ok")[0], 0)
        self.assertFalse(any(a[:1] == ["pause"] for a in self.pstate()["log"]))
        self.assertIsNone(self.call(["status"])[1]["held"])

    def test_ram_floor_hold_releases_above_ok(self):
        self.setproc(1024 * 1024)
        self.raw("low")
        self.setproc(8 * 1024 * 1024)
        ctl.watchdog_tick(2000)
        self.assertIn(["start", "--group", "cpu-full"], self.pstate()["log"])
        self.assertIsNone(self.call(["status"])[1]["held"])

    def test_ram_reason_text_pure(self):
        self.assertEqual(ctl.ram_hold_reason(70 * 1024), "held: free RAM 70 MB < floor 4096 MB")
        self.assertIsNone(ctl.ram_hold_reason(5 * 1024 * 1024))
        self.assertIsNone(ctl.ram_hold_reason(None))

    def test_reservation_holds_unit_job_next_to_fresh_full_job(self):
        gb = 1024 * 1024
        full = [("cpu-full", 1000)]
        res = ctl.reserved_kb(full, 1010)  # full job started 10 s ago: 8 GB reserved
        self.assertEqual(res, 8 * gb)
        unit = ctl.LANE_RESERVE_MB["cpu-unit"] * 1024
        self.assertEqual(unit, 3 * gb)
        held = ctl.ram_hold_reason(12 * gb, res, unit, ["cpu-full"])  # 12 - 8 - 3 = 1 GB < 4 GB floor
        self.assertIn("reserved 8.0 GB for running full job", held)
        self.assertIsNone(ctl.ram_hold_reason(20 * gb, res, unit, ["cpu-full"]))  # 20 - 11 = 9 GB
        self.assertEqual(ctl.reserved_kb(full, 1000 + ctl.RESERVE_SECS), 0)  # aged: already allocated, no reservation

    def test_reservation_watchdog_hold_shows_in_status_and_hysteresis(self):
        gb = 1024 * 1024
        self.setproc(20 * gb)
        full = self.raw("f", lane="cpu-full")[1]
        self.set_status(full["tid"], "Running")
        self.raw("u", lane="cpu-unit")
        self.setproc(12 * gb)
        ctl.watchdog_tick(5000)
        self.assertIn("reserved 8.0 GB for running full job", self.call(["status"])[1]["held"])
        self.setproc(20 * gb)  # 20 - 8 - 3 = 9 GB > OK
        ctl.watchdog_tick(5001)
        self.assertIsNone(self.call(["status"])[1]["held"])

    def test_jump_count_pure(self):
        q = [{"priority": "normal", "created": 100}, {"priority": "high", "created": 100}, {"priority": "normal", "created": 1000}]
        self.assertEqual(ctl.jump_count([], 1000), 0)
        self.assertEqual(ctl.jump_count(q, 1000, 1800), 1)  # behind the high job, ahead of the young normal one
        self.assertEqual(ctl.jump_count(q[:1] + q[2:], 1000, 1800), 2)
        self.assertEqual(ctl.jump_count(q[:1] + q[2:], 3000, 1800), 0)  # both aged out: never starved
        self.assertEqual(ctl.jump_count(q, 3000, 1800, top=True), 3)  # top (pc-gate) jumps aged and high jobs too
        self.assertEqual(ctl.jump_count(q[:1] + [{"priority": "top"}] + q[2:], 3000, 1800, top=True), 1)  # but not another top
        self.assertEqual(ctl.jump_count([{"priority": "top"}, {"priority": "normal", "created": 3000}], 3000, 1800), 1)  # high stays behind top

    def test_failed_switch_keeps_place_reached_and_unique_tids(self):
        for j in ("n1", "n2", "n3"):
            self.raw(j)
        with mock.patch.dict(os.environ, {"FAKE_SWITCH_FAIL_AT": "2"}):
            rc, o, _ = self.raw("h1", prio="high")
        self.assertEqual(rc, 0)  # the job is queued, the client must not see a failure
        self.assertEqual((o["place"], o["ahead"]), (3, 2))
        self.assertEqual(self.places()["raw-h1"], 3)
        tids = [ctl.read_meta("raw-" + j)["tid"] for j in ("n1", "n2", "n3", "h1")]
        self.assertEqual(len(set(tids)), 4)
        self.assertEqual(sorted(tids), sorted(int(t) for t in self.pstate()["tasks"]))

    def test_jumps_hold_the_queue_lock_and_do_not_overlap(self):
        import fcntl
        for j in ("n1", "n2", "n3"):
            self.raw(j)
        seen = []
        real = ctl.pq

        def spy(*a, **kw):
            if a and a[0] == "switch":  # a second submit or reorder must not get in between switches
                fd = os.open(os.path.join(ctl.home(), "queue.lock"), os.O_RDWR)
                try:
                    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                    seen.append("free")
                except OSError:
                    seen.append("held")
                finally:
                    os.close(fd)
            return real(*a, **kw)

        with mock.patch.object(ctl, "pq", spy):
            self.assertEqual(self.raw("h1", prio="high")[0], 0)
            self.assertEqual(self.raw("h2", prio="high")[0], 0)
        self.assertEqual(set(seen), {"held"})
        self.assertGreaterEqual(len(seen), 4)
        pl = self.places()
        self.assertEqual((pl["raw-h1"], pl["raw-h2"], pl["raw-n1"]), (1, 2, 3))
        tids = [ctl.read_meta("raw-" + j)["tid"] for j in ("n1", "n2", "n3", "h1", "h2")]
        self.assertEqual(sorted(tids), sorted(int(t) for t in self.pstate()["tasks"]))

    def test_task_without_record_is_not_jumped(self):
        self.raw("n1")
        ctl.pq("add", "--group", "cpu-full", "--label", "x", "--", "true")  # hand-added task, no meta
        self.raw("n2")
        rc, o, _ = self.raw("h1", prio="high")
        self.assertEqual(rc, 0)
        self.assertEqual(self.places()["raw-h1"], 3)  # behind the record-less task, ahead of n2
        self.assertEqual(self.places()["raw-n2"], 4)

    def test_high_priority_jumps_young_normal_jobs_only(self):
        for j in ("n1", "n2"):
            self.assertEqual(self.raw(j)[0], 0)
        rc, o, _ = self.raw("h1", prio="high")
        self.assertEqual(rc, 0)
        self.assertEqual(self.places()["raw-h1"], 1)
        self.assertEqual(self.places()["raw-n1"], 2)
        self.assertEqual(self.meta("h1")["priority"], "high")
        self.assertEqual(self.raw("h2", prio="high")[0], 0)
        self.assertEqual((self.places()["raw-h1"], self.places()["raw-h2"]), (1, 2))
        self.assertEqual(self.call(["version"])[1]["caps"].count("raw-priority"), 1)

    def meta(self, jid="j1"):
        return ctl.read_meta("raw-" + jid)

    def run_raw(self, jid="j1"):
        return self.call(["run-raw", jid], b"")[0]

    def test_submit_extracts_and_queues(self):
        rc, o, _ = self.raw(extra={"./src.bundle": b"x"})
        self.assertEqual(rc, 0)
        self.assertEqual(o["id"], "raw-j1")
        self.assertTrue(os.path.isfile(os.path.join(self.off, "jobs", "j1", "src.bundle")))
        t = self.pstate()["tasks"][str(o["tid"])]
        self.assertEqual(t["group"], "cpu-full")
        self.assertIn("run-raw j1", json.dumps(t))
        self.assertEqual(t.get("label"), "a")
        self.assertNotIn("tok", json.dumps(t).replace("token", ""))
        m = self.meta()
        self.assertEqual((m["kind"], m["state"], m["job"]), ("raw", "queued", "j1"))
        self.assertEqual(o["ahead"], 0)

    def test_refusals(self):
        self.assertEqual(self.raw(lane="gpu")[0], 2)
        self.assertEqual(self.raw(jid="a/b")[0], 2)
        self.assertEqual(self.raw(extra={"../evil": b"x"})[0], 2)
        with mock.patch.object(ctl, "RAW_CAP", 10):
            self.assertEqual(self.raw(jid="big", extra={"f": b"x" * 100})[0], 2)
        self.assertFalse(os.path.exists(os.path.join(self.off, "jobs", "big")))
        self.assertEqual(self.raw()[0], 0)
        self.assertEqual(self.raw()[0], 2)  # exists
        rc, _, _ = self.call(["submit-raw", "--owner", "a", "--lane", "cpu-full", "nj"], b"tok\n" + tar_bytes({"x": b"1"}))
        self.assertEqual(rc, 2)
        self.assertFalse(os.path.exists(os.path.join(self.off, "jobs", "nj")))
        with mock.patch.dict(os.environ, {"TTE_JOBS_FAKE_FREE_GB": "5"}):
            self.assertEqual(self.raw(jid="low")[0], 97)

    @needs_waitid
    def test_run_failed_rc_and_log(self):
        self.raw(script="echo hi; exit 95\n")
        self.assertEqual(self.run_raw(), 95)
        m = self.meta()
        self.assertEqual((m["state"], m["rc"]), ("failed", 95))
        with open(os.path.join(self.off, "jobs", "j1", "out", "output.log")) as f:
            self.assertIn("hi", f.read())

    @needs_waitid
    def test_run_done_and_log_verb(self):
        self.raw(script="echo hello; exit 0\n")
        self.assertEqual(self.run_raw(), 0)
        self.assertEqual(self.meta()["state"], "done")
        _, o, _ = self.call(["log", "raw-j1", "--offset", "2"])
        self.assertEqual((o["text"], o["state"], o["rc"]), ("llo\n", "done", 0))
        self.assertIn("wait_sec", o)

    def test_cancelled_before_start(self):
        self.raw()
        m = self.meta()
        m["state"] = "cancelling"
        ctl.write_meta(m)
        self.assertEqual(self.run_raw(), 143)
        self.assertEqual(self.meta()["state"], "cancelled")

    @needs_waitid
    def test_sigterm_without_cancel_records_a_named_reason(self):
        self.raw(script='kill -TERM $PPID\nsleep 5\n')
        self.run_raw()
        m = self.meta()
        self.assertIn("killed: SIGTERM to run-raw", m["reason"])
        self.assertIn("no cancel requested", m["reason"])

    @needs_waitid
    def test_sigterm_inside_main_write_meta_does_not_self_deadlock(self):
        # Deterministic form of the PC-gate hang: SIGTERM lands while the main path holds the meta flock. The handler
        # must wait until the lock is released (old code: it blocked on its own lock forever).
        self.raw(script='sleep 5\n')
        real = ctl.atomic_json
        fired = []

        def fire(path, obj):
            if "sid" in obj and not fired:
                fired.append(1)
                os.kill(os.getpid(), signal.SIGTERM)
                time.sleep(0.2)  # give an unmasked handler its chance to run inside the lock
            return real(path, obj)

        def timeout(*_):
            raise AssertionError("SIGTERM handler deadlocked on the meta flock")

        old = signal.signal(signal.SIGALRM, timeout)
        signal.alarm(20)
        try:
            with mock.patch.object(ctl, "atomic_json", fire):
                self.run_raw()
        finally:
            signal.alarm(0)
            signal.signal(signal.SIGALRM, old)
        self.assertTrue(fired)
        self.assertIn("killed: SIGTERM to run-raw", self.meta()["reason"])

    @needs_waitid
    def test_sigterm_right_after_spawn_still_records_the_reason(self):
        # The job signals run-raw immediately, inside the spawn-to-bookkeeping window (forced wide by the hook):
        # the handler must already be installed and its reason must survive the later sid write.
        self.raw(script='kill -TERM $PPID\nsleep 5\n')
        with mock.patch.dict(os.environ, {"TTE_JOBS_RAW_SPAWN_DELAY": "0.5"}):
            self.run_raw()
        m = self.meta()
        self.assertIn("killed: SIGTERM to run-raw", m["reason"])
        self.assertIn("sid", m)

    @needs_waitid
    def test_cancelling_while_running_ends_cancelled(self):
        self.raw(script='python3 - <<EOF\nimport json,os\np=os.path.join(os.environ["TTE_JOBS_HOME"],"jobs","raw-j1","meta.json")\nm=json.load(open(p));m["state"]="cancelling";json.dump(m,open(p,"w"))\nEOF\nexit 3\n')
        self.run_raw()
        self.assertEqual(self.meta()["state"], "cancelled")

    @needs_waitid
    def test_sigterm_kills_whole_session(self):
        pidf = os.path.join(self.tmp, "gc.pid")
        script = ("python3 -c 'import os,time; os.setpgid(0,0); open(os.environ[\"GCPID\"],\"w\").write(str(os.getpid())); time.sleep(60)' &\n"
                  "wait\n")
        self.raw(script=script)
        env = dict(os.environ, GCPID=pidf)
        p = __import__("subprocess").Popen([sys.executable, os.path.join(HERE, "ctl.py"), "run-raw", "j1"], env=env)
        try:
            for _ in range(100):
                if os.path.exists(pidf) and rd(pidf):
                    break
                time.sleep(0.1)
            gpid = int(rd(pidf))
            p.terminate()
            p.wait(timeout=10)
            for _ in range(50):
                try:
                    os.kill(gpid, 0)
                except OSError:
                    break
                time.sleep(0.1)
            else:
                os.kill(gpid, 9)
                self.fail("grandchild survived SIGTERM to run-raw")
        finally:
            if p.poll() is None:
                p.kill()

    @needs_waitid
    def test_fetch_tar(self):
        self.raw(script="mkdir -p out; echo '{}' > out/results.json; echo '{}' > status.json\n")
        self.run_raw()
        out = io.BytesIO()
        w = io.TextIOWrapper(out)
        with mock.patch.object(sys, "stdout", w):
            rc = ctl.main(["fetch", "raw-j1"], io.BytesIO(b"tok\n"))
        w.flush()
        w.detach()
        self.assertEqual(rc, 0)
        out.seek(0)
        with tarfile.open(fileobj=out) as tf:
            names = {os.path.normpath(n) for n in tf.getnames()}
        self.assertTrue({"results.json", "status.json"} <= names, names)
        self.assertIn("fetched", self.meta())

    def test_version_caps(self):
        _, o, _ = self.call(["version"], b"")
        self.assertIn("raw-e2e", o["caps"])
        self.assertIn("raw-lane-unit", o["caps"])
        self.assertGreater(o["raw_cap_mb"], 0)

    def test_cpu_unit_lane_accepted_and_separate(self):
        rc, o, _ = self.raw("u1", lane="cpu-unit")
        self.assertEqual(rc, 0)
        self.assertIn("cpu-unit", ctl.LANES)
        self.assertIn("cpu-unit", ctl.CPU_GROUPS)
        self.assertEqual(self.raw("u2", lane="cpu-bogus")[0], 2)

    @needs_waitid
    def test_reconcile(self):
        _, o, _ = self.raw()
        _, o2, _ = self.raw("j2")
        self.run_raw("j1")
        self.set_status(o["tid"], {"Done": {"result": "Success"}})
        self.set_status(o2["tid"], {"Done": {"result": "Success"}})
        self.call(["status"])
        self.assertEqual(self.meta("j1")["state"], "done")
        self.assertEqual((self.meta("j2")["state"], self.meta("j2")["reason"]), ("lost", "task ended without a result"))

    def test_gc_removes_offload_dir(self):
        self.raw()
        m = self.meta()
        m.update(state="done", finished=time.time() - 30 * 86400)
        ctl.write_meta(m)
        self.assertIn("raw-j1", ctl.gc())
        self.assertFalse(os.path.exists(os.path.join(self.off, "jobs", "j1")))

    def test_router_id_fits(self):
        self.assertTrue(ctl.ID_RE.match("raw-" + "a" * 28))


class RawDedupe(Base):
    """raw-dedupe / raw-reap caps: same key coalesces, recent green reused, followers, reaper, top admission, log reads one record."""
    raw = RawJobs.raw
    meta = RawJobs.meta
    run_raw = RawJobs.run_raw

    def setUp(self):
        super().setUp()
        self.off = os.path.join(self.tmp, "off")
        p = mock.patch.dict(os.environ, {"TTE_OFFLOAD_HOME": self.off, "TTE_JOBS_RAW_GRACE": "2"})
        p.start()
        self.addCleanup(p.stop)

    def keyed(self, jid, key="ab12", **kw):
        return self.raw(jid, script=f"# tte-key: {key}\nexit 0\n", **kw)

    def adds(self):
        return [a for a in self.pstate()["log"] if a[:1] == ["add"]]

    def started(self, tid):
        return ["start", str(tid)] in self.pstate()["log"]

    def test_caps(self):
        caps = self.call(["version"], b"")[1]["caps"]
        self.assertIn("raw-dedupe", caps)
        self.assertIn("raw-reap", caps)

    def test_same_key_twice_is_one_pueue_add(self):
        _, a, _ = self.keyed("k1", owner="a")
        rc, b, _ = self.keyed("k2", owner="b")
        self.assertEqual(rc, 0)
        self.assertEqual(b["id"], a["id"])
        self.assertEqual(len(self.adds()), 1)
        self.assertFalse(os.path.exists(os.path.join(self.off, "jobs", "k2")))
        self.assertEqual(set(self.meta("k1")["followers"]), {"a", "b"})

    def test_no_header_no_dedupe_and_force_bypasses(self):
        self.raw("n1")
        self.raw("n2")
        self.assertEqual(len(self.adds()), 2)
        self.keyed("k1")
        self.call(["submit-raw", "--owner", "a", "--lane", "cpu-full", "--force", "k2"], b"tok\n" + tar_bytes({"./job.sh": b"# tte-key: ab12\nexit 0\n"}))
        self.assertEqual(len(self.adds()), 4)  # k1 and the forced k2 both ran

    def test_coalesce_takes_higher_priority(self):
        self.raw("n1")
        self.keyed("k1", owner="a")
        _, b, _ = self.keyed("k2", owner="b", prio="top")
        self.assertEqual(b["id"], "raw-k1")
        self.assertEqual(self.meta("k1")["priority"], "top")
        self.assertEqual(b["place"], 1)

    @needs_waitid
    def test_recent_green_is_reused_old_is_not(self):
        self.keyed("k1")
        self.assertEqual(self.run_raw("k1"), 0)
        _, b, _ = self.keyed("k2", owner="b")
        self.assertEqual((b["id"], b["deduped"]), ("raw-k1", "reused"))
        self.assertEqual(len(self.adds()), 1)
        m = self.meta("k1")
        m["finished"] = time.time() - 13 * 3600
        ctl.write_meta(m)
        _, c, _ = self.keyed("k3", owner="b")
        self.assertEqual(c["id"], "raw-k3")
        self.assertEqual(len(self.adds()), 2)

    @needs_waitid
    def test_failed_job_is_not_reused(self):
        self.raw("k1", script="# tte-key: ab12\nexit 3\n")
        self.run_raw("k1")
        self.assertEqual(self.keyed("k2")[1]["id"], "raw-k2")

    def test_follower_cancel_detaches_last_cancel_cancels(self):
        self.keyed("k1", owner="a")
        self.keyed("k2", owner="b")
        rc, o, _ = self.call(["cancel", "--owner", "b", "raw-k1"])
        self.assertEqual((rc, o.get("detached")), (0, True))
        self.assertEqual(self.meta("k1")["state"], "queued")
        self.assertIn(str(self.meta("k1")["tid"]), self.pstate()["tasks"])
        self.assertEqual(self.call(["cancel", "--owner", "b", "raw-k1"])[0], 77)  # no longer attached
        rc, o, _ = self.call(["cancel", "--owner", "a", "raw-k1"])
        self.assertEqual(o["state"], "cancelled")
        self.assertEqual(self.meta("k1")["state"], "cancelled")

    def test_owner_detaching_hands_job_to_follower(self):
        self.keyed("k1", owner="a")
        self.keyed("k2", owner="b")
        self.call(["cancel", "--owner", "a", "raw-k1"])
        self.assertEqual(self.call(["cancel", "--owner", "a", "raw-k1"])[0], 77)
        self.assertEqual(self.call(["cancel", "--owner", "b", "raw-k1"])[1]["state"], "cancelled")

    def test_reaper_cancels_non_top_queued_over_3h(self):
        self.raw("old")
        self.raw("topold", prio="top")
        self.raw("young")
        for j, age in (("old", 4 * 3600), ("topold", 4 * 3600), ("young", 60)):
            m = self.meta(j)
            m["created"] = time.time() - age
            ctl.write_meta(m)
        ctl.watchdog_tick()
        self.assertEqual(self.meta("old")["state"], "cancelled")
        self.assertEqual(self.meta("topold")["state"], "queued")
        self.assertEqual(self.meta("young")["state"], "queued")
        self.assertNotIn(str(self.meta("old")["tid"]), self.pstate()["tasks"])

    def test_reaper_cancels_when_followers_stopped_polling(self):
        self.keyed("k1", owner="a")
        self.keyed("k2", owner="b")
        m = self.meta("k1")
        m["followers"] = {"a": time.time() - 20 * 60, "b": time.time() - 16 * 60}
        ctl.write_meta(m)
        ctl.watchdog_tick()
        self.assertEqual(self.meta("k1")["state"], "cancelled")

    def test_poll_keeps_job_alive(self):
        self.keyed("k1", owner="a")
        self.keyed("k2", owner="b")
        m = self.meta("k1")
        m["followers"] = {"a": time.time() - 20 * 60, "b": time.time() - 20 * 60}
        ctl.write_meta(m)
        self.call(["log", "raw-k1", "--owner", "b"])
        ctl.watchdog_tick()
        self.assertEqual(self.meta("k1")["state"], "queued")

    def sub(self, jid, owner="a", flags=(), key="ab12"):
        tar = tar_bytes({"./job.sh": f"# tte-key: {key}\nexit 0\n".encode()})
        return self.call(["submit-raw", "--owner", owner, "--lane", "cpu-full", *flags, jid], b"tok\n" + tar)

    def test_detached_job_not_reaped_for_idle_followers_but_for_stale(self):
        self.sub("d1", flags=["--detach"])
        self.assertTrue(self.meta("d1")["detached"])
        m = self.meta("d1")
        m["followers"] = {"a": time.time() - 40 * 60}
        ctl.write_meta(m)
        ctl.watchdog_tick()
        self.assertEqual(self.meta("d1")["state"], "queued")
        m = self.meta("d1")
        m["created"] = time.time() - 4 * 3600
        ctl.write_meta(m)
        ctl.watchdog_tick()
        self.assertEqual(self.meta("d1")["state"], "cancelled")

    def test_reap_skips_job_that_started_since_snapshot(self):
        self.keyed("k1", owner="a")
        m = self.meta("k1")
        m["created"] = time.time() - 4 * 3600
        ctl.write_meta(m)
        st = ctl.pq_state()  # snapshot says Queued
        self.set_status(m["tid"], "Running")  # then pueue starts it
        ctl.reap_queued(st, time.time())
        self.assertEqual(self.meta("k1")["state"], "queued")
        self.assertNotIn(["remove", str(m["tid"])], self.pstate()["log"])

    def test_reap_runs_under_queue_lock(self):
        self.keyed("k1", owner="a")
        m = self.meta("k1")
        m["created"] = time.time() - 4 * 3600
        ctl.write_meta(m)
        depth = []
        real = ctl.cancel_queued
        inside = []
        orig_lock = ctl.queue_lock

        import contextlib

        @contextlib.contextmanager
        def tracked():
            with orig_lock():
                inside.append(1)
                try:
                    yield
                finally:
                    inside.pop()
        with mock.patch.object(ctl, "queue_lock", tracked), mock.patch.object(ctl, "cancel_queued", lambda *a: (depth.append(len(inside)), real(*a))):
            ctl.reap_queued(ctl.pq_state(), time.time())
        self.assertEqual(depth, [1])

    @needs_waitid
    def test_flake_kind_never_reuses_green(self):
        self.sub("f1")
        self.run_raw("f1")
        self.assertEqual(self.sub("f2", owner="b")[1]["deduped"], "reused")
        self.assertEqual(self.sub("f3", owner="b", flags=["--kind", "flake"])[1]["id"], "raw-f3")

    @needs_waitid
    def test_force_skips_reuse(self):
        self.sub("f1")
        self.run_raw("f1")
        self.assertEqual(self.sub("f2", flags=["--force"])[1]["id"], "raw-f2")

    def test_same_owner_two_runs_one_cancel_keeps_job(self):
        self.keyed("k1", owner="a")
        self.keyed("k2", owner="a")  # second run of the same owner coalesces
        self.assertEqual(self.meta("k1")["refs"]["a"], 2)
        rc, o, _ = self.call(["cancel", "--owner", "a", "raw-k1"])
        self.assertEqual((rc, o.get("detached")), (0, True))
        self.assertEqual(self.meta("k1")["state"], "queued")
        self.assertEqual(self.call(["cancel", "--owner", "a", "raw-k1"])[1]["state"], "cancelled")

    def top_ready(self):
        self.setproc(1024 * 1024)
        self.raw("g1", prio="top")
        self.setproc(5 * 1024 * 1024)
        m = self.meta("g1")
        m["created"] = time.time() - 120
        ctl.write_meta(m)
        return m

    def test_admit_top_start_failure_is_logged_and_shown(self):
        m = self.top_ready()
        real = ctl.pq

        def pq(*a, check=True):
            if a[:1] == ("start",) and str(a[1]).isdigit():
                return subprocess.CompletedProcess(a, 1, "", "task cannot start")
            return real(*a, check=check)
        with mock.patch.object(ctl, "pq", pq):
            err = io.StringIO()
            with redirect_stderr(err):
                ctl.watchdog_tick()
        self.assertIn("rc=1", err.getvalue())
        self.assertIn("top job", ctl.pause_state()["top_held"])
        self.assertIn("top job", self.call(["status"])[1]["top_held"])

    def test_admit_top_resumes_paused_group_when_floors_ok(self):
        m = self.top_ready()
        real = ctl.pq

        def pq(*a, check=True):
            if a[:1] == ("start",) and str(a[1]).isdigit():
                return subprocess.CompletedProcess(a, 1, "", "group paused")
            return real(*a, check=check)
        s = self.pstate()
        s["groups"]["cpu-full"]["paused"] = True
        self.save_pstate(s)
        with mock.patch.object(ctl, "pq", pq):
            ctl.admit_top(ctl.pq_state(), time.time())
        self.assertIn(["start", "--group", "cpu-full"], self.pstate()["log"])
        s = self.pstate()
        s["groups"]["cpu-full"]["paused"] = True
        self.save_pstate(s)
        n = self.pstate()["log"].count(["start", "--group", "cpu-full"])
        with mock.patch.object(ctl, "pq", pq), mock.patch.object(ctl, "top_floors_ok", lambda: False):
            ctl.admit_top(ctl.pq_state(), time.time())
        self.assertEqual(self.pstate()["log"].count(["start", "--group", "cpu-full"]), n)

    def test_top_job_started_under_cpu_ram_hold_after_60s(self):
        self.setproc(1024 * 1024)  # under the floor at submit: cpu groups paused, job held
        self.raw("g1", prio="top")
        self.setproc(5 * 1024 * 1024)  # above the 4 GB floor but under the release level: the cpu_ram hold persists
        ctl.watchdog_tick()
        tid = self.meta("g1")["tid"]
        self.assertTrue(ctl.pause_state().get("cpu_ram"))
        self.assertFalse(self.started(tid))  # younger than 60 s
        m = self.meta("g1")
        m["created"] = time.time() - 61
        ctl.write_meta(m)
        ctl.watchdog_tick()
        self.assertTrue(self.started(tid))

    def test_top_job_not_started_below_ram_floor_or_when_hot(self):
        self.setproc(1024 * 1024)
        self.raw("g1", prio="top")
        m = self.meta("g1")
        m["created"] = time.time() - 120
        ctl.write_meta(m)
        ctl.watchdog_tick()
        self.assertFalse(self.started(m["tid"]))
        self.setproc(16 * 1024 * 1024)
        with mock.patch.dict(os.environ, {"FAKE_TEMP": "81"}):
            ctl.watchdog_tick()
        self.assertFalse(self.started(m["tid"]))

    def test_log_reads_only_its_own_record(self):
        self.keyed("k1")
        self.keyed("k2", key="cd34")
        with mock.patch.object(ctl, "all_meta", side_effect=AssertionError("log must not scan every record")):
            rc, o, _ = self.call(["log", "raw-k1"])
        self.assertEqual((rc, o["state"]), (0, "queued"))


class RamPeaks(Base):
    def test_peak_is_largest_drop_and_summary_prints_lane_max(self):
        self.submit("a")
        self.set_status(0, "Running")
        jid = os.listdir(ctl.jobs_dir())[0]
        for i, mb in enumerate((16000, 12000, 9000, 14000)):  # baseline 16000, deepest 9000, recovers
            self.setproc(avail_kb=mb * 1024)
            ctl.watchdog_tick(1000 + 15 * i)
        m = ctl.read_meta(jid)
        self.assertEqual((m["peak_mb"], m["peak_kind"]), (7000, "gpu"))
        ctl.write_meta({"id": "x1", "lane": "gpu", "created": 1, "peak_mb": 100})
        rc, o, _ = self.call(["ram-summary", "--last", "5"])
        self.assertEqual(rc, 0)
        self.assertEqual(o["lanes"]["gpu"]["max_mb"], 7000)
        self.assertEqual(o["lanes"]["gpu"]["n"], 2)

    def test_summary_p50_per_lane_and_last_n(self):
        ms = [{"id": f"a{i}", "lane": "e2e", "created": i, "peak_mb": v} for i, v in enumerate((9000, 1000, 2000, 3000))]
        ms.append({"id": "b", "lane": "unit", "created": 1, "peak_mb": 500})
        self.assertEqual(ctl.peak_summary(ms, 3)["e2e"], {"n": 3, "p50_mb": 2000, "max_mb": 3000})
        self.assertEqual(ctl.peak_summary(ms)["unit"]["max_mb"], 500)


class RamNoSamples(Base):
    def test_empty_summary_says_no_samples(self):
        rc, o, _ = self.call(["ram-summary"])
        self.assertEqual((rc, o["lanes"], o["note"]), (0, {}, "no samples"))


class RawAndSelftest(Base):
    def test_selftest_ok(self):
        rc, o, _ = self.call(["selftest"])
        self.assertEqual((rc, o["ok"]), (0, True))


if __name__ == "__main__":
    unittest.main()
