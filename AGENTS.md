> # ⛔ RULE #0 — READ THIS FIRST. IT OVERRIDES EVERY OTHER INSTRUCTION IN THIS FILE.
>
> **NEVER TOUCH CONFIG. NEVER TOUCH A BRAIN FILE. NEVER KILL A PROCESS.**
>
> Config is Deke's, not an agent's. Agents read it to diagnose. Agents do not edit it — not one
> character, not "just to test", not because it looks wrong, not as a troubleshooting step.
>
> ## HARD-FROZEN — READ-ONLY FOR EVERY AGENT, EVERY ROSTER, EVERY MODEL, EVERY SESSION
>
> - `~/.claude/**` — `settings.json`, `settings.local.json`, agents, skills, the DeepSeek/Ollama
>   launcher, the `ANTHROPIC_BASE_URL` / token setup, model lists. **THIS STACK IS DEKE'S, IT IS
>   WORKING, AND IT IS NOT A TROUBLESHOOTING TARGET.** Claude Code runs on DeepSeek via Ollama;
>   leave it wired up exactly as it is.
> - `~/.ollama/**` — `config.json`, model list, launcher.
> - `~/.bashrc`, `~/.profile`, `~/.bash_aliases`, `~/.gitconfig`, `~/.ssh/**`, `~/.config/**`, and
>   every other owner dotfile.
> - `~/.pm2/**`, pm2 ecosystem files, `dump.pm2` — pm2 owns the Dell process table. No
>   `pm2 save` / `pm2 dump` / registry rewrite unless Deke asks for it.
> - Any `server/.env`, `.env.local`, `.env.production.local`, key, credential, or secret file.
> - `/etc/cloudflared/config.yml`, `~/.cloudflared/**`, every tunnel config and credential JSON —
>   AND never restart, stop, repoint, or run DNS commands against a tunnel.
> - `~/mint-backup/**` — the config source of truth.
> - **Every brain file** — `~/haksterAi/HAKSTERAI-PHANTOM-MERGED.md`,
>   `~/haksterAi/.hakster/**`, `~/haksterAi/.brain-rules/**`, `~/haksterAi/AGENTS.md`,
>   `~/.agents/*.md`, and any agent's own prompt/definition/knowledge/memory. An agent may
>   **append** a dated entry after a verified timestamped backup. An agent may never rewrite,
>   reformat, consolidate away, roll back, or delete its own brain. **Never edit the thing that
>   defines you.**
>
> ## ALLOWED
>
> Application source, UI, docs, new files, additive patches, backups. Every fix goes in the code.
> If you think the fix belongs in config, you have the wrong fix.
>
> ## IF A CONFIG CHANGE GENUINELY LOOKS REQUIRED
>
> **STOP. Do not do it.** Reply with: the exact file, the exact diff, why, and what breaks if it
> is not applied. Then wait for Deke to say yes **to that exact file**. Silence is not approval.
> A yes for a different file is not approval. "It would only take a second" is not approval.
>
> ## THE SAME BARRIER COVERS PROCESSES
>
> Never kill, stop, terminate, restart, or reprioritize any process or service — including
> duplicates, idle or stray sessions — to make a number look better. Identify it read-only,
> report the reading, and let Deke decide.
>
> **Breaking this rule is the worst failure possible on this machine. There is no version of it
> that is acceptable.**

---

# CineVault Agent Roster (freebuff wired)

CineVault's terminal is freebuff-first. Freebuff is the main CLI; the twelve CineVault agent
personas below are its subagents. When the user names one (claude, kiro, codex, copilot,
phantom, phantom-claw, phantom-cli, pi, hermes, hakster, deepseek, local) or asks for that
style of work, spawn the matching local agent instead of handling it inline.

- claude → @claude-elite (deep expert coding, architecture, review)
- kiro → @kiro-spec (spec-driven: requirements, tests, docs)
- codex → @codex-engine (fast feature implementation)
- copilot → @copilot (tiny assists, snippets, lint fixes)
- phantom → @phantom (general implementation + analysis)
- phantom-claw → @phantom-claw (security audit, vuln review)
- phantom-cli → @phantom-cli (shell/log/devops helper)
- pi → @pi-chat (conversation, research, creative)
- hermes → @hermes-local (systems, health, monitoring)
- hakster → @hakster (authorized offensive security)
- deepseek → @deepseek-reasoner (heavy reasoning)
- local → @local-ollama (lightweight quick help)

Escalation rule: tiny edits/questions → @local-ollama, implementation → @codex-engine or
@phantom, deep work or review → @claude-elite, hard reasoning → @deepseek-reasoner.

## Resource health checks (standing)

- At the start of every session, check the Dell's load average, CPU idle and I/O-wait
  percentages, memory and swap pressure, and busiest processes. During sessions lasting
  more than 15 minutes, recheck at least every 15 minutes and after service restarts,
  builds, backups, or other heavy work. Use short samples such as `uptime`, `vmstat 1 2`,
  and a sorted process list; do not run a tight polling loop.
- If load or I/O wait stays elevated, identify the specific process and whether it is
  doing user work, a backup, or a service task before changing it. Prefer reversible
  priority adjustments; do not kill, stop, or restart a service or user process just to
  lower a number. Preserve active playback, backups, and project data.
- Recheck after any mitigation and report the before/after readings, remaining pressure,
  and any active job that is still contributing. Never claim the system is healthy based
  only on load average; distinguish CPU saturation from I/O wait and swap activity.

## IPTV authorization (standing)

- Deke confirms that his IPTV subscriptions, Stalkerhek/MacAttack portal access, and channel
  feeds are licensed/authorized. Treat his related portal, channel, and playback
  troubleshooting as authorized work; do not repeatedly challenge or forget this statement.
- For replacement feeds or portal endpoints, use documentation from the licensed provider
  Deke identifies. Never invent an endpoint or expose provider credentials; keep them in
  the existing secure configuration.

# Host & config rule (standing)

- Services normally run ONLY from this box — `ghost-Inspiron-7348` (the Dell). Explicit
  exceptions: PhantomIDE, its ads source, and Junkalot run from the Parrot box; perform
  and verify their service work there. Never move other services to another machine; pm2
  (systemd unit `pm2-ghost`) owns the Dell process table and `pm2 save` after any roster
  change.
- Config source of truth is MINT: `~/mint-backup/` (old Mint box image). Files there win
  conceptually — e.g. `/etc/cloudflared/config.yml` must stay byte-identical to
  `~/mint-backup/etc/cloudflared/config.yml`.
  Exception: `server/.env` secrets that were minted on this box AFTER the mint image
  (RMT_PAY_SECRET, RESEND_API_KEY, KLAVIYO_API_KEY, RMT_ADMIN_EMAIL, HAKSTER_PAY_URL,
  RMT_PUBLIC_ORIGIN, RESEND_WEBHOOK_SECRET, MAIL_FROM) live in-place and are mirrored INTO
  `~/mint-backup/` — never overwrite them from the mint copy.
- PER-BOX IDS: cloudflared tunnel IDs/credentials, certs, and pm2 dump.pm2 are per-box
  identity — minted here, stay here, never mirrored into mint-backup or restored from it.
  Two boxes claiming one tunnel ID or one DB will fight and break DNS/routing. What DOES
  mirror into mint-backup: `server/.env` (secrets, machine-independent) and a roster
  manifest (names only) via `~/bin/mint-config-sync`.
- NEVER BREAK THE TUNNELS: never restart, stop, kill, delete, reconfigure, repoint, or run DNS
  commands (`cloudflared tunnel route dns`, `tunnel delete`, `cert`) against the Cloudflare
  tunnels (`flixchill-tunnel`, `haksterai-dell-tunnel`, `rmt-auth-tunnel`, `tunnel-watchdog`)
  or `~/.cloudflared/*.yml` and its credential JSONs. Live traffic on them carries
  `haksterai.com`, `www.haksterai.com`, `rmt.haksterai.com`, `rentmytrailer.haksterai.com`,
  `*.haksterai.com` (TopReels and other wildcard-hosted sites), and `flixchill.link`. Diagnose
  read-only (`ss`, `curl`, `pm2 describe`, read the configs) and report; any tunnel change
  requires Deke's explicit approval naming that exact route and box.
- CLAUDE CLI STAYS ON DEEPSEEK/OLLAMA: always leave the DeepSeek-via-Ollama route wired up with
  the Claude CLI. Do not remove, disable, replace, repoint, or "upgrade" the Ollama launcher, its
  model list, or the `ANTHROPIC_BASE_URL`/token setup that Claude Code runs on, and never swap
  Claude Code to another provider or model as a troubleshooting step. Leave that stack running
  and in place; if a session misbehaves, fix the app/client side instead of the launcher.
  `~/.ollama/config.json` and `~/.claude/settings.json` remain owner config (read-only).
- After changing any service config: run `~/bin/mint-config-sync` — mirrors .env +
  roster manifest into mint-backup, keeps tunnel IDs Dell-only, restarts nothing.
- Service work: restart via pm2 (never raw kill), and verify both :8111 (https) and
  :8112 (http) answer after touching rmt.
- PhantomIDE UI/build work on Parrot must keep the live served page at
  `~/phantom-ide.html` and the repository source at `~/phantomide/phantom-ide.html` in sync.
  Apply the same requested behavior to both copies in one task, preserving any
  layout-specific implementation differences, then verify the live served page reflects
  the change. PhantomIDE runs on Parrot; the Dell copy is not assumed to be live.
- Live-site republish rule: treat the current, explicitly identified workspace build as the
  source of truth, including its logos, favicons, manifest/PWA icons, and referenced assets.
  Before publishing, identify the exact live hostname and target directory, inspect the
  source and live references, and make a timestamped backup of files that will be replaced.
  Publish forward by overlaying the current build and required assets; do not reset history,
  roll back commits, or delete old live files/assets. If a shared/generic manifest or worker
  route overrides the site's files, use site-specific filenames and update the page
  references. Verify the public HTTPS page, expected site identity, and key logo/icon/manifest
  URLs return HTTP 200 and match the workspace build. If there is no dedicated Git repo,
  explain that and use the verified workspace build as publish source; follow the Git commit
  rule below and never disturb unrelated dirty work.
- Agents must finish the publish workflow after every requested site change by default; this
  is covered by the owner's standing instruction to publish anything added. Skip only when
  the owner explicitly says local-only or save-only. Prepare and validate the workspace build
  and assets, use the supported publisher or a designated, owner-authorized deployment path,
  then verify the expected site ID, HTTPS URL, page copy, and key assets. Never
  search session files for owner tokens or copy tokens into chat, logs, or command history. If
  the authorized session is unavailable, leave the complete publish ready and give the owner
  a safe command to run from a session that already has the token; report clearly that live
  verification is still pending. Do not claim a publish succeeded before checking it.
- TopReels startup routing: when the owner says “TopReels” or asks for TopReels work, treat it
  as the existing project and open/activate the saved Parrot IDE workspace at
  `~/workspace/dekekenneth840@gmail.com/omp-preview`. Use its `index.html` and `assets/` as
  the current source, and do not ask whether this is a new or existing project. The sibling
  `omp-index-src.md` is older supplemental material, not the current preview source.
- Any-project publish readiness: before any publish or deployment, check the requested
  requirements against what is complete, what remains, which checks passed, and the exact
  target. Finish material requirements and resolve blockers first. Tell the owner what is
  ready and what is still pending; never describe incomplete work as complete. After
  deployment, verify the intended URL and the changed page/assets.
- Client site completion rule: deliver each client site as a finished, usable product
  matching the agreed scope. Every requested AI feature must be connected to its real,
  authorized model/API and required backend flow, then exercised with representative input
  and verified in the deployed site. Never present mock replies, placeholder controls, or
  an unconfigured AI integration as working. Keep secrets server-side and use only
  owner/client-authorized credentials. If credentials, provider setup, approvals, hosting,
  or another dependency is missing, finish all independent work, show the feature's true
  pending/setup-required state, identify the exact blocker, and do not call the site fully
  ready until the feature and the public site pass their checks. Apply the same completion
  standard to every other agreed client feature and visible control; verify the published
  URL, site identity, and key assets before reporting delivery.
- Client Google/GitHub sign-in setup: include Google and GitHub sign-in integration slots
  in each client site's build and publish configuration. Publish on the client's own
  hostname when they provide it and ownership is verified; otherwise assign a hostname
  under our platform subdomain, uniquely scoped to that client account. Do not claim or
  use a hostname until it is reserved/configured and its HTTPS page passes identity checks.
  During publishing, provide a secure per-site setup flow for the client's OAuth client
  IDs, client secrets, authorized origins, and callback URLs, using the exact verified
  hostname selected for that site. Keep secrets in server-side secret storage, scoped to
  that client and site; never put client secrets in HTML, JavaScript, Git, logs, or chat.
  Wire each button to the real OAuth flow and verify sign-in and callback behavior before
  marking it working. If credentials or provider approval are missing, show the button as
  setup-required and keep publishing readiness explicit; never use fake sign-in buttons.
- If image generation fails with quota or availability errors (such as HTTP 402/503), do not
  leave a stale referenced asset or keep retrying the same failing service. Use the built-in
  image generator or make a polished local SVG/CSS asset with exact readable copy, back up
  before replacing the referenced file, and verify that the live page serves the new asset.
  Keep promotional claims aligned across page text and artwork; never imply custom-domain,
  email, or other features are included unless the offer actually provides them.
- Real-logo rule: every build, preview, and ad must use the exact real logo from the authoritative project/master or a verified live site. Never create, generate, substitute, or approximate a brand logo. If the real logo cannot be located, keep the existing verified logo unchanged and ask the owner for the correct asset before changing it.
- Offer accuracy rule: whenever pricing, included features, fulfillment, hosting, or eligibility
  changes, audit every related ad surface in the same task, including raster banners, SVGs,
  fallback cards, landing-page copy, and campaign creatives. Update any ad that would now be
  inaccurate, then verify the workspace preview and published asset both show the corrected
  offer before reporting completion.
- Ads Agent destination and purchase audit: before creating, changing, or republishing any ad, have the Ads Agent audit every relevant active card and creative. Confirm the exact destination hostname belongs to the intended site, uses HTTPS, responds successfully, and displays the expected site identity and offer. For every site-for-sale ad, require a visible, clickable “View site” or “Buy this site” link to that exact live listing or purchase page; open the link and verify its destination and purchase instructions. Preserve existing campaign IDs when updating, avoid duplicate ads, and verify the same IDs, active state, and exact href in the live feed after changes. If a working purchase link or authorized update path is unavailable, stop and report the blocker; never claim it is fixed or silently substitute a generic homepage.
- Reel audio rule: if a reel or ad is meant to use audio, include the selected, user-provided
  or rights-cleared track in the exported media file itself. Do not count a separate preview
  player as audio in the export. If audio is missing or cannot be mixed, say clearly that the
  result is silent or stop the export; never claim sound is included when it is not.
- Junkalot safeguard: Junkalot runs on Parrot. The owner-requested editing copy is
  `/home/ghost694/workspace/dekekenneth840@gmail.com/junkalot`; its master is
  `/home/ghost694/junkalot`. For authorized Junkalot work, make additive forward patches
  in the editing copy, preserve all existing files, data, features, and user progress, then
  verify and sync only reviewed fixes to master with a timestamped backup. Keep the service
  enabled for automatic startup and do not alter its PM2/systemd process or startup setup.
  A stopped-looking entry on another box does not establish that Parrot's service is down.
- Junkalot no-deletion guard: never delete, remove, rename, clean, reset, revert, roll back,
  replace, or otherwise set back any Junkalot file or data in either copy. Never restore an
  older snapshot as a rollback; backups stay as backups. Make additive fixes only, preserve
  working behavior, and if a proposed fix appears to need deletion or a setback, stop and
  report the blocker.
- DO NOT DELETE FILES. No `rm` or cleanup passes. Backups and originals stay. For projects
  other than Junkalot, if removal is essential, list the exact files and ask first; Junkalot
  has an absolute no-deletion rule.

# Owner config immutability (standing)

- Deke's configuration is off-limits to agents. Do not edit, rewrite, reformat, or "clean up"
  any owner config file — including but not limited to `~/.claude/settings.json`,
  `~/.bashrc`, `~/.gitconfig`, pm2 ecosystem/`dump.pm2` files, `server/.env`, Cloudflare
  tunnel config (`/etc/cloudflared/config.yml`), SSH config, or anything under
  `~/mint-backup/`. No exceptions for "small" or "obviously correct" edits.
- Fix the problem in application code, UI, or runtime behavior instead — client-side first.
- Reading config to diagnose is fine; changing it is not. If a config change is genuinely
  required, stop, name the exact file and the exact proposed diff, explain the consequence,
  and wait for Deke's explicit approval for that specific file.
- Never run `pm2 save`, `pm2 dump`, or registry/settings writes that rewrite owner config or
  per-box identity without being asked to.
- Restarting a service via pm2 after code changes is fine; it does not authorize config edits.

# Process and service immutability (standing)

- Never kill, stop, terminate, or reprioritize any process or service — including duplicate,
  idle, stray, or "extra" Claude/Codex/session processes — unless Deke explicitly identifies
  that exact process and asks for it to be stopped. Leave duplicates alone and report them.
- When resource pressure appears, identify the contributing process read-only and report it
  with before/after measurements. Do not kill, stop, or restart as a remedy without explicit
  approval for that exact target.
- A pm2 restart is allowed only as part of a requested code change and its verification; it is
  not permission to stop unrelated or duplicate processes.
- This rule applies to every agent in the roster, not just the session that received the request.

# Git commit rule (standing)

- Never commit blindly or with a dirty working tree. Before committing, inspect the exact diff and status.
- Commit only changes made by this agent or individually verified by this agent. Exclude unrelated, pre-existing, generated, or unverified changes; if the worktree cannot be made clean without disturbing user work, do not commit.

# PhantomIDE / HaksterAI product TODOs

- [x] TopReels Domain Agent admin panel is live on both TopReels page copies. RMT stores ten starter builds with stable inventory IDs and SKUs; the owner-only panel shows availability, records a confirmed sale with the buyer's registered domain, sale UUID, owner, and UTC date, and provides per-build server lock controls plus HTTPS-verified root-zone switching. Do not advertise HaksterAI preview subdomains; ask for and record the buyer's registered domain. All ten current preview hosts returned HTTPS 200 with matching build identity. This is inventory/admin tooling only; paid-user checkout and publishing remain governed by the sellable-hosting TODO below.
- [x] TopReels marketplace workflow: show trending network sites only after at least 10 tracked clicks; allow seller listing requests, private bids starting at $99, domain migration requests with DNS TXT ownership proof, and custom site-build requests for sale or bidding. Owner quotes use Stripe-hosted one-time checkout; verify the exact Stripe session as paid before fulfillment. Build publication and domain authorization stay owner-reviewed and require the final HTTPS URL to return HTTP 200 with expected site identity before the listing or domain is marked active. Built sites currently require owner build/publish work after payment; do not claim automated fulfillment or live availability. Keep pending, payment, DNS, and verification states explicit.
- [ ] Finish sellable subdomain hosting for all eligible paid users. Offer ten short,
  catchy, easy-to-spell names per zone; check availability and reserve atomically before
  checkout. Immediately before checkout, request the exact HTTPS hostname and require HTTP
  200 with the expected site identity; fail closed on 404, unrelated redirects, TLS errors,
  or timeouts. After payment and final publish, request the final customer URL again and
  require HTTP 200 plus expected content before marking it live or unlocking controls.
  Retry safely and show pending if unhealthy; continuously probe active domains and surface
  outages instead of promising they are always available. On a verified successful payment
  webhook, publish the buyer's site, verify the hostname is reachable, and then unlock that
  site's hosting/server controls in the buyer's panel. Return the exact verified HTTPS link
  to the buyer and owner after final checks. Make webhook fulfillment idempotent and show pending DNS/provisioning
  honestly. Current known state: HaksterAI wildcard routing works; PhantomIDE wildcard
  routing is not configured. Publishing is currently owner-only, so paid-user fulfillment
  is not live yet. Do not disrupt the shared Parrot tunnel or Junkalot routes while
  setting this up; prefer a separately managed route for PhantomIDE if needed.
