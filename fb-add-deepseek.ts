// Add a DeepSeek BYOK connection to freebuff's config, through the SDK's own
// store (which takes the metadata lock and re-validates the whole file).
// Key stays an env reference (env:OLLAMA_LOCAL_KEY) — no secret is written.
import { createBunByokConnectionStore } from '/home/ghost/freebuff/sdk/src/byok.ts'

const store = createBunByokConnectionStore()

const before = await store.list()
console.log('before:', before.map((c) => `${c.name}/${c.model}`).join(', ') || '(none)')

const existing = before.find((c) => c.model === 'deepseek-v4.1-flash:cloud')
let connection = existing
if (existing) {
  console.log('already present, id', existing.id, 'rev', existing.revision)
} else {
  connection = await store.create({
    name: 'DeepSeek v4.1 Flash (Ollama)',
    provider: 'openai-compatible',
    model: 'deepseek-v4.1-flash:cloud',
    baseUrl: 'http://localhost:11434/v1',
    credentialRef: 'env:OLLAMA_LOCAL_KEY',
    contextWindow: 32768,
    maxOutputTokens: 4096,
  })
  console.log('created:', connection.name, '| id', connection.id, '| rev', connection.revision, '| ref', connection.credentialRef)
}

const check = await store.validate({ id: connection.id, revision: connection.revision })
console.log('validate ok:', check.ok, '| status', check.statusCode ?? '-', '| modelListed', check.modelListed ?? '-')
if (!check.ok) console.log('message:', check.message)

const after = await store.list()
console.log('after:', after.map((c) => `${c.name} -> ${c.model} (${c.id.slice(0, 8)}, rev${c.revision})`).join(' | '))
