#!/usr/bin/env python3
"""Install the LAN-peer resolver config on the Lenovo origin.

Keeps the box's own two lines (nvm v24 interpreter pin, chrome path) and
replaces the pinned STALKERHEK_BASE lease with the resolved value.
"""
import json
import os
import sys

D = "/home/ghost/cine-vault-live-20261129"
ECO = os.path.join(D, "ecosystem.config.js")

src = open("/tmp/cv-ecosystem.js").read()

# Keep the box's interpreter pin (node 24 / ABI 137) — a bare node spawn is
# ERR_DLOPEN_FAILED here.
if "interpreter:" not in src:
    src = src.replace(
        "    script: 'server.js',\n",
        "    script: 'server.js',\n"
        '    interpreter: "/home/ghost/.nvm/versions/node/v24.14.0/bin/node",\n',
        1,
    )
src = src.replace(
    "PUPPETEER_EXECUTABLE_PATH: '/usr/bin/chromium'",
    "PUPPETEER_EXECUTABLE_PATH: '/opt/google/chrome/chrome'",
    1,
)
open(ECO, "w").write(src)

gi = os.path.join(D, ".gitignore")
gi_t = open(gi).read() if os.path.exists(gi) else ""
if "data/lan-peers.json" not in gi_t:
    if gi_t and not gi_t.endswith("\n"):
        gi_t += "\n"
    gi_t += (
        "\n# Per-box LAN peer addresses (a DHCP lease + the dongle MAC, never source)\n"
        "data/lan-peers.json\n"
    )
    open(gi, "w").write(gi_t)

dst = os.path.join(D, "lib", "lan-peers.cjs")
os.makedirs(os.path.dirname(dst), exist_ok=True)
open(dst, "w").write(open("/tmp/cv-lan-peers.cjs").read())

peers = {
    "stalkerhek": "10.0.0.187",
    "iface": "wlxa047d7723dd4",
    "mac": "a0:47:d7:72:3d:d4",
    "port": 9999,
    "candidates": ["10.0.0.187"],
}
p = os.path.join(D, "data", "lan-peers.json")
os.makedirs(os.path.dirname(p), exist_ok=True)
open(p, "w").write(json.dumps(peers, indent=2) + "\n")
os.chmod(p, 0o600)

print("ecosystem patched, resolver + peers installed")