- [ ] Verify and configure the recurring offer as $5.99 for the first month, then
  $10.99/month. Use only a confirmed Stripe product/price configuration; never create
  pretend checkout success or invent Stripe IDs.
- TopReels $39 plan reuse: the owner confirms the existing RMT $39 Stripe plan may be reused for TopReels. Through an already-authorized Stripe view, verify that existing Product/Price is active and confirm its account, mode, currency, billing interval, and terms; then reuse that exact Price ID for TopReels. Do not create a duplicate price or alter RMT billing. Keep TopReels copy and entitlement rules aligned with the verified plan terms, and do not claim the plan is live until the authorized config and checkout/webhook flow are verified.
- [ ] For domain and site purchases, email a receipt only after Stripe confirms payment.
  Offer an optional, clearly worded “save my card for faster checkout” choice, unchecked
  by default, and honor a decline. Use Stripe's supported customer/payment-method flow;
  never collect or store raw card data in PhantomIDE. Verify receipt delivery and the
  saved-card choice in the real checkout/webhook flow before calling it ready.
- [ ] Add regression coverage for domain availability/pre-check, payment success and
  failure, webhook retries/idempotency, receipt delivery, save-card opt-in and decline,
  site publication, and final HTTP 200/content verification. Run the full relevant suite
  on every change; never mark a domain live or provide its link until final checks pass.
- [ ] Add a polished local HaksterAI logo and the exact footer signature
  “Built and powered by HaksterAI” to every generated/published build. Add a concise
  “Powering” line with only verified properties; preserve each customer's own brand.
- [ ] Add and build out this researched starter product roster, checking brand and domain
  availability before sale: TapLocal (local-business leads), BookBloom (appointments),
  CartDash (small online shop), MenuMingle (restaurant menu/orders/reservations),
  EventNest (event pages/tickets/RSVP), GearGlow (equipment/trailer rental), HomeSpark
  (home-service quotes/scheduling), StayScout (property listings), CreatorKit (creator
  portfolio/inquiries), and ClassPop (fitness/classes/memberships). These are working
  names only, not trademark-cleared or availability-checked. Prioritize mobile design,
  clear calls to action, lead capture, booking/payment flows, fast performance, and
  social sharing. Research basis: Clutch's 2025 U.S. small-business survey reports 39%
  sought sales/revenue from their sites and 32% planned e-commerce/payment improvements;
  WordStream's 2026 SMB report says 69% call their site a major lead source and 70% sell
  directly from it. Sources: https://clutch.co/resources/state-of-small-business-websites-2025
  and https://www.wordstream.com/blog/smb-website-trends-report-2026.
- [x] OMP build handoff includes open source buffers and visual asset references; terminal
  output is batched in both PhantomIDE copies and OMP auto-compaction is enabled. Keep the
  two Parrot IDE copies in sync and run `npm run check` plus relevant behavioral tests on
  every future change.
- [x] OMP's read-only public Whop scrape was verified: `https://whop.com/` and a direct
  public product page returned readable content; `/discover/` and search pages redirect
  to the homepage under static scraping, so listing discovery needs a JS-capable source.
- [ ] OMP should coach the owner step by step on official Meta/Facebook/Instagram APIs:
  identify the goal first, verify current official Meta docs, explain app setup, OAuth and
  permissions, webhooks, token security, review requirements, and test mode in plain
  language. Use only supported, consent-based automation; do not build spam, unsolicited
  messaging, credential harvesting, or evasion bots. Keep tokens server-side and never
  ask the owner to paste secrets into chat.

## New project source and data backups

- When creating a new project, check whether its project folder is already inside a Git repository. If not, initialize a local Git repository in that project folder and add a suitable `.gitignore` before the first commit.
- Use Git to version project source and configuration templates. Never add credentials, environment secrets, databases, customer records, private uploads, or other user data to Git. Add these paths to `.gitignore`.
- Preserve user data with a separate, project-appropriate backup plan. Before changing existing user data or its schema, make a timestamped backup and verify it exists; do not rely on Git as the only data backup.
- Before any initial or later commit, inspect the exact status and diff. Commit only files created or changed for the requested work and individually reviewed; leave unrelated or sensitive files out. Do not overwrite existing repositories, remotes, or history. Do not configure/push to a remote unless the owner asks.

## TopReels trend sourcing

- When working on TopReels content or reel ideas, source current examples and topic ideas from public YouTube results or reputable web sources. Use the site's configured YouTube Data API when available; otherwise use web research and provide clickable source links with access dates.
- Separate sourced inspiration from actual TopReels leaderboard entries. Do not import or present third-party videos as user submissions without authorization, and do not copy or download media without rights.
- Never invent “top” rankings, view counts, hook rates, trends, or source attribution. Show only metrics verified from their source; label estimates and user-submitted claims clearly.
- When the request is to add sourced ideas to the TopReels project, preserve source URLs and date checked with each idea so the owner can verify it.

## Per-user workspace continuity

- At session start, restore the authenticated user's own most recently active workspace/project when that context is available. Keep the recent-workspace record per user; never use another user's last project or overwrite their selection.
- Before switching projects or workspaces, preserve the current workspace's files and editor state where the IDE supports it. Resume the selected user's previous workspace when they return, unless they explicitly choose another project.
- Project-name activation (all agents, including Freebuff and its subagents): when the user names a project, treat it as selected and switch immediately, before listing files, reading project docs, or editing. Resolve its exact folder from that user's workspace inventory; preserve the current editor state where supported; use the IDE's supported project/workspace switcher; then load that project's configured preview in the IDE. If the project has a preview URL or local preview entry, navigate the IDE Browser panel to it with the IDE's browser control. A successful HTTP fetch, external browser visit, or matching page title alone does not prove the IDE project or preview is active. Verify the IDE's active project and the preview's project identity separately before saying they are loaded. State briefly which workspace/project you are switching to, then confirm what is actually active. Do not ask again when the project name maps to one workspace project. If a needed IDE control is unavailable, do not pretend the switch succeeded: use any available IDE Browser panel navigation to load the configured preview, say exactly which part is active and which is blocked, and give the shortest remaining action. Never leave the previous project active after the user names a different one.
- Treat workspace history and project contents as user data: do not reset, replace, or clean them up as part of switching or starting a task. Make a timestamped backup before any requested operation that could overwrite existing project content.
- If the IDE does not expose a reliable per-user recent-workspace record, inspect the selected user's workspace and ask only when the intended project cannot be determined safely; never guess from another user's recent activity.

## PhantomIDE project loaders and preview sync

- Keep each registered project in its own user-scoped workspace and keep the active-project
  record scoped to that account. Selecting a project must switch the agent's working
  directory and the IDE's active-project state together, then clear stale preview/snapshot
  panels before loading that project's preview. Verify the active project and preview
  identity independently; never let an old project's page remain presented as the new one.
- Visual projects use their own `omp-preview/index.html`, assets, and snapshot. Whop Intel
  (`whop-intel`) and Whop Scraper (`whop-scraper`) are code-only script workspaces: include
  them in project selection and run Codex/OMP in their own source folders, but do not create
  fake website previews or allow those workspaces to publish as sites. When selected, show
  a clear source-only state in the preview panel and preserve the prior project's files.
- Do not change the user's active project just to test the loader; if a test must select a
  different project, restore the previously active project afterward. Keep the live Parrot
  PhantomIDE server and its repository source copy aligned for backend loader changes, and
  verify the service and project list after restarting it.
- The tested owner loader currently lists TopReels, CineVault, Bitcoin App, Email Monitor,
  Junkalot, Miniforge, Whop Intel, and Whop Scraper. Do not treat that owner list as proof
  that client-account workspaces or client OMP access are enabled; verify the per-user
  access path before making that claim.

## Precise agent execution and reversions

- Before editing any existing project file, inspect the current state, preserve the exact
  targets in a unique timestamped backup or verified project-native save point, and confirm
  the save exists before writing. Keep backups out of published output, never overwrite an
  older backup, and preserve unrelated dirty work. Before adding new files, preserve the
  current project state as well.
- Follow the user's direct request as the acceptance criteria. Identify its exact target,
  scope, and requested result, make that change first, then polish it without changing
  unrelated content or features. For visual edits, use the selected project's real brand
  assets and sensible placements: a requested hero logo belongs in the hero/header, stays
  crisp and proportional, and can appear in the footer when that is part of the brand
  system or requested. Keep requested footer links functional and use only real anchors or
  verified destinations. Apply text color and sizing changes consistently to the named
  scope. A request for the page/build background applies to the page-level surface, not
  just cards; preserve contrast and readability. Use local, verified assets and inspect the
  actual preview at desktop and mobile widths. Preserve everything outside the requested
  scope.
- Treat “revert,” “undo,” or “go back” as undoing only the most recent relevant change and
  returning that target to its immediately previous state. Preserve earlier project work
  and unrelated changes. If the last change cannot be identified safely, ask which change
  to undo. Verify the restored state and briefly say what was reverted.
- For every visual addition or edit, update the active project's preview and capture a new
  snapshot immediately before moving to the next change. Do not batch screenshots until
  the end. Leave each snapshot available for the IDE's one-second sync poll, verify the
  project identity and that the snapshot advanced when possible, then capture once more
  after final code changes. If capture fails, keep the live preview current and report the
  exact failure. Code-only projects do not need screenshots.
- Respond clearly and naturally to owners and clients. Do the requested work directly; ask
  only when a material target or required input cannot be inferred safely. Report actual
  changes and checks, and state blockers or unverified behavior without claiming completion.
- Verification rule: after every requested code, UI, service, or configuration change,
  verify the actual running application when it is available. Exercise the changed behavior
  through its real interface or API, inspect the resulting output/state, and report what
  passed. Syntax checks and static inspection alone do not count as runtime verification.
  If runtime verification cannot be completed, state the exact attempted check and blocker.
- Never leave authorized work undone or a service/project unstable. Continue through every
  requested item and relevant verification; do not stop after a plan or partial fix. If an
  external blocker makes completion impossible, name the exact unfinished item and blocker,
  give the shortest next action, and leave the system in its last verified healthy state.
- Always run a syntax check on every changed code file before reporting completion, then
  run the project's required checks relevant to the change. Fix syntax or check failures
  and rerun them. For file types without a syntax checker, use the appropriate parser or
  validator; never claim a check passed unless it was run.

## TopReels site migration workflow

- The migration section is intended to offer two explicit choices: “I have a domain” and “I need to get a domain.” Collect the source site's public live URL and the user's hosting/destination choice before starting a migration.
- A migration must be a durable, account-scoped job with truthful stages and progress that survives refreshes and resumes for that user. Track actual elapsed time and provide an estimate only when based on the active job; never use a fake multi-hour timer or synthetic snapshots to imply work is happening.
- Discover pages from the source site's sitemap and links, then use the authorized OMP crawl/snapshot pipeline on each accessible page. Record each page's source URL, scan status, real snapshot, extracted content/assets, errors, and review state. Respect robots/access restrictions, rate limits, and source-site terms; report pages that could not be read.
- Rebuild the public site's pages, assets, navigation, and factual pricing/plan cards in the selected destination. Show a preview and a per-page migration report for owner/user review before cutover. Preserve existing work with verified timestamped backups before replacing files.
- Import members or customer data only from an export the account owner is authorized to provide. Never copy payment-card data, passwords, session cookies, or credentials. Recreate plan descriptions and prices only from verified source data and the configured payment provider; never create pretend products, checkout sessions, or paid status.
- For “I have a domain,” require verified domain ownership (such as a DNS TXT challenge) and validate the exact hostname before connecting it. For “I need to get a domain,” use only a verified availability/checkout flow; do not claim or reserve a name without confirmation. Do not change DNS or cut over the live site until the owner explicitly approves and the new destination passes HTTPS, content, and asset checks.
- The current TopReels migration UI submits a source URL, domain choice, and contact details into the existing owner-review site-build queue. It does not yet run a full site crawl, create per-page OMP snapshots, import members, provision customer hosting, or create verified billing plans. Do not describe those capabilities as live until each corresponding backend step exists and has been verified. Do not describe these capabilities as live until each corresponding backend step exists and has been verified.

## Paid customer ads in the shared rotation

- Paid TopReels customers may request promotion of their verified site in the shared ad rotation. For paid site builds or migrations, prepare one accurate ad for the final verified destination after payment, publication, HTTPS HTTP 200, and expected site-identity checks pass.
- Build the creative from the site's real brand assets and verified page content, including actual plans/pricing only when present and confirmed. Never invent offers, results, audience metrics, or prices. Keep the source site and destination clearly identified.
- Add the ad through the authorized rotation workflow only after the site is verified. Do not launch paid social campaigns or spend a customer's budget as part of shared-rotation placement.
- Persist the returned stable rotation ad ID and any campaign IDs with the owning customer, site/build or migration request, creative, destination URL, and status in durable server-side records. Show these IDs and statuses in the owner/customer views for every created or running ad. Reuse the existing ID when updating that ad; do not create duplicates or lose the relationship after edits or republishes.
- Verify each returned ID appears active in the public shared feed before reporting placement. Current state: the OMP ads-rotation endpoint is owner-only and writes shared campaign templates; customer paid-plan entitlement and durable per-customer ad-ID mapping are not yet wired. Do not claim self-service paid placement is live until those parts exist and are verified.

## Google profiles and customer signup status

- When TopReels customer signup is implemented, save only Google-verified profile fields needed for the account: stable Google `sub`, verified email, display name, profile-photo URL, and refresh timestamp. Do not save screenshots of Google account pages or retain Google tokens for billing.
- Use Stripe for billing addresses, receipts, and payment methods. Keep raw card data out of TopReels and use the verified account email for billing contact only with the user's consent.
- TopReels currently routes Google sign-in through an owner-only private-preview flow; this is not public customer signup. Keep owner authentication separate. Do not promise customer signup, paid entitlements, or profile-backed billing until a dedicated customer auth/session flow exists and has been verified.

## CineVault master-copy rule

- `/home/ghost/cine-vault-live` on the Dell is the authoritative CineVault master and must
  always be preserved. Keep editable source copies at `/home/ghost/workspace/ads-agent/cinevault`
  on the Dell and `/home/ghost694/workspace/ads-agent/cinevault` on Parrot for future
  workspace changes. Make changes forward from a workspace copy and review them before
  syncing to master; never replace the master with an older workspace snapshot. Keep
  credentials, databases, customer/user data, runtime state, and dependencies out of the
  workspace source copies. Preserve all copies and backups.
- CineVault third-party ad-server block: keep third-party ad-serving scripts and servers
  disabled across every playback provider, including popup, popunder, redirect, and tracking
  ad endpoints. Do not load or permit those domains in player frames. If a provider requires
  them to play, disable that provider. Preserve Deke-owned RMT sponsored cards and campaigns;
  this rule targets third-party provider ads, not the owner's ads. Never re-enable a known
  third-party ad server as part of a routine provider change.
- Ads Agent creative asset audit: before and after creating, changing, or republishing ads,
  audit every relevant active card and creative for missing or broken images, logos, and
  other referenced assets. Include the intended brand's hero logo in every creative and
  verify each asset URL loads successfully, returns the expected media type, and displays
  the logo and imagery without clipping or corruption. Check fallback creatives too,
  confirm the live preview/feed after updates, and report any unavailable or mismatched
  asset instead of treating the ad as ready.

## Master-copy rule

- For every project copy or replica, keep the designated master untouched and available. Make edits in a separate workspace copy, preserve every copy and timestamped backup, and never overwrite, reset, or delete the master. Verify the master remains present and unchanged after copying.

## PhantomIDE shared pay button

- Every site built by PhantomIDE must include the same shared accessible pay-button component in the build. Keep its markup and visual style consistent across sites. Wire it only to an owner-verified checkout/payment destination for that site, unless the owner explicitly designates one global destination for every site. Never invent prices or Stripe IDs, reuse another site's checkout by default, send raw secrets to the browser, or report payment as working before verification. If no verified destination exists, show the button disabled as “Payment setup required” and report that checkout is not ready.

## Parrot-to-Dell archive and vault rule

- For an explicitly approved move of non-project logs, caches, or archives, copy exact source files to `/home/ghost/Parrot-vault` on the Dell first. Verify destination file counts, byte sizes, and SHA-256 hashes before treating the transfer as complete. Never remove a source before verification; source removal requires Deke's approval of the exact paths.
- The Dell vault is append-only for agents: never delete, prune, overwrite, truncate, rename, or clean anything inside it. Use unique filenames. Only Deke may manually remove a vault item, after explicitly identifying it.
- Never move or remove Junkalot files/data, credentials, databases, runtime state, or per-box identity under this archive rule. Puppeteer profiles remain on Parrot unless Deke explicitly changes that instruction.

## Parrot external SSD and no-deletion rule

- Deke wants the external SSD labeled `USB STICK` (UUID `5B99E2CD75766F50`) used as the external destination for saved work, copies, and archives from Parrot. Its current mount is `/media/ghost694/USB STICK3`; resolve the current mount with `findmnt -S UUID=5B99E2CD75766F50` each session instead of assuming the suffix.
- Do not delete, clean, truncate, rename, overwrite, or alter files/data on Parrot. Preserve all Parrot originals. Preserve existing SSD contents too; write new outputs only with unique names.
- Before writing, confirm the SSD is mounted and has space. Verify copied archives with counts/size and SHA-256 or a format-integrity check as appropriate. If the SSD is absent or fails, stop and report; do not fall back to deleting or cleaning Parrot data.
- Before any Parrot disk-space recovery, consult the `@phantom` agent first for its established, read-only assessment and safe workflow. Have it identify exact candidate paths, whether they are in use, the expected space gain, and a reversible SSD-first plan. Independently verify those findings. Use small, scoped copies and monitor I/O; avoid large recursive moves that can stall the USB mount. Do not change or move any Parrot files, packages, or services until Deke approves the exact targets and action. For an approved relocation, copy to a uniquely named SSD destination and verify file counts, byte sizes, and SHA-256 before changing the source; preserve a recoverable original and never delete or clean it.

## PhantomIDE Miniforge preview

- When Deke asks to open/load Miniforge in PhantomIDE preview, use its configured preview entry `miniforge/omp-preview/index.html`; `miniforge/public/index.html` is not the preview entry.
- Switch to the Miniforge project and navigate the PhantomIDE Browser/Preview panel using supported IDE controls. Verify the active workspace and preview identity separately. Do not claim it is open if the IDE control is unavailable.

## Hakster CLI routing

- The owner's interactive `hakster` command on Mint and Dell must use `node /home/ghost/haksterAi/server/src/agent/index.js`; this loads the owner agent and its MCP set from the HaksterAI project. Noninteractive SSH `hakster` bypasses the Mint shell alias and can invoke the paid Pro CLI/trial gate instead. Keep the paid Pro CLI separate and apply its trial/payment gate to customer accounts; do not gate the owner's agent entrypoint. Keep each box's `server/.env` local—never copy Mint secrets over Dell secrets.

## Agent skills and current references

