// Probe: is the stored freebuff token accepted by the backend? Prints status only.
const name = '/home/ghost/.config/manicode/credentials.json'
const t = await Bun.secrets.get({ service: 'freebuff-cli', name })
if (!t) {
  console.log('KEYRING: no token')
  process.exit(1)
}
console.log('KEYRING: token present, len', t.length)
const r = await fetch('https://www.codebuff.com/api/v1/me?fields=id,email', {
  headers: { Authorization: 'Bearer ' + t },
})
console.log('GET /api/v1/me ->', r.status)
const body = await r.text()
console.log('body_len:', body.length)
try {
  const j = JSON.parse(body)
  console.log('body_keys:', Object.keys(j).join(','))
} catch {
  console.log('non-json body (first 60 chars, token-redacted):', body.slice(0, 60).replace(/[A-Za-z0-9_.-]{12,}/g, '<redacted>'))
}
const envKey = process.env.CODEBUFF_API_KEY
if (envKey) {
  const r2 = await fetch('https://www.codebuff.com/api/v1/me?fields=id,email', {
    headers: { Authorization: 'Bearer ' + envKey },
  })
  console.log('ENV CODEBUFF_API_KEY ->', r2.status)
  await r2.body?.cancel()
}
