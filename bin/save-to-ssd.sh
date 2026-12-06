#!/usr/bin/env bash
# save-to-ssd.sh — save owner state to the USB SSD (2.0 T) instead of the internal disk.
#
# The SSD is exfat. That means NO hardlinks, NO symlinks, NO unix permissions and
# no journal. So this script writes only plain regular files — git bundles, tar
# archives and a checksum manifest — and never uses snap-rsync's --link-dest.
# Secrets travel only inside the GPG-encrypted archive (§9, §23, §31).
#
#   ./save-to-ssd.sh --check     # locate the SSD, report space, write nothing
#   ./save-to-ssd.sh             # save a generation (default keep 3)
#   ./save-to-ssd.sh --keep 5    # keep 5 generations
#   ./save-to-ssd.sh --list      # list generations on the SSD
#   ./save-to-ssd.sh --no-uploads# skip the 2.4 G rent-my-trailer uploads
#
# The SSD may be plugged into this box or into the standby (Lenovo, 10.0.0.210).
# It is found either way. Nothing in the source tree is ever moved or deleted, and
# only directories named gen-* under <ssd>/hakster-save are ever pruned.
#
# Restore: see RESTORE.txt inside any generation.

set -uo pipefail   # not -e: one unreadable path must not abort a save

HOME_DIR=${HOME:-/home/ghost}
SSD_DIRNAME=hakster-save
GEN_PREFIX=gen-
LOG="$HOME_DIR/backups/save-to-ssd.log"
STAMP=$(date +%Y%m%dT%H%M%SZ)
GEN="$GEN_PREFIX$STAMP"
PEER=${SSD_PEER:-10.0.0.210}

MODE=run; KEEP=3; UPLOADS=1
while [ $# -gt 0 ]; do
  case "$1" in
    --check) MODE=check ;;
    --list)  MODE=list ;;
    --keep)  shift; KEEP=${1:-3} ;;
    --keep=*) KEEP=${1#--keep=} ;;
    --no-uploads) UPLOADS=0 ;;
    -h|--help) sed -n '2,24p' "$0"; exit 0 ;;
    *) echo "unknown arg: $1" >&2; exit 2 ;;
  esac
  shift
done

say()  { printf '%s\n' "$*"; }
ok()   { printf '  ok    %s\n' "$*"; }
warn() { printf '  WARN  %s\n' "$*"; }
die()  { printf '  FAIL  %s\n' "$*"; log_line "FAIL $*"; exit 1; }

log_line() {
  mkdir -p "$HOME_DIR/backups" 2>/dev/null
  printf '%s  %s\n' "$(date '+%F %T')" "$*" >> "$LOG" 2>/dev/null
}

# ---------------------------------------------------------------- find the SSD
T_MODE=""; T_PATH=""; T_HOST=""
discover() {
  local m
  for m in /media/*/ssd /run/media/*/ssd /mnt/ssd; do
    if [ -d "$m" ] && [ -w "$m" ]; then T_MODE=local; T_PATH="$m"; return 0; fi
  done
  if timeout 8 ssh -o BatchMode=yes -o ConnectTimeout=5 "ghost@$PEER" \
       "test -d /media/ghost/ssd && test -w /media/ghost/ssd" 2>/dev/null; then
    T_MODE=ssh; T_HOST="ghost@$PEER"; T_PATH=/media/ghost/ssd; return 0
  fi
  return 1
}

t_ssh()  { ssh -o BatchMode=yes -o ConnectTimeout=6 "$T_HOST" "$1"; }
t_base() { printf '%s' "$T_PATH/$SSD_DIRNAME"; }

t_gens() {
  if [ "$T_MODE" = local ]; then ls -1d "$(t_base)"/"$GEN_PREFIX"* 2>/dev/null | sort
  else t_ssh "ls -1d $(t_base)/$GEN_PREFIX* 2>/dev/null | sort"; fi
}

t_avail_kb() {
  if [ "$T_MODE" = local ]; then df -Pk "$T_PATH" | awk 'NR==2{print $4}'
  else t_ssh "df -Pk $T_PATH | awk 'NR==2{print \$4}'"; fi
}

discover || die "USB SSD not found — plug it into this box or the standby ($PEER) and retry"

if [ "$MODE" = list ]; then
  say "SSD  $T_PATH  ($T_MODE${T_HOST:+ via $T_HOST})"
  t_gens | while read -r g; do
    [ -n "$g" ] || continue
    sz=$(if [ "$T_MODE" = local ]; then du -sh "$g" 2>/dev/null | cut -f1
         else t_ssh "du -sh $g 2>/dev/null | cut -f1"; fi)
    printf '  %-26s %s\n' "$(basename "$g")" "$sz"
  done
  exit 0
fi