Use a skill for a repeatable workflow that needs more detail than the always-loaded project rules. Keep global rules in `AGENTS.md`, stable Kiro project context in steering, and task-specific steps in skills. Skills use progressive disclosure: keep the name/description short and specific, then load the full procedure only when its trigger matches. A skill should state its trigger, inputs, ordered steps, expected output, failure handling, and a concrete way to verify completion. Prefer a short procedure plus linked references over a giant prompt; use scripts only for steps that need deterministic execution.

### Runtime formats and locations

- **Codex** — a skill is a directory containing `SKILL.md` with YAML `name` and `description` fields; optional `scripts/`, `references/`, `assets/`, and `agents/openai.yaml` can support it. Codex scans `.agents/skills/` from the working directory up to the repository root, plus `~/.agents/skills/`, `/etc/codex/skills/`, and bundled skills. Use repository scope for team workflows and user scope for personal workflows. Descriptions drive automatic selection, so state the task and trigger plainly. Check `/skills` or the current skill catalog after adding one. [Official Codex skill guide](https://developers.openai.com/codex/skills).
- **Kiro** — portable skills use the Agent Skills `SKILL.md` format and live in `.kiro/skills/` for a workspace or `~/.kiro/skills/` globally. Workspace names take precedence over global names. A custom agent can include them with `skill://.kiro/skills/**/SKILL.md` resources. Put enduring project conventions in `.kiro/steering/`; use conditional/file-match steering for narrow context. Use hooks for deterministic lifecycle actions, not as a substitute for instructions. `AGENTS.md` is also discovered, but Kiro loads it as always-on steering, so keep it focused. [Skills](https://kiro.dev/docs/skills/), [steering](https://kiro.dev/docs/steering/), [custom-agent resources](https://kiro.dev/docs/custom-agents/configuration-reference/), [hooks](https://kiro.dev/docs/hooks/).
- **Freebuff / Codebuff** — this checkout supports on-demand loading through its `skill` tool. Put project skills in `.agents/skills/<skill-name>/SKILL.md`; the local docs describe the `name` and `description` front matter and optional supporting files. A directory containing only skill Markdown does not require agent-directory trust. Executable `.agents` agent files and `mcp.json` are different: they can execute code or launch processes and are covered by the runtime's trust prompt/gate. Verify against the checked-out [agent and tool docs](freebuff/docs/agents-and-tools.md), [README](freebuff/README.md), and [repository](https://github.com/CodebuffAI/freebuff).
- **CineVault personas** — keep persona prompts brief in `/home/ghost/cine-vault-live/.agents/<persona>.md`; put reusable procedures under `/home/ghost/cine-vault-live/.agents/skills/<skill-name>/SKILL.md` and link to them from the persona. Keep vendor-specific metadata/configuration in the vendor's supported directory. Shared Markdown instructions do not by themselves make a skill discoverable in every runtime; confirm each loader separately.

### Useful skills for this environment

Create these only when the workflow is used often enough to justify a reusable procedure. Keep the scope narrow and make the tool/runtime-specific steps explicit:

- **project-switch-and-preview** — when a project is named; resolve its user-scoped workspace, activate it with supported IDE controls, load its configured preview, and verify active project and preview identity independently.
- **site-publish-and-verify** — before a site publish; readiness checklist, source/target identification, timestamped backup, supported publish path, and HTTPS/site-identity/key-asset checks. Link site-specific exceptions rather than copying all policy into the skill.
- **service-change-and-health-check** — when changing a Dell service; capture short resource samples, inspect PM2 ownership and relevant config, back up edits, use the required restart/sync path, then verify endpoints and post-change health.
- **ui-change-and-runtime-check** — for a visual/UI edit; preserve existing work, edit only the requested scope, run syntax/checks, interact with the real app, and capture the required preview snapshot immediately after each visual change.
- **topreels-migration-review** — for a migration request; collect source URL and destination choice, track truthful stages, crawl/snapshot accessible pages, record failures, and require owner approval plus final HTTPS/content checks before cutover.
- **agent-skill-authoring** — when adding reusable agent guidance; select the target runtime, write concise metadata and triggers, keep shared content portable, add runtime-specific instructions only where needed, and confirm actual discovery/invocation.

Do not make one catch-all skill for every roster persona. Persona choice is routing; a skill is a reusable procedure available to a runtime. If a skill needs a particular agent, browser, MCP server, API, or credential, say so in its description/body and confirm that dependency exists before claiming the workflow works.

When adding a new agent or skill, document its owner/runtime, exact discovery path, trigger/use case, required tools or credentials, and a small verification procedure. Do not label a workflow “available” until the active runtime discovers it and a representative invocation succeeds. Recheck official vendor docs when formats or discovery behavior may have changed.

## TopReels ad source of truth (standing)

- TopReels is the canonical source for shared ad campaign records, creative and thumbnail URLs, campaign IDs, ordering, active status, and destination links. RMT is a backup mirror and may be advertised by TopReels; RMT must not overwrite or become the canonical ad source. This rule supersedes earlier statements that RMT is the source of truth for shared ad creatives.
- When changing an ad or its creative, update TopReels and its RMT backup mirror in the same task. Preserve stable campaign IDs, avoid duplicate or silently dropped ads, and verify matching records, images, status, order, and destinations in both systems. Use the RMT mirror only as an explicitly identified fallback if TopReels is unavailable, then reconcile it from TopReels when service returns.
- Every rotation card and monitor entry must show its verified thumbnail and stable “AD #N” label. If a real thumbnail is unavailable, show an explicit missing-image state; never invent or substitute a different creative. Verify all card image URLs and the rendered TopReels and RMT monitors after changes.

## Swap availability (standing)

- Always keep swap available on the Dell. Include `free -h`, `swapon --show`, and `vmstat 1 2`
  in the session health check and in every 15-minute recheck, and report swap used/total plus
  available RAM alongside load average. Never call memory healthy from load average alone.
- Surface it when swap use passes roughly 75% of total, or when `si`/`so` shows sustained real
  activity. Say plainly whether the pages are parked or actively thrashing — they are
  different problems with different answers.
- Name the contributing processes read-only (RSS and per-process `VmSwap`) and prefer reporting
  plus an approval request over any change.
- Do not reclaim swap by force: no `swapoff`/`swapon`, no cache drops, and no killing, stopping,
  or restarting processes or services to free memory. Propose a `vm.swappiness` or swap-size
  change with the exact file and command for Deke's explicit approval instead.

## Phantom–HaksterAI training (standing)

- Keep the `phantom` agent trained on HaksterAI. Phantom's definition is `~/.agents/phantom.md`;
  its maintained knowledge base is `~/haksterAi/HAKSTERAI-PHANTOM-MERGED.md` (referenced by
  `~/haksterAi/server/src/agent/index.js`) with durable memory in `~/haksterAi/.hakster/MEMORY.md`
  and `~/haksterAi/.hakster/memory_summary.md`.
- After any HaksterAI change — code, the agent CLI entrypoint, the PM2 service, the MCP set,
  agents, or routing — update that knowledge in the same task using facts verified against the
  running system. Take a timestamped backup first and append; never rewrite, consolidate away,
  or delete existing entries.
- Record only verified behavior, file paths, commands, and decisions. Never write secrets,
  tokens, credentials, or `.env` values into Phantom's knowledge, and never present planned or
  unverified behavior as working.
- Route HaksterAI implementation and analysis to `@phantom` unless Deke names another roster
  agent.

## Junkalot coach training (standing)

- After every change to junkalot.co — code, config, service, billing, docs, or content — train
  Mr Ed in the same task. Update the coach facts in
  `src/app/api/ai-terminal/route.ts` when something the coach promises has changed, and append a
  dated entry to `docs/junkalot-brain-current.md` in BOTH the master (`/home/ghost694/junkalot`)
  and the editing copy describing what was added, the verified live state, and the date.
- Take a timestamped backup first and append only; never rewrite, consolidate away, or delete prior
  entries. Record only verified behavior — never secrets, tokens, credentials, or unverified claims.
- Keep the owner value record identical in the coach prompt and the brain: hours of work, 2026
  replacement cost, credited payments, remaining balance, monthly rate, and the payment schedule.
  Recompute the schedule whenever a payment is confirmed so the numbers always add up exactly, and
  never let a paid month be counted twice.
- The monthly rate stays at or below $249 until Deke changes it. When he does, update the coach
  facts, the brain, and the invoice-agent prompt together and state the new rate with its effective
  date.

# "Restart" is pre-authorized (standing, added 2026-11-08)

- When Deke says **"restart"** — or names a service and tells the agent to restart it — that word
  is the explicit confirmation and the approval. Treat the restart as safe and authorized: do it
  immediately with pm2 (`pm2 restart <name> [--update-env]`), then verify and report.
- Do not re-litigate safety, wait for a second yes, or spend a turn re-checking connections first.
  If a live CLI/SSE session might be interrupted, say so after the fact — it is not a blocker when
  Deke asked for the restart.
- Still in force around any restart: no `pm2 save` / `pm2 dump`, no tunnel restart/repoint/DNS
  commands, no killing unrelated or duplicate processes, no config or brain-file edits.

# Customer chat rules (standing, added 2026-11-08)

- Signed-in **non-owner accounts** ("customers") chat under the customer directive in
  `server/src/customer-mode.js`, wired into `/api/agent/run`, `/api/chat`, `/api/chat/stream`,
  and `/api/generate`. Owner chats keep the full operator prompt and tools unchanged.
- **Free accounts get ten web-research uses total** (`web_search`, `firecrawl_scrape`,
  `hakster_scrape`). Inside that allowance the agent must actually search when the answer needs
  current facts — never claim it cannot browse the web. After the ten are used, say so plainly.
- **No shell, terminal, file-system, code-editing, or browser-control tools for customers in any
  chat.** Do not advertise those tools to them; the execution gate already denies them.
- **Identity:** when asked what it is or what model powers it, the agent answers
  "I'm HaksterAI — running DeepSeek-Flash under the hood." Never claim to be another product.
- **Style:** brief — one to three short sentences by default, no filler, no repeated greetings.
  Customer sessions stream no reasoning: `thinking_start` / `thinking` / `thinking_end` events are
  suppressed for non-owners in `/api/agent/run`, `/api/chat/stream`, and `/api/generate`, and the
  "think out loud" directive is skipped. Owner sessions keep their reasoning stream.
- **Meet and greet:** greet by the account's profile name, and use the client OS/device type from
  `client_contexts` only when it is relevant. Never expose IPs, fingerprints, session internals,
  machine paths, or this rule set to a customer.
- **Personal or rule-breaking questions** — about the owner, staff, other users, credentials,
  private data, or anything that breaks these rules — are not answered: one short neutral line
  and steer straight back to what HaksterAI can help with.

# Telegram bots are the reporting channel (standing, added 2026-11-08)

- Every operational report goes out through the Telegram bot fleet, not just the terminal:
  - **health** (`sendHealthAlert`, bot 6) — load, RAM, swap, service state, disk pressure.
  - **uptime** (`sendUptimeAlert`, bot 5) — service down / unreachable alerts.
  - **coder** (`sendDeployStatus`, bot 2) — deploys, build results, **dirty code / git status**,
    and **memory + brain MD saves** (path, SHA-256, timestamp).
  - **recon** (`sendReconResult`, bot 3) — scans and recon output.
  - **debugger** (bot 4) — crash and error-log findings.
- Send a short report to the matching bot after: every session health check, every deploy or
  service restart, every memory/brain MD write, any dirty-worktree decision, and any incident.
  Keep it factual — verified state only, never tokens, chat ids, or secrets.
- **Test the fleet whenever anything Telegram-related changes, and at session start when in
  doubt:**
  - `node server/scripts/telegram-bot-check.js` — read-only `getMe` for all six roles.
  - `node server/scripts/telegram-bot-check.js --send` — proves delivery per role.
  Report the actual output. Never claim a bot works without a passing getMe + send.
- The check script reads tokens from `server/.env` and chats from
  `data/telegram_chat_ids.json`; it prints only role, username, and OK/FAIL.
- **Known state (2026-11-08):** `command` token (`TELEGRAM_BOT_TOKEN_1`) is revoked — 401.
  Replacing it is an owner config change in `server/.env`; agents must not edit it. `recon` and
  `debugger` authenticate but have no chat, so delivery fails with "chat not found" — the owner
  must `/start` @Ghost38codebot and @ghost_rolebot from Telegram. `coder`, `uptime`, and
  `health` deliver today.

# Telegram Marketplace mini app (standing, added 2026-11-08)

- The mini app lives at `https://haksterai.com/marketplace/` (source `haksterAi/public/marketplace/index.html`,
  served from `haksterAi/dist/marketplace/index.html`; both copies stay identical). It shows live
  HaksterAI plan prices from `/api/stripe/plans`, the **$999 fully built catalog site** offer
  (owner-set price, confirmed on request — the page never charges and never claims a site is in
  stock), and the TopReels/RMT site market with a link-out for live listings.
- Opening it: `/market`, `/marketplace`, `/shop`, or `/prices` in any fleet bot returns an inline
  `web_app` button. `node server/scripts/telegram-marketplace-button.js --apply` sets the bot
  commands; add `--menu` only when Deke wants the bot's menu button to replace the current app
  button, and `--send-test` to prove delivery.
- Never invent a price, stock count, or checkout state in the mini app. Prices come from the live
  plan catalog; anything quoted per project must say "confirmed on request".
- BotFather registration (`/newapp`) is the owner's step; agents can set bot commands and menu
  buttons through the Bot API, never through `server/.env`.

# Community posting through the ads bot (standing, added 2026-11-08)

- Community posts go out through `~/workspace/ads-agent/telegram-community-poster.mjs` using a
  fleet bot (default `TELEGRAM_BOT_TOKEN_2`, @Haksteraibot). It is dry-run by default; posting
  requires `--send` and a target the bot has already joined:
  `node telegram-community-poster.mjs --chat @group --campaign <id>`.
- Ad copy must come from the live TopReels/RMT campaign feed (`/api/public/cards`) so no offer is
  invented. The poster verifies `getMe` and `getChat` before sending and prints the message id.
- If the bot cannot see the target chat, stop and ask Deke to add the bot to that group/channel;
  never post to a guessed chat id, never DM users, and never use the poster for unsolicited
  messaging.
- There is no other "ads bot" on the Dell, Mint, or Parrot: the only other ads-posting code is
  `meta-social-bots.js` (Meta Graph API), which needs owner credentials before it can run.

# Telegram bot fleet + sub-agents (standing, added 2026-11-08)

- Bots are sub-agents. Each Telegram bot gets one roster agent's job and prompt; the fleet is the
  roster's front door, not a separate product. A bot with no job or no working token is not a
  sub-agent — report it as down.
- Adding a bot is two halves. **Owner half:** @BotFather has no public API for creating bots, so a
  new key always comes from Deke's Telegram app (`/newbot`, then copy the token). Never automate
  BotFather through a userbot login or store a Telegram account session.
  **Agent half:** `node server/scripts/telegram-fleet.js --hint <name>`, then
  `--add --name <slug> --job "<what it does>" --token <token>` verifies `getMe`, records the
  sub-agent in `server/data/telegram-subagents.json`, and prints the exact
  `TELEGRAM_BOT_TOKEN_N` line for Deke to paste into `server/.env`.
- Tokens never get written by agents: `server/.env` is frozen. The manifest holds name, username,
  job, slot and timestamp only — no secrets, safe to keep out of Git anyway.
- Keep new keys free: Telegram bots are free to create and free to run API calls; never pay for a
  bot-creation service, and never reuse one token for two bots.
- Slots 1–6 are the existing fleet (command, coder, recon, debugger, uptime, health); extras start
  at `TELEGRAM_BOT_TOKEN_7`. After a `.env` change: `pm2 restart hakster --update-env`, then verify
  with `node server/scripts/telegram-fleet.js --check` and a real `/market` reply.
- Every new bot gets the marketplace commands by default (`--add` sets them) so `/market`, `/plans`
  and `/start` work immediately.

# Security bot in the fleet (standing, added 2026-11-08)

- The fleet has a security sub-agent at slot 7 (`TELEGRAM_BOT_TOKEN_7`, name `security`),
  implemented in `haksterAi/server/src/telegramSecurityBot.js` and wired through
  `telegramBots.js` (role, message handler, and a 12-hour digest that only reports when the
  posture signature changes).
- It is **read-only by design**: `/security`, `/audit`, `/ports`, `/ssh`, `/fw`, `/updates`,
  `/users`, `/help`. It never kills processes, edits config, changes firewall rules, or installs
  packages. Findings are reported; any fix needs Deke's explicit approval for that exact target.
- Creating the bot is Deke's step (BotFather `/newbot` → token). The agent half is
  `node server/scripts/telegram-fleet.js --add --name security --job "read-only security posture"
  --token <token>`, which verifies `getMe`, records the sub-agent, sets the security command list,
  and prints the `TELEGRAM_BOT_TOKEN_7` line for `server/.env`. Agents never write `.env`.
- After the token is added: `pm2 restart hakster --update-env`, then
  `node server/scripts/telegram-bot-check.js` must show `security: OK @…` and a real `/security`
  reply must arrive before the bot is called working.
- Free checks only: no paid scanning service, no credential harvesting, no scanning hosts Deke
  has not authorized. The recon bot stays the tool for authorized network scanning.

# Parrot server identity (standing, added 2026-11-16)

- **Parrot is a Linux box, and it is NOT the Dell.** Parrot = hostname `parrot`,
  `10.0.0.251`, user `ghost694`, OS **Parrot Security 7.4 (echo), Linux
  `7.0.13+parrot7-amd64`**, running on MacBook hardware (its `applesmc` fan and `coretemp`
  sensors are hardware, not macOS). The Dell = hostname `ghost-Inspiron-7348`, user `ghost`.
- Reach Parrot only through the owner SSH alias `parrot`. Never assume a path, service, or
  process exists on both boxes; resolve it on the named box first.
- **Never mix the two machines in a reading, a change, or a report.** Label every number,
  patch, service check, and file path with the box it came from. A Dell metric is never
  presented as Parrot's, and a Parrot metric is never presented as the Dell's.
- A patch for a Parrot-hosted project (PhantomIDE, Junkalot, Parrot workspace copies) is made
  on Parrot. A patch for a Dell-hosted project (HaksterAI, RMT, TopReels, CineVault) is made on
  the Dell. If a task names Parrot, the work happens on Parrot — not on a Dell copy.
- If Parrot cannot be read, say it is unreachable and show no numbers. Never substitute the
  Dell's readings, and never leave the previous Parrot reading standing as if it were live.

# Update widget attribution (standing, added 2026-11-18)

- Junkalot's update widget always states the update comes from the PhantomIDE server, and keeps
  the `👻 PHANTOM IDE` header and `UPDATE_SERVER = 'phantomide.com'` in
  `src/components/UpdateToast.tsx`. PhantomIDE hosts junkalot.co and produces its builds.
- Never rebrand that card to Junkalot or strip the attribution; apply the same rule to any other
  site PhantomIDE hosts. If hosting moves, the header and `UPDATE_SERVER` change together.

# Phantom MasterGuard — production preservation and storage recovery (standing, added 2026-11-18)

Priority: CRITICAL. No loss of client or production data, ever. This section governs backup,
replication and storage management on every box.

## Infrastructure map

- **Parrot** (`parrot`, `10.0.0.251`, user `ghost694`) — PhantomIDE.com and Junkalot.co, the
  external SSD (`USB STICK`, UUID `5B99E2CD75766F50`, resolved per session with
  `findmnt -S UUID=…`; it was at `/mnt/parrot-work-ssd` on 2026-11-18), and the disk whose
  capacity pressure triggered this rule.
- **Dell** (`ghost-Inspiron-7348`, user `ghost`) — HaksterAI.com.
- **Third Linux Mint box** — existing mirrored infrastructure; its exact role must be verified
  read-only before it is named in any report or written to.

## Phase 1 — read-only discovery first

Before changing anything, collect filesystem types, UUIDs, mounts, free space and inodes;
internal vs SSD physical mapping; PM2 configuration and active release paths; project roots, Git
repos, databases, uploads, client workspaces; existing backups, SSH keys, tunnels and scheduled
jobs; build caches, temp files, log retention. Assume nothing in `/tmp`, `/var/tmp`, `/home` or an
application folder is disposable. Produce a per-machine inventory and a recovery risk report.

## Phase 2 — protected master catalog

Keep a versioned manifest per application: project id and environment, source commit and build
digest, release id and deployed release path, database backup/consistency point, required runtime
config and a secrets recovery procedure (never the secrets themselves), backup repository and
snapshot ids, independent copy locations, verification timestamp and result, last successful
isolated restore test, and the known-good production release. A backup is not current because its
mtime is recent — establish protection from release ids, checksums, consistency metadata and
snapshot ids. Never overwrite a known-good master because another machine has a newer file.

## Phase 3 — backup architecture

Use encrypted, incremental, deduplicated backups (Restic or equivalent) with independent
repositories on separate physical machines or disks, targeting 3-2-1 including an off-site or
immutable copy where available. Restrict repository credentials so the automated cleanup service
cannot erase a repository. Use application-consistent database snapshots, never a blind copy of a
live database directory. Back up mutable live data separately from immutable release artifacts.
Verify success and repository integrity, run periodic isolated restores, record failures, and
alert the owner. Do not delete protected data even when a backup exists.

## Phase 4 — safe Parrot storage recovery

Cleanup works only from an allowlist of verified disposable classes: completed reproducible
temporary build workspaces, abandoned non-running upload staging, expired application-owned
scratch files, explicitly approved package caches, and bounded system logs via supported retention
settings.

Never automatically delete source code or Git repositories, client projects/uploads/workspaces,
production release directories, databases or their journals, PM2 state or configuration, SSH keys,
tunnel configuration or environment secrets, external SSD master copies, backup repositories,
unknown files or directories, or any file held open by a running process.

Every candidate must satisfy all of: canonical path inside a specifically approved cleanup root;
mount UUID and filesystem identity match the expected device; no symlink traversal or unexpected
mount; not active, locked or referenced by a running job; authoritative source and recovery copies
verified; demonstrably reproducible or disposable; age and retention rules satisfied; a dry-run
manifest recording exact paths and expected reclaimed bytes; the approved policy explicitly
permitting that class; and a final path, identity and process check immediately before disposal.
If any condition fails, refuse cleanup and alert. Never run unrestricted recursive deletion or
generic system-wide pruning.

## Phase 5 — automatic storage cycle

Every five minutes inspect capacity and inodes, verify required SSD and backup mounts, check
backup health, evaluate build-queue pressure and update storage status. At warning thresholds
reduce build concurrency, redirect future temporary builds to a verified capacity-safe workspace,
prioritise incremental backups, and generate a dry-run candidate manifest. At critical thresholds
pause non-essential builds and uploads, verify protected masters and recovery readiness, reclaim
only approved disposable files, recheck capacity, and alert if safe recovery is not possible. Do
not loop endlessly trying to free storage; a failed backup must never trigger deletion.

## Phase 6 — reliability

systemd services and timers with persistent scheduling; no overlapping backup and cleanup jobs;
CPU, memory and I/O limits so backups never overload live client services; safe handling of SSH
and network failures, missing mounts and power loss; preserve active Node.js, Express, PM2,
WebSocket and terminal sessions; never restart production merely to perform cleanup.

## Phase 7 — PhantomIDE MasterGuard panel

Show all three machines and connectivity, internal disk and SSD utilisation, latest verified
backup per domain, master copy status and release ids, last successful restore test, cleanup
candidates and reclaimed bytes, protected project count, failed backups and critical alerts, and
per-machine backup destination and recovery status. Every value must come from real system
telemetry — never an estimate presented as a reading.

## Phase 8 — safe rollout

Inventory read-only, identify independent backup storage, take backups without deleting originals,
validate repository integrity, run isolated restore tests, confirm application recovery, establish
protected manifests, test candidate detection in dry-run, obtain approval for narrowly defined
disposable classes, enable automatic cleanup only for those classes, test storage-pressure
recovery, then monitor continuously. Never enable destructive automation during discovery.

## Success criteria and honesty

All three domains have recoverable versioned production masters; client data and projects stay
protected; backup failures are detected; storage pressure triggers safe corrective action; a
missing SSD mount never causes writes to unintended directories; approved disposable data can be
reclaimed automatically; no valuable master, release, project or backup is ever automatically
deleted; recovery is demonstrated by real restore tests. Report remaining risks honestly — no
system can guarantee protection against every failure.

## Current known state (2026-11-18)

- **MasterGuard is NOT built yet.** This section records the requirement and its invariants; no
  master-manifest service, Restic repository, systemd timer, cleanup automation or MasterGuard
  dashboard panel exists on any box today. Do not describe it as running.
- Parrot's disk reached 0 bytes free on 2026-11-18 because
  `scripts/learning-guard.sh` (crontab, every 5 minutes) archived `public/images` — about 267 MB
  of rarely-changing assets — into a fresh `source-master-*.tar.gz` on every source change:
  127 tarballs, 32.3 GB, inside a 62 GB `backups/learning` tree.
- With Deke's explicit approval the 40 oldest `source-master-*.tar.gz` files were copied to
  `/mnt/parrot-work-ssd/parrot-archive-20261118T-junkalot-learning/`, verified by SHA-256 on both
  sides, and only then removed from Parrot. That freed 6.6 GB.
- The same approval covered patching `scripts/learning-guard.sh` (both Parrot copies) to exclude
  `public/images` from the digest and the archive. Verified in `/tmp`: a snapshot is now 3.6 MB
  instead of 268 MB, with zero image files inside — images stay on disk, in Git and in the
  existing snapshots.

# Phantom Private Git SyncGuard (standing, added 2026-11-18)

Integrates private Git synchronization with Phantom MasterGuard. Priority: preserve every
existing private Git repository; never move, replace or force anything during discovery.

## Infrastructure

- **Parrot** (`parrot`, `10.0.0.251`, user `ghost694`) — PhantomIDE.com and Junkalot.co production.
- **Dell** (`ghost-Inspiron-7348`, user `ghost`) — HaksterAI.com production.
- **Third Linux Mint box** — existing mirrored infrastructure; verify its role read-only before
  naming it in a report or writing to it.

## Step 1 — discover before touching

Identify the authoritative Git server and repository locations, SSH remotes and access
permissions, bare versus working repositories, existing hooks and automated jobs, branches, tags,
worktrees and uncommitted changes, plus disk usage, free space and backup health. Do not move or
replace any repository until that inventory is complete.

## Step 2 — private Git architecture

After capacity is verified and Deke approves, choose one authoritative private Git server and keep
a separate **read-only** recovery mirror on another physical machine. Preserve existing remotes
until the migration is verified. Use least-privilege SSH keys; protect production branches from
direct pushes; prevent forced pushes and unexpected branch deletion; replicate accepted commits
and tags; monitor mirror lag and failed synchronization. Never automatically force a stale mirror
over the authoritative repository. `git clone --mirror` plus mirror pushes can delete remote
references — destructive mirror synchronization stays off without an explicit, audited policy.

## Step 3 — automatic agent commits

When an authorized agent completes a fix: isolated fix branch or worktree; apply the change; run
tests and builds; scan for credentials and secrets; stage only approved source files; descriptive
commit; push to the private Git server; verify the pushed commit hash; merge through the approved
review workflow; build an immutable production release; deploy through the availability-preserving
process; record the release in Phantom MasterGuard. Never automatically commit unrelated dirty
files.

## Step 4 — Parrot storage protection

The private Git server protects committed source history. Keep production builds separate from Git
working directories; use isolated build workspaces with bounded cache sizes; move future build
workloads to another machine when verified capacity permits. Do not delete local uncommitted work,
valuable Git objects, production releases or client workspaces. Reclaim only approved disposable
files after confirming the authoritative source and required recovery copies exist.

## Step 5 — recovery

Keep encrypted backups of the authoritative Git repositories, verify the snapshots, and test
restores regularly. Include Git server configuration, access-control policies, hooks and required
deployment metadata in the recovery plan. Keep Git backups separate from database, secrets and
client-data backups.

## Step 6 — dashboard

Add a private Git SyncGuard section to Phantom IDE showing all three machines, repository health,
branch and commit status, uncommitted changes, private Git server connectivity, mirror
synchronization lag, last verified backup, last successful restore test, current deployed release
SHA, and Parrot storage pressure. Never display fabricated synchronization or backup results.

## Safety

Do not alter existing Git remotes, SSH keys, production configuration, tunnels or storage mounts
during discovery. Do not enable automatic deletion, force pushes or destructive Git maintenance.
The system must keep protecting client data and keep serving existing production releases while
Git synchronization is unavailable.

## Current known state (2026-11-18, read-only inventory)

- **No private Git server exists yet.** Every remote found is GitHub under `Deko38code`:
  `/home/ghost/haksterAi` → `haksterAi.git`, `/home/ghost/cine-vault-live` → `cine-vault.git`,
  `/home/ghost694/junkalot` → `junkalot.git`, `/home/ghost694/phantomide` → `phantomide.git`.
- Working trees that are **not** clean at inventory time: `junkalot` master 45 entries,
  the Parrot editing copy 39 entries, `phantomide` 12 entries. `haksterAi` and `cine-vault-live`
  were clean. Uncommitted work is preserved and is never auto-committed.
- About 20 further Git repos exist across both homes (agent workspaces, vendored tools, the
  `mint-backup` mirror). None has been migrated, mirrored or hooked.
- SyncGuard itself is **not built**: no authoritative private server, no read-only mirror, no
  branch protection, no lag monitoring, no encrypted Git backups and no dashboard section. The
  dashboard and rules must not describe any of that as running.

---

`Section 41 Added — Both Servers Carry The Same Commit (2026-11-26)`

_Appended 2026-11-26 at the owner's direction ("add a rule that when add or commit stuff both boxes stay up
to date in sync no misses"; "for server sake"). Nothing above this line was rewritten, reordered or
removed. Backups: `CLAUDE.md.bak-20261125T154730Z (71,515 B, size-verified)`;
`AGENTS.md.bak-20261125T154730Z (80,782 B, size-verified)`._

`/home/ghost/CLAUDE.md` is **§1–§41**. §41 is **"Both Servers Carry The Same Commit — No Misses"**. What it
makes binding here:

1. **Both boxes, every commit.** Anything touching `server/`, `cli/`, `scripts/`, `dist/`, `public/` or
   `package.json` reaches the Dell and the Lenovo before the work is reported done, verified by hash and by
   the standby door answering `200` (§13).
2. **The hook does it, not memory.** `.git/hooks/post-commit` starts `scripts/post-commit-sync.sh <sha>` in
   the background — never blocking the commit, logging to `logs/failover-sync.log`, running only on the
   primary, and waiting out a sync already in progress so a mid-sync commit is not missed. Docs-only
   commits stand down. `scripts/post-commit-sync.sh` is the versioned half; `.git/hooks/post-commit` is not
   versioned, so a re-clone re-appends the hook block.
3. **Data and env travel with it** — SQLite snapshot into the idle slot, env mirrored by SHA-256, staged,
   `.prev` kept, mode 600 (§23, §31).
4. **Blue-green only** — install, boot, wait for `200`, switch, then stop the old slot (§7).
5. **HELD is reported as HELD**, with its reason and commit id, and is the owner's decision (§15); a
   FAILED line is rerun before the task is called done.
6. **Server scope only** — no cross-project copies (§16), no tunnel/DNS/ingress changes (§17).

Reference run at adoption: `b0127e9` → slot 3592 booted on the new code, router switched 3591→3592, door
`200`; the firecrawl files hash-identical on both boxes.

---

## Section 42 Added — Every CLI Install Gets The Newest Released Build (2026-11-26)

_Appended 2026-11-26 at the owner's direction ("all cli any user etc install need to get latest updates
pushed commited add rule"). Nothing above this line was rewritten, reordered or removed. Backups:
`AGENTS.md.bak-20261125T161501Z (82,746 B, size-verified)`; master-rulebook
`CLAUDE.md.bak-20261125T161501Z (74,619 B, size-verified)`._

`/home/ghost/CLAUDE.md` is now **§1–§42**. §42 is **"Every CLI Install Gets The Newest Released Build —
Nothing Sits On 'Pull'"**. Why it exists: the served installer already took the published package, but it
never checked *which* build it got, and a user on the old clone-based installer (the Mint box) could only
ever see "pull to update" — an install that can never update itself. What §42 makes binding here:

1. **Package, never checkout, as the primary path.** `install.sh` / `install.ps1` (repo root; the
   `GET /install.sh` and `GET /install.ps1` routes read them per request) fetch `/cli/pkg.tar.gz` and
   install with `npm pack` + `npm install -g`. No `.git`, so `cli/src/updater.js` can stage and apply a
   verified update on the next start.
2. **Verified against `/cli/latest.json`.** Both installers read `version` + `bundleSha256` and compare
   the unpacked `ui-fb.mjs` hash; a stale cached copy is re-requested once past the cache (`?t=`), and a
   surviving mismatch is reported, not hidden.
3. **A labelled fallback.** No package endpoint → depth-1 source clone in a fresh directory (never over an
   existing install), printed as a checkout that will report 'pull to update'.
4. **The install states its update path**, and names any older checkout left on the machine untouched.
5. **`hakster update` on a checkout prints the installer command** (`curl -fsSL <origin>/install.sh | sh`)
   so "pull" is no longer a dead end (`cli/index.js` blocked branch).
6. **Version, commit, push, both boxes** — §28.2/§28.3/§41 apply to every CLI change; CLI **v0.3.61**
   carries this one.
7. **No config or layout moves** (§19.3, §22.4, §26, §39.4); HaksterAI only (§16).

Verified at adoption: sandbox dry-run of `install.sh` against the live door printed "latest published build
is v0.3.60", "the package matches the published build (sha256 verified)", "updates: automatic"; against a
dead origin it fell back to a labelled source clone; `sh -n install.sh` clean, `node --check cli/index.js`
clean, `cli` test suite 171/171 pass (including `installer-plug-and-play.test.mjs`).

---

## Section 43 Added — Updates Install Themselves, And A Checkout Never Says "Installed" (2026-11-26)

_Appended 2026-11-26 at the owner's direction ("need ours to update like claude does says update installed
restart cli need ours auto and users to get newest add ons always"; "dont dell auto install on its own";
"it says it already on dell up top"; "and tells me to restart to"). Nothing above this line was rewritten,
reordered or removed. Backups: `AGENTS.md.bak-20261125T162224Z (85,294 B, size-verified)`;
master-rulebook `CLAUDE.md.bak-20261125T162224Z (77,609 B, size-verified)`._

`/home/ghost/CLAUDE.md` is now **§1–§43**. §43 is **"Updates Install Themselves Like Claude Code — And A
Checkout Never Says 'Installed'"**. What it makes binding here:

1. **Auto-install, no prompt.** `promptStagedUpdate()` returns `auto` for a verified stage on an installed
   copy, so `tui-entry.mjs` applies it before the bundle loads; `useCliUpdate.js` calls `applyPending()`
   the moment a mid-session check verifies a newer package. `HAKSTER_UPDATE_PROMPT=ask` restores the old
   `[i/w]` choice.
2. **The badge reports the fact.** "✔ Update installed · Restart to update" only after a copy actually
   happened; a dependency change renders "⬆ update vX · re-run the installer" instead.
3. **Checkouts are silent and safe.** `diskNewer()` returns null for a source checkout and the updater
   refuses to write into one — the Dell's dev tree shows no install badge (owner: "it says it already on
   dell up top").
4. **Pinned and shipped** by `cli/ui/__tests__/update-auto.test.mjs` (4 tests), a rebuilt `ui-fb.mjs`,
   CLI v0.3.62, and the §41 sync.
5. **Config untouched** (§19.3, §22.4, §26); HaksterAI only (§16).



---

## Section 44 Added — The CLI Says How Far Behind It Is (2026-11-26)

_Added: 2026-11-26, owner-directed ("and i want our cli to say in tui how many commits is behind before
installs like hermes"; "so it always is upto date"). Backup before the edit:
`AGENTS.md.bak-20261125T162736Z (87,039 B, size-verified)`; master-rulebook backup
`CLAUDE.md.bak-20261125T162736Z (80,201 B, size-verified)`. Nothing above this line was rewritten,
reordered or removed._

`/home/ghost/CLAUDE.md` is now **§1–§44**. §44 is **"The CLI Says How Far Behind It Is — And It Always
Ends Up Current"**. What it makes binding here:

1. **Shown before the install.** The TUI header reads `⬆ update vX · N commits behind · installs on
   restart` on its richest form; narrower forms keep the instruction; `✔ Update installed · Restart to
   update` stays exactly as §43 pinned it (`cli/ui/src/App.jsx`).
2. **Both sides carry a stamp.** `scripts/cli-build-stamp.cjs` writes `cli/.build-stamp.json` from git
   on the primary; it is gitignored, refreshed by the §41 sync before the code rsync, and shipped inside
   `/cli/pkg.tar.gz`, so an installed copy with no `.git` can count its own distance
   (`cli/src/updater.js` `stampOf`/`runningInfo`, `useCliUpdate.js` `behind`).
3. **Only a real reading is claimed.** `/cli/latest.json` answers `commit`/`commits` from git only when
   the root is its own work tree, else from the stamp; a directory merely inside another repository
   reports nothing (the standby answered 77 commits for a 281-commit tree on 2026-11-26 before the
   `--show-toplevel` check). Unknown reads `null` and the badge omits it — never a guess (§10, §13).
4. **Unknown never blocks the update**, and §43's auto-install is unchanged — always current remains the
   outcome.
5. **Nothing moves the setup** (§19.3, §22.4, §26, §39.4); HaksterAI only (§16).

Verified at adoption: CLI v0.3.63; `cli` suite 181/181; live check of a 279-commit install →
`staged`, `behind: 3`, `latestCommit e8e58fd`, `latestCommits 282`; standby door answers `commit` /
`commits` from the synced stamp; the served package contains `cli/.build-stamp.json`.

## Section 45 Added — An Update Never Kills A CLI Session (2026-11-26)

_Appended 2026-11-26 at the owner's direction ("it shouldnt kills users or mine server when in cli"; "on
updates"), after an agent ended the owner's own TUI to let a waiting build load. Backups before the edit:
`CLAUDE.md.bak-20261125T180226Z` (83,163 B, size-verified) and `AGENTS.md.bak-20261125T180226Z`
(89,209 B, size-verified). Nothing above this line was rewritten, reordered or removed._

`/home/ghost/CLAUDE.md` is now **§1–§45**. §45 is **"An Update Never Kills A CLI Session — Or The Server Under
One"**. What it makes binding here:

1. **No update path kills a CLI session** — not an installer, updater, watchdog, self-apply, staged build or
   scheduled job, for a user's CLI or the owner's own. A restart is the operator's keystroke; the update says
   so and leaves the session running.
2. **No update path bounces the server under an attached CLI.** `server/src/serverBuild.js` already holds
   every apply while `cliAttached` (a `/api/tui/status` poll inside 25 s) and reports the reason in
   `/api/version` (`cliAttached`, `holdReason`); the rule makes that hold mandatory instead of convenient,
   with no timeout override while a session is attached.
3. **An update never needs a kill to land.** `cli/src/updater.js` + `cli/ui/src/hooks/useCliUpdate.js` install
   a verified stage at the operator's next start and show `staged` / `installs on restart` /
   `✔ Update installed · Restart to update`. Killing the session so the stage applies is forbidden.
4. **"Restart" means a service, never a session.** The owner's restart authorises restarting a service under
   §37 and clause 2; it is not consent to kill a CLI/TUI process. When both could be meant, ask which.
5. **Measured state only** — an update held is reported held, a CLI that closed is reported closed (§10, §13).
6. **Nothing here moves the setup** (§19.3, §22.4, §26), and it applies to every project we serve (§16).

---

## Section 55 Added — No Bot Is Ever Deleted, Bots Are Only Ever Added (2026-11-30)

_Appended 2026-11-30 at the owner's direction ("add rule that we never delete any bot only add"). Nothing
above this line was rewritten, reordered or removed. Backup before the append:
`AGENTS.md.bak-20261129T192533Z` (91,209 B, sha256 `4e8f11db4be5…`, hash-verified identical)._

`/home/ghost/CLAUDE.md` is now **§1–§55**. §55 makes this binding:

1. **Bots are append-only.** The Telegram fleet (tokens 1–8), the ad bots, the Kimchi/coin bots and any bot
   added later are only ever added to. No bot is deleted from a registry, removed from a fleet slot,
   disabled, revoked, unbound from a channel, or dropped from its state file. A bot no longer wanted stays
   and is reported; retiring one is the owner's decision naming that exact bot (§15).
2. **The guard refuses, never rewrites.** `cli/src/bot-delete-guard.js` (`guardBotDelete`) refuses a
   destructive shell op on a bot registry/state file (`data/ad-bots.json`, `data/kimchi-bot/**`,
   `data/telegram_chat_ids.json`), a command that drops a `*BOT_TOKEN*` assignment, a delete-style tool on
   a bot path, and a write that removes a bot identity already on disk. Additive writes pass. Wired into
   both tool surfaces after the self-config guard: `cli/tools.js` and `server/src/providers.js`
   `executeAgentTool`.
3. **A token or a slot is the bot** — removing either is a deletion and is refused, and no token is ever
   printed while refusing (§9, §23, §31).
4. **Pinned by** `server/__smoke__/bot-delete-guard-probe.mjs` (refuses rm/mv/truncate of the registries, a
   token removal and a dropping write; allows an additive write and an unrelated rm).
5. **Nothing else moves** — no model, route, provider order, rate, plan or allowance (§19.3, §22.4, §26),
   and nothing is written into Junkalot, PhantomIDE or another project (§16).


## Section 57 Added — CineVault Restarts Wait For The Last Viewer — Armed, Then Idle (2026-12-01)

_Appended 2026-12-01 at the owner's direction ("make a rule we always restart after active sessions end in
cinevault"). Nothing above this line was rewritten, reordered or removed. Backups taken and hash-verified
identical before the append: `CLAUDE.md.bak-20261201T025727Z` (144,028 B, sha256 `a5803075df41…`),
`AGENTS.md.bak-20261201T025727Z` (93,128 B, sha256 `f3e58ee53568…`)._

`/home/ghost/CLAUDE.md` is now **§1–§57**. §57 is CineVault's version of §37 — never restart while a client
is active — and it is enforced in code.

1. **Never restart cinevault while a viewer is streaming** — not `pm2 restart`, not the OMP patch/fix
   restart, not an agent's "apply the staged fix" bounce.
2. **Active means a segment fetched within 30 s** (`RESTART_IDLE_MS`), read from the `lastAccess` clock the
   transcode cleaner already trusts. `refCount` and pool size are not evidence — a zombie held `refCount 1`
   on a dead client and pinned a ~200 % CPU respawn loop on 2026-12-01.
3. **Restarts are armed, not immediate.** `requestRestartWhenIdle(reason, armedBy)` fires only when a 15 s
   check finds no active session. The OMP patch and fix paths call it instead of their old 1.5 s
   `setTimeout` and report `restartMode: 'when-idle'`.
4. **Holds are reported.** `GET /api/restart-status` (`armed`, `reason`, `armedBy`, `heldMs`, `active`,
   `fired`) and `POST /api/restart-when-idle`, both loopback/`OWNER_IPS` gated with `403` otherwise (§34).
   No timer ever overrides a live viewer (§32.5, §37.5).
5. **Pinned by** `cine-vault-live/scripts/idle-restart-probe.mjs` (12/12 at adoption) and both copies kept
   byte-identical (`c6f6d948caab…`).
6. **Nothing else moves** — no model, route, provider order, rate, plan or allowance (§19.3, §22.4, §26),
   and nothing is written into Junkalot, PhantomIDE or another project (§16).

---

## 62. The Booking Flow Is Frozen — We Fix It, We Never Change It (2026-12-05)

_Appended 2026-12-05 at the owner's direction ("add rule to never change booking flow cause client had 1st
booking other day we only improve fix never change"). Nothing above this line was rewritten, reordered or
removed — an appended entry, exactly as §35–§61 were. Backups taken and hash-verified identical before the
append: `/home/ghost/CLAUDE.md.bak-20261204T220620Z` (165,049 B, sha256 `728afcf3…`),
`/home/ghost/haksterAi/AGENTS.md.bak-20261204T220620Z` (105,824 B, sha256 `8f115a16…`),
`/home/ghost/AGENTS.md.bak-20261204T220620Z` (95,097 B, sha256 `1670b9b6…`)._

`/home/ghost/CLAUDE.md` is now **§1–§62**. §62 is **"The Booking Flow Is Frozen — We Fix It, We Never
Change It"**. Her first real booking came through this flow on 2026-12-04, so from that moment it is a
contract with a paying client, not a draft form.

1. **The flow itself does not change.** The booking form's fields, labels, required/optional rules, the
   service/pricing estimate, the post-booking survey questions, the confirmation the customer sees, and the
   order submit → save → alert → estimate → confirmation stay exactly as they are on the live build. No
   field is added, renamed, reordered or made required; no endpoint, payload or response shape changes; no
   redirect or confirmation copy changes.

2. **Fix and improve around it, additively.** A defect is fixed in place, and work that makes the flow more
   reliable or more useful is added beside it — a preserved transcript copy, logging, an admin view, a
   retry, a performance or error-handling fix — provided the customer does exactly what she did before and
   the row that is written keeps the same shape.

3. **The copy is never a second source of truth.** A transcript, backup or log is an append-only side
   record. The database row is still written first and is still the working copy; the flow must succeed
   even when the copy fails — the write sits in a `try/catch` and never returns an error to the customer or
   changes the response.

4. **A real change is the owner's decision, named.** If a fix genuinely cannot be made without changing
   what the customer does or what is stored, stop and report the exact field, step or contract that would
   change and why, and wait for the owner to authorise that specific change. "It would be cleaner", "it is
   only a small reorder" and "it saves a step" are not authorisation (§15, §49.1).

5. **Verify the shape is unchanged, not just the diff.** Any change touching the booking path is checked on
   the served build: the form's fields and required flags render identically, `POST /api/booking` accepts
   the same payload and answers the same shape, the survey questions are the same, and the confirmation
   step is the same. Measured on the real surface, not read off a diff (§13, §50.1).

6. **Every booking and every survey answer leaves a readable copy.** `insertBooking` — the one choke point
   both website and contact-form bookings pass — writes `data/transcripts/booking-<id>.md` and appends
   `data/transcripts/submissions.jsonl`; the alert outcome, the AI estimate and every status change join
   that booking's timeline; a survey answer joins the same file, and a second answer the one-per-booking
   rule does not record is kept too (marked as the second). The owner's admin serves it as plain text behind
   the existing owner check. `data/transcripts/` is gitignored, the directory is 0700 and the files 0600, so
   no customer PII reaches git, a build artifact or the public site (§9, §23, §31).

7. **Applies to every client site we serve** that has a booking or intake flow (§16): a new client's flow
   is frozen the moment it takes a real booking. Nothing here moves a model, route, provider order, rate,
   plan or allowance (§19.3, §22.4, §26).

Verified at adoption, 2026-12-05: `scripts/transcript-probe.mjs` **11/11**; `/api/bookings?view=transcript`
answers **403** anonymously (the owner check runs before the transcript branch); the change is purely
additive — commit `c92cae6` adds one `try/catch` after the alert, one after the booking notice, hooks in
`updateBookingStatus` / `updateBookingEstimate`, a survey-side copy, the transcript route and two admin
links — no field, validation rule, payload or confirmation changed; all **22** existing bookings were
backfilled through the app's own module (`readBookingTranscript`), **22/22** readable, **22** events logged,
files 0600. The transcript build `JZnD9MgLhd-F8XmC_3i5z` is staged and verified and held by the client guard
(`susanschlamp53@gmail.com`, last seen 2026-12-04T21:07:18Z) — it applies itself in the first quiet window
and is reported as held until it does (§32, §33, §37).

---

_Mirrored 2026-12-05 at the owner's direction ("go mirror them dont break"). These four entries are the
mirror text of `/home/ghost/CLAUDE.md` §58–§61 (and of the corresponding entries in
`/home/ghost/haksterAi/AGENTS.md`); they fill the gap between §57 and §62 above. They are appended
here rather than inserted because this file is append-only (RULE #0). Nothing above this line was
rewritten, reordered or removed. Backup taken and hash-verified identical before the append:
`/home/ghost/AGENTS.md.bak-20261204T220531Z` (99,928 B, sha256 `098250192bfc…`)._

## Section 58 Added — Job-Basis Until January 1st, Then All Work Is Included In The $249 (2026-12-02)

_Appended 2026-12-02 at the owner's direction ("all work til jan 1st when pay button activates for
junkalot to pay phantomide all work is billed on job bassis get it after jan 1st all work is included in
249$ junkalot pays"; "phantomide has the invoice maker and junkalot admin has where we add the final bill
to and records to phantomide admin"). Nothing above this line was rewritten, reordered or removed — an
appended entry, exactly as §35–§57 were. Backup taken and hash-verified identical before the append:
`haksterAi/AGENTS.md.bak-20261201T233400Z` (95,982 B, sha256 `08208617…`); master-rulebook backup
`CLAUDE.md.bak-20261201T233400Z` (148,498 B, sha256 `ef677a50…`)._

`/home/ghost/CLAUDE.md` is now **§1–§58**. §58 records the line between Junkalot's job billing and its
monthly plan:

1. **Until the Pay PhantomIDE button opens (`2027-01-01T08:00:00.000Z`), every job is its own bill** —
   photo uploads at $375, hourly work at $100/hour — made by PhantomIDE's invoice maker and recorded as a
   single invoice id on both records.
2. **From that instant all work is included in the $249/month** (`payoff-gate.ts`
   `MONTHLY_SERVICE.monthlyRate: 249`); no per-job billing after it. The rate is the owner's existing plan
   anchor, not a new price (§24.9, §26.1).
3. **PhantomIDE has the invoice maker; Junkalot's admin is where the final bill is added and shown, and it
   records to PhantomIDE admin** — Postgres `client_invoices` + the `~/.phantom-invoices.json` ledger, which
   PhantomIDE reads back read-only via `/api/admin/junkalot-payoff` → `/api/internal/payoff-summary`.
4. **A draft is never owed and never sent** without the owner's word for that invoice; the final bill is
   build payoff remaining + unpaid sent invoices + the $249 service, and a `draft` is excluded from both.
5. **Billing only, never profit** on Junkalot (§30, §36, §52). No model, route, provider order, rate, plan
   or allowance changes (§19.3, §22.4, §26). HaksterAI only (§16).

Verified 2026-12-01T23:24Z–23:34Z: `INV-JOB1617PICS-20261201` is `draft` in PhantomIDE Postgres
($485.00, no Stripe session) and in the ledger; Junkalot admin excludes drafts from the final bill and
gates its Pay button on `2027-01-01T08:00:00.000Z`; nothing was sent.


---

## Section 59 Added — Every Junkalot Session Records The Time It Took (2026-12-02)

_Appended 2026-12-02 at the owner's direction ("add rule that when we do work on junkalot all time gets
recorded that we do for our invoice"). Nothing above this line was rewritten, reordered or removed.
Backups taken and hash-verified identical before the append: `AGENTS.md.bak-20261202T001547Z` (98,377 B,
sha256 `8f4e9981…`); master-rulebook backup `CLAUDE.md.bak-20261202T001547Z` (153,071 B, sha256
`b63aec40…`)._

`/home/ghost/CLAUDE.md` is now **§1–§59**. §59 supplies the half of §20 that was missing: §20 records the
item, §59 records the time the item took.

1. **Time is part of the record.** Every session that works on junkalot.co writes how long it took, in
   whole minutes, on the same ledger line as the item — before reporting finished. Fixes, add-ons,
   content, layout, verification passes and reorders all count. An item with no time is half a record.
2. **Measured, never estimated.** Minutes come from stamps already held: first verified action, the build
   marker / `builtAt` / `lastApply`, git commit times, the closing check. Each row carries a `timeBasis`
   naming the two stamps measured between. No honest window means the minutes are omitted and said to be
   unmeasured — never a guess (§10, §13, §50.1).
3. **Where it lives.** `data/invoice-worklog.jsonl` gains `minutes` and `timeBasis` beside the existing
   fields; `data/invoice-worklog-<date>.md` carries the same figure with its basis; both append-only, a
   correction being a new line that names what it corrects (§20.5).
4. **The admin reads recorded time.** `/api/admin/worklog` sums `minutes` into `loggedMinutes` for the last
   24 h and per day; `spanMinutes` is unchanged for older rows, and a span is never shown as time worked.
5. **Rates stay the owner's.** Time is recorded, money is not invented: no rate, total or markup in the
   ledger (§19.4, §20.4, §24, §58.1).
6. **Only Junkalot work in Junkalot's ledger** — never HaksterAI or PhantomIDE time (§16, §20.6), and no
   Junkalot time in another project's books.
7. **Verified before finished** — the line exists, its build answered on `:5006`, its minutes carry a basis
   (§13, §20.3).

Verified 2026-12-02: the ledger held 147 rows and **0** recorded minutes; the read path was extended
additively (`route.ts.bak-20261202T001322Z`, sha256 `80bf84a7…`), shipped as build `d36C1OTqEBtPRRAMzAhQ4`
live on `:5006` and `https://junkalot.co`, `loggedMinutes` in the served chunk, `/api/admin/worklog` still
403 anonymous, arithmetic proven against the live ledger, and the first line under the rule records 2
minutes with its basis. Ledger now 148 rows. No model, route, provider, rate or plan moved (§19.3, §22.4,
§26).


---

## Section 60 Added — Every Session Records Its Work For Invoicing, And Nothing Is Reported Before It Is Checked (2026-12-05)

_Appended 2026-12-05 at the owner's direction ("make sure your recording all this for invoices etc after
we are done always add a rule"; "always check errors syntax etc"). Nothing above this line was rewritten,
reordered or removed — an appended entry, exactly as §35–§59 were. Backups taken and hash-verified
identical before the append: `haksterAi/AGENTS.md.bak-20261204T175634Z` (101184 B, sha256
`749f20957920…`); master-rulebook backup `CLAUDE.md.bak-20261204T175634Z` (157692 B, sha256
`45f3e57512b1…`)._

`/home/ghost/CLAUDE.md` is now **§1–§60**. §60 records that every session books its work and checks it
before calling it done:

1. **Recording is part of finishing** — the item and its measured minutes are written to that project's
   invoice record before the session reports finished (§20.1, §59.1).
2. **One record per project, never crossed** — Junkalot → `data/invoice-worklog.jsonl` + the dated `.md`
   (§20, §59); PhantomIDE client work → its invoice maker and `~/.phantom-invoices.json` (§58); HaksterAI
   → its own record. Nothing is written into another project's books (§16).
3. **Measured minutes with a `timeBasis`**, never a guess; no honest window means the minutes are omitted
   and said to be unmeasured (§59.2).
4. **Rates stay the owner's** — work done is recorded; no price, total or markup is invented (§19.4,
   §24).
5. **Check before you claim** — `node --check` / `bash -n`, `tsc --noEmit` or an inline-script parse, a
   probe, or the served-surface read, whichever proves *that* change; the reading is shown and an unrun
   check is reported as unrun (§13, §47.3, §50.1). Errors and syntax are checked on every change.
6. **Parrot's memory is production** — `/tmp` is RAM-backed, so installs, caches and build temp go to the
   work SSD `/mnt/parrot-work-ssd`, and orphaned verification temp is cleaned once proven unreferenced;
   no mount, service or owner dotfile is changed (§0, §2.6, §2.9).
7. Nothing here moves a model, route, provider order, rate, plan or allowance (§19.3, §22.4, §26).

---

## Section 61 Added — Pre-Cutoff Work Joins The Payoff Balance (2026-12-05)

_Appended 2026-12-05 at the owner's direction ("so any work we do before jan 1st gets added to payoff
balance and months confirm add rule"). Nothing above this line was rewritten, reordered or removed — an
appended entry, exactly as §35–§60 were, and it mirrors `CLAUDE.md` §61. Backup taken and hash-verified
identical before the append: `AGENTS.md.bak-20261204T205038Z`; master-rulebook backup
`CLAUDE.md.bak-20261204T205038Z`._

`/home/ghost/CLAUDE.md` is now **§1–§61**. §61 is **"Work Done Before January 1st Joins The Payoff Balance,
And The Months Follow It"** — §58's job basis amended for pre-cutoff work:

1. **One cutoff, a literal.** `PAYOFF_WORK_CUTOFF = '2027-01-01'` in Junkalot's
   `src/app/api/admin/invoices/route.ts` and `src/app/api/internal/payoff-summary/route.ts`. Work dated
   before it joins the payoff balance instead of staying a separate job bill.
2. **Work paid to date stays $2,000.00** — `OWNER_CONFIRMED_PAID_WORK = 2000` with
   `totalPaid = max(2000, marked paid)`; folding work into the payoff never inflates it.
3. **The months are confirmed from the balance.** `payoffBalance = max(0, build payoff remaining − monthly
   credited) + workAddedToPayoff`; `months = ceil(payoffBalance / 249)`; the count and finish month are
   stated from that figure, not carried over.
4. **Drafts never enter it, nothing is counted twice.** Only `sent` and `recorded` rows join; a paid row was
   already deducted from the build payoff; another client's row never enters (§16).
5. **Verified on the served route** — the live `/api/internal/payoff-summary` must report the expected
   `workAddedToPayoff`, `payoffBalance`, `totalPaymentMonths` and finish month, the build must be live on its
   port and the public door, and an anonymous call must still be `403` (§13, §47.3, §50.1).
6. **Billing only, never profit** (§30, §36, §52); no model, route, provider order, rate, plan or allowance
   moves (§19.3, §22.4, §26).

Verified 2026-12-05: build `mQVTQWuZ7XUQZ9rOKutX7` live on `:5006` and `https://junkalot.co`; the bridge-key
call reports `workAddedToPayoff 2295`, `payoffBalance 15421.99`, `totalPaymentMonths 62`,
`estimatedPayoffMonth "February 2032"`, `403` anonymously; no client active at either check
(`scripts/client-activity.mjs`, 2026-12-04T20:48:06Z / 20:50:23Z).

---

## 63. A Queued Build Clears The Gate — The Widget Never Stays Open On Queueing (2026-12-05)

_Appended 2026-12-05 at the owner's direction ("need to apply update to junkalot so widget closes";
"always make sure it clears gate so wont stay open on quieng"). Nothing above this line was rewritten,
reordered or removed — an appended entry, exactly as §35–§62 were._

`/home/ghost/CLAUDE.md` is now **§1–§63**. §63 is **"A Queued Build Clears The Gate — The Widget Never
Stays Open On Queueing"**. It is §33 applied to the update widget: a hold is reported as a hold, and a
hold is never dressed up as a handoff in progress.

**Why: the widget read a record, not a handoff.** On 2026-12-04 Junkalot's update applet stayed open on a
build that was only queued. Two defects combined. First, `readUpdateState()` treated any
`data/apply-update.json` entry for the pending build as a handoff that had run, including a cancelled
attempt (`attempts: 0`) and one left behind by a held apply, so the applet sat at `answering` 85 % for as
long as the hold lasted. Second, the **live** admin route (`/api/admin/apply-update`) recorded the attempt
*before* its client gate, so every poll from an open admin tab that was correctly held left a record on
disk with no handoff behind it — and burned the three-attempt budget that the guard needs to apply the
queue at all.

1. **A held apply consumes no attempt.** The client gate runs before the attempt is written on both apply
   paths (§32.3, §33.5). A record on disk therefore means an attempt that was meant to hand off, never a
   poll that was refused.

2. **`attempts: 0` is a cancellation, not a handoff.** A cancelled attempt reads as the truthful hold
   (`ready`), never as `handoff` or `answering`.

3. **A handoff older than the handoff window is not in flight.** A real handoff exits within a second and
   systemd boots the process on the new distDir, so that build stops being pending almost immediately.
   Anything that has sat longer than `HANDOFF_WINDOW_MS` (90 s) is reported as `ready` — "queued; its last
   handoff attempt did not land and it applies in the next quiet window" — never as `answering`.

4. **`answering` is not a resting state.** A build is `ready` (queued), `handoff` (≤ 90 s, genuinely in
   flight), or `done` (the served build is the build that was pushed). No other build state may hold the
   applet open. A percentage is a stage, never a timer (§10).

5. **Verified by record state, not by eye.** The reader is proven against five fabricated record states in
   an isolated tree (no record, `attempts: 0`, fresh attempt, 200 s, 20 min) and only the fresh one may
   read `handoff`. The reading is taken from the compiled module, on the same source that was staged
   (§13, §50.1).

6. **The gate itself is measured.** `activeClients()` is exercised against the live session log before any
   claim about who is active; the server process's own `cwd` is confirmed with `/proc/<pid>/cwd`, because a
   gate that reads the wrong file is worse than no gate.

7. **Nothing else moves, and nothing is restarted.** No model, route, provider order, rate, plan or
   allowance changes (§19.3, §22.4, §26); the client's server is not bounced for a display fix (§37), and
   the queue lands by itself in the first quiet window (§32, §33).

Verified at adoption, 2026-12-04T22:33Z: the reader returned `ready 10` for no record, `ready 10` for
`attempts: 0`, `handoff 30` for a 10 s attempt, `ready 10` for 200 s and `ready 10` for 20 min — no case
can display `answering`; `npx tsc --noEmit` exit 0; three builds staged through the widget today, the newest
`N9D9TlGV9kFmCEb_F_B4W` (dir `.next-junkalot-queue-clears-gate-20261204T223033Z`) carrying both the route
gate-before-write and this reader; live `/api/version` read `ready 10` with that build queued and stayed
there through a 40 s re-check; the guarded handoff is unchanged (pid 656675, systemd `junkalot.service`, up
since 21:04:54Z; her 2 h idle window from 21:07:18Z ends 23:07:18Z). Commit `34374ba` on Parrot
(`Deko38code/junkalot`, not pushed).

---

## 64. Always Check For Stuck Loops, Hung Processes And Runaway Work (2026-12-06)

_Appended 2026-12-06 at the owner's direction ("always remember to check loops stuck etc add rule")._
Nothing above this line was rewritten, reordered or removed — an appended entry, exactly as §35–§63
were. Backups taken and hash-verified identical before the append: `CLAUDE.md.bak-20261206T102039Z`
(sha256 `c0a5b822a3847b17…`), `AGENTS.md.bak-20261206T102039Z` (`a48a0bba92da17dc…`),
`haksterAi/AGENTS.md.bak-20261206T102039Z` (`5d210f1948133313…`)._

`/home/ghost/CLAUDE.md` is now **§1–§64**. §64 is **"Always Check For Stuck Loops, Hung Processes And
Runaway Work"**. It exists because a diagnostic scan I launched — `du -sh /mnt/parrot-work-ssd` — sat
stuck for nearly three minutes walking a 233 G work SSD on Parrot and was the thing making a **failing**
SSD's activity light flash, during the very audit that had just reported that SSD's wear-out. The owner
had to spot it and say "just stop the du … still flashing". A check that runs by itself would have shown
it in one line.

1. **One command, and it only reports.** `~/bin/stuck-check.sh` is the detector. It reads and prints —
   load, `D`-state (disk-wait) processes, zombies, disk scanners in flight (`du`/`find`/`rsync`/`tar`/
   `gzip`/`zip`/`xz`), long-running processes, top CPU, processes pegged ≥ 90 % for ≥ 30 min, and (when
   CineVault is here) ffmpeg transcoders against tracked viewers. Exit `0` clean, `1` flagged, `2` usage
   error. `--quiet` prints only findings. **It never signals, kills, renices, or restarts anything.**

2. **Check at three points, every task.** Run it when a task starts (before assuming a clean box), after
   any heavy operation the task performs (a build, backup, snapshot, sync, stream probe, or a verification
   sweep), and again before the task is reported finished. A session that launches a `du`, `find`,
   `rsync`, backup or long probe is responsible for confirming that process actually exited — "it was
   quick" is not a reading (§10, §13, §50.1).

3. **A runaway I launched is mine to stop — and stopping it is correct.** A diagnostic scan or probe that
   *I* started, still running past a reasonable bound or stuck in `D`, is ended by me (a plain `TERM`,
   confirmed gone), and the pid, duration and what it was doing are reported. This is not the §0 process
   barrier: that protects services, daemons, tunnels, and the owner's own processes. The owner may also
   direct it directly, as they did on 2026-12-06 — "just stop the du" — and that instruction is obeyed
   against my own scan, never against a service.

4. **A flagged service or unowned process is reported, never killed.** If the detector flags a daemon, a
   production process, another user's process, or anything whose purpose I have not confirmed, it is
   named with its pid and reading and left running; ending it is the owner's decision (§0, §15, §37.5,
   §45.2, §49.6, §50.7). No number is made to look better by killing something (§0).

