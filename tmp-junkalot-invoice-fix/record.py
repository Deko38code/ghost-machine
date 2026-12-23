#!/usr/bin/env python3
"""Append-only record of the 2026-12-22 My Invoices change.

Writes:
  - a dated entry to docs/junkalot-brain-current.md in the master copy AND the editing copy
    (timestamped backup of each brain file first, per the coach-training rule)
  - one line to data/invoice-worklog.jsonl and data/invoice-worklog-2026-12-22.md
Nothing is deleted, reordered or rewritten.
"""
import json
import os
import shutil
import time

MASTER = "/home/ghost694/junkalot"
EDIT = "/home/ghost694/workspace/dekekenneth840@gmail.com/junkalot"
STAMP = time.strftime("%Y%m%dT%H%M%SZ", time.gmtime())
NOW = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

BRAIN = """\n---\n\n## 2026-12-22 — My Invoices: her own balance, a customer phone number, and a clear line from PhantomIDE's bills\n\n_Appended %s at the owner's direction ("my client just called and said shes working on her invoices\nfor the money shes made from her customers and its not adding it to her balance total ... make sure\nher customers total dosent mixed up with phantomide invoices she needs her own balance ... she needs\nwhere she can add phone numbers to the invoice ... fix please no breaks"). Appended, not rewritten._\n\n### What is now true (verified)\n- **Her own balance, on her own page.** `/admin/client-invoices` now leads with one\n  "My balance - billed to my customers" figure computed only from her own `client_invoices`\n  rows (every non-void invoice, paid or unpaid). Under it: what is still owed (`owedToMeCents`,\n  unpaid) and what has been collected (`collectedCents`). The four cards read Owed to me\n  (unpaid) / Collected from my customers / Billed this year / Invoices. Saving an invoice\n  re-reads the list and the summary, so the total moves the moment she saves one.\n- **The two books are separate and never summed.** Her customer money lives in\n  `data/client-invoices.db`; PhantomIDE's bills to her are the ledger behind `/admin/invoices`.\n  Each page now says so: My Invoices states that PhantomIDE's balance lives on "Pay PhantomIDE"\n  and is never counted here, and the PhantomIDE page states that only its own bills appear there\n  and her customer invoices are never added to it. Mr Ed gained one fact telling him to use the\n  My Invoices figures only and never to mix the two or add customer invoices to the payoff or\n  the $249 care bill.\n- **Customer phone on the invoice.** New `customer_phone` column, added with a guarded\n  `ALTER TABLE` (checked through `PRAGMA table_info`, existing rows untouched), plus\n  `customerPhone` on the types, create and update, the new/edit form ("Customer phone\n  (optional)"), the mobile card, the table row, the printable invoice ("Bill to"), and the\n  CSV export.\n- Nothing was deleted, no invoice was changed, no config file was touched.\n\n### Live state\n- Build `LzUTw91s0DAOgVOlwOOFZ` in `.next-junkalot-invoice-balance-phone-20261222T195912Z`:\n  staged 2026-12-22T20:01Z and applied 2026-12-22T20:07:39Z by the service's own handoff at the\n  first quiet window, when her session reached its 2h idle. No interruption, no manual signal.\n- `tsc --noEmit` clean; build verified by `scripts/stage-update.mjs` (portfolio 327/327).\n- Verified live at ~2026-12-22T20:08Z: served build id matches, `/admin/client-invoices` 200\n  (0.25 s), `https://junkalot.co` 200, the client-invoices API still 403 anonymous, and the\n  served chunk carries the new copy.\n- Live DB: `customer_phone TEXT NOT NULL DEFAULT \x27\x27` present, all 7 invoices intact.\n- Arithmetic checked on the real rows: lifetime billed $1,600.00 (unpaid $1,000.00, collected\n  $600.00); a $250.00 test invoice on a byte-copy of the live DB raised the lifetime total to\n  $1,850.00 and kept its phone number.\n\n### Noted\n- The editing copy `~/workspace/dekekenneth840@gmail.com/junkalot` is at 2026-11-16, five weeks\n  behind master (2026-12-20); copying master's files back over it would roll master's newer\n  work back, so the fix was made forward in master with timestamped backups\n  (`backups/invoice-balance-phone-20261222T195827Z/`) and only this entry is appended to both.\n""" % NOW


def append_brain(root: str) -> str:
    path = os.path.join(root, "docs", "junkalot-brain-current.md")
    if not os.path.exists(path):
        return "no brain doc at %s" % path
    shutil.copy2(path, path + ".bak-invoice-balance-phone-" + STAMP)
    with open(path, "a", encoding="utf-8") as fh:
        fh.write(BRAIN)
    return "appended %s (+%d bytes)" % (path, len(BRAIN.encode()))


def append_worklog() -> str:
    row = {
        "date": "2026-12-22",
        "time_utc": NOW,
        "project": "junkalot.co",
        "kind": "fix",
        "title": "My Invoices: own customer balance that rises on save, customer phone on the invoice, and an explicit line between her customer money and PhantomIDE's bills",
        "builds": ["LzUTw91s0DAOgVOlwOOFZ"],
        "commit": None,
        "verified": "tsc clean; build verified; page 200 (0.25s); public 200; API 403 anonymous; live column present; rows 7 intact; lifetime $1,600 -> $1,850 on a DB copy",
        "live": "2026-12-22T20:07:39Z on :5006 and junkalot.co",
        "minutes": 15,
        "timeBasis": "2026-12-22T19:53Z (first read of the live invoice code) -> 2026-12-22T20:08Z (live verification after the handoff)",
        "note": "Additive only: guarded ALTER TABLE for customer_phone, new summary fields, page copy, coach fact. No invoice or config changed. Applied by the service's own handoff when her session idled at 2h - no interruption.",
    }
    jl = os.path.join(MASTER, "data", "invoice-worklog.jsonl")
    with open(jl, "a", encoding="utf-8") as fh:
        fh.write(json.dumps(row, separators=(",", ":")) + "\n")
    md = os.path.join(MASTER, "data", "invoice-worklog-2026-12-22.md")
    new = not os.path.exists(md)
    with open(md, "a", encoding="utf-8") as fh:
        if new:
            fh.write("# Junkalot invoice worklog — 2026-12-22\n\n")
        fh.write(
            "- %s · **%s** · build `%s` · **15 min** (basis: %s) · live %s\n"
            % (NOW, row["title"], row["builds"][0], row["timeBasis"], row["live"])
        )
    return "worklog: +1 row in %s; %s %s" % (jl, "created" if new else "appended", md)


print(append_brain(MASTER))
print(append_brain(EDIT))
print(append_worklog())
