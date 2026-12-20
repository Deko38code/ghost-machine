// Wire the existing Codex CLI ChatGPT (Pro) sign-in into freebuff as BYOK
// connections, through the SDK's own store. Uses the LIVE access token in
// ~/.codex/auth.json (no refresh => the Codex CLI's refresh token is not
// rotated by this script). Prints no token material.
import fs from 'node:fs'
import { createBunByokConnectionStore } from '/home/ghost/freebuff/sdk/src/byok.ts'
import {
  listChatGptModels,
  parseChatGptTokens,
  serializeChatGptTokens,
} from '/home/ghost/freebuff/sdk/src/chatgpt.ts'

const auth = JSON.parse(fs.readFileSync('/home/ghost/.codex/auth.json', 'utf8'))
const t = auth.tokens || {}

// Shape the Codex CLI's tokens into the SDK's ChatGptTokens.
const claims = JSON.parse(Buffer.from(String(t.access_token).split('.')[1], 'base64url').toString('utf8'))
const tokens = {
  accessToken: t.access_token,
  refreshToken: t.refresh_token,
  expiresAt: Number(claims.exp) * 1000,
  ...(t.account_id ? { accountId: t.account_id } : {}),
}
// Round-trip through the SDK's own serializer/parser so the stored blob is exactly what freebuff expects.
const roundTripped = parseChatGptTokens(serializeChatGptTokens(tokens))
console.log('sign-in: account', roundTripped.accountId ? 'present' : 'MISSING',
  '| expires', new Date(roundTripped.expiresAt).toISOString(),
  '| live_for_min', Math.round((roundTripped.expiresAt - Date.now()) / 60000))

const models = await listChatGptModels(roundTripped)
console.log('plan lists', models.length, 'codex models:', models.map((m) => m.model).join(', '))

const store = createBunByokConnectionStore()
const saved = await store.saveChatGptSignIn(roundTripped, models)
console.log('saved chatgpt connections:', saved.length)
for (const c of saved) console.log('  -', c.model, '| ctx', c.contextWindow, '| out', c.maxOutputTokens, '| rev', c.revision)

const all = await store.list()
console.log('total connections now:', all.length, '->', all.map((c) => `${c.provider}:${c.model}`).join(', '))