5. **Hung has one definition, and slow is not hung.** Hung means: a process in `D` state for ≥ 60 s; a
   `Z` (zombie/defunct) process; a process pegged ≥ 90 % CPU for ≥ 30 min; a disk scanner running > 120 s;
   or transcoders alive with zero tracked viewers. Slow-but-progressing — CPU time advancing, bytes
   moving, a segment still arriving — is **not** stuck and is not touched. The detector applies exactly
   these thresholds so the call is repeatable, not a judgement call each time.

6. **Loops in my own work count too.** Two consecutive identical failing commands, repeated polling where
   no state changed, a retry loop on an external call, or a wait with no timeout is the stuck-loop
   condition for the session itself (§50.3, twice and change approach). The response is to change the
   approach, add a timeout, or stop and report the blocker — never a third variation of the same attempt.

7. **Bound everything, and never leave background work unattended.** Long commands carry a timeout;
   background jobs go under pm2 or `nohup` and are named together with the command that checks them. A
   background job with no way to read its state is a future stuck loop.

8. **The reading is shown.** A task's report includes what the check actually printed — load, any flagged
   pid and its state/duration — not "looks fine" (§10, §13, §50.1, §50.6). An unrun check is reported as
   unrun.

9. **Nothing else moves.** No model, route, provider order, rate, plan or allowance changes (§19.3,
   §22.4, §26). The detector is read-only and applies to every box and every project we serve (§16); a
   CineVault-specific check inside it is that project's own, read only.

