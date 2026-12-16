"""SDXL painter for the hero art redo (HA1): block-in -> candidate paintings, refiner pass, contact sheet, gen.json.

Local, headless, offline (weights in the HF cache at $HF_HOME, default ~/claudetmp/hero-sd/hf). Only the models pinned in
tools/assets/hero-sd/models.lock.json (SDXL base / refiner / inpainting, ControlNet Union, sdxl-vae-fp16-fix; licences Open
RAIL++-M, Apache-2.0, MIT). Never SDXL-Turbo: its licence is non-commercial. Heavy runs belong in the 23:00-07:00 window on AC
power (run-night.sh checks that); --smoke is a tiny low-step check that is fine any time.

  python -I tools/assets/hero-sd/paint.py candidates <hero> [--variant A] [--blockin blockin-B] [--brief-variant R]
                                          [--strengths 0.55,0.65,0.75] [--seeds 8] [--steps 32] [--size 1024] [--cfg 6]
                                          [--modes 3,1] [--lineart 0.6] [--depth 0.5] [--cn-start 0,0] [--cn-end 0.6,0.8]
                                          [--smoke] [--force]       (unset knobs come from the brief's "paint" block)
  python -I tools/assets/hero-sd/paint.py refine <hero> <candidate.png> [--strength 0.25] [--seed N]
  python -I tools/assets/hero-sd/paint.py promote <hero> <png> [--cut-args '...']   (master.png + gen.json, then cut.py)

Needs the block-in first (blockin.py). Writes imgWorkArea/hero-sd/<hero>/cand/*.png, cand/contact-<variant>.png and, per
image, a cand/*.json record; refine writes refined/*.png + .json; promote writes master.png and gen.json. SD output is not bit-reproducible across torch / macOS / MPS versions: the
chosen master.png plus its gen.json are the committed record. One SD job at a time (lock file ~/claudetmp/hero-sd/gpu.lock).
"""
import argparse
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "../../.."))
HOME = os.path.expanduser("~")
os.environ.setdefault("HF_HOME", os.path.join(HOME, "claudetmp/hero-sd/hf"))
os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")
LOCK = os.path.join(HOME, "claudetmp/hero-sd/gpu.lock")
LOG = os.path.join(HOME, "claudetmp/progress/hero-sd.log")
WORK = os.path.join(ROOT, "imgWorkArea/hero-sd")
DENY = ("turbo", "flux", "civitai")


def log(msg):
    os.makedirs(os.path.dirname(LOG), exist_ok=True)
    with open(LOG, "a") as f:
        f.write("%s %s\n" % (time.strftime("%F %T"), msg))
    print(msg, flush=True)


def load_lock():
    with open(os.path.join(HERE, "models.lock.json")) as f:
        return json.load(f)["models"]


def snapshot(models, key):
    """Resolve a pinned model to its local HF-cache snapshot dir; refuse anything not in the lock or on the deny list."""
    m = models[key]
    if any(d in m["repo"].lower() for d in DENY):
        raise SystemExit("model not allowed for shipped art: " + m["repo"])
    # Only the fp16 files are downloaded, so the cache snapshot is partial: resolve the pinned-revision dir directly.
    d = os.path.join(os.environ["HF_HOME"], "hub", "models--" + m["repo"].replace("/", "--"), "snapshots", m["revision"])
    if not os.path.isdir(d):
        raise SystemExit("model not downloaded at the pinned revision: %s (%s)" % (m["repo"], d))
    return d


