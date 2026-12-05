---
name: meta-ads
description: Run our Meta/Facebook (and multi-platform) ad campaigns through the owner-gated /api/meta-agent routes with `node ~/ads-agent/ads.mjs` — status, plan, post, launch PAUSED, pause; never spend without an explicit confirm.
---

# Skill: meta-ads

Use this when the operator asks for anything about ads: Facebook/Meta ads, an
Instagram or Page post, a cross-platform campaign, a campaign plan, pausing an
ad, or "what's configured".

## How to call it

The ads agent lives on our server; the CLI in the workspace is the door:

```
node ~/ads-agent/ads.mjs status
node ~/ads-agent/ads.mjs health
node ~/ads-agent/ads.mjs verify
node ~/ads-agent/ads.mjs log 20
node ~/ads-agent/ads.mjs preview <product>
node ~/ads-agent/ads.mjs plan '<json>'
node ~/ads-agent/ads.mjs post '<json>'
node ~/ads-agent/ads.mjs campaign '<json>'
node ~/ads-agent/ads.mjs launch '<json>' --approved
node ~/ads-agent/ads.mjs pause <objectId>
node ~/ads-agent/ads.mjs activate <objectId> --confirm
```

The `meta-ads` MCP server is registered, but Muse's MCP ids contain a dot and the
relay's function-calling path mangles them into a bare name the session rejects
(`unknown_tool`). The CLI is the working path; the routes and gates are the same.

## Procedure

1. **Status first.** `node ~/ads-agent/ads.mjs status` — read each platform's
   `configured` and `needs`. If the platform the operator named has
   `configured: false`, report the exact env names it needs and stop there; do
   not fake a post.
2. **Copy without side effects.** `preview <product>` (one product) or `plan`
   (paid chain plan). Nothing is posted and the plan makes no network call.
3. **Organic posting.** `post '{"platforms":[...],"product":"...","approved":true}'`
   **only when the operator asked for that post**. Without `approved:true` you
   get the plan — show it.
4. **Paid ads.** `launch '<json>' --approved` creates Campaign → AdSet →
   AdCreative → Ad, all `PAUSED`. Say plainly that everything is paused and
   what the object ids are.
5. **Starting spend.** `activate <objectId> --confirm` only on an explicit,
   named instruction. If the operator did not name the campaign, ask which one —
   never guess.
6. **Pause.** `pause <objectId>` any time it is asked for.
7. **Report.** Run id, per-platform outcome, object ids, and what is still
   missing. Quote the server's answer; invent nothing.

## Never

- Never create an ACTIVE object, never add `--confirm` on your own initiative.
- Never print or request a token; credentials are env names only.
- Never report a plan as a post, or a paused ad as live.