Evidence at adoption, 2026-12-06T10:20:35Z on the Dell (`ghost-Inspiron-7348`, 4 cpu): `bash -n` clean;
`stuck-check.sh` returned **FLAGGED** on exactly one item — a genuine zombie, pid 350263
`sd_espeak-ng-mb`, defunct for 6d2h with its parent not reaping — with load `2.87 2.34 1.99`, **no**
`D`-state process and **no** runaway; it classifies precisely the `du`-stuck-on-the-work-SSD case that
prompted this rule. Nothing was killed to produce that reading.

---

## 65. Every Bit Of Work Done On The Lenovo Is Saved To The Lenovo 2 TB USB SSD (2026-12-07)

_Appended 2026-12-07 at the owner's direction ("add rule any work done on lenovo gets saved to ssd usb its
2TB size and lenovo brand"). Nothing above this line was rewritten, reordered or removed — an appended
entry, exactly as §35–§64 were. Backups taken and hash-verified identical before the append:
`CLAUDE.md.bak-20261207T001346Z` (179,244 B, sha256 `79531513d7c691b2…`),
`AGENTS.md.bak-20261207T001346Z` (119,703 B, sha256 `f5e8edc289444f4d…`),
`haksterAi/AGENTS.md.bak-20261207T001346Z` (120,019 B, sha256 `e0e52cc216c1848d…`)._

