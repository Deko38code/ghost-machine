#!/bin/bash
# auto-backup (dell-primary): daily commit+push of live repos + config snapshot
set -u
STAMP=$(date +%Y%m%d-%H%M)
LOG_TAG="[auto-backup $STAMP]"
# CLAUDE.md §48 — the one scanner behind every layer that can leak a key.
SECRET_SCAN=/home/ghost/bin/secret-scan.sh
git config --global user.email deko38code@users.noreply.github.com
git config --global user.name Deko38code
for repo in /home/ghost /home/ghost/cine-vault-live /home/ghost/haksterAi; do
  cd "$repo" || continue
  git fetch -q origin 2>/dev/null
  git reset -q origin/$(git branch --show-current 2>/dev/null) 2>/dev/null
  git add -A 2>/dev/null
  if ! git diff --cached --quiet 2>/dev/null; then
    # Secret gate (§48): nothing is committed or pushed unscanned. --staged also
    # matches the live values in ~/.secrets.env, by value, so an unknown key
    # format is still caught by shape or by value. rc 0 clean, 1 findings,
    # 2 usage error: a scanner that cannot run is NOT evidence of a clean tree,
    # so anything non-zero blocks this repo — the run is logged, never guessed.
    SCAN_RC=0
    SCAN_OUT=""
    if [ -x "$SECRET_SCAN" ]; then
      SCAN_OUT=$("$SECRET_SCAN" --staged 2>&1) || SCAN_RC=$?
    else
      SCAN_RC=127
    fi
    if [ "$SCAN_RC" -ne 0 ]; then
      mkdir -p /home/ghost/backups
      {
        echo "=== $LOG_TAG $repo: SECRET GATE blocked (rc=$SCAN_RC) — nothing committed, nothing pushed"
        printf '%s\n' "$SCAN_OUT" | sed 's/^/    /'
        echo
      } >> /home/ghost/backups/secret-scan.log
      echo "$LOG_TAG $repo: SECRET GATE blocked (rc=$SCAN_RC) — see backups/secret-scan.log"
      continue
    fi
    # Positive evidence that the gate ran: absence of a block must not be the
    # only signal, or a scanner that silently stopped working looks identical.
    echo "$LOG_TAG $repo: secret-scan clean"
    git commit -m "auto-backup: live state $STAMP" >/dev/null 2>&1
    echo "$LOG_TAG $repo: committed $(git rev-parse --short HEAD)"
  else
    echo "$LOG_TAG $repo: nothing new"
  fi
  git push -q origin "$(git branch --show-current)" >/dev/null 2>&1 && echo "$LOG_TAG $repo: pushed" || echo "$LOG_TAG $repo: PUSH FAILED"
done
mkdir -p /home/ghost/backups
tar czf "/home/ghost/backups/configs-$STAMP.tar.gz" -C /home/ghost .cloudflared .pm2/dump.pm2 2>/dev/null
ls -1t /home/ghost/backups/configs-*.tar.gz 2>/dev/null | tail -n +15 | xargs -r rm --
# RMT database + uploads backup (not in git — .gitignore'd)
if [ -d /home/ghost/rent-my-trailer/server ]; then
  # Write to a temp name and promote only after gzip verifies it, so an
  # interrupted run can never leave a truncated file that looks like a backup.
  RMT_TAR="/home/ghost/backups/rmt-data-$STAMP.tar.gz"
  if tar czf "$RMT_TAR.tmp" -C /home/ghost/rent-my-trailer/server rentmytrailer.db uploads 2>/dev/null \
     && gzip -t "$RMT_TAR.tmp" 2>/dev/null; then
    mv -f "$RMT_TAR.tmp" "$RMT_TAR"
    ls -1t /home/ghost/backups/rmt-data-*.tar.gz 2>/dev/null | tail -n +15 | xargs -r rm --
    echo "$LOG_TAG rmt-data: backed up"
  else
    rm -f "$RMT_TAR.tmp"
    echo "$LOG_TAG rmt-data: BACKUP FAILED (tar/gzip verify) - previous backup kept"
  fi
  if node /home/ghost/rent-my-trailer/server/archive-network-ads.js >> /home/ghost/backups/network-ads-archive.log 2>&1; then
    echo "$LOG_TAG network-ads: archived to Dell"
  else
    echo "$LOG_TAG network-ads: archive reported errors; see /home/ghost/backups/network-ads-archive.log"
  fi
fi
echo "$LOG_TAG done"