def acquire_lock():
    os.makedirs(os.path.dirname(LOCK), exist_ok=True)
    try:
        fd = os.open(LOCK, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    except FileExistsError:
        raise SystemExit("another SD job holds %s (delete it if stale)" % LOCK)
    os.write(fd, ("%d %s\n" % (os.getpid(), time.strftime("%F %T"))).encode())
    os.close(fd)


def release_lock():
    try:
        os.remove(LOCK)
    except FileNotFoundError:
        pass


def union_dir(models):
    """diffusers wants config.json + diffusion_pytorch_model.safetensors; the Union repo ships the promax pair under other names."""
    src = snapshot(models, "controlnet-union")
    dst = os.path.join(HOME, "claudetmp/hero-sd/controlnet-union-promax")
    os.makedirs(dst, exist_ok=True)
    for a, b in (("config_promax.json", "config.json"), ("diffusion_pytorch_model_promax.safetensors", "diffusion_pytorch_model.safetensors")):
        p = os.path.join(dst, b)
        if not os.path.lexists(p):
            os.symlink(os.path.join(src, a), p)
    return dst


def device():
    import torch
    return "mps" if torch.backends.mps.is_available() else "cpu"


def set_scheduler(pipe):
    from diffusers import DPMSolverMultistepScheduler
    pipe.scheduler = DPMSolverMultistepScheduler.from_config(
        pipe.scheduler.config, algorithm_type="dpmsolver++", use_karras_sigmas=True)


def load_painter(models):
    import torch
    from diffusers import AutoencoderKL, ControlNetUnionModel, StableDiffusionXLControlNetUnionImg2ImgPipeline
    t = time.time()
    vae = AutoencoderKL.from_pretrained(snapshot(models, "vae"), torch_dtype=torch.float16)
    cn = ControlNetUnionModel.from_pretrained(union_dir(models), torch_dtype=torch.float16)
    pipe = StableDiffusionXLControlNetUnionImg2ImgPipeline.from_pretrained(
        snapshot(models, "sdxl-base"), controlnet=cn, vae=vae, torch_dtype=torch.float16, variant="fp16").to(device())
    set_scheduler(pipe)
    log("painter loaded in %.1fs on %s" % (time.time() - t, device()))
    return pipe


def contact_sheet(paths, out, cols=4, tile=256, labels=None):
    """Tiles with a caption strip; labels (same length as paths) default to the file name."""
    from PIL import Image, ImageDraw
    rows = (len(paths) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * tile, rows * (tile + 14)), (24, 24, 24))
    d = ImageDraw.Draw(sheet)
    for i, p in enumerate(paths):
        im = Image.open(p).convert("RGB").resize((tile, tile), Image.LANCZOS)
        x, y = (i % cols) * tile, (i // cols) * (tile + 14)
        sheet.paste(im, (x, y + 14))
        d.text((x + 3, y + 1), labels[i] if labels else os.path.splitext(os.path.basename(p))[0], fill=(220, 220, 220))
    sheet.save(out)


def versions():
    import diffusers
    import torch
    import transformers
    return {"torch": torch.__version__, "diffusers": diffusers.__version__, "transformers": transformers.__version__}


def sha256(path):
    import hashlib
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def effective_brief(brief, bv):
    """Base brief text fields with variants.<bv>.{prompt,prompt_2,negative,negative_2} applied."""
    b = dict(brief)
    if bv:
        over = brief.get("variants", {}).get(bv)
        if not isinstance(over, dict):
            raise SystemExit("brief has no variant %s" % bv)
        for k in ("prompt", "prompt_2", "negative", "negative_2"):
            if k in over:
                b[k] = over[k]
    return b


def floats(s):
    return [float(x) for x in str(s).split(",")]


def check_tokens(pipe, texts):
    """SDXL silently truncates at 77 CLIP tokens (BOS + EOS included): fail instead of painting a clipped prompt."""
    for label, text, tok in texts:
        n = len(tok(text, truncation=False).input_ids)
        if n > 77:
            raise SystemExit("%s is %d CLIP tokens (max 77 incl. BOS/EOS): %s" % (label, n, text))
        log("tokens %s = %d" % (label, n))


def cmd_candidates(a):
    import torch
    from PIL import Image
    brief = json.load(open(os.path.join(HERE, "briefs", a.hero + ".json")))
    bp = brief.get("paint", {})
    # precedence: command line, then the brief's "paint" block, then the old defaults
    pick = lambda cli, key, dflt: cli if cli is not None else bp.get(key, dflt)
    strengths = floats(pick(a.strengths, "strengths", "0.55,0.65,0.75"))
    nseeds = int(pick(a.seeds, "seeds", 8))
    steps = int(pick(a.steps, "steps", 32))
    cfg = float(pick(a.cfg, "cfg", 6.0))
    modes = [int(m) for m in str(pick(a.modes, "modes", "3,1")).split(",")]
    scales = [float(pick(a.lineart, "lineart", 0.6)), float(pick(a.depth, "depth", 0.5))]
    if len(modes) != 2:
        raise SystemExit("--modes takes two union modes (lineart-ish, depth-ish), e.g. 3,1")
    cn_start = floats(pick(a.cn_start, "cn_start", "0,0"))
    cn_end = floats(pick(a.cn_end, "cn_end", "1,1"))
    eb = effective_brief(brief, a.brief_variant)
    bdir = os.path.join(WORK, a.hero, a.blockin)
    if not os.path.exists(os.path.join(bdir, "init.png")):
        raise SystemExit("run blockin.py %s first (looked in %s)" % (a.hero, bdir))
    cdir = os.path.join(WORK, a.hero, "cand" + ("-smoke" if a.smoke else ""))
    os.makedirs(cdir, exist_ok=True)
    models = load_lock()
    size = a.size
    load = lambda n, mode: Image.open(os.path.join(bdir, n)).convert(mode).resize((size, size), Image.LANCZOS)
    init, lineart, depth = load("init.png", "RGB"), load("lineart.png", "RGB"), load("depth.png", "RGB")
    seeds = [brief["seedBase"] + i for i in range(nseeds)]
    jobs = [(s, sd) for s in strengths for sd in seeds]
    texts = {k: eb.get(k) for k in ("prompt", "prompt_2", "negative", "negative_2")}
    shas = {n: sha256(os.path.join(bdir, n)) for n in ("init.png", "lineart.png", "depth.png")}
    shas["brief"] = sha256(os.path.join(HERE, "briefs", a.hero + ".json"))
    acquire_lock()
    try:
        pipe = load_painter(models)
        check_tokens(pipe, [(k, v, pipe.tokenizer) for k, v in texts.items() if v and k in ("prompt", "negative")]
                     + [(k, v, pipe.tokenizer_2) for k, v in texts.items() if v and k in ("prompt_2", "negative_2")])
        made, labels = [os.path.join(bdir, "init.png")], ["block-in init"]
        for n, (st, sd) in enumerate(jobs):
            name = "%s_%s_s%02d_%d" % (a.hero, a.variant, int(round(st * 100)), sd)
            png = os.path.join(cdir, name + ".png")
            made.append(png)
            labels.append("s%.2f seed %d" % (st, sd))
            if os.path.exists(png) and not a.force:
                continue
            t = time.time()
            kw = {}
            if texts["prompt_2"]:
                kw["prompt_2"] = texts["prompt_2"]
            if texts["negative_2"]:
                kw["negative_prompt_2"] = texts["negative_2"]
            img = pipe(prompt=texts["prompt"], negative_prompt=texts["negative"], image=init, control_image=[lineart, depth],
                       control_mode=modes, controlnet_conditioning_scale=scales, control_guidance_start=cn_start,
                       control_guidance_end=cn_end, strength=st, num_inference_steps=steps, guidance_scale=cfg,
                       height=size, width=size, generator=torch.Generator("cpu").manual_seed(sd), **kw).images[0]
            img.save(png)
            rec = {"hero": a.hero, "variant": a.variant, "briefVariant": a.brief_variant, "blockin": a.blockin, "sha256": shas,
                   "seed": sd, "strength": st, "steps": steps, "cfg": cfg,
                   "scheduler": "DPMSolverMultistep dpmsolver++ karras",
                   "controlnet": {"modes": modes, "scales": scales, "guidanceStart": cn_start, "guidanceEnd": cn_end},
                   "size": size, **texts, "models": models, "versions": versions(), "seconds": round(time.time() - t, 1)}
            with open(png[:-4] + ".json", "w") as f:
                json.dump(rec, f, indent=1)
            log("%s %d/%d %.1fs" % (name, n + 1, len(jobs), time.time() - t))
        sheet = os.path.join(cdir, "contact-%s.png" % a.variant)
        contact_sheet(made, sheet, labels=labels)
        log("contact sheet %s" % sheet)
    finally:
        release_lock()


def cmd_refine(a):
    import torch
    from PIL import Image
    from diffusers import AutoencoderKL, StableDiffusionXLImg2ImgPipeline
    brief = json.load(open(os.path.join(HERE, "briefs", a.hero + ".json")))
    # The refiner has only the OpenCLIP-G encoder (tokenizer_2), so prompt_2 is ignored: it gets one short refine_prompt.
    prompt = brief.get("refine_prompt") or brief["prompt"]
    negative = brief.get("refine_negative") or brief["negative"]
    models = load_lock()
    acquire_lock()
    try:
        vae = AutoencoderKL.from_pretrained(snapshot(models, "vae"), torch_dtype=torch.float16)
        pipe = StableDiffusionXLImg2ImgPipeline.from_pretrained(
            snapshot(models, "sdxl-refiner"), vae=vae, text_encoder=None, torch_dtype=torch.float16, variant="fp16").to(device())
        set_scheduler(pipe)
        check_tokens(pipe, [("refine_prompt", prompt, pipe.tokenizer_2), ("refine_negative", negative, pipe.tokenizer_2)])
        src = Image.open(a.image).convert("RGB")
        t = time.time()
        out = pipe(prompt=prompt, negative_prompt=negative, image=src, strength=a.strength,
                   num_inference_steps=a.steps, guidance_scale=5.0,
                   generator=torch.Generator("cpu").manual_seed(a.seed)).images[0]
        rdir = os.path.join(WORK, a.hero, "refined")
        os.makedirs(rdir, exist_ok=True)
        dst = os.path.join(rdir, os.path.splitext(os.path.basename(a.image))[0] + "_r%02d.png" % int(a.strength * 100))
        out.save(dst)
        rec = {"hero": a.hero, "source": os.path.abspath(a.image), "sourceSha256": sha256(a.image), "strength": a.strength,
               "steps": a.steps, "cfg": 5.0, "seed": a.seed, "prompt": prompt, "negative": negative,
               "model": models["sdxl-refiner"], "versions": versions(), "seconds": round(time.time() - t, 1)}
        with open(dst[:-4] + ".json", "w") as f:
            json.dump(rec, f, indent=1)
        log("refined %s %.1fs" % (dst, time.time() - t))
    finally:
        release_lock()


def cmd_promote(a):
    """Copy a pick to imgWorkArea/hero-sd/<hero>/master.png, write gen.json (the committed record), then run cut.py.

    gen.json must exist before anyone runs large-portraits.py: that script skips a hero only when gen.json exists, otherwise it
    overwrites <hero>Large.png with a 5x-upscaled baked frame."""
    import shutil
    import subprocess
    hdir = os.path.join(WORK, a.hero)
    src = os.path.abspath(a.image)
    stem = src[:-4]
    rec = json.load(open(stem + ".json")) if os.path.exists(stem + ".json") else {}
    refine = rec if "source" in rec else None
    cand = None
    if refine:
        cp = refine["source"][:-4] + ".json"
        cand = json.load(open(cp)) if os.path.exists(cp) else None
    else:
        cand = rec or None
    if not cand:
        raise SystemExit("no candidate .json record next to %s (or its refine source)" % a.image)
    models = dict(cand["models"])
    if refine:
        models["sdxl-refiner"] = refine["model"]
    locked = {"%s@%s" % (m["repo"], m["revision"]) for m in load_lock().values()}
    for k, m in models.items():
        if "%s@%s" % (m["repo"], m["revision"]) not in locked:
            raise SystemExit("gen.json would name an unlocked model: %s" % k)
    os.makedirs(hdir, exist_ok=True)
    master = os.path.join(hdir, "master.png")
    shutil.copyfile(src, master)
    gen = {"hero": a.hero, "master": "master.png", "masterSha256": sha256(master), "candidate": cand, "refine": refine,
           "blockin": {"name": cand.get("blockin"), "variant": cand.get("variant"), "briefVariant": cand.get("briefVariant"),
                       "sha256": cand.get("sha256")},
           "cut": {"tool": "tools/assets/hero-sd/cut.py", "args": a.cut_args}, "models": models, "versions": versions()}
    with open(os.path.join(hdir, "gen.json"), "w") as f:
        json.dump(gen, f, indent=1)
    log("promoted %s -> %s + gen.json" % (src, master))
    if not a.no_cut:
        subprocess.check_call([sys.executable, "-I", os.path.join(HERE, "cut.py"), a.hero, master] + a.cut_args.split())


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="cmd", required=True)
    c = sp.add_parser("candidates")
    c.add_argument("hero")
    c.add_argument("--variant", default="A", help="label for file names and contact-<variant>.png")
    c.add_argument("--blockin", default="blockin", help="block-in dir name under imgWorkArea/hero-sd/<hero>/ (e.g. blockin-B)")
    c.add_argument("--brief-variant", default=None, help="apply variants.<V> prompt overrides from the brief")
    # None = take the brief's "paint" block, then the built-in default
    c.add_argument("--strengths", default=None, help="default 0.55,0.65,0.75")
    c.add_argument("--seeds", type=int, default=None, help="default 8")
    c.add_argument("--steps", type=int, default=None, help="default 32")
    c.add_argument("--size", type=int, default=1024)
    c.add_argument("--cfg", type=float, default=None, help="default 6.0")
    c.add_argument("--modes", default=None, help="ControlNet-Union modes for lineart,depth; default 3,1 (0 pose 1 depth 2 soft-edge 3 lineart/canny)")
    c.add_argument("--lineart", type=float, default=None, help="default 0.6")
    c.add_argument("--depth", type=float, default=None, help="default 0.5")
    c.add_argument("--cn-start", default=None, help="control_guidance_start per mode, e.g. 0,0")
    c.add_argument("--cn-end", default=None, help="control_guidance_end per mode, e.g. 0.6,0.8 (fraction of the post-strength steps)")
    c.add_argument("--smoke", action="store_true", help="1 image, 512 px, 8 steps, into cand-smoke/")
    c.add_argument("--force", action="store_true")
    r = sp.add_parser("refine")
    r.add_argument("hero")
    r.add_argument("image")
    r.add_argument("--strength", type=float, default=0.25)
    r.add_argument("--steps", type=int, default=30)
    r.add_argument("--seed", type=int, default=1)
    p = sp.add_parser("promote")
    p.add_argument("hero")
    p.add_argument("image")
    p.add_argument("--cut-args", default="", help="extra cut.py arguments, e.g. '--out public/assets/img/map/brazgorLarge.png'")
    p.add_argument("--no-cut", action="store_true")
    a = ap.parse_args()
    if a.cmd == "candidates":
        if a.smoke:
            a.seeds, a.steps, a.size, a.strengths = 1, 8, 512, a.strengths or "0.65"
        cmd_candidates(a)
    elif a.cmd == "refine":
        cmd_refine(a)
    else:
        cmd_promote(a)


if __name__ == "__main__":
    sys.exit(main())