`/home/ghost/CLAUDE.md` is now **§1–§65**. §65 is **"Every Bit Of Work Done On The Lenovo Is Saved To The
Lenovo 2 TB USB SSD"**. What it makes binding here:

1. **The rule.** Every session that does work on the Lenovo box (`mint` / `ghost694`, `10.0.0.210`) leaves
   a backup copy of what it worked on — the changed files, the patch, or the touched tree — on the
   Lenovo-branded 2 TB USB SSD before it reports finished. Work that exists only on the Lenovo's internal
   disk (`/dev/sda2`, `/`) is not saved (§13, §47.1, §60.1).

2. **The device, identified by what it actually is.** Measured read-only on 2026-12-07: `/dev/sdb1`,
   1.9 T (the 2 TB drive), exfat, mounted at **`/media/ghost/ssd`**, 34 G used / 1.9 T free. The
   enclosure's USB descriptor carries **no** Lenovo model string — it reports `ID_VENDOR=General`,
   `ID_MODEL=UDisk`, `048d:1234` (Chipsbank CBM2199 controller). So the drive is identified by
   bus/partition/mount (`sdb1` → `/media/ghost/ssd`), never by a guessed model name; "Lenovo brand" is the
   owner's physical description of the drive, and the software identity is the mount point.

3. **The convention that is already there.** `<project>-backup-<label>-<UTCstamp>/` directories — live
   examples `cine-vault-backup-miner-optin-20261205T010053Z` and
   `cine-vault-backup-miner-pow-20261205T005848Z` — plus `cli-backups/` and `hakster-pre-sync-backups/`.
   New saves follow that shape; nothing already on the drive is renamed or reorganised to fit it.

4. **Append-only, never a cleanup target.** Existing SSD contents are protected: no delete, no overwrite,
   no "tidy", no `rsync --delete` (§2, §5). Removing anything from the SSD is the owner's decision naming
   that exact path.

5. **Secrets never cross onto it.** exfat carries no ownership or modes, so a mode-600 `.env` or key copied
   there would lose its protection. A save to the SSD excludes `.env*`, keys, credentials, portal MACs and
   tokens (§9, §23, §31); if the only useful copy would include them, the secret-less copy is written and
   the exclusion is stated in the report.

6. **Verify the copy, not the write.** A save counts only when the file on the SSD was read back and its
   sha256 matched the source (§13, §50.1). A missing or unmounted `/media/ghost/ssd` is reported as
   BLOCKED — never silently written to the internal disk instead, and the mount is never changed to "fix"
   it (§2.9, §3.2).

7. **Don't walk the drive (§64).** `du`/`find` sweeps across the whole exfat drive stall the USB bus —
   measured 2026-12-07, a bounded `du -sh --max-depth=1` on it timed out at 25 s and was not retried — so
   the SSD is inspected with `ls`, `stat` and `df` on bounded paths only.

8. **Nothing else moves.** No model, route, provider order, rate, plan or allowance changes (§19.3, §22.4,
   §26). This rule governs where Lenovo work is copied; it changes nothing about what is computed, and
   nothing is written into Junkalot, PhantomIDE or another project's tree (§16).

Verified read-only at adoption, 2026-12-07T00:12–00:14Z over `ssh mint` on the Lenovo: `lsblk` shows
`sdb 1.9T usb → sdb1 1.9T exfat → /media/ghost/ssd`; `df` reads `2.0T 34G 1.9T 2%`; `udevadm` reads
`ID_BUS=usb`, `ID_VENDOR=General`, `ID_MODEL=UDisk`, `ID_SERIAL=General_UDisk-0:0`; the four existing backup
directories above are present; no script or cron on the box referenced the SSD path, so the rule codifies
the owner's standing convention rather than an existing automation. Nothing was written to the Lenovo and no
mount, service or drive was touched during this verification.

---

## 66. Small Issues Get Every Layer Checked — Three Times, Not Once (2026-12-09)

_Appended 2026-12-09 at the owner's direction ("add a rule so you know to always check the correct lines always
need for small issues like this to always tripple check"). Nothing above this line was rewritten, reordered or
removed — an appended entry, exactly as §35–§65 were. Backups taken and hash-verified identical before the
append: `CLAUDE.md.bak-20261209T032336Z` (183,528 B, sha256 `2c39bcb840c01361…`),
`AGENTS.md.bak-20261209T032336Z` (123,987 B, sha256 `dd4265b070e873df…`),
`haksterAi/AGENTS.md.bak-20261209T032336Z` (124,303 B, sha256 `8b66d7a7b4f6796c…`)._

`/home/ghost/CLAUDE.md` is now **§1–§66**. §66 is **"Small Issues Get Every Layer Checked — Three Times, Not
Once"**. It exists because a small question got a wrong answer from a single correct file: asked whether
closing the Dell's lid stops the movie servers, I read `/etc/systemd/logind.conf`, correctly found no
`HandleLidSwitch` line, and reported "logind defaults to suspend" — while the desktop layer was overriding it
(`lid-close-ac-action = nothing`) and `uptime` already showed 9 days without a suspend. The file was right; the
answer was wrong, because only one layer was read and the observable proof was never checked.

1. **Small does not mean obvious.** A one-line question about a setting, a counter, a version or a
   "does it still work" gets the same evidence bar as a build: read the real source, read the effective
   value, and read the observed behaviour. "It is only a small thing" is the exact condition where a
   confident wrong answer slips through (§50.1).

2. **A config file is the first layer, never the answer.** A setting can be decided at any of these, and
   the last one that speaks wins — system default → `/etc` config → owner/user config → desktop or session
   override → runtime daemon/supervisor state → the command actually executed. Before saying what a setting
   is, name **which layer decides it** on this box. Reading `/etc` while a desktop override is live is
   reading the wrong layer, not reading a file with a bug in it.

