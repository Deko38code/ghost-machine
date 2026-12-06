---
name: memory-banks
description: Read, search and write Ghost's HaksterAI memory banks — the nine-category files under ~/.hakster/memories/banks that the TUI's ◈ bar counts. Use at the start of a task to recall what earlier sessions learned, and at the end to bank the lesson.
---

# HaksterAI memory banks

The banks are the agent's long-term memory on this machine. They are plain JSON files, one per
category, and the CLI's ◈ header counts their entries. Read them before diagnosing from scratch;
write to them when a task taught you something that should survive the session.

## Where they are

```
~/.hakster/memories/banks/
  patterns.json                  Errors Encountered -> errors-encountered.json
  conventions.json               Lessons & Anti-patterns -> lessons-anti-patterns.json
  project-facts.json             Tools & Commands -> tools-commands.json
  infrastructure-network.json    User Preferences -> user-preferences.json
  playbooks-workflows.json       Recon & Targets -> recon-targets.json
                                 Vulnerabilities & Findings -> vulnerabilities-findings.json
```

Entry shape (all banks): `id`, `timestamp`, `tags[]`, `observation`, `type`, `confidence`,
`bankedAt`. A bank is capped at 300 entries; the writer dedupes at 0.6 text similarity.

## The writer

`memory-bank-add.cjs` is the only direct write path. It dedupes, caps, locks and prints counts only —
it never echoes the observation text back.

Resolve it first; the path differs per box:

```bash
ls ~/haksterAi/scripts/memory-bank-add.cjs \
   ~/haksterAi-standby-b/scripts/memory-bank-add.cjs 2>/dev/null | head -1
```

On the Dell it is `~/haksterAi/scripts/memory-bank-add.cjs`; on the Lenovo standby it lives under
`~/haksterAi-standby-b/scripts/`.

```bash
# list banks and counts (JSON)
node <path>/memory-bank-add.cjs --list --json

# add one fact
node <path>/memory-bank-add.cjs --bank "Project Facts" \
     --text "Lenovo's live haksterAi tree has no memory-bank-add.cjs; use haksterAi-standby-b" \
     --type fact --tags lenovo,memory-banks
```

`--type` routes to the bank automatically (`pattern`, `error`, `preference`, `convention`, `fact`,
`tool`/`command`, `recon`/`target`, `vuln`/`finding`, `infra`/`network`, `lesson`/`antipattern`,
`playbook`/`workflow`). Exit 0 on write or no-op, 2 on usage error, 1 on failure.

## Reading without the writer

```bash
node -e 'const fs=require("fs"),d=process.env.HOME+"/.hakster/memories/banks";
for(const f of fs.readdirSync(d).filter(x=>x.endsWith(".json"))){
  const j=JSON.parse(fs.readFileSync(d+"/"+f));
  const a=Array.isArray(j)?j:(j.entries||j.memories||[]);
  for(const e of a) if(/KEYWORD/i.test(e.observation||""))
    console.log(f,"·",e.type,"·",e.observation);
}'
```

Search for the task's nouns — hostname, port, service, project, exact error text — not for vague
words. Earlier sessions have already recorded the ports, failures, fixes and traps on these boxes.

## Rules

- One fact per entry. No essays, no session narration, no restating what a file already says.
- Measured only. Never bank a guess, a plan, or "it should work"; bank what a command actually showed.
- Never bank a secret, token, cookie, `.env` value, playlist URL, portal MAC or personal identifier.
- A correction is a new entry naming what it corrects — never edit history in place.
- The structured memory MCP (`read_memory` / `add_memory`) is separate: it is for entity recall
  inside a task. A bank write is what moves the ◈ bar.
