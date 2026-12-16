#!/usr/bin/env bash
# Reload the Lenovo origin so PM2 re-reads ecosystem.config.js (the resolver).
set -u
cd /home/ghost/cine-vault-live-20261129 || exit 1
pm2 startOrReload ecosystem.config.js --only cinevault --update-env >/dev/null 2>&1
sleep 4

pid=$(pm2 jlist 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const p=JSON.parse(s).find(x=>x.name==="cinevault");console.log(p.pm2_env.status, p.pid, p.pm2_env.restart_time)})')
set -- $pid
echo "status=$1 pid=$2 restarts=$3"

echo "live=$(tr '\0' '\n' < "/proc/$2/environ" 2>/dev/null | grep -m1 '^STALKERHEK_BASE=')"

line=$(pm2 logs cinevault --nostream --lines 60 2>/dev/null | grep -m1 'STALKERHEK_BASE ' | sed 's/^.*STALKERHEK_BASE/STALKERHEK_BASE/')
echo "resolver=${line:-<not seen>}"

echo "http=$(curl -s -o /dev/null -w '%{http_code}' --max-time 8 http://127.0.0.1:8081/)"

code=$(curl -s --max-time 25 -o /tmp/.cv-pl.$$ -w '%{http_code}' 'http://127.0.0.1:8081/api/stalkerhek-proxy?url=/iptv')
ch=$(grep -c '^#EXTINF' /tmp/.cv-pl.$$ 2>/dev/null || echo 0)
rm -f /tmp/.cv-pl.$$
echo "iptv=$code channels=$ch"
