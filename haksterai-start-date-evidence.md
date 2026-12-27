# haksterai.com — Business Start Date Evidence

Prepared 2026-12-27 for the EIN (Form SS-4) application.

## Answer

**haksterai.com was registered on July 5, 2026 (UTC) — the evening of July 4, 2026 in US Eastern time.**

Official registry creation timestamp: **2026-07-05T00:06:08Z**

| Timezone | Local date & time |
|---|---|
| UTC (registry record) | Sunday, July 5, 2026 — 12:06 AM |
| US Eastern (EDT, UTC-4) | Saturday, July 4, 2026 — 8:06 PM |
| US Central (CDT, UTC-5) | Saturday, July 4, 2026 — 7:06 PM |
| US Pacific (PDT, UTC-7) | Saturday, July 4, 2026 — 5:06 PM |

**Recommended entry on the SS-4 (line 13, "Date business started or acquired"): July 5, 2026** — this is the
date that appears in the public registry record any reviewer can pull, so it is the one that can
be verified. If you prefer the US-local calendar date of that same moment, July 4, 2026 is equally
defensible; just use the same date consistently across the EIN, EFTPS, and state filings.

## Supporting timeline

| Date (UTC) | Event | Source |
|---|---|---|
| 2026-07-02 | Earliest project files scaffolded (`.vscode/extensions.json`, `launch.json`) | local file timestamps |
| 2026-07-03 | Agent skills and `pentest-agents` tree added | local file timestamps |
| 2026-07-04 23:37 | First TLS certificate logged for `haksterai.com` + `www` (Let's Encrypt) | Certificate Transparency (crt.sh) |
| **2026-07-05 00:06:08** | **Domain registered** — Verisign registry record, registrar Tucows (handle 69) | Verisign RDAP |
| 2026-07-05 07:09 | Wildcard cert for `*.haksterai.com` issued (Google Trust Services — Cloudflare) | crt.sh |
| 2026-07-09 | First git commit of the codebase ("Initial commit: haksterAi full codebase") | local git history |

Note: the first certificate was logged at 23:37 UTC on July 4, about 29 minutes before the
registry's creation timestamp, which is normal when DNS is published during the registrar's
add-grace window. The registry creation date remains the authoritative record.

## How to verify it yourself (no login needed)

1. **Registry (best evidence):** open
   <https://rdap.verisign.com/com/v1/domain/haksterai.com>
   Look for `"eventAction":"registration"` → `"eventDate":"2026-07-05T00:06:08Z"`.
   This is Verisign, the authoritative registry for all `.com` domains.
2. **Registrar:** Tucows Domains Inc. (handle 69) — <http://www.tucows.com>
3. **Certificate history:** <https://crt.sh/?q=haksterai.com> — earliest entry 2026-07-04.
4. **Domain status:** `clientTransferProhibited`, `clientUpdateProhibited`;
   nameservers `AMOS.NS.CLOUDFLARE.COM`, `ISABEL.NS.CLOUDFLARE.COM`;
   current expiration 2027-07-05.

## Suggested wording for the application

> hakster AI — business and website established July 5, 2026 (domain haksterai.com registered
> that date; first public certificate issued July 4, 2026).

---

## Correction — SS-4 line numbers (verified against Form SS-4, Rev. December 2026)

An earlier version of this note called the start date "line 8". That was wrong. Line 8 is the
LLC question (8a/8b/8c). Verified directly against the current PDF at
https://www.irs.gov/pub/irs-pdf/fss4.pdf (117 KB, Rev. December 2026):

| Line | Prompt | Entry |
|---|---|---|
| 10 | Reason for applying | Started new business (specify type: software / AI services) |
| 12 | Closing month of accounting year | December |
| **13** | **Date business started or acquired** | **07/05/2026** |
| **14** | **Highest number of employees expected in the next 12 months** (Agricultural / Household / Other) | **-0-** |
| 15 | First date wages or annuities were paid | leave blank — no wages paid |
| 16 | Principal activity | Other (specify): computer / software services |
| 17 | Principal line of merchandise sold, services provided | AI software and web services |
| 18 | Ever applied for and received an EIN? | No (or Yes + previous EIN if applicable) |

Line 14 takes a **number, not a yes/no**, on this revision. With no employees, enter `-0-` in
"Other" and skip line 15; also skip the line 14 Form 944 checkbox (its instructions say to skip
line 14 entirely when no employees are expected).

Owner's draws from a sole proprietorship or single-member LLC are **not** wages — there is no
W-2 to yourself, and no employment-tax account is opened by answering -0-.

---

## Entity confirmed: SOLE PROPRIETORSHIP (owner, 2026-12-27)

The EIN was issued to a sole proprietorship, not an LLC or corporation. Filings that follow from that:

### Federal
| Item | Form | When |
|---|---|---|
| Business profit/loss | Schedule C (Form 1040) | with annual 1040, due Apr 15 |
| Self-employment tax | Schedule SE — only if net profit >= $400 | with annual 1040 |
| Quarterly estimates | 1040-ES — required only if expected tax owed >= $1,000 and safe harbor unmet | Apr 15 / Jun 15 / Sep 15 / Jan 15 |
| Contractor payments >= $600 | 1099-NEC | Jan 31 |
| Excise tax | Form 720 | **not applicable** — no listed excise activity |

First return covers the short year **Jul 5 – Dec 31, 2026**, due **Apr 15, 2027**.
Safe harbor: paid at least 90% of 2026 tax, or 100% of the 2025 return's total tax (110% if 2025 AGI > $150k).

### California — the $800 question
**No $800 annual minimum franchise tax.** That is an LLC/corporation charge; a sole proprietor does not pay it
and does not file Form 568. This is the main financial reason sole prop beats LLC at low revenue.

Still applies to a CA sole prop:
- **Fictitious Business Name (FBN)** statement with the county clerk-recorder, if operating under any name that
  is not the owner's legal first+last name — "haksterAI" / "hakster AI" qualifies. Fee is roughly $50–$100, filed in
  the county of the principal place of business, and some counties require newspaper publication for ~4 weeks.
  Renew every 5 years.
- **City business license** if operating from within a city limits.
- **CA Form 540 + Schedule CA (540)** each year there is net self-employment income; CA has no separate SE tax.
- **No seller's permit needed** — services and SaaS are not tangible goods; CA does not generally tax SaaS.

### Other sole-prop items worth using
- **QBI deduction** — up to 20% of qualified business income, on top of the standard deduction.
- **Self-employed health insurance deduction** — premiums for owner and family, deducted above the line.
- **SEP-IRA / Solo 401(k)** — deductible retirement contributions from net SE earnings.
- **Home office** — simplified ($5/sq ft, max 300 sq ft) or actual-expense method.
- **Use the EIN, not the SSN**, on W-9s and vendor forms; the EIN exists for exactly that.

### Known trade-off
A sole prop has **no liability shield** — business debts and judgments reach personal assets. With client sites,
payment processing (RMT_PAY_SECRET) and customer data, weigh that against the $800/yr CA LLC tax once revenue
is meaningful. A business liability umbrella policy is the cheaper interim cover.

Note: this section records the owner's stated entity type and general federal/CA filing rules; it is not a
filing opinion. Confirm with the preparer who files the 1040.

---

## Doing business as — name of record (owner stated 2026-12-27)

Owner stated the business is conducted **"hakster-AI"**. For a sole proprietor this is a **fictitious
business name (FBN / DBA)** — it does not create an entity, it registers the trade name the owner
already uses. Registrant stays the owner's legal first+last name; the DBA is the trade name.

### Spelling — pick ONE canonical string
Counts from the live site source (`src/`, `public/`, `package.json`):
`haksterai` 163 · `haksterAi` 55 · `haksterAI` 8 · hyphenated `hakster-AI` appears only in prose.

Decision rule: the string filed with the county must be the same string on the bank account, invoices,
client contracts, and payment-processor application. Hyphen vs no-hyphen is a different string to a
picky bank reviewer even though it reads the same.

- Recommended: **haksterAI** — matches the domain `haksterai.com`, the display brand, and reads cleanly
  on invoices. Use it everywhere; stop hyphenating.
- If the hyphen form is preferred: file **hakster-AI** and use the hyphen on every document, no exceptions.
- Case is not the part that breaks; hyphenation and spacing are.

### FBN filing sequence — SAN JOAQUIN COUNTY (verified 2026-12-27)
Principal place of business: **Manteca, CA → San Joaquin County**. FBN is filed with the county
Recorder-County Clerk, not the state. Fee and procedure verified against the county's own fee
schedule (revised 12/02/25, effective Jan 1 2026) and the Clerk's FBN pages.

- **Fee: $41.00 flat** — Fictitious Business Names Statement (B&P 17929(a),(d), county R-18-166).
  Covers the first business name and first registrant. **+$6.00** per additional registrant or
  additional business name at the same address. Deke Needem + haksterAI = **$41.00**.
- **Office:** San Joaquin County Recorder-County Clerk, 44 N. San Joaquin Street, 2nd Floor
  Suite 260, Stockton, CA 95202 · (209) 468-3939 · 8:00–4:30 weekdays, closed holidays.
  Checks/money orders to "San Joaquin County Recorder." Mail filings need a self-addressed
  stamped envelope.
- **Online filing:** the county publishes an e-filing portal (Tyler Technologies) for FBN
  statements — usable instead of the counter or mail.
- **Form:** San Joaquin County FBN form No. 277 (rev. 01/2024), or the statewide B&P 17913 form.
- **Timing:** file **within 40 days** of starting the business (county guidance). Start date on
  the form: **07/05/2026** — matches SS-4 line 13.
- **Publication — MANDATORY:** publish **once a week for 4 consecutive weeks** in a newspaper of
  general circulation in San Joaquin County, **first insertion within 45 days of filing**.
- **Proof of publication:** the newspaper's affidavit must be filed with the Clerk **within 45 days
  after the last publication**. The paper normally forwards it, but the registrant is responsible
  for confirming it was actually filed.
- **Local approved paper for Manteca:** **Manteca Bulletin**, 1215 W. Center St. Suite 203,
  Manteca, CA 95336 · (209) 249-3500 · legals@mantecabulletin.com — listed on the county's current
  adjudicated-newspaper list. Legal rate ≈ **$2.73/line** (FY26-27); an FBN statement runs roughly
  12–16 lines × 4 weeks, so expect **~$130–$200**. Call the legals desk for the flat 4-week package.
- **Validity:** 5 years, or until the facts in the statement change. Refile within 40 days of
  expiration with no changes in facts and **no republication is required**.
- **Address on the form (AB 878, effective 1/1/2024):** no residence address is required — the form
  takes a **business mailing address**. However the business address itself must be a **street
  address** (no P.O. box, postal mailbox, or mail-service/CMRA address), and it becomes public
  record and is printed in the newspaper. If the business address is the home, the home address
  is published.
- **Total first-year outlay: about $170–$240** ($41 county + ~$130–$200 publication).

If a second business location exists in another county, a separate FBN is required in that county too.

### What the FBN unlocks
- Business bank account titled **haksterAI** (banks want the FBN certificate + EIN)
- Business payment-processor accounts (Stripe / PayPal / etc.) under the trade name
- Client contracts, invoices, and checks payable to the trade name
- Client W-9 / vendor forms issued under the trade name rather than the personal name

### EIN name-match check (sole prop specific)
On an SS-4 for a sole proprietor, **line 1 is the owner's legal name** and **line 2 is the trade name**.
If the CP-575/147C shows only the trade name with no owner name, client-side TIN matching can fail when
they verify the W-9. Correctable on the IRS side without a new EIN — do **not** apply for a second EIN
for the DBA.

### Not covered by the FBN
An FBN grants no trademark rights and no liability shield. If **haksterAI** becomes the brand, a USPTO
filing (use-based or intent-to-use, ~$250–$350 per class) is the only thing that actually protects the
mark. Liability still reaches personal assets until an LLC or insurance is in place.

Note: this records the owner's stated DBA and general CA county-filing procedure; it is not legal advice.
Confirm county fees and the publication requirement with that county's clerk-recorder office.

---

## Legal name / trade name structure (owner confirmed 2026-12-27)

Owner statement: legal name **Deke Needem**, trade name **haksterAI** filed underneath it.

This is exactly the sole-proprietor two-line structure, and it is what every document should mirror:

| Document | Line / Field | Entry |
|---|---|---|
| SS-4 (already filed) | Line 1 — legal name | **Deke Needem** |
| SS-4 (already filed) | Line 2 — trade name | **haksterAI** |
| FBN Statement | Registrant | **Deke Needem**, marked *individual / sole proprietor* |
| FBN Statement | Fictitious business name | **haksterAI** |
| W-9 | Line 1 — name | **Deke Needem** |
| W-9 | Line 2 — business name | **haksterAI** |
| Bank account title | — | **Deke Needem DBA haksterAI** |
| Invoices / contracts | — | Deke Needem DBA haksterAI |
| Payment processor (Stripe etc.) | Legal + statement descriptor | Deke Needem / HAKSTERAI |

### Name-match warning
The name on SS-4 line 1 and W-9 line 1 must be **character-for-character what the SSA has on the
SSN record** — including middle name or initial and any suffix. If the SSN card reads
"Dekekenneth Needem" or "Deke K. Needem", the IRS name/TIN matching can reject a W-9 filed as
"Deke Needem". Pull the SSN card or the last SSN statement and copy that exact string. This is a
correction on the IRS side, not a second EIN.

### Consequence of the structure
- The business has **no separate legal identity**. Deke Needem personally owns every account,
  contract, and liability. The FBN is a public notice of the trade name, nothing more.
- Sign contracts as **"Deke Needem DBA haksterAI"** so the counterparty can enforce against the
  actual person. Signing only "haksterAI" invites an argument that no one was bound.
- No second EIN for the DBA. The one EIN covers legal name + trade name.
- County FBN, publication, and proof-of-publication steps above still apply, with the registrant
  line filled in as Deke Needem / individual.

---

## Junk-A-Lot — CLIENT, not own business (owner clarified 2026-12-27)

Owner statement: *"junkalot is my site I built and host but not in my name."*

Verified: **junkalot.co returns HTTP 200**, Next.js, `server: cloudflare`, `x-nextjs-cache: HIT`.
It is served from the **Parrot box** (`ghost694@10.0.0.251`, `/home/ghost694/junkalot`,
`junkalot.service` on `127.0.0.1:5006`, behind a Cloudflare tunnel) — Deke's own hardware, not
the client's. It is *not* a process on this Dell: no PM2 entry, no local route, nothing
listening for it here. Build/edit work is done on this machine
(`/home/ghost/junkalot-edit`, `junkalot-patch-20261109`, repo `Deko38code/ghost-machine`).

So "I built and host it, but it's not in my name" is exact: **he provides the infrastructure and
the labour; the business, the brand, and the revenue are the client's.** That is a hosting +
development services relationship, not a product line.

### What this means for classification
Junk-A-Lot is a **customer**, not a product line of haksterAI. It must not appear on the SS-4
line 16/17 activity description, on the FBN, or in haksterAI's own product/pricing copy.
It IS legitimate portfolio and client-work evidence.

| Question | Answer |
|---|---|
| Whose business is it? | Junk-A-Lot LLC — client's, not Deke Needem / haksterAI |
| Deke's role | Contract web developer + hosting operator |
| How Deke is paid | Invoices Junk-A-Lot LLC for build + hosting/maintenance |
| Tax form he receives | **1099-NEC** if ≥ $600 and paid by check/ACH/bank transfer (1099-K instead if paid by card or processor) |
| Tax form he gives | W-9 — Deke Needem / haksterAI |
| Where revenue lands | Schedule C gross receipts under haksterAI (contract services) |
| Deduction | Hosting/CDN/domain costs he pays, if he pays them and rebills |

### Three exposures that come with "I host it, not in my name"
1. **PII through his infrastructure.** The site takes bookings — names, phones, addresses,
   job details. As a sole prop with no liability shield, a breach or a misuse claim lands on
   Deke's personal assets. A written services agreement limiting his role to hosting and
   putting data-controller duties on the client is the cheap fix; insurance is the real one.
2. **The domain is the one asset in his name — and it is held on the client's behalf.**
   RESOLVED, verified against the signed-draft agreement
   (`/home/ghost/backups/junkalot-website-agreement-2026-11-07.md`, section 7, dated 2026-11-07):
   > "Her business, her content, her photos, her customer and booking records, and her domain
   > name. **The domain is registered and held by PhantomIDE for junkalot.co**; transfer terms
   > will be confirmed in writing with the owner on request."

   **SUPERSEDED 2026-12-27 by the owner's second statement — see "RETAINED TITLE" below.** The
   text originally here advised transferring `junkalot.co` into the client's registrar account and
   treating the domain as pure custody. That advice was reasoned from §7 *as drafted* rather than
   from the arrangement the owner intends, and it pointed the wrong way. What survives:
   - §7 **as currently worded** is custody language ("her domain name", "held by PhantomIDE for
     junkalot.co", "transfer terms … on request"). It does **not** implement a lien.
   - §7 is **silent on the code**, which is the part that is unambiguously his — default
     copyright, with no assignment granted anywhere in the draft.
   - Ghost reports **signing it in his legal name** (2026-12-27), and reports on the same day that
     the **Client accepted the $249/month payment schedule.** That closes the pre-acceptance window:
     the Agreement is a formed contract and §7 as signed is the operative text on both sides. The
     correction vehicle is Addendum A, which is now a **written modification under §10** of the
     Agreement and needs her signature — not an edit to an unexecuted draft. See
     §*Acceptance has already happened* below.
   - Renewal cost he pays is a deductible hosting/ops expense *only if* he pays it and does not
     separately rebill it.

### 2b. The money — verified from the agreement
| Item | Amount |
|---|---|
| Build price (site + portfolio maintenance) | $15,375.99 |
| Credited to date (payments confirmed) | $2,249.00 |
| **Balance owed on the build** | **$13,126.99** |
| Terms | $249.00/month from **2027-01-01**, 53 payments, final $178.99 on **2031-05-01**, no interest |
| Monthly care plan | $249.00/month, rate-capped through the agreement |
| Separately recorded, not invoiced | Truck Intro Ads Switcher $500 · Ads Agent Integration $500 · Ads Agent Hosting $375 |

**Tax consequence (cash-basis sole prop):** only the **$2,249.00 actually collected** is 2026
gross receipts. The $13,126.99 balance is **not** 2026 income and is never taxed until received —
so if the client stops paying, he never owed tax on the uncollected part. The $2,988/year from
2027 lands in each year it arrives. She owes him a **1099-NEC** every year she pays $600+.

**Signature state (owner-reported 2026-12-27, not independently verifiable here):** Ghost states
he **signed in his legal name** — *Deke Needem*. No executed artifact is present on this machine: the
only agreement file (`/home/ghost/backups/junkalot-website-agreement-2026-11-07.md`, mtime 2026-11-08
01:25) still carries blank signature lines at 107/109, and no scan, PDF, or image of a signed copy
exists anywhere under `/home/ghost`. **Retrieve or photograph the executed copy and store it at
`/home/ghost/contracts/` — an unsigned copy is not evidence of a signed one.**

**What signing in the legal name does for him:** it removes the B&P §17918 problem. A sole prop
cannot sue to enforce a contract made in a fictitious business name until the FBN statement is
filed and published. A contract executed as *Deke Needem* personally is enforceable by him in his
own name regardless of the FBN clock — which matters, because the $13,126.99 balance is exactly the
kind of thing that ends in a suit.

**What it does not do:** signing in his legal name does **not** create the retained title. Title is
created only by the words on the page, and the November 7 page has none. The signature secures the
debt; it does not secure the collateral.

### 2c. Where it actually runs (verified 2026-12-27)
| Layer | Reality |
|---|---|
| Public | `junkalot.co` → **200**, `server: cloudflare`, `x-powered-by: Next.js`, ~0.25 s |
| Origin | **Parrot box** `ghost694@10.0.0.251:5006` (next-server, `junkalot.service`) — **not** this Dell |
| Dell's role | Only the synthetic watchdog `/home/ghost/bin/junkalot-uptime.sh` (every 2 min, PUBLIC + ORIGIN + PARROT split) |
| Watchdog state | `state: ok`, last entries `PUBLIC=ok ORIGIN=ok PARROT=ok`, origin 200 in ~0.007 s |
| Source of record | `/home/ghost/masterguard/restore-test/junkalot-master-20261117T200357Z` + patch dirs |

The watchdog is deliberately on the Dell so it never shares a failure domain with the site it
watches. Keep it there.
3. **§17918 again.** Contracts with the client made under "haksterAI" cannot be enforced in
   court until the San Joaquin County FBN is filed. There is active client work running now.

### Wording for the business description
> "haksterAI — sole proprietorship of Deke Needem. Custom software and web application
> development, AI agent tooling, and managed hosting."

Client names (Junk-A-Lot, RentMyTrailer) belong in a portfolio/references section, not in the
principal-activity line.

Note: clarifies business classification only; not legal or tax advice.

---

## PhantomIDE — OWN BRAND, not a third party (owner clarified 2026-12-27)

Owner statement: *"phantomide is mines as well."*

**Correction of an earlier note in this file.** Section 7 of the Junkalot agreement
(`/home/ghost/backups/junkalot-website-agreement-2026-11-07.md`) reads *"The domain is
registered and held by PhantomIDE for junkalot.co"*. This file previously flagged that as
contradicting the owner's description of the arrangement. That flag was **wrong** —
PhantomIDE is Deke's own brand, so "held by PhantomIDE" means **held by Deke**. No
third-party custody, no contradiction.

### What PhantomIDE actually is, verified
| Item | Finding |
|---|---|
| `phantomide.com` | HTTP **200**, `server: cloudflare`, served via Cloudflare |
| Nameservers | `amos.ns.cloudflare.com` / `isabel.ns.cloudflare.com` — **the same zone pair as `haksterai.com` and `junkalot.co`**, i.e. his own Cloudflare account |
| Registrar | **NameCheap, Inc.** (RDAP) |
| Registered | **2026-04-04**, expires **2027-04-04** |
| Registrant name | Privacy-masked at the registrar; not readable. Account control is the operative fact |
| Origin | No `phantomide` route in any cloudflared config on this Dell → served from the **Parrot** box, consistent with the standing "PhantomIDE runs on Parrot" rule |
| Contract role | The Nov 2026 packet names PhantomIDE as the **Provider**: "Provider — PhantomIDE", "PhantomIDE Website and Booking Care plan" (`/home/ghost/contracts/phantomide-contract-packet.html`, order form line 39) |

So PhantomIDE is a **product/brand of Deke Needem**, on the same footing as haksterAI — not a
client, not a supplier, not someone else's company.

### The consequence that does need a decision: two trade names
He currently has **two brand names in commercial use**:

| Name | Where it is used | Registered where |
|---|---|---|
| **haksterAI** | EIN trade name (SS-4 line 2), domain, product copy | FBN being filed — San Joaquin County |
| **PhantomIDE** | Named as the **contracting Provider** in the Nov 2026 packet and order form | **Nowhere** |

Under CA B&P §17910/§17913, **each** fictitious business name used to transact business needs
its own FBN statement. Filing both means **two × $41** plus **two** publications
(~$130–200 each) ≈ **$340–480** in year one instead of ~$170–240.

**Recommended: one FBN (haksterAI), and demote PhantomIDE to a product name.** Concretely:
- Change the packet's Provider line from `Provider — PhantomIDE` to
  `Deke Needem, an individual doing business as haksterAI`.
- Describe the editor as a **product**: "PhantomIDE, a haksterAI product" — the way Word is a
  Microsoft product. Product names are not fictitious business names; contracting parties are.
- This also keeps the W-9 / TIN-matching name identical to the EIN on file.

If the intent is instead to **sell PhantomIDE under its own name to clients**, then file both —
but do it deliberately, not by leaving a brand in a contract unsigned for.

### Second inconsistency found between his own two documents
- **Nov 8 packet, §7:** *"A domain registered for Client is registered in Client's name and
  belongs to Client."*
- **Live state:** `junkalot.co` is registered **in Deke's name** (confirmed by the Nov 7
  agreement §7 and by DNS control — his zone pair).
- **Nov 7 agreement, §7:** *"registered and held by PhantomIDE for junkalot.co; transfer terms
  will be confirmed in writing with the owner on request."*

The newer packet promises client-held domains; the live arrangement is provider-held. The
owner's stated intent (2026-12-27, second statement) is **retained title until the build balance
is paid** — the site is his until paid off. So the resolution is **not** to transfer the domain.
It is to amend **§7 of the Nov 7 agreement** so the domain and the code pass to the client **only
on final payment**, and to amend the Nov 8 packet to match. Clause language is in the
"RETAINED TITLE" section below.

### Housekeeping
`phantomide.com` expires **2027-04-04** — under 16 months, and it now carries a business-name
use in contracts. Confirm auto-renew is on at NameCheap; a lapse would take the name out from
under live agreements.

Note: clarifies business classification only; not legal or tax advice.

---

## Junk-A-Lot — RETAINED TITLE until paid off (owner clarified 2026-12-27, 2nd statement)

Owner statement: *"its in my name junkalot is the domain but i put clients name for her buisness
credits the site is mine til paid off i built it for client"*

Four separate claims in that sentence, and they are all consistent — but only one of them is
currently written down:

| Claim | Status |
|---|---|
| `junkalot.co` is registered in **his** name | **true**, and §7 says so |
| The client's business name is on the site **for her business credit** | true — that is branding/attribution, not ownership |
| The site is **his until the build balance is paid** | **his actual intent — but NOT in the document** |
| He built it for the client | true — 9,400 lines / 63 files, recorded in the work record |

**This supersedes the earlier note in this file** that treated the domain as pure custody and
recommended transferring it. The arrangement is a **retained-title / conditional-assignment
sale**, which is a normal and defensible structure for a build billed on installments. The
problem is the paper, not the plan.

### Why "it's mine until paid off" is already half-true in law
- **Copyright in the code is his by default.** 17 U.S.C. §201 vests copyright in the *author*.
  Software is **not** one of the nine commissioned "work made for hire" categories in §101 without
  an employment relationship or an express written WFH clause. The Nov 7 draft contains **no
  assignment clause at all**, so he has never given the code away.
- **The brand is hers.** The business name, logo, and customer-facing identity belong to
  Junk-A-Lot LLC. Crediting her business on the site is correct and creates no ownership claim on
  the code.
- **So the two coexist cleanly:** she owns the brand and her data, he owns the software and holds
  the domain as security until the balance clears.

### Three defects in the draft that would defeat it if it were signed as-is
1. **§7 grants the domain now, not on payment.** *"Her business, her content, her photos, her
   customer and booking records, and her domain name. The domain is registered and held by
   PhantomIDE for junkalot.co; transfer terms will be confirmed in writing with the owner on
   request."*
   - "**her** domain name" concedes title.
   - "**held … for** junkalot.co" is bailee/custody language — the opposite of a security interest.
   - "transfer terms … on request" promises transfer on **her** request, with no payment condition.
2. **§4 obligates him to keep serving even if she stops paying.** *"The site stays live for the
   entire term."* There is no default clause, no late-fee clause, and no suspension right anywhere
   in the document. As written, non-payment gives him no stated remedy.
3. **No conditional assignment of the code.** Nothing transfers the software on final payment and
   nothing says it stays his until then.

### Acceptance has already happened — the task is now a modification, and a writing

Ghost signed in his legal name, and reports that the client accepted the payment agreement for
$249/month. That moves the analysis on one stage: this is no longer "fix the draft before she
accepts," it is "amend a contract both sides are already in."

- **The pre-acceptance window is gone.** §7 as signed is now the agreed text between them, not a
  one-sided offer. Waiting does not improve it; the three defects above are live and mutual.
- **§10 of the Agreement requires both signatures for any change.** *"Any change to this agreement
  is made in writing and agreed by both parties."* So Addendum A is the only vehicle — an oral
  understanding, an email, or a later invoice cannot modify §7.
- **A 53-month schedule falls inside the one-year writing requirement.** Cal. Civ. Code §1624(a)(1)
  makes an agreement that by its terms cannot be performed within a year unenforceable against a
  party who has not subscribed a writing evidencing it. If her acceptance was a countersignature or
  a signed email, that is a signature under Civ. Code §1633.7 and the schedule is safe. If it was
  verbal or an unsigned message, the **schedule** — not the debt — is the exposure: the delivered
  work is still recoverable in quantum meruit, but without a fixed 53-month term and on the shorter
  limitations period for oral contracts (2 years, CCP §339, against 4 years under §337).
- **That is what §19 of Addendum A is for.** Her signature there is a subscribed writing evidencing
  the schedule, acknowledging the $13,126.99 balance, and operating as an acknowledgment of the debt
  under CCP §360. It is worth more than every other clause in the document combined, because it is
  what converts an accepted schedule into an enforceable one.
- **A modification needs consideration.** Her duty to pay $249/month already exists under §4, so her
  agreement to change terms is not itself consideration (pre-existing duty). §19.2 lists what she
  receives that she did not have: the §5/§6 transfer deadline and power of attorney, the
  always-exportable data right, the care plan at no additional charge, the no-late-fee promise, the
  withdrawal of "or less," and the §11 entity fix. Do not let §19.2 be struck as boilerplate.
- **Record the form of acceptance now.** Recital B of Addendum A has a date blank and checkboxes for
  the form. Fill them from the actual message or signature before she signs. If acceptance came by
  text or email, export it into `/home/ghost/contracts/` with the date visible — it is evidence, and
  it decides whether §1624 matters at all.
- **Do not send the November 8 packet as-is to fix this.** Its §7 says *"A domain registered for
  Client is registered in Client's name and belongs to Client"* — the opposite of the facts — and
  its Order Form already says *"copyright in the custom work transfers on payment in full."* The
  Order Form language is the good half; the packet §7 is the bad half. Addendum A reconciles them.

### What is still unverified

- The **form and date of the client's acceptance** — stated by the owner on 2026-12-27, not yet
  evidenced by a file on this machine. Recital B is deliberately left blank until it is.
- **Nothing has been paid under the schedule.** `data/client-invoices.db` on Parrot holds 7 rows,
  all invoices issued to the client's own customers; none is a $249 receipt from her. The first
  scheduled payment is 2027-01-01.

### Clause language that implements what he actually wants

**Amend §4, last line** — replace *"The site stays live for the entire term."* with:
> The site stays live for the entire term **provided payments are current**. If a scheduled
> payment is more than 30 days late and remains unpaid 10 days after written notice, PhantomIDE
> may suspend hosting, the AI services, and email delivery until the arrears are cured.
> Suspension is not termination, does not accelerate the balance, and does not waive any amount
> owed. Reactivation follows payment of the arrears.

**Replace §7 in full** with:
> **7. Ownership, and when it transfers**
>
> (a) **Client property, from day one.** The business, its name and marks, the site content and
> photographs, and all customer and booking records are the Client's property at all times.
>
> (b) **Retained title.** All right, title and interest in the custom website software — its source
> code, designs, database schema, and documentation — remain the sole property of PhantomIDE until
> the build balance is paid in full. `junkalot.co` is registered in PhantomIDE's name and is held as
> security for that unpaid balance.
>
> (c) **Licence during the term.** While this agreement is in force and payments are current, the
> Client has a non-exclusive licence to operate the site for her business. The licence does not
> transfer ownership and ends if the agreement is terminated for non-payment.
>
> (d) **What happens on final payment.** Within 30 days of the final payment, PhantomIDE will
> (i) deliver the source code and database to the Client, and (ii) transfer the `junkalot.co`
> registration to a registrar account the Client controls, at PhantomIDE's cost. The Client's
> content and records are exportable at any time on request.
>
> (e) **If the agreement is abandoned.** If the Client stops paying and does not cure within 60
> days of written notice, PhantomIDE may take the site offline and retain the code and domain. Any
> amounts already paid are non-refundable and are credited against work performed.

Note: nothing above lets him keep **her** content, photos, or booking records as leverage — those
stay hers under (a) and must be exported on request. Holding her customers' data hostage is the
line that turns a lien into a real claim against him.

### The money problem this exposed — the $249 is doing double duty
Read §4 and §5 together and they never say whether the monthly care plan is **the same** $249 or
**in addition to** it:

| Reading | What happens Jan 2027 – May 2031 | Lifetime collected |
|---|---|---|
| **A — one stream (what the document says)** | $249/mo pays down the build **and** is the care fee | $2,249 + $13,126.99 = **$15,375.99** = exactly the build price → **4.5 years of hosting, AI inference, maintenance and 18 quarterly house calls earn ~$0** |
| **B — two streams** | $249 build + $249 care = $498/mo | ~$28,600 total |

- §3 credits *"one care payment received $249.00"* against the **build balance**, and §4 uses one
  $249 schedule to retire it. Nothing in the document creates a second stream.
- §6 promises he carries "the AI inference" and §5 caps the rate at $249 through the term with
  only 30 days' notice — so Reading A also fixes his cost exposure for 4.5 years in her favour.
- **This is a decision, not a typo to guess at.** Either (A) is deliberate — the $15,375.99 is
  really "build + 4.5 years of care" and should be described that way — or (B) was intended and
  the schedule under-collects ~$13,197. Pick one before signing, and say which in §4/§5.
- Arithmetic in the current schedule is internally correct: 52 × $249 = $12,948, plus the final
  $178.99 = $13,126.99. (The work record's "178.99 short" note compared against 53 full payments;
  the agreement's version is right.)

### Verified: the second domain in the header is dead
The agreement header says the site *"also answers on junkalotjunkremoval.com"*. It does not.

| Item | Finding (2026-12-27) |
|---|---|
| `junkalotjunkremoval.com` | HTTP **404**, `server: Pepyaka`, `x-wix-request-id: …`, page title **"ConnectYourDomain Error \| Wix.com"** |
| Registrar | IANA handle **3817** (Wix), status *client transfer prohibited / client update prohibited* |
| Nameservers | `NS4.WIXDNS.NET` / `NS5.WIXDNS.NET` — a Wix zone, **not** his Cloudflare pair |
| Registered | **2026-04-18**, expires **2027-04-18** (≈ 4 months out) |
| Origin | does not reach Parrot `:5006` or any tunnel on this Dell |

So it is a domain registered at Wix and never connected to a Wix site. Two things to settle:
whose **Wix account** holds it, and whether to (i) 301 it to `junkalot.co` and keep it, or (ii) let
it lapse and delete the sentence from the agreement header. If the Wix account is **hers**, she can
stand up a parallel site there at any time — which is the one hole in "the site is mine until paid
off," because her brand and photos are hers to reuse.

**Correction to the mechanism, found 2026-12-27:** the `.com` is not merely *not* pointed at his
origin — his Parrot tunnel **already carries routes** for `junkalotjunkremoval.com` and
`www.junkalotjunkremoval.com` → `http://127.0.0.1:5006`, the same Next.js service that answers
`junkalot.co`. So the route is live on his side and **orphaned by DNS**: the domain's nameservers
are Wix's, public traffic never reaches Cloudflare, and it lands on Wix's "ConnectYourDomain Error"
instead. Fixing it is a **DNS decision, not a build** — either move the zone into his Cloudflare
account, or delete the two routes so nothing is left dangling. It also means the sentence in the
agreement header is false only because of a nameserver setting, not because the capability is
missing.

### Business credit — what is fine and what to refuse
- Fine: crediting her business on the site, her logo, her about-page, her reviews. That is her
  business identity and it is what lenders and customers see. It builds her credit legitimately.
- **Refuse:** signing any lender's "vendor verification", SBA form, or landlord/credit attestation
  that says she **owns** the website or the domain while they are his security. If asked, describe
  it accurately: *"custom software licensed to Junk-A-Lot LLC under a purchase agreement; domain
  held by the developer as security pending final payment."*
- Note: her business credit is built from **tradelines** — Net-30 accounts, cards, supplier terms —
  not from website ownership. Holding the domain does not damage her credit file.

### Practical leverage, ranked (all of it already in his hands)
1. **The domain registration** — in his name, `clientTransferProhibited`, his Cloudflare zone.
2. **The origin** — `junkalot.service` on **his** Parrot box, `:5006`, behind his tunnel.
3. **The code** — never assigned, default copyright, source of record on his machine.
4. **All four databases** — booking, invoice, AI memory, security log. §6 says he carries them.
5. Optional: a **UCC-1** financing statement (CA Secretary of State, ~$45, 5-year lapse) would
   perfect a security interest in the software against third parties if the LLC ever dissolved or
   took a loan against assets. Probably overkill for $13k against a small LLC — possession and
   hosting already do the work — but it is the only way to make the interest survive a bankruptcy.

### Custody chain verified end-to-end (owner: *"i host it from parrot box"*)

Every link from registrar to running process was checked on 2026-12-27, not assumed:

| Link | Verified |
|---|---|
| Registration | `junkalot.co` in **his** name, `clientTransferProhibited` — he controls transfer |
| DNS | `amos` / `isabel.ns.cloudflare.com` — **his** Cloudflare zone |
| Public edge | `server: cloudflare`, `x-powered-by: Next.js`, `x-nextjs-prerender: 1`, `cf-ray …-SMF` |
| Tunnel route | on **his Parrot** cloudflared config: `junkalot.co` + `www` → `http://127.0.0.1:5006` |
| Origin process | `junkalot.service` **active** on Parrot, pid 3730925, `next start -p 5006` |
| Origin directory | `/home/ghost694/junkalot` — on his machine |
| Payload match | public `<title>` is **byte-identical** to the Parrot origin's `<title>` |

The whole stack — registrar, zone, tunnel, service, code — sits under one owner on hardware he
controls, and **no link in it depends on her cooperation**. That is what makes the retained title
real rather than nominal. It is also why the UCC-1 above stays optional: he holds **possession and
control**, the strongest security position a developer can occupy without a filing.

Service health at the time of this check — not a crash loop:

| Reading | Value |
|---|---|
| Process | pid 3730925, uptime **1h56m**, RSS **83 MB**, CPU **2%** |
| `Result` / state | `success` / `active (running)` |
| `NRestarts` | **51** — accumulated over the deployment, not current churn |
| OOM kills since 2026-12-26 | **none** in the kernel log |
| Error lines, last 400 of `junkalot-err.log` | **none** |
| Parrot memory | 3.0 / 3.8 GB used, **8.4 of 16.6 GB swap** in use |

The thing to watch is not the app but the **box**: Parrot runs `llama-server` for PhantomIDE at
~2.2 GB resident on 3.8 GB total, and `junkalot.service` carries `OOMPolicy=stop`. Under a memory
squeeze systemd stops the service, so an OOM on Parrot presents as "the client's site is down" with
nothing wrong in the DNS, tunnel, or Next.js logs. Monitoring exists — `junkalot-uptime.sh` on the
Dell via cron — so an outage should surface, but the root cause would be Parrot memory, not this app.

Note: clarifies the business arrangement only; not legal or tax advice. Get §4 and §7 reviewed by a
CA attorney before the 2027-01-01 payment schedule starts — the changes are small and cheap now.

---

## Addendum A Revision 2 — contract wording pass (2026-12-27)

The Rev 1 addendum secured retained title but left several defects in the executed November 7
agreement unaddressed. A full wording pass produced **Addendum A, Revision 2** and a companion
review memo. Both are in `/home/ghost/contracts/` as `.md` and print-ready `.pdf`.

### Delivered

| File | Size | Purpose |
|---|---|---|
| `contracts/junkalot-addendum-A-2026-12-27.md` / `.pdf` | 13 pp | Signable amendment — supersedes Rev 1 |
| `contracts/junkalot-contract-wording-review-2026-12-27.md` / `.pdf` | 7 pp | Every remaining defect, split by who must act |

Rev 1 preserved as `junkalot-addendum-A-2026-12-27.md.bak-rev1-20261227T015832Z`.

### The transfer clause, made enforceable

The executed agreement had **no transfer-on-final-payment clause at all** — copyright would have
passed by default law on delivery, giving no lever tied to payment. Rev 2 supplies it as a numbered
mechanism rather than a promise:

- **§5** — on payment in full: copyright, source code, full database export, domain registration,
  DNS/certificate export, and admin credentials. **15 days** for everything, **30 days** for the
  domain, with registrar mechanics in §5.3 (unlock, EPP code, registrant confirmation, approve
  outgoing transfer within **5 business days**).
- **§6** — a remedy, because a transfer promise without one is a request. Breach plus an
  **irrevocable limited power of attorney** over exactly one act — the `junkalot.co` registrar
  transfer — coupled with an interest, surviving incapacity, expiring when the transfer completes.
  Plus cost shifting.

### The most damaging single phrase found

The executed agreement's §4 reads *"Payments are $249.00 per month **(or less)**."* Read literally,
**she can pay $10 a month and remain current**, and the 53-payment schedule — the entire repayment
plan — becomes advisory. Rev 2 §10.1 withdraws it and sets a $249 minimum.

### The $249 collision, resolved in writing

§4 uses $249 to retire the balance; §5 prices the care plan at $249. 53 × $249 nets exactly
$13,126.99, so read literally the care plan earns **$0 for 53 months** — hosting, AI inference,
maintenance and 18 quarterly house calls included free to May 2031. Rev 2 §9 states the intent:
**one payment, not two**; care is supplied at no additional charge during the term (§9.3, stated
plainly rather than hidden); and from the month after payoff the plan **continues at $249 under the
existing cap** with 30 days' notice either way (§9.4). That is the recovery — previously the plan
simply lapsed in 2031 with no rate for what followed.

### Other corrected defects

- **Wrong Client entity.** "Junk-A-Lot Junk Removal LLC (Susan & Justin Schlamp LLC, DBA)" fuses two
  different names; the site itself publishes "Junk-A-Lot Junk Removal LLC". A contract naming the
  wrong party is unenforceable against the right one. Rev 2 §11 adds an entity fill-in block, an
  SOS printout requirement, a "record controls" rule, and an authority-to-bind representation —
  material because a two-member LLC may not be bound by one member's signature.
- **False deliverable.** The agreement says the site "also answers on junkalotjunkremoval.com."
  Verified 2026-12-27: it does not. Wix nameservers (`NS4/NS5.WIXDNS.NET`), registered 2026-04-18,
  expiring 2027-04-18, registrant privacy-masked, serving a Wix 404 "ConnectYourDomain Error".
  Rev 2 §3 excludes it.
- **Balance was a cancellable subscription, not a debt.** Rev 2 §7 makes it an earned debt for
  delivered work, due on early termination for convenience within 30 days — expressly not a penalty
  and not interest, which keeps it clear of the agreement's "no interest, no fees".
- **No default remedy** despite §4 promising the site "stays live for the entire term". Rev 2 §8:
  10-day notice, 30-day suspension, 60-day termination, data always exportable, and §8.4 preserving
  no interest / no late fee / no acceleration on ordinary late payment.
- Also added: notices with addresses (§13), governing law and venue (§15), customer-data and
  72-hour breach-notice obligations (§14), returned-payment and chargeback handling (§8.6),
  itemised $1,375.00 outside work with a 30-day deemed acceptance replacing the uncollectible
  "will be presented separately" (§12), e-signature and survival (§17).

### Verified facts behind the memo

| Check | Result |
|---|---|
| Agreement arithmetic | $15,375.99 − $2,249.00 = $13,126.99 ✔ · 52 × $249 + $178.99 = $13,126.99 ✔ · 53 payments ✔ |
| Client site legal name (JSON-LD) | "Junk-A-Lot Junk Removal LLC", alt "Junk-A-Lot", Walnut Creek, Contra Costa County |
| CA small claims cap (courts.ca.gov) | **$12,500** natural person / $6,250 business |
| Balance vs cap | $13,126.99 is **$626.99 over** — limited civil until ~3 payments received |
| `junkalotjunkremoval.com` RDAP | Wix registrar, reg 2026-04-18, exp 2027-04-18, nameservers WIXDNS, transfer+update prohibited |
| CA SOS business search | **blocked (HTTP 429 / security service)** — entity name must be confirmed by the owner |
| PDFs | 13 pp and 7 pp, letter, text extracted and clause-verified |

### Not changed, deliberately

`junkalot-website-agreement-2026-11-07.md` was **executed** and is not rewritten in place — a signed
instrument is amended, never redacted, or the record of what was agreed is destroyed. The Nov 8 packet
and order form remain unsigned templates. The order form carries an internal cost calculator marked
"do not send this sheet to a client" — confirm it is stripped before that form ever reaches a client,
since it discloses the margin.

### Open items

1. **Personal guarantee** — the highest-value term not yet in the paper, and left out of Rev 2 because
   it is the term most likely to sink the signature. Draft text is in the memo §3.4.
2. **Entity confirmation** — CA SOS query was rate-limited, so the exact registered name is still
   unverified. Owner pulls it; Rev 2 §11.1 has the fill-in block.
3. **Execution before 2027-01-01** — her first $249 makes the November 7 text operative by conduct,
   and §7 of that text is the clause that concedes the domain.
4. **No signed copy on disk** — unchanged. Blank signature lines remain at 107/109 of the only
   agreement file. Scan the executed original into `contracts/`.

Note: business-record analysis, not legal advice. Have a CA attorney read Rev 2 before it is sent.
