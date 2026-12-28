#!/usr/bin/env python3
"""2026-12-28 — promote a gate-free source to the pinned instant slot on the mint box.

VidNest's embed renders an "install Ad Blocker Pro" modal inside every embedded frame
(measured 2026-12-28, standalone AND embedded), so it can no longer hold the pinned slot.
VidSrc Su answers 200 in ~0.38 s and played the full runtime gate-free.

Pattern-keyed, idempotent, backs up before writing.
"""
import os
import re
import shutil
import sys
import time

P = "/home/ghost/cine-vault-live-20261129/js/app-760.js"
HEAD = ["vidsrcsu", "smashy", "moanatv", "vidsrcpm"]
TAIL = ["vidnest"]

applied, missing = [], []
s = open(P, encoding="utf-8").read()
before_len = len(s)


def sub(label, pattern, repl, flags=0, expect=1):
    global s
    new, n = re.subn(pattern, repl, s, count=expect, flags=flags)
    if n:
        s = new
        applied.append(label)
    else:
        missing.append(label)


def lit(label, old, new, count=1):
    global s
    if old in s:
        s = s.replace(old, new, count)
        applied.append(label)
    else:
        missing.append(label)


# ── 1. SOURCE_ORDER: VidSrc Su leads, VidNest parked at the tail ──
m = re.search(r"const SOURCE_ORDER = \[([^\]]*)\];", s)
if m:
    keys = [t.strip().strip("'\"") for t in m.group(1).split(",") if t.strip()]
    rest = [k for k in keys if k not in HEAD and k not in TAIL]
    ordered = HEAD + rest + TAIL
    s = (s[: m.start()]
         + "const SOURCE_ORDER = [" + ",".join("'%s'" % k for k in ordered) + "];"
         + s[m.end():])
    applied.append("SOURCE_ORDER")
else:
    missing.append("SOURCE_ORDER")

# ── 2. preferredOrder: drop the gated host from the front ──
sub("preferredOrder",
    r"const preferredOrder = \[[^\]]*\];",
    "const preferredOrder = ['vidsrcsu', 'smashy', 'moanatv'];")

# ── 3. preferredSourceKey (probe first-look window) ──
sub("preferredSourceKey",
    r"const preferredSourceKey = '[a-z0-9]+';",
    "const preferredSourceKey = 'vidsrcsu';")

# ── 4. the instant-load branch: keep the speed, change the host ──
pat = re.compile(
    r"const _fastVidnest = urlMap\.vidnest;.*?"
    r"loadPlayerSource\(movieId, 'vidnest', playerRequestId\);\s*return;\s*\}",
    re.S)
newblk = (
    "const _fastPinned = urlMap.vidsrcsu;\n"
    "    if (_fastPinned) {\n"
    "      if (sourceTimeout) { clearTimeout(sourceTimeout); sourceTimeout = null; }\n"
    "      settled = true;\n"
    "      ctrl.winnerSelected = true;\n"
    "      currentSource = 'vidsrcsu';\n"
    "      showPlayerSpinner('⚡ Loading stream...');\n"
    "      loadPlayerSource(movieId, 'vidsrcsu', playerRequestId);\n"
    "      return;\n"
    "    }"
)
if pat.search(s):
    s = pat.sub(lambda _m: newblk, s, count=1)
    applied.append("instant-branch")
else:
    missing.append("instant-branch")

# ── 5. iframe startup window: the pinned host needs the generous one ──
lit("load-timeout",
    ": sourceKey === 'vidnest' ? (isMobile ? 5000 : 4500)",
    ": (sourceKey === 'vidnest' || sourceKey === 'vidsrcsu') ? (isMobile ? 5000 : 4500)")

# ── 6. warm list: stop pre-warming a host we no longer lead with ──
lit("warm-sources",
    "const CV_WARM_SOURCES = ['smashy', 'vidsrcsu', 'vidnest'];",
    "const CV_WARM_SOURCES = ['vidsrcsu', 'smashy'];")

# ── 7. stale comments that now describe the wrong host ──
lit("comment-header",
    '// 2026-12-28 "play faster" — INSTANT VIDNEST.',
    '// 2026-12-28 "play faster" — INSTANT PINNED SOURCE (VidSrc Su; VidNest embed is ad-gated).')
lit("comment-body",
    "// VidNest is verified playing, so a Play tap must not wait for any probe verdict",
    "// VidSrc Su answers 200 in ~0.38 s and is gate-free, so a Play tap must not wait for any probe verdict")

print("applied:", ", ".join(applied) or "none")
print("missing:", ", ".join(missing) or "none")

if not applied:
    print("nothing changed")
    sys.exit(1)

ts = time.strftime("%Y%m%dT%H%M%SZ", time.gmtime())
bak_dir = "/home/ghost/cine-vault-backups"
os.makedirs(bak_dir, exist_ok=True)
bak = os.path.join(bak_dir, "app-760.js." + ts)
shutil.copy2(P, bak)
print("backup:", bak)

with open(P, "w", encoding="utf-8") as f:
    f.write(s)
print("bytes:", before_len, "->", len(s))
