# Public research notes — Quietly

**Checked:** 2026-12-21 (UTC)  
**Scope:** Public web pages only. No forms were submitted and no personal information was entered. Broker sites sometimes block automated browsers; a blocked page is not evidence that its link is broken or valid.

## Primary sources reviewed

- California Privacy Protection Agency (CPPA), <https://cppa.ca.gov/> — opened successfully; the site identifies itself as the California Privacy Protection Agency. The directory links to its homepage, not a specific opt-out tool. Confirm current state rights and tools from CPPA before using the link as an instruction.
- IdentityTheft.gov, <https://www.identitytheft.gov/> — opened successfully; page title was “IdentityTheft.gov”. This is the FTC’s identity-theft recovery resource, relevant when exposed personal information has resulted in identity theft, not a general data-broker opt-out tool.
- DMAchoice, <https://www.dmachoice.org/> — opened successfully; page title says it is a mail preference service offered by the ANA. This concerns direct-mail preferences, not removal from people-search listings.
- FTC consumer page, <https://consumer.ftc.gov/articles/how-protect-your-personal-information-and-privacy> — browser returned HTTP 403 during this check. The FTC topic page <https://www.ftc.gov/news-events/topics/protecting-consumer-privacy-security> also returned HTTP 403. Their contents were not verified in this run.

## Directory URL audit

The following URLs were opened directly in the browser. Cloudflare / access-control responses prevented verification of page content for many brokers; do not describe those pages as confirmed working.

| Service | URL in site | Result on 2026-12-21 | Conclusion |
|---|---|---|---|
| Whitepages | <https://www.whitepages.com/suppression-requests> | HTTP 403, “Just a moment…” | Official destination path could not be confirmed from content. |
| Spokeo | <https://www.spokeo.com/optout> | Browser navigation failed with HTTP response-code error | Content and current path could not be confirmed. |
| BeenVerified | <https://www.beenverified.com/app/optout/search> | Redirected to `/svc/optout/search/`, then HTTP 403 | Destination appears to lead into an opt-out route, but content was not verified. |
| Intelius | <https://www.intelius.com/opt-out/> | HTTP 403, “Just a moment…” | Content could not be verified. |
| PeopleFinders | <https://www.peoplefinders.com/opt-out> | HTTP 403, “Just a moment…” | Content could not be verified. |
| TruePeopleSearch | <https://www.truepeoplesearch.com/removal> | HTTP 403, “Just a moment…” | Content could not be verified. |
| DMAchoice | <https://www.dmachoice.org/> | Loaded; title identifies DMAchoice / ANA | Verified as a mail preference resource, not broker removal. |
| CPPA | <https://cppa.ca.gov/> | Loaded; title identifies CPPA | Verified as agency homepage, not a specific opt-out tool. |
| IdentityTheft.gov | <https://www.identitytheft.gov/> | Loaded; title identifies IdentityTheft.gov | Verified identity-theft resource, not general broker removal. |

## CFPB credit-report and score guidance reviewed

- CFPB hub: <https://www.consumerfinance.gov/consumer-tools/credit-reports-and-scores/> — opened successfully on 2026-12-21; page identifies reports and scores as distinct topics and links to its guidance.
- CFPB free-report answer: <https://www.consumerfinance.gov/ask-cfpb/how-do-i-get-a-free-copy-of-my-credit-reports-en-5/> — opened successfully on 2026-12-21. The page states that U.S. consumers may request weekly free reports from the three nationwide consumer reporting companies through AnnualCreditReport.com, and cautions about lookalike “free” offers.
- CFPB score answer: <https://www.consumerfinance.gov/ask-cfpb/i-got-my-free-credit-reports-but-they-do-not-include-my-credit-scores-can-i-get-my-credit-score-for-free-too-en-6/> — opened successfully. It says free reports don’t currently include free scores and notes some card issuers may provide scores; also cautions that third-party “free” scores can require paid enrollment. Page last reviewed date shown was 2020, so treat this as general guidance and verify current offers.
- CFPB report-vs-score answer: <https://www.consumerfinance.gov/ask-cfpb/what-is-the-difference-between-a-credit-report-and-a-credit-score-en-2069/> — opened successfully. It explains that score results may differ by reporting agency, scoring model, product type, and calculation date. Its review date shown was 2020.
- AnnualCreditReport.com: <https://www.annualcreditreport.com/> — direct browser visit returned HTTP 403 on 2026-12-21. CFPB’s successful page links to this exact URL as the official online request route; the destination itself could not be inspected in this browser.

## Product copy implications

- Present broker links as **starting points**, not verified live removal instructions, until an operator can confirm each destination and instructions through a normal public session.
- Do not claim that Quietly performs removals, guarantees deletion, or has checked a listing. The current app is a static guide; it has no account, backend, or request-submission workflow.
- Ask users not to share SSNs, passwords, payment details, or other sensitive data with this guide. Do not submit any opt-out form on a user’s behalf without a separate, explicitly authorized workflow and secure handling design.
- Check state-specific rights with the relevant regulator. The CPPA link currently goes to its homepage only.
