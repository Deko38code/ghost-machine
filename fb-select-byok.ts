// Select a saved ChatGPT (Codex Pro) connection as freebuff's active provider.
// Writes ~/.config/manicode/settings.json in the exact allowlisted shape that
// cli/src/utils/settings.ts validateSettings() accepts (byokConnection:
// {id, revision, provider, model}). No secret goes in this file.
import fs from 'node:fs'
import { createBunByokConnectionStore } from '/home/ghost/freebuff/sdk/src/byok.ts'

const settingsPath = '/home/ghost/.config/manicode/settings.json'
const want = process.argv[2] || 'gpt-6-luna'

const store = createBunByokConnectionStore()
const all = await store.list()
const pick = all.find((c) => c.model === want && c.provider === 'chatgpt')
if (!pick) {
  console.log('not found:', want)
  console.log('chatgpt models available:', all.filter((c) => c.provider === 'chatgpt').map((c) => c.model).join(', '))
  process.exit(1)
}

const before = JSON.parse(fs.readFileSync(settingsPath, 'utf8'))
console.log('before byokConnection:', JSON.stringify(before.byokConnection ?? null))

const next = {
  ...before,
  byokConnection: {
    id: pick.id,
    revision: pick.revision,
    provider: pick.provider,
    model: pick.model,
  },
}
fs.writeFileSync(settingsPath, JSON.stringify(next, null, 2))

const after = JSON.parse(fs.readFileSync(settingsPath, 'utf8'))
console.log('after  byokConnection:', JSON.stringify(after.byokConnection))
console.log('revision ok:', Number.isSafeInteger(after.byokConnection.revision) && after.byokConnection.revision > 0)
console.log('other keys preserved:', Object.keys(before).filter((k) => k !== 'byokConnection').every((k) => k in after))

const resolved = await store.resolve({ id: pick.id, revision: pick.revision })
console.log('resolve:', pick.model, '| key len', resolved.apiKey ? resolved.apiKey.length : 0,
  '| accessToken()', typeof resolved.accessToken === 'function' ? 'present' : 'absent')
