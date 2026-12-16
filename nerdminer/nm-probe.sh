#!/usr/bin/env bash
# Read-only NerdMiner probe: identify chip + flash, then back up the whole flash.
# Nothing is written to the device except the bootloader reset esptool always does.
set -u
ESP=~/.venvs/esptool/bin/esptool
PORT=/dev/ttyUSB0
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
OUT=~/nerdminer/backups/nm-$STAMP
mkdir -p "$OUT"

echo "== chip =="
$ESP -p $PORT --baud 115200 chip-id 2>&1 | tee "$OUT/chip-id.txt" | grep -viE 'password|secret'
echo "== flash =="
$ESP -p $PORT --baud 115200 flash-id 2>&1 | tee "$OUT/flash-id.txt" | grep -viE 'password|secret'

SIZE_BYTES=$(sed -n 's/.*Detected flash size: *\([0-9]\+\) *\(MB\|KB\).*/\1 \2/p' "$OUT/flash-id.txt" | tail -1)
case "$SIZE_BYTES" in
  *MB) LEN=$(( ${SIZE_BYTES% MB} * 1048576 ));;
  *KB) LEN=$(( ${SIZE_BYTES% KB} * 1024 ));;
  *)   LEN=4194304; echo "flash size not parsed, assuming 4MB";;
esac
HEX=$(printf '0x%X' "$LEN")

echo "== backing up $HEX bytes -> $OUT/full-flash.bin =="
$ESP -p $PORT --baud 460800 read-flash 0x0 "$HEX" "$OUT/full-flash.bin" 2>&1 | tail -3
sha256sum "$OUT/full-flash.bin" | tee "$OUT/sha256.txt"
ls -l "$OUT"
echo "BACKUP_DIR=$OUT"