AVAIL_KB=$(t_avail_kb 2>/dev/null || echo 0)
say "SSD   $T_PATH  ($T_MODE${T_HOST:+ via $T_HOST})"
say "free  $(awk -v k="${AVAIL_KB:-0}" 'BEGIN{printf "%.1f GB", k/1048576}')"

[ "$MODE" = check ] && { say "  (check only — nothing written)"; exit 0; }

[ "${AVAIL_KB:-0}" -ge 15728640 ] || die "less than 15 GB free on the SSD (${AVAIL_KB} KB) — refusing to start"

# ---------------------------------------------------------------- staging
STAGE=$(mktemp -d "$HOME_DIR/tmp-ssd-stage-XXXXXX") || die "cannot create staging dir"
cleanup() { [ -n "${STAGE:-}" ] && [ -d "$STAGE" ] && rm -rf -- "$STAGE"; }
trap cleanup EXIT INT TERM

say "stage $STAGE"
mkdir -p "$STAGE/repos" "$STAGE/data"

# ---------------------------------------------------------------- git bundles
say "repos"
BUNDLED=0
for repo in "$HOME_DIR/haksterAi" "$HOME_DIR/cine-vault-live"; do
  [ -d "$repo/.git" ] || { warn "no git repo: $repo"; continue; }
  name=$(basename "$repo")
  if git -C "$repo" bundle create "$STAGE/repos/$name.bundle" --all >/dev/null 2>&1 \
     && git -C "$repo" bundle verify "$STAGE/repos/$name.bundle" >/dev/null 2>&1; then
    ok "$name.bundle  $(git -C "$repo" rev-parse --short HEAD)  $(du -h "$STAGE/repos/$name.bundle" | cut -f1)"
    BUNDLED=$((BUNDLED+1))
  else
    warn "bundle failed or failed verify: $repo"
    rm -f "$STAGE/repos/$name.bundle"
  fi
done

# The home repo's own history is 12 GB; its *current tree* is what matters here.
# git archive gives the tracked working tree at HEAD (no .git), which a full
# bundle would inflate twenty-fold for no extra recoverable value.
if git -C "$HOME_DIR" rev-parse --git-dir >/dev/null 2>&1; then
  if git -C "$HOME_DIR" archive --format=tar HEAD 2>/dev/null \
       | zstd -3 -T0 -q -o "$STAGE/repos/home-tree-$STAMP.tar.zst" 2>/dev/null; then
    ok "home-tree tar  $(git -C "$HOME_DIR" rev-parse --short HEAD)  $(du -h "$STAGE/repos/home-tree-$STAMP.tar.zst" | cut -f1)"
  else
    warn "home tree archive failed"
  fi
else
  warn "no git repo at $HOME_DIR"
fi

# ---------------------------------------------------------------- data archive
say "data (non-git live state)"
TARLIST=$(mktemp) || die "cannot create tar list"
trap 'cleanup; rm -f "$TARLIST"' EXIT INT TERM
addp() { [ -e "$HOME_DIR/$1" ] && printf '%s\0' "$1" >> "$TARLIST"; }

addp haksterAi/server/.env
addp haksterAi/server/data
addp haksterAi/.hakster
addp rent-my-trailer/server/rentmytrailer.db
addp rent-my-trailer/server/.env
addp rent-my-trailer/server/data
[ "$UPLOADS" -eq 1 ] && addp rent-my-trailer/server/uploads
addp cine-vault-live/data
addp cine-vault-live/.env
addp .secrets.env
addp .cloudflared
addp .pm2/dump.pm2
addp .bashrc
addp .gitconfig

N_ITEMS=$(tr -cd '\0' < "$TARLIST" | wc -c)
[ "$N_ITEMS" -gt 0 ] || die "no data paths found to archive"

RAW="$STAGE/data/owner-state-$STAMP.tar.zst"
tar -C "$HOME_DIR" --null -T "$TARLIST" -cf - 2>/dev/null | zstd -3 -T0 -q -o "$RAW" 2>/dev/null
[ -s "$RAW" ] || die "data archive is empty — tar produced nothing"
ok "owner-state tar.zst  $N_ITEMS paths  $(du -h "$RAW" | cut -f1)"

# Secrets in this archive are encrypted with the owner's own key (§9, §23, §31):
# an exfat disk carries no permissions, so plaintext .env on it is world-readable.
GPGKEY=$(gpg --list-secret-keys --with-colons 2>/dev/null | awk -F: '/^sec/{print $5; exit}')
if [ -n "$GPGKEY" ]; then
  if gpg --batch --yes --trust-model always -r "$GPGKEY" -e -o "$RAW.gpg" "$RAW" 2>/dev/null \
     && [ -s "$RAW.gpg" ]; then
    rm -f "$RAW"
    ok "encrypted for $GPGKEY  $(du -h "$RAW.gpg" | cut -f1)"
  else
    rm -f "$RAW.gpg"
    warn "gpg encryption failed — dropping the data archive rather than writing plaintext secrets"
    rm -f "$RAW"
  fi