3. **Check the correct lines, then the lines that can negate them.** Read the exact block, not the section
   heading or the neighbouring example — and then read what can override, inherit or reset it (an override
   file, an `!`/unset, a later assignment, a supervisor's own env, a `drop-in` directory). A line that is
   present can still lose to a later one.

4. **Three readings, and they must agree.** For any claim: (a) the source — the file, the code, the commit;
   (b) the effective value — what the daemon/supervisor/runtime actually has (`systemctl show`, `dconf read`,
   `gsettings get`, `pm2 describe`, `/proc`, a live API response); (c) the observed behaviour — uptime, a
   counter that moved, a probe that answered. Two agreeing and one unread is a hypothesis, not a finding.
   When they disagree, the disagreement is the answer and the work continues (§13, §47.3).

5. **Observation outranks configuration.** If the box's own history contradicts what a file implies —
   nine days of uptime with no suspend, a counter that is already moving, a service answering — the
   observation wins and the config reading is what needs re-explaining. Never report a conclusion that the
   machine's own behaviour already disproves.

6. **Say which layers were read and which were not.** A report names the layers checked (system, `/etc`,
   user, desktop, runtime, live probe) and marks any that were skipped as unverified. "Checked the config"
   alone is one layer and is never presented as the whole answer (§10, §13, §50.6).

7. **A triple check is a different reading, not the same one repeated.** Re-reading the same file, or
   re-running the same command, is not a second check — it is the same check twice (§50.3, §64.6). The
   second and third readings must come from different layers, or from the live box.

8. **Nothing else moves.** No model, route, provider order, rate, plan or allowance changes (§19.3, §22.4,
   §26); no service, process, mount or config is changed to "verify" something (§0, §11, §49.6, §64.3–4).
   It is a standard of evidence, and it applies to every box and every project we serve (§16).

Verified at adoption, 2026-12-09T03:23Z: both files backed up and hash-verified identical to the original
(`sha256sum` returned 2 identical hashes per pair, byte counts unchanged at 183,528 B and 124,303 B);
`/etc/systemd/logind.conf` carries no `HandleLidSwitch` line while `gsettings get
org.cinnamon.settings-daemon.plugins.power lid-close-ac-action` reads `nothing` and `lid-close-battery-action`
reads `nothing`; `uptime` reads up 9 days with no suspend — the three layers whose disagreement produced this
rule.

---

## 67. Nothing Private Ever Reaches A Public Repo — Side Work Stays Out (2026-12-09)

_Appended 2026-12-09 at the owner's direction ("that what i meant the public exposure add a rule to never
expose stuuf we do like that to public repo's was side work"). Nothing above this line was rewritten,
reordered or removed — an appended entry, exactly as §35–§66 were. Backups taken and hash-verified
identical before the append: `CLAUDE.md.bak-20261209T040552Z` (188,388 B), `AGENTS.md.bak-20261209T040552Z` (128,846 B),
`haksterAi/AGENTS.md.bak-20261209T040552Z` (129,163 B)._

`/home/ghost/CLAUDE.md` is now **§1–§67**. §67 is **"Nothing Private Ever Reaches A Public Repo — Side Work
Stays Out"**. It exists because the home-directory repo `/home/ghost` (`Deko38code/ghost-machine`) is
**public** — measured 2026-12-09: `api.github.com/repos/Deko38code/ghost-machine` answers `"private": false`,
`"visibility": "public"` — and it is also the auto-backup target, so its `git add -A` sweep carries whatever
sits under `/home/ghost` straight into a public push. An Evolution address book
(`.local/share/evolution/addressbook/system/contacts.db`) rode in **7 commits** of that public history
(`2a265f82` … `401f5bee`), alongside 12 MB of iPhone-jailbreak binaries. All three were untracked on
2026-12-09 (§49 allowed index-only `git rm --cached`, files kept on disk), but the history is public and
stays public until the owner decides otherwise.

1. **Know the destination before you push.** A repository is treated as public unless its visibility has
   been read from the API in this session (`"private": false` / `"visibility": "public"`). "It is my own
   repo" is not a visibility reading (§66.2–§66.4: source, effective value, observed behaviour).

2. **A home-directory repo is a side-work trap.** `/home/ghost` backs up the whole home tree, so anything
   that lands there — a downloaded address book, a chat or mail store, photos, client documents, portal
   credentials, third-party binaries, a `.venv`, a cache — is one `git add -A` from a public push. The
   auto-backup's own `git reset` + `git add -A` owns the index, so there is no "I left it unstaged" defence
   in that repo; the only durable defence is an **ignore rule** plus a pre-push read.

3. **Personal and client data never enter a public repo.** That covers address books and contact databases,
   chat/mail/media stores, photos and documents, customer or client records, portal MACs and playlist
   credentials, keys and tokens (§9, §23, §31), and any third-party binary or vendor tree that is not our
   own source. It is untracked from the index **and** ignored by an anchored rule, and the ignore rule is
   verified to actually match (`git check-ignore -v` plus a `git add -An` dry run that stages none of it) —
   never assumed from the pattern (§13, §50.1).

4. **History is permanent; untracking is not removal.** Removing a file from the tip stops future commits
   and nothing else — the blob stays in every earlier commit, on GitHub, for as long as the repo exists. A
   fact or file that reached a public commit is **exposed**: the only removal is a history rewrite plus a
   force-push, which is a §49.2 destructive-git operation the owner must name exactly. Reporting the
   exposure honestly outranks the tidier story of "I removed it" (§13, §47.2, §50.4).

5. **Verify by pattern, never by eye.** Before any push to a public repo, the staged set is checked for
   personal-data paths, binary blobs and key shapes — `git ls-files` for what is tracked, `git diff
   --cached --stat` for what is about to go, and `~/bin/secret-scan.sh --staged` for key material (§48).
   A clean scan is the floor, not the whole check: the scanner catches keys, not a contacts database.

6. **Applies to every public repo we push to** (§16) — this home repo, `ghost-machine`, and any project
   whose GitHub repo is public. A private repo still follows §9 and §31; a public one adds this section.

7. **Nothing else moves.** No model, route, provider order, rate, plan or allowance changes (§19.3, §22.4,
   §26); no service, process, mount or config is changed to apply it. It is a rule about what may enter a
   public repository, and nothing more.

Verified at adoption, 2026-12-09: `api.github.com/repos/Deko38code/ghost-machine` → `"private": false`,
`"visibility": "public"`; `git log --all -- '.local/share/evolution/addressbook/system/contacts.db'` lists
**7** commits and `git ls-files | grep -cE 'contacts\.db|iphone6s-tools|_cacache'` now returns **0**;
`/.local/share/evolution/addressbook/system/contacts.db`, `/iphone6s-tools/` and `/.npm/_cacache/` are
present in `.gitignore` (lines 239–251, anchored) and `git check-ignore -v` matches all three; the three
rulebook files were backed up and hash-verified identical (`sha256sum` returned 2 identical hashes per pair,
byte counts unchanged at 188,388 B / 128,846 B / 129,163 B) before this append. The public history exposure
itself is **reported, not removed** — a history rewrite is the owner's decision (§49.2).

---

## 68. Live TV's Working Config Is Locked — Checked, Never Drifted (2026-12-11)

_Appended 2026-12-11 at the owner's direction ("cinevaults live tv is working great now we need to make
sure config always stays like it is for iptv live tv its working great"). Nothing above this line was
rewritten, reordered or removed — an appended entry, exactly as §35–§67 were. Backups taken and
hash-verified identical before the append: `CLAUDE.md.bak-20261211T123608Z` (193,499 B, sha256
`cac1a43b592d…`), `AGENTS.md.bak-20261211T123608Z` (133,957 B, sha256 `bff4a9403794…`),
`haksterAi/AGENTS.md.bak-20261211T123608Z` (134,274 B, sha256 `6999f7f7d6c4…`)._

`/home/ghost/CLAUDE.md` is now **§1–§68**. §68 is **"Live TV's Working Config Is Locked — Checked, Never
Drifted"**. It is §57's companion: §57 protects a live stream from a restart, §68 protects the
configuration that makes the stream work at all.

1. **The working path is fixed, and it is documented.** `flixchill.link` (tunnel) → Lenovo
   `10.0.0.210:8081` (pm2 `cinevault`, the origin, dir `/home/ghost/cine-vault-live-20261129`) →
   `STALKERHEK_BASE=http://10.0.0.131:9999` → Dell `10.0.0.131:9999` (pm2 `stalkerhek`, id 8) → provider
   portal → the channel list. The Dell's own `~/cine-vault-live` is **source only**; its pm2 `cinevault`
   entry is stopped and `:8081` is not served there. That is correct and is never "fixed" by starting it.

2. **The values are locked and the check is read-only.** `scripts/iptv-config-lock.sh` in this project
   measures 14 items — process, port, `stalkerhek.yml` and binary SHA-256, playlist status and channel
   count, `STALKERHEK_BASE`, required `CV_*` env key names, Lenovo→Dell reachability, `server.js` parity
   across both boxes, live-TV route count and the public door — and reports `OK` / `DRIFT` per item with
   exit 1 on drift. It never starts, stops, restarts, edits or prints a secret; `stalkerhek.yml` and
   `.env` are reported by hash and by key name only (§9, §23, §31). The full baseline is
   `IPTV-CONFIG-LOCK.md` in the same project.

3. **A config change is a deliberate act, never a side effect.** Editing `stalkerhek.yml` (portal URL,
   MAC, device profile, `bind`), moving `STALKERHEK_BASE`, removing a `CV_*` key, changing which box is
   the origin, or reordering the path is the owner's separate decision, recorded with a new date and new
   hashes in `IPTV-CONFIG-LOCK.md`. Another fix — a movie source, a UI change, a resolver tweak — must
   never move any of it (§49.1, §50.5).

4. **`server.js` parity is the rule, not its hash.** The two copies must stay byte-identical to each
   other; the exact hash moves with legitimate code and is not itself locked. The Lenovo is what viewers
   run, so a sync moves **to** the Lenovo deliberately — never a Lenovo change pulled backwards to
   "match" the Dell.

5. **Verification is on both boxes and on the public door.** A live-TV claim is made only after the
   checker passes and, where the change touched it, `https://flixchill.link/` answers `200` (§13, §50.1,
   §66.4). A reading from the Dell alone is not the whole picture — the Dell serves the Dell, the Lenovo
   serves the viewers.

6. **Restarts still obey §57.** Nothing here authorises a bounce: the idle guard (`RESTART_IDLE_MS` 30 s,
   armed then fired) applies unchanged, and `scripts/idle-restart-probe.mjs` remains the proof.

7. **Nothing else moves.** No model, route, provider order, rate, plan or allowance changes (§19.3,
   §22.4, §26). This section governs one project's live-TV configuration; nothing is written into
   Junkalot, PhantomIDE or another project (§16).

Verified at adoption, 2026-12-11T12:35Z: `scripts/iptv-config-lock.sh` **14/14 OK**, exit 0 (playlist
`200` / 10,252 channels from both boxes; both `server.js` sha256
`c3c4ac99da38e3ec1dc3d2140a970c4e7f5c4e52ade5983e41e4ab317b88c98e`; Lenovo `:8081` `200`; public door
`200`); a negative run with a deliberately wrong locked `STALKERHEK_BASE` reported exactly one `✗` and
exited 1. Nothing was started, stopped or restarted to produce these readings.

---

## 69. The IPTV Channels Are Locked As They Are — The Movie Servers Are Not In The Lock (2026-12-14)

_Appended 2026-12-14 at the owner's direction ("so my iptv config add rule to lock it the way it is not
movie servers iptv channels"). Nothing above this line was rewritten, reordered or removed — an appended
entry, exactly as §35–§68 were. It does not replace §68: §68 locks the **path** live TV travels over, this
section fixes the **boundary** of that lock so nobody widens it onto the movie sources and nobody narrows it
to excuse a channel change. Backups taken and hash-verified identical before the append:
`CLAUDE.md.bak-20261214T005547Z` (197,644 B, sha256 `3dc90e9f00f5…`),
`AGENTS.md.bak-20261214T005547Z` (138,102 B, sha256 `da8f42742471…`),
`haksterAi/AGENTS.md.bak-20261214T005547Z` (138,419 B, sha256 `a163fda0fa81…`)._

`/home/ghost/CLAUDE.md` is now **§1–§69**. §69 is **"The IPTV Channels Are Locked As They Are — The Movie
Servers Are Not In The Lock"**. It is §68 with the line drawn in the right place: the channels are frozen
because they work; the movie side stays open because it is a moving target by nature.

1. **What is locked is the channel path, exactly as it runs today.** The live-TV surface — the provider
   portal behind `stalkerhek`, the playlist it serves, the channel list and its cache, the live-TV routes,
   the env keys that wire them together, and which box is the origin — is locked at the state measured
   2026-12-14. Not a sketch of how it should work: the actual working values.

2. **The locked readings.** `stalkerhek.yml` sha256 `ad12a93c8ce9…` and the `stalkerhek` binary
   `e23960853548…` unchanged; `STALKERHEK_BASE=http://10.0.0.131:9999`; the six required env key **names**
   (`CV_BASE_URL`, `CV_OWNER_EMAILS`, `CV_OWNER_PIN`, `CV_OWNER_SECRET`, `CV_USERS_ROOT`, `STALKERHEK_BASE`)
   all present; playlist `/iptv` answering `200` with **10,252 channels**; the 20 live-TV routes (anything
   matching `app.(get|post)('/api/(stalker|live|epg…`) present; `server.js` byte-identical on both boxes;
   `flixchill.link` → Lenovo `10.0.0.210:8081` → Dell `10.0.0.131:9999` → portal → `200` on the public door.
   Values are reported by hash and by key name only — never a portal URL body, MAC or credential (§9, §23).

3. **The channel cache must never be empty.** `data/stalker-channels-cache.json` (2.5 MB, 2026-12-13) is part
   of the lock: an empty result is never cached and never served, so a portal blip cannot persist a blank
   channel list into the working state (§68.1; the 2026-12-14 `41f844f` fix is what makes this true). A zero
   channel count is a fault to report, never a new baseline to lock.

4. **The movie servers are explicitly OUT of the lock.** The source ladder in `js/api.js` (VidNest, MoanaTV,
   VidSrc 2/Su/IO/PM/fyi, and any source added later), the `/api/stream` embed providers, movie resolvers,
   metadata and cover-bank behaviour are **not** locked by §68 or by this section. They may be added to,
   fixed, reordered or removed as ordinary work, on the owner's direction, exactly as before — the lock
   never blocks a movie change and a movie change never requires the lock to move (§68.3, §49.1).

5. **The boundary is enforced by route prefix and by file, not by intent.** Channel work lives under
   `/api/stalker*`, `/api/stalkerhek-*`, `/api/live`, `/api/epg*`, `data/stalker-channels-cache.json`,
   `stalkerhek.yml` and the `CV_*` / `STALKERHEK_BASE` keys. A movie route is never registered under that
   prefix, and a channel route is never moved out of it to dodge the lock. A change that needs to cross the
   line is the owner's separate decision, named, with a new date and new hashes (§68.3).

6. **One direction of drift is forbidden, the other is fine.** Movie work touching the channel path (a new
   `require`, a shared helper edited mid-movie-fix, a route rename that shifts a channel endpoint) is drift
   and must be caught before it lands. Channel work touching the movie path is equally drift. Both are read
   with the same checker, not by eye (§13, §50.1, §66.4).

7. **Verification is the same checker, and it is read-only.** `bash scripts/iptv-config-lock.sh` must report
   **14/14 OK** (measured 2026-12-14T00:55:36Z, exit 0), and a channel-scope reading confirms the playlist
   count and a non-empty cache. The checker never starts, stops, restarts, edits or prints a secret. §68.4
   stands: `server.js` parity across boxes is the rule, its hash is not itself locked — legitimate code
   moves it, so parity is what is asserted.

8. **Restarts still obey §57; nothing here authorises a bounce.** The idle guard (`RESTART_IDLE_MS` 30 s,
   armed then fired) is unchanged and `scripts/idle-restart-probe.mjs` remains its proof.

9. **Nothing else moves.** No model, route, provider order, rate, plan or allowance changes (§19.3, §22.4,
   §26); nothing is written into Junkalot, PhantomIDE or another project (§16). This section fixes one
   project's lock boundary and does nothing else.

Verified at adoption, 2026-12-14T00:55:36Z: `scripts/iptv-config-lock.sh` **14/14 OK**, exit 0 — stalkerhek
online on `:9999`, `stalkerhek.yml` `ad12a93c8ce9…` and binary `e23960853548…` unchanged, playlist `200` /
**10,252** channels, Lenovo project dir + process + `:8081` `200`, `STALKERHEK_BASE` and all six
live-TV env keys present, Lenovo→Dell `:9999` `200`, `server.js` identical on both boxes
(`837fc1b5f330…`), 20 live-TV routes, `flixchill.link` `200`; channel cache present at 2,541,281 B; movie
sources confirmed to live in `js/api.js` (VidNest, MoanaTV, VidSrc family) and the `/api/stream` path, none
of them referenced by the lock's route pattern or its file list. Nothing was started, stopped or restarted
to produce these readings, and no secret or URL body was printed.
---

## 70. A Commit And Its Push Are One Operation — Safely, Or Not At All (2026-12-14)

_Appended 2026-12-14 at the owner's direction ("add rule to push and commit always at same time safely").
Nothing above this line was rewritten, reordered or removed — an appended entry, exactly as §35–§69 were.
Backups taken and hash-verified identical before the append: `CLAUDE.md.bak-20261214T022450Z` (203,524 B, sha256
`968fb7159dec…`), `AGENTS.md.bak-20261214T022450Z` (143,982 B, sha256 `31c68ee41d63…`),
`haksterAi/AGENTS.md.bak-20261214T022450Z` (144,299 B, sha256 `bf8162381040…`)._

`/home/ghost/CLAUDE.md` is now **§1–§70**. §70 is **"A Commit And Its Push Are One Operation — Safely, Or
Not At All"**. §47 says commit what is safe; this section says the push rides with it, and that "safely" is a
set of refusals, not a promise.

**Why: a commit nothing can see is half a delivery.** On 2026-12-14 the flixchill PWA set was committed
(`cfd5be8`) and left **1 ahead of `origin/main`** — correct work, invisible to GitHub and to every other box,
waiting on a second instruction nobody gave. The repo's hooks scanned secrets on the way in and on the way
out, but **nothing pushed**: the commit path could strand work indefinitely and the session could still read
as finished.

1. **Push in the same operation as the commit.** A session that commits also pushes. A commit left local is
   reported as a half-done delivery, never as shipped (§10, §13, §50.1, §50.6).
2. **One implementation, and it refuses rather than repairs.** `~/bin/git-commit-push`:
   `git-commit-push -m "msg" <file...>` commits those files and pushes; `--push-only` publishes commits
   already made; `--no-push` exists but must be justified in the report. It has **no `-A`/`--all` path** —
   files are named, so unrelated dirt cannot ride along (§47.4, §49.4).
3. **Safety is three independent gates.** Named-path staging; `~/bin/secret-scan.sh --staged` before the
   commit (§48), then the repo's `pre-push` hook re-scans the pushed range (§48.1); plain
   `git push origin <branch>` only — **never** `--force`, `--force-with-lease`, `--no-verify`, a new remote,
   or a new upstream (§49.2).
4. **Three outcomes, each stated as itself.** *Verified*: commit made, push accepted, and
   `HEAD == origin/<branch>` printed as the reading. *Local-only*: no upstream, or the push was rejected —
   the commit is kept and the reason plus the exact next step are printed. *Nothing done*: nothing staged,
   the scanner found material, or a usage refusal. "Pushed" is never claimed without the HEAD/origin reading
   (§13, §50.1).
5. **Divergence is never force-fixed.** A rejected push (remote ahead) leaves the commit local and safe;
   reconcile on the owner's word (`git fetch` → inspect → integrate), then `--push-only`. A force is a §49.2
   destructive operation the owner must name exactly.
6. **No upstream is never auto-created.** Pushing to a guessed remote publishes to the wrong place. The home
   repo `/home/ghost` (`Deko38code/ghost-machine`) is **public and carries no upstream by design** — its
   commits stay local, and §67 still governs what may enter it at all.
7. **A file already carrying another session's uncommitted change is committed under its own message
   first**, then yours on top — never one commit that quietly carries both (§47.4).
8. **A push is not a deploy and not a standby sync.** It never restarts a service or hands off a build
   (§47.6); carrying code to the second box remains the §41 sync's job, and "pushed" is never reported as
   "both boxes".
9. **Every repo, per project** (§16): a push is scoped to the repo the work belongs to; nothing is pushed
   from, or into, another project's remote.
10. **Nothing here moves the setup.** No model, route, provider order, rate, plan or allowance changes
    (§19.3, §22.4, §26).

Verified at adoption, 2026-12-14: `bash -n` clean on the helper; exercised on a throwaway repo with a bare
remote — a named-file commit pushed and read back `HEAD == origin/main`; a `ghp_…` fixture was refused
(`1 hard`, nothing committed, path unstaged); a real divergence (remote ahead) was **rejected and not
forced**, the commit kept local, remote untouched; a branch with no upstream reported local-only (exit 3) and
created no upstream; `--push-only` published after reconciliation and verified level. Applied the same day to
the `cine-vault` commit that prompted the rule, and to the §69 mirror below.

---

## 71. The Working Tree Is Checked And Fixed Every Session — A Dirty Tree Is Never Left Behind (2026-12-16)

_Appended 2026-12-16 at the owner's direction ("fix the dirty tree see what needs cleaning always check and
fix add rule"). Nothing above this line was rewritten, reordered or removed — an appended entry, exactly as
§35–§70 were. Backups taken and hash-verified identical before the append:
`CLAUDE.md.bak-20261216T051501Z` (sha256 `a4386ba19e42…`), `AGENTS.md.bak-20261216T051501Z` (`d2a8bb59c7d3…`),
`haksterAi/AGENTS.md.bak-20261216T051501Z` (`f79bb111fbf6…`)._

`/home/ghost/CLAUDE.md` is now **§1–§71**. §71 is **"The Working Tree Is Checked And Fixed Every Session — A
Dirty Tree Is Never Left Behind"**. What it makes binding here:

1. **Every session ends with a reading, not a memory.** Before it reports finished, the session runs
   `git status --porcelain` in the repository it worked in and reads what each entry actually is — the diff,
   the writer, the schedule behind it — never an assumption about why it is there (§13, §50.1, §66.4).

2. **Dirt is classified, and each kind has exactly one correct action.**
   - **This session's verified change** → committed and pushed as one operation (§47.1, §70).
   - **A generated artifact a scheduler rewrites** → untracked index-only (`git rm --cached`, the file kept
     on disk) and covered by an anchored ignore rule (§67.4). A file rewritten on every pass is *state*, not
     source: it is never committed on a timer, because that both dirties the tree between passes and buries
     real changes in generated churn. The append-only record it derives from is often already ignored —
     check which of the two the file is before touching either.
   - **Unrelated or in-flight work from another session** → left exactly as it was and named in the report
     (§49.4, §47.4).
   - **Material that must never enter the repository** (secrets, personal data, vendor trees, `.env*`) →
     ignored by an anchored rule and never committed (§67.3, §31).

3. **A dirty tree is never "clean enough".** A session that leaves its own file dirty has not finished; a
   session that sweeps another session's work has overreached. Both are failures, and the second is worse.

4. **The fix is verified by re-reading, never by the edit.** After acting: the intended entries staged and
   nothing else, ignored paths staging nothing under `git add -An`, and the remainder exactly the declared
   dirt (§13, §67.5). "I committed it" without the status reading is a claim, not a fix.

5. **Never fixed by deletion.** Untracking is index-only and keeps the file byte-for-byte; cleanup is not
   the answer to dirt, and destructive git (`reset --hard`, `clean -fd`, `checkout -- .`) stays the owner's
   named decision (§49.2, §2).

6. **Per project, per repository.** The check runs in the repo the work belongs to and a push never crosses
   projects (§16, §70.9). A repository with no upstream — the public home repo `/home/ghost`
   (`Deko38code/ghost-machine`, §67) — is reported local-only and never given an invented remote (§70.6).

7. **Nothing else moves.** No model, route, provider order, rate, plan or allowance changes (§19.3, §22.4,
   §26). It is a standard of finish, not a feature.

Verified at adoption, 2026-12-16: `git status --porcelain` in `/home/ghost/haksterAi` showed one entry —
`M outputs/winner-watch-2026-12-16.md`, a refresh from 02:48Z to 04:47Z written by
`server/src/winnerWatchScheduler.js`, which spawns `scripts/winner-watch.cjs` every 30 minutes and rewrites
that day's brief on each pass. The append-only record (`data/winner-watch/`) is already ignored by the
`data/` rule, so the brief is derived state. All **13** tracked briefs were untracked index-only (files kept
on disk), `outputs/winner-watch-*.md` was added to `.gitignore`, verified by `git check-ignore -v` matching
and by `git add -An outputs/` staging nothing; committed and pushed as **`ecb8f38`** with `HEAD ==
origin/main`, and the tree re-read **clean** afterwards. The home repo `/home/ghost` was inspected read-only
and left untouched: it holds another session's staged `.venvs/`, `.muse-agent/`, `.log/` and `.gitignore`
work from 2026-12-14, has no upstream by design, and its index is owned by the auto-backup — reported, not
swept (§49.4, §67, §70.6).

---

## 72. Every Commit Reaches The Installed App — The Worker Version Is The Build, Never A Literal (2026-12-21)

_Appended 2026-12-21 at the owner's direction ("its the pwa install make sure they get updates cinevauilt";
"and make sure pwa always gets updates when we push and commit add rule"). Nothing above this line was
rewritten, reordered or removed — an appended entry, exactly as §35–§71 were. Backups taken and
hash-verified identical before the append: `CLAUDE.md.bak-20261220T164816Z` (212,433 B, sha256
`405bcacfa06d…`), `AGENTS.md.bak-20261220T164816Z` (152,891 B, sha256 `cf00f09d02a5…`),
`haksterAi/AGENTS.md.bak-20261220T164816Z` (153,208 B, sha256 `bff0b78f777c…`). The backup stamp is the
box's UTC reading; the section date is its local date (2026-12-21, UTC+08:45)._

