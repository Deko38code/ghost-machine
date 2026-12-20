// Verify the saved ChatGPT connections resolve (key comes back from the OS
// keychain) and that one live Luna call works through the Codex endpoint.
import { createBunByokConnectionStore } from '/home/ghost/freebuff/sdk/src/byok.ts'

const store = createBunByokConnectionStore()
const all = await store.list()
const chats = all.filter((c) => c.provider === 'chatgpt')
console.log('chatgpt connections:', chats.length)

for (const pick of ['gpt-6-luna', 'gpt-6.2-sol']) {
  const c = chats.find((x) => x.model === pick)
  if (!c) {
    console.log(pick, '-> not saved')
    continue
  }
  try {
    const r = await store.resolve({ id: c.id, revision: c.revision })
    console.log(pick, '-> resolve ok | key len', r.apiKey ? r.apiKey.length : 0,
      '| accessToken()', typeof r.accessToken === 'function' ? 'present' : 'absent')
  } catch (e) {
    console.log(pick, '-> resolve FAILED:', e?.message)
  }
}

// Live check: Codex /models with the key the store hands back (proves the stored blob is usable).
const luna = chats.find((x) => x.model === 'gpt-6-luna')
if (luna) {
  const r = await store.resolve({ id: luna.id, revision: luna.revision })
  const token = r.accessToken ? await r.accessToken() : r.apiKey
  const res = await fetch('https://chatgpt.com/backend-api/codex/models?client_version=1.0.0', {
    headers: {
      accept: 'application/json',
      authorization: 'Bearer ' + token,
      originator: 'freebuff',
      'user-agent': 'Freebuff/1.0',
      ...(r.accountId ? { 'chatgpt-account-id': r.accountId } : {}),
    },
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  })
  console.log('codex /models with stored sign-in ->', res.status)
  await res.body?.cancel()
}
