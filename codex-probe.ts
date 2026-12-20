// Read-only: is the Codex CLI's saved ChatGPT token still live, and what Codex
// models does the plan list? Prints NO token material (lengths/times only).
import fs from 'node:fs'

const auth = JSON.parse(fs.readFileSync('/home/ghost/.codex/auth.json', 'utf8'))
const t = auth.tokens || {}
const decode = (jwt: string) => {
  const part = String(jwt).split('.')[1]
  if (!part) return null
  try {
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'))
  } catch {
    return null
  }
}
const claims = decode(t.access_token)
const now = Math.floor(Date.now() / 1000)
console.log('auth_mode:', auth.auth_mode, '| last_refresh:', auth.last_refresh)
console.log('access_token claims: exp', claims?.exp, '| now', now,
  '| live_for_min', claims?.exp ? Math.round((claims.exp - now) / 60) : 'n/a')
console.log('account_id present:', Boolean(t.account_id), '| refresh_token len:', t.refresh_token ? String(t.refresh_token).length : 0)

if (claims?.exp && claims.exp > now) {
  const r = await fetch('https://chatgpt.com/backend-api/codex/models?client_version=1.0.0', {
    headers: {
      accept: 'application/json',
      authorization: 'Bearer ' + t.access_token,
      originator: 'freebuff',
      'user-agent': 'freebuff-cli/1.0.0',
      ...(t.account_id ? { 'chatgpt-account-id': t.account_id } : {}),
    },
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  })
  console.log('GET /codex/models ->', r.status)
  const body = await r.json().catch(() => null)
  const rows = Array.isArray(body?.models) ? body.models : []
  if (rows.length) {
    console.log('plan lists', rows.length, 'codex models:')
    for (const m of rows) {
      console.log('  -', m.slug, '| vis', m.visibility ?? '-', '| upgrade', m.upgrade ?? '-', '| ctx', m.context_window ?? '-')
    }
  } else {
    console.log('no model rows; body keys:', body ? Object.keys(body).join(',') : '(unparseable)')
  }
} else {
  console.log('access token expired -> a refresh would rotate the refresh token and log the codex CLI out; not doing that.')
}