else
  warn "no gpg secret key — dropping the data archive rather than writing plaintext secrets"
  rm -f "$RAW"
fi
rm -f "$TARLIST"

# ---------------------------------------------------------------- restore notes
cat > "$STAGE/RESTORE.txt" <<EOF
hakster-save generation $GEN   written $(date '+%F %T %Z')

This disk is exfat: no unix permissions, no symlinks, no hardlinks.
Everything here is a plain file and can be read on any OS.

repos/haksterAi.bundle
repos/cine-vault-live.bundle
    Full history. Restore into an empty directory:
        git clone <bundle> haksterAi
    Verify any bundle first (no repo needed):
        git bundle verify <bundle>

repos/home-tree-*.tar.zst
    Tracked working tree of \$HOME at that commit, no .git.
        tar --use-compress-program=unzstd -xf home-tree-*.tar.zst -C /restore/here

data/owner-state-*.tar.zst.gpg
    Live non-git state: server/data (DB), .hakster memory banks,
    rent-my-trailer DB + uploads, cine-vault data, .secrets.env,
    .cloudflared, dump.pm2, dotfiles.  ENCRYPTED — decrypt first:
        gpg -d owner-state-*.tar.zst.gpg > state.tar.zst
        tar --use-compress-program=unzstd -xf state.tar.zst -C /home/ghost
    Paths inside are relative to \$HOME, so extracting into \$HOME restores in place.

MANIFEST.sha256
    Every file in this generation, relative to this directory:
        sha256sum -c MANIFEST.sha256
EOF

# ---------------------------------------------------------------- manifest
say "manifest"
( cd "$STAGE" && find . -type f ! -name 'MANIFEST.sha256' -printf '%P\0' \
    | sort -z | xargs -0 sha256sum ) > "$STAGE/MANIFEST.sha256" 2>/dev/null
NFILES=$(wc -l < "$STAGE/MANIFEST.sha256")
[ "$NFILES" -gt 0 ] || die "manifest is empty"
ok "$NFILES files checksummed"

STAGE_KB=$(du -sk "$STAGE" | cut -f1)
NEED_KB=$(( STAGE_KB + STAGE_KB/10 ))
if [ "$AVAIL_KB" -lt "$NEED_KB" ]; then
  die "not enough space: need ${NEED_KB} KB, SSD has ${AVAIL_KB} KB"
fi
say "size  $(awk -v k="$STAGE_KB" 'BEGIN{printf "%.2f GB", k/1048576}') staged"

# ---------------------------------------------------------------- push + verify
say "copy to SSD"
BASE=$(t_base)
if [ "$T_MODE" = local ]; then
  mkdir -p "$BASE/$GEN" || die "cannot create $BASE/$GEN"
  rsync -rt --no-perms --no-owner --no-group "$STAGE/" "$BASE/$GEN/" || die "rsync to SSD failed"
else
  t_ssh "mkdir -p $BASE/$GEN" || die "cannot create $BASE/$GEN on $T_HOST"
  rsync -rt --no-perms --no-owner --no-group -e "ssh -o BatchMode=yes -o ConnectTimeout=6" \
    "$STAGE/" "$T_HOST:$BASE/$GEN/" || die "rsync to $T_HOST failed"
fi
ok "copied"

say "verify on SSD"
if [ "$T_MODE" = local ]; then
  VERIFY=$( cd "$BASE/$GEN" && sha256sum -c MANIFEST.sha256 2>&1 ); VRC=$?
else
  VERIFY=$( t_ssh "cd $BASE/$GEN && sha256sum -c MANIFEST.sha256" 2>&1 ); VRC=$?
fi
BAD=$(printf '%s\n' "$VERIFY" | grep -cE 'FAILED|No such file' || true)
if [ "$VRC" -ne 0 ] || [ "$BAD" -gt 0 ]; then
  printf '%s\n' "$VERIFY" | grep -E 'FAILED|No such file' | head -5 | sed 's/^/    /'
  die "verification failed on the SSD ($BAD mismatched) — generation left in place for inspection"
fi
ok "all $NFILES files verified (sha256)"

# ---------------------------------------------------------------- retention
if [ "$KEEP" -gt 0 ]; then
  OLD=$(t_gens | head -n -"$KEEP")
  for g in ${OLD:-}; do
    [ -n "$g" ] || continue
    case "$(basename "$g")" in
      "$GEN_PREFIX"*) : ;;
      *) continue ;;
    esac
    if [ "$T_MODE" = local ]; then rm -rf -- "$g"; else t_ssh "rm -rf -- $g"; fi
    say "prune $(basename "$g")"
  done
fi

# ---------------------------------------------------------------- log + report
say ""
say "saved  $BASE/$GEN"
log_line "OK $GEN files=$NFILES size_kb=$STAGE_KB mode=$T_MODE bundles=$BUNDLED keep=$KEEP"
exit 0