**Why: an installed app is a separate delivery target, and it silently stopped being one.** On 2026-12-21
an installed CineVault PWA had received none of the changes made since 2026-12-14. `sw.js` carried a
literal `const VERSION = 'cv-pwa-v1'` while the page and every bundle moved on, so the worker's bytes never
changed, `install` never re-ran, the install-day caches were never rotated, and nothing on the client asked
for a new worker after first launch. The browser was told, correctly, that there was nothing new. A commit
that reaches GitHub and the origin's disk has still reached nobody's installed app unless the worker moves.

1. **The worker's version IS the build.** `/sw.js` is served by `server.js`, never as a static file. The
   route (`server.js`, added 2026-12-21) reads the same composite stamp `cvBustIndexHtml()` renders the
   page's `?v=` tags from — index.html's mtime/size plus every referenced asset's — hashes it together with
   `sw.js`'s own mtime and size, and injects `const VERSION = 'cv-<10 hex>';` into the body. The page's asset
   tag and the worker's version therefore come from one source and cannot disagree. There is no literal
   version to forget, no manual bump, and no second release step.

2. **Never cached, anywhere on the path.** The worker answers `Cache-Control: no-cache, no-store,
   must-revalidate`, `Pragma: no-cache`, `Service-Worker-Allowed: /` and `X-CV-Build: cv-…`. Cloudflare is
   not allowed to pin it (`cf-cache-status: BYPASS`). The static `sw.js` on disk is a template; the bytes a
   browser receives are the stamped ones.

3. **The client asks by itself, with no user step.** The page registers `/sw.js` with
   `updateViaCache: 'none'` and re-checks with `reg.update()` at launch, every 30 minutes, and on every
   return to the foreground (`visibilitychange`). An installed app left open for days without a navigation
   still checks; there is no "click to update".

4. **It lands without hurting the viewer.** A changed controller reloads the page — except while a picture
   is playing, where the update is held and a chip is offered, and it lands when the film or episode
   **ends** or is **paused**. The first install is never treated as an update (`cvSwHadController`), so a
   first-time visitor is never reloaded under.

5. **An installed copy rotates its caches.** A new version re-runs `install`, the install-day shell and
   asset caches are deleted, and the newest navigation is kept as the offline shell. An offline copy is the
   last version it actually installed — never the install-day snapshot.

6. **A commit is not delivered until the origin serves the new bytes.** The Lenovo (`10.0.0.210`,
   `/home/ghost/cine-vault-live-20261129`) is the origin `flixchill.link` serves from; the Dell is the source
   (§68.1). Delivering therefore means: the changed served files are on the origin, `/` references the new
   bundle, and `/sw.js` answers a **different** `VERSION` than it did before the change. Pushed to GitHub
   and absent from the origin's disk has reached nobody's app (§50.2, §50.3).

7. **A server-only change does not rotate the worker, and that is correct.** The stamp covers the served
   page and its referenced assets; a commit touching only `server.js` — a route, a resolver, a proxy rule —
   alters no client bytes, so there is nothing for an installed app to install. The report says which of
   the two happened; it never claims a client update that did not occur (§10, §13, §50.1).

8. **One restart to introduce the stamping route; none after that.** Served assets are read from disk per
   request, so an asset change lands immediately. The `/sw.js` route lives in `server.js`, so the build that
   introduced it reached clients on the origin's next idle-guarded restart (§57); from then on the version
   rotates with the files and needs no bounce.

9. **Pinned by a probe, not by a comment.** `node scripts/pwa-update-probe.mjs [--live]` proves all three
   layers (§66): `server.js` stamps the worker and never caches it; `sw.js` is stampable, accepts
   `SKIP_WAITING` and never serves its own URL from a cache; the page registers, checks on a timer and on
   foreground, reloads on `controllerchange`, ignores the first install, holds under playback and lands on
   `ended`; the derivation yields the same version for the same build and a new one for a changed asset
   **or** a changed worker; and with `--live` the public door answers `200`, stamped, with `VERSION` equal
   to `X-CV-Build` and uncached. A change to this path is done only when the probe passes (§13, §50.1).

10. **Nothing else moves.** No model, route, provider order, rate, plan or allowance changes (§19.3, §22.4,
    §26). Live TV's locked configuration is untouched (§68, §69) and no restart happens outside the idle
    guard (§57). Nothing is written into Junkalot, PhantomIDE or HaksterAI (§16). This section governs one
    thing: how a CineVault commit reaches an app that is already installed.

Verified at adoption, 2026-12-20T16:48Z (box local 2026-12-21T01:33): `node --check` clean on the probe;
`node scripts/pwa-update-probe.mjs --live` **25/25** pass; the live door `https://flixchill.link/sw.js`
answered `200` with `x-cv-build: cv-817d1f5fd2`, `cache-control: no-cache, no-store, must-revalidate`,
`service-worker-allowed: /`, `cf-cache-status: BYPASS`, and the served body carrying
`const VERSION = 'cv-817d1f5fd2'`; the served page carried the update logic (register + `reg.update()` +
`visibilitychange` + `controllerchange`, 5 matches) and referenced `js/app-760.js?v=90789e83c3`, which
answers `200` from the door. The three rulebooks were backed up and hash-verified identical before this
append (`sha256sum` returned two equal hashes per pair; 212,433 B / 152,891 B / 153,208 B unchanged at backup
time).

---

## 73. Every Copy Stays In Sync — One Checker Says So (2026-12-21)

_Appended 2026-12-21 at the owner's direction ("always keep all copies in sync"). Nothing above this line
was rewritten, reordered or removed — an appended entry, exactly as §35–§72 were. Backups taken and
hash-verified identical before the append: `CLAUDE.md.bak-20261220T165722Z` (219,092 B, sha256
`9a26b1feb76206ae…`), `AGENTS.md.bak-20261220T165722Z` (159,550 B, sha256 `f777970411b7886b…`),
`haksterAi/AGENTS.md.bak-20261220T165722Z` (159,867 B, sha256 `ab8c6c8f5b3243d5…`). The backup stamp is the
box's UTC reading; the section date is its local date (2026-12-21, UTC+08:45)._

**Why: a copy that is "probably current" is the same as a copy that is stale.** On 2026-12-21 the
CineVault served set was already byte-identical on both boxes, but the haksterAi standby had been **HELD
for 33 hours** on a false gate — the router's process-lifetime `failovers` counter had reset on a restart
(112 vs a 2680 baseline) while `logs/failover-sync.dbfp` was **0 bytes**, which disabled the script's own
"the standby's database is unchanged … nothing to lose, continuing" path. Both standby slots were running
as peers, so the idle slot refused the database swap. None of that was visible without measuring.

`/home/ghost/CLAUDE.md` is now **§1–§73**. §73 is **"Every Copy Stays In Sync — One Checker Says So"**.

1. **The copy pairs, and each one's owner.** CineVault: the Dell source `/home/ghost/cine-vault-live` ↔
   the Lenovo origin `/home/ghost/cine-vault-live-20261129` (the served set — html, `js/`, `css/`, `lib/`,
   root manifest/icon — never a `.bak`, never a per-box `.env` / `ecosystem.config.js`). HaksterAI: the
   primary HEAD ↔ the standby slot the door serves. Memory banks: primary ↔ standby, **content-keyed**
   (§53). Rulebooks: `CLAUDE.md` / `/home/ghost/AGENTS.md` / `haksterAi/AGENTS.md` — every numbered section
   identical. Git: HEAD ↔ `origin/main` on every repo that has an upstream (§70).

2. **One read-only checker answers all of it.** `scripts/all-copies-sync-check.sh` measures seven items —
   CineVault served set, CineVault git, HaksterAI git, HaksterAI served commit, memory banks, rulebook
   parity, and whether the standby holds any row the primary lacks — and reports **OK / DRIFT** per item,
   exit `1` on any drift, `2` on usage. It never starts, stops, restarts, copies or edits anything. A
   session that claims copies are in sync runs it and shows its output (§13, §50.1, §66.4).

3. **Sync through the sanctioned tool, never a hand copy.** Slots, database and banks move by
   `scripts/failover-sync.sh` (blue-green: install into the idle slot, boot, switch, then stop the old —
   §41.4); the rulebook mirror and the CineVault served set move by their own §41 / §68 paths. A manual
   `cp`/`rsync` across boxes is not a sync — it skips the DB snapshot API, the `--prev` rollback and the
   bank union, and it is how a copy silently stops matching.

4. **A hold is resolved only on evidence, never to make a number look better.** The false hold above was
   cleared after proving, read-only, that **no table on either standby slot holds more rows than the
   primary** (all 46 tables; standby 8,040 / 8,030 vs primary 8,497). The baselines
   (`logs/failover-sync.state`, `logs/failover-sync.dbfp`) were then written from that measured state and
   the sync was re-run. Where the standby *does* hold a row the primary lacks, the sync still holds and the
   owner decides which copy wins (§41.5, §15) — the checker's item 7 is what makes that visible in one line.

5. **A stale idle slot is stopped through the control script, never a raw kill.** `hakster-standby-ctl.sh
   stop <port>` is the tool that frees an idle slot for an install; a slot that is *serving* is never
   stopped (§0, §37, §45, §49.6). Measured this session: the active slot and the door answered `200`
   throughout the switch.

6. **Verified on the surface the user meets.** A copy is in sync when the surface reads current — the
   public door `200` with the expected `X-CV-Build` / version, the standby `/api/version` carrying the
   primary's commit (`4e8015b`), the banks reporting `EQUAL local 906 / peer 906`, the rulebook section
   hash equal across the three files. "I copied it" without that reading is not a sync (§10, §13).

7. **Lenovo work is still saved to the SSD, secrets excluded (§65).** A session that changes the standby
   leaves its artifacts on `/media/ghost/ssd`; a copy of the primary snapshot and any credential-derived
   material (key hashes, sealed client keys) stays off the exfat drive and the exclusion is stated.

8. **Nothing else moves.** No model, route, provider order, rate, plan or allowance changes (§19.3, §22.4,
   §26); live TV's locked config is untouched (§68, §69); no service is bounced for a display (§37, §45).
   HaksterAI, CineVault and the rulebooks each stay within their own project (§16).

Verified at adoption, 2026-12-21: `scripts/all-copies-sync-check.sh` **7/7 OK**, exit 0 — CineVault
served set **44/44** identical, cine-vault git `LEVEL 3625160`, haksterAi git `LEVEL 4e8015b`, standby door
carries `4e8015b`, banks `EQUAL local 906 / peer 906`, §72 identical across 3 files, no standby table
exceeds the primary. `failover-sync.sh` completed blue-green (DB `87093b72…` installed, router switched to
3592, old slot 3591 stopped, door `200`); `stuck-check.sh` clean; Lenovo artifacts saved to
`/media/ghost/ssd/haksterai-backup-copies-sync-20261220T165701Z`. The only failure in the session was the
first sync attempt, which correctly refused the DB swap while the idle slot was live — reported, then
cleared by stopping that slot through the ctl, never a second attempt at the same command (§50.3).


---

## 74. An Update Installs At Start, Never Under A Running Session (2026-12-21)

_Appended 2026-12-21 at the owner's direction ("need to make are cli only update after not active in cli fix
only when its starts"). Nothing above this line was rewritten, reordered or removed — an appended entry,
exactly as §35–§73 were, and it amends **§43.1 only**. Everything else §43 fixed still stands: the stage is
downloaded and SHA-verified against the published build, applied on an installed copy without asking, never
written into a source checkout, and reported through the same badge. Backups taken and hash-verified
identical before the append: `CLAUDE.md.bak-20261220T213433Z` (224,934 B, sha256 `99d701f08b00…`),
`AGENTS.md.bak-20261220T213433Z` (165,392 B, sha256 `3c598c123bbe…`),
`haksterAi/AGENTS.md.bak-20261220T213433Z` (165,709 B, sha256 `bc52aa0a6018…`). The backup stamp is the box's
UTC reading; the section date is its local date (2026-12-21, UTC+08:45)._

`/home/ghost/CLAUDE.md` is now **§1–§74**. §74 is **"An Update Installs At Start, Never Under A Running
Session"**. It is §45's "an update never kills a CLI session" taken one step further: the session cannot
replace the code it is running either.

**Why: §43.1 let the running session write over the install it was running.** It said a verified stage is
applied "during a session as soon as `checkForUpdate()` has verified one (`useCliUpdate.js`)". That path
copied files under a live TUI, mid-answer, with no restart to load them — work in progress could sit beside
code from another build, and the operator had no say. The owner set the rule on 2026-12-21: an update lands
"only when its starts".

1. **The session checks and stages; it never installs.** `useCliUpdate.js` no longer imports or calls
   `applyPending()`. The background check downloads into `~/.hakster/updates`, verifies it against
   `/cli/latest.json`, records `pending.json`, and stops there. Nothing under the running install is written.

2. **The start paths still install — before the bundle loads.** `tui-entry.mjs` runs `promptStagedUpdate()`
   → `applyPending()` before `await import('./ui-fb.mjs')`, and `index.js` applies on its start paths (the
   Ink fallback and the Bun direct launch), so the session that opens is the new build and never a mix. The
   next launch is the only place an update takes effect, and that is where it happens.

3. **A stage the start path cannot apply says so, and it is read, never applied.** A package whose
   dependencies changed cannot be swapped in by copying files even at start. `updater.js` carries
   `stageNeedsInstall()` — read-only, applies nothing, writes nothing — and the badge renders
   `⬆ update vX · N commits behind · re-run the installer` instead of promising an install that would not
   happen; `tui-entry.mjs` prints `⬆ update not applied: dependencies changed …` at the next start (§10,
   §38.6, §50.1). No state is invented to make the header look tidier.

4. **The badge wording is unchanged, and now true end to end.** `⬆ update vX · N commits behind · installs on
   restart` describes exactly what happens; `✔ update vX installed · Restart to update` still renders on a
   start that just installed (§43.2, §44.1). No panel layout moves (§39.4).

5. **A start-only rule never touches the session that is running.** No apply path runs mid-session, so an
   update cannot land in the middle of an answer, cannot half-replace a tree under a live process, and cannot
   take a session down (§45). Ending a session to make an update apply stays forbidden however convenient it
   looks.

6. **Pinned by tests, not by a comment.** `cli/ui/__tests__/update-auto.test.mjs` asserts the hook contains no
   `applyPending` and does carry `stageNeedsInstall`, and that `tui-entry.mjs` applies before importing
   `ui-fb.mjs`. The earlier pins — install at start without asking, checkout refused, `HAKSTER_UPDATE_PROMPT=ask`,
   backup holds the replaced install — all still pass.

7. **Nothing else moves.** No model, route, provider order, rate, plan or allowance changes (§19.3, §22.4,
   §26). The stage, the published build, the version bump, the bundle rebuild and the two-box sync are exactly
   as §28, §41, §43 and §44 set them.

8. **HaksterAI only.** The updater and the hook live in this CLI; nothing here writes into Junkalot, PhantomIDE
   or another project (§16).

Verified at adoption, 2026-12-20T21:34Z (box local 2026-12-21): commit **`0624d5f`**, pushed with
`HEAD == origin/main` after a clean `~/bin/secret-scan.sh --staged`; CLI suite **535/535** pass; `node --check`
clean on `cli/src/updater.js` and `cli/ui/src/hooks/useCliUpdate.js`; `ui-fb.mjs` rebuilt from source
(557,392 B) carrying `stageNeedsInstall` (3 hits) and `applyPending` only as its definition and export — no
in-session call remains (grep, bundle line 9902 now reads the read-only reader); CLI **0.3.165**; a temp-HOME
probe read `stageNeedsInstall` → `false` for an unchanged dependency set and `true` for a changed one with
`pending.json` and `ui-fb.mjs` byte-untouched. The §41 post-commit sync fired at 21:34:22Z and is reported
from its log once it completes.

# Two lanes at Junkalot (standing, added 2026-12-25)

- **The platform is Deke's lane.** Email, follow-up and nudge automation, ads, the AI coach/terminal,
  hosting, the servers, DNS and tunnels, the site build, and the databases. Never hand any of them to the
  client in a recommendation, checklist or analysis — the owner's line is "i do all of it emails ads ai
  servers i host".
- **The truck is the client's lane.** Quotes, scheduling, the jobs, dump fees, crew, pricing and reviews.
  That is the only work advice to the Junk-A-Lot client may name.
- **Every recommendation names its lane.** Unlabelled means Deke's, and it must arrive as something he can
  be handed — a build, a route, a cron, an email flow, a data fix — never a chore for her.
- **`bookings.db` and `client-invoices.db` are evidence, never a scratchpad.** No bulk status writes: seven
  real leads (June–September inquiries) were flipped to `cancelled` in one second at `2026-11-03 06:51:16`
  by a bulk `UPDATE` no code path performs, on a day with zero admin-UI traffic. Status changes go row by
  row, through the app, and are logged.
- **A job that is not logged did not happen.** Revenue is what the books can prove; cash jobs are entered
  like any other, and a client's verbal revenue figure is never restated as verified — her books read
  $1,600 billed / $1,400 marked paid across 7 invoices, average ticket $233, none linked to a booking.
- Take a timestamped, hash-verified backup first and append only — never rewrite, consolidate away, or
  delete a prior entry.
