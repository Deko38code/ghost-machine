'use client'

// Muse launcher — one button in the admin's right-hand pane, beside Mr Ed.
//
// There is no embeddable Muse widget: muse.ai refuses framing (X-Frame-Options:
// SAMEORIGIN, CSP frame-ancestors 'self') and ships no embed/oEmbed/script API, so
// the only way to reach the real agent — with all of its plugins, exactly like the
// desktop app — is to LAUNCH it. A plain left click tries the installed Muse
// desktop app first (its custom URL scheme), and if the app is not installed it
// opens the Muse web app in a new tab. Middle / ctrl / cmd click behaves like a
// normal link. Nothing here touches the coach, Mr Ed, or any page state.
import { useCallback, useEffect, useRef, useState } from 'react'

const APP_SCHEME = 'hatch://thread/new' // Muse desktop ("Embed") deep link
const WEB_URL = 'https://muse.ai/thread/new' // universal link → app if installed, else web

export default function MuseLauncher() {
  const [note, setNote] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const blurred = useRef(false)

  // A focused page that blurred right after the scheme attempt means the desktop
  // app took over — in that case we do not also open the web app.
  useEffect(() => {
    const onBlur = () => { blurred.current = true }
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('blur', onBlur)
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  const openWeb = useCallback((why?: string) => {
    if (why) setNote(why)
    window.open(WEB_URL, '_blank', 'noopener,noreferrer')
  }, [])

  const launch = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    // Let the browser handle modified / non-left clicks as a normal link.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    blurred.current = false
    setNote('')

    // Try the desktop app. A browser that does not know the scheme simply does
    // nothing (no navigation), which the timeout below catches.
    try { window.location.href = APP_SCHEME } catch { /* scheme unsupported — fall through */ }

    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      if (blurred.current) { setNote('Opening the Muse app…'); return }
      openWeb('Muse app not found on this device — opening the web app.')
    }, 1000)
  }, [openWeb])

  return (
    <section className="mb-3 overflow-hidden rounded-xl border border-[#C9A840]/50 bg-[#141428]">
      <div className="flex items-center gap-2 border-b border-[#C9A840]/25 px-3 py-2">
        <span aria-hidden="true" className="text-base">🪶</span>
        <h3 className="text-sm font-extrabold" style={{ color: '#F5E6B8' }}>Muse</h3>
      </div>
      <div className="space-y-2 p-3">
        <p className="text-[11px] leading-5 text-slate-300">
          Open Muse — the desktop app when it is installed (all plugins), otherwise the web app.
        </p>
        <a
          href={WEB_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={launch}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#C9A840] px-3 py-2 text-sm font-bold hover:bg-[#C9A840]/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A840] active:scale-[0.99]"
          style={{ minHeight: 44, color: '#F5E6B8', background: 'rgba(201,168,64,0.15)' }}
        >
          <span aria-hidden="true">↗</span> Open Muse
        </a>
        {note && <p role="status" className="text-[11px] leading-5" style={{ color: '#9ff5bd' }}>{note}</p>}
      </div>
    </section>
  )
}
