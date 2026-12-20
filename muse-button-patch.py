#!/usr/bin/env python3
"""Owner (2026-12-20): "i dont see the muse button in junkalot".
Additive only: label the Inbox entry on phones, add a one-tap Muse entry in the
admin nav, and a Muse switch inside the inbox header. No view, route or data changes.
Refuses to run twice (idempotent) and verifies each anchor is unique.
"""
import sys

PAGE = 'src/app/admin/security/page.tsx'
PANEL = 'src/app/admin/security/_OmpNoticePanel.tsx'


def load(path):
    with open(path, encoding='utf-8') as fh:
        return fh.read()


def save(path, text):
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write(text)


def once(text, needle, label):
    n = text.count(needle)
    if n != 1:
        sys.exit('ABORT %s: expected 1 occurrence, found %d' % (label, n))
    return text


page = load(PAGE)
panel = load(PANEL)

if 'mredPanelKey' in page and 'Open Muse AI' in page and 'Show the Muse AI view' in panel:
    print('already patched; nothing to do')
    sys.exit(0)

# --- 1. the Inbox entry keeps its label at every width -----------------------
old_label = '                    <span className="hidden sm:inline">Inbox</span>'
new_label = '                    <span>Inbox</span>'
once(page, old_label, 'inbox label')
page = page.replace(old_label, new_label, 1)

# --- 2. one-tap Muse entry in the admin nav ---------------------------------
anchor_inbox_close = (
    "                    {mailStrip && mailStrip.total > 0 && (\n"
    "                      <span aria-label={mailStrip.total + ' waiting'} "
    "className=\"rounded-full bg-[#00ff41] px-1.5 text-[10px] font-bold leading-4 text-black\">"
    "{mailStrip.total}</span>\n"
    "                    )}\n"
    "                  </button>\n"
)
once(page, anchor_inbox_close, 'inbox close')
muse_nav = anchor_inbox_close + """                  {/* Owner (2026-12-20): "i dont see the muse button in junkalot" — Muse
                      was only a row inside the inbox list, so it was invisible until that
                      list was opened and scrolled. This is a one-tap way in: it remembers
                      Muse as the panel's view (the same preference the list writes itself)
                      and remounts the panel on it. Nothing else about the panel changes. */}
                  <button
                    type="button"
                    onClick={() => {
                      try { localStorage.setItem('junkalot:omp-view', 'muse') } catch { /* private window */ }
                      setMredPanelKey((key) => key + 1)
                      setMredPanelOpen(true)
                    }}
                    aria-expanded={mredPanelOpen}
                    aria-label="Open Muse AI"
                    title="Muse · Meta AI"
                    className="my-1 inline-flex min-h-[40px] min-w-[44px] shrink-0 items-center gap-1.5 rounded-md border border-[#00ff41]/40 px-2 font-mono text-[11px] font-bold text-[#00ff41]/90 hover:border-[#00ff41]/70 hover:bg-[#00ff41]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00ff41]"
                  >
                    <span aria-hidden="true" className="grid h-4 w-4 shrink-0 place-items-center rounded-[5px] text-[10px] font-black text-black"
                      style={{ background: 'linear-gradient(140deg,#00ff41 0%,#31d0ff 48%,#8b5cf6 100%)' }}>M</span>
                    Muse
                  </button>
"""
page = page.replace(anchor_inbox_close, muse_nav, 1)

# --- 3. the remount key, so an already-open panel also lands on Muse --------
state_anchor = '  const [mredPanelOpen, setMredPanelOpen] = useState(false)\n'
once(page, state_anchor, 'panel state')
page = page.replace(
    state_anchor,
    state_anchor +
    "  // Bumped only by the nav's Muse entry: a fresh mount re-reads the saved view,\n"
    "  // so choosing Muse works even while the panel is already open.\n"
    "  const [mredPanelKey, setMredPanelKey] = useState(0)\n",
    1,
)

mount_anchor = '            <OmpNoticePanel\n'
once(page, mount_anchor, 'panel mount')
page = page.replace(mount_anchor, '            <OmpNoticePanel\n              key={mredPanelKey}\n', 1)

# --- 4. a Muse switch inside the inbox header, reachable on phones ----------
panel_anchor = (
    "              {workspace === 'list' ? '⤡' : '⤢'}\n"
    "            </button>\n"
)
once(panel, panel_anchor, 'workspace toggle')
panel = panel.replace(
    panel_anchor,
    panel_anchor + """            {/* Owner (2026-12-20): Muse is also one press away from any other view. The
                select above keeps every entry it had; this only chooses the same one. */}
            <button
              type="button"
              onClick={() => chooseView('muse')}
              aria-pressed={view === 'muse'}
              aria-label="Show the Muse AI view"
              title="Muse · Meta AI"
              className={
                'flex shrink-0 items-center gap-1 rounded-md border px-1.5 font-mono text-[10px] font-bold sm:px-2 ' +
                (view === 'muse'
                  ? 'border-[#00ff41]/70 bg-[#00ff41]/15 text-[#00ff41]'
                  : 'border-[#00ff41]/35 text-[#00ff41]/85 hover:bg-[#00ff41]/10')
              }
              style={{ minHeight: 34 }}
            >
              <span
                aria-hidden="true"
                className="grid h-4 w-4 shrink-0 place-items-center rounded-[5px] text-[10px] font-black text-black"
                style={{ background: 'linear-gradient(140deg,#00ff41 0%,#31d0ff 48%,#8b5cf6 100%)' }}
              >
                M
              </span>
              <span className="hidden sm:inline">Muse</span>
            </button>
""",
    1,
)

save(PAGE, page)
save(PANEL, panel)
print('patched %s and %s' % (PAGE, PANEL))
