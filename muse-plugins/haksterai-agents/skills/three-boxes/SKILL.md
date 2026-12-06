---
name: three-boxes
description: Ghost's three-box topology and how to verify live state on any of them. Use before touching a service, when a host or port is ambiguous, or when a command's result does not match what the machine claims to be.
---

# The three boxes

| Box | LAN | Role |
|---|---|---|
| Dell Inspiron 7348 | `10.0.0.131` | Primary. haksterAi `:3579` loopback / `:3580` LAN, cinevault `:8081`, rmt `:8111` (https) / `:8112` (http), DeepSeek relay `:11434` |
| Lenovo Mint | `10.0.0.210` | Standby/peer. cinevault, ads-agent cron, miniforge `:5555`/`:5556`, cloudflared-flixchill |
| Parrot | `10.0.0.251` | junkalot.co and phantomide.com |

"mint" is ambiguous: name the hostname and the port. `ssh mint` means the Lenovo.

## Verify before you claim

Never recite this table as live state. On the box you are on:

```bash
hostname; uptime; pm2 list; ss -ltnp | head -30; crontab -l
```

Node is v24 on the Lenovo, v22 on the Dell. Ports last observed: 22, 80, 3579, 3580, 3581, 3591,
4000, 5432, 5555, 5556, 8081, 8082, 8086, 8888, 9999, 11434, 20241, 26101.

The model lane is locked: relay `http://10.0.0.131:11434/v1`, wire model
`deepseek-v4.1-flash:cloud`, shown to users as HAKSTERAI-FLASH. Never change the model, route,
provider or ladder as a troubleshooting step.

## Isolation

Junkalot, PhantomIDE and HaksterAI are separate projects. No cross-project writes, restarts, config
changes, database reads-beyond-read-only or build output. Work on one never authorises touching
another.

## Freeze list

- Tunnels: never restart, reconfigure or run DNS commands against cloudflared (flixchill,
  haksterai-dell, rmt-auth).
- Config and brain files: `~/.config/**`, `~/.claude/**`, `~/.ollama/**`, dotfiles, `~/.ssh/**`,
  the PM2 registry and `dump.pm2`, every `AGENTS.md` / `CLAUDE.md` / agent definition / memory file.
  Report drift read-only.
- Processes: never stop, kill or restart one to make a symptom look better. Never bounce a client's
  server while a client is active.
- Bots: append-only. Never delete, disable or unbind one; report it.

## Sandbox caveat (Lenovo)

Muse's shell tool needs a valid `bwrap`. System `bwrap` 0.9.0 lacks `--ro-bind-symlink`, and Muse's
embedded helper lives under `/home/ghost` — which is the writable sandbox root when the working
directory is `/home/ghost`. So a run started in `~` fails every command with
`"sandbox enforcement unavailable"`, while a run started in a subdirectory (e.g. `~/haksterAi`)
works, and `--disable-sandbox` works anywhere. Never invent output after that failure: report it and
use the `filesystem` MCP read-only until the run is relaunched correctly.
