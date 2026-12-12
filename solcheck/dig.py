#!/usr/bin/env python3
import json, urllib.request, time, sys

MINT = "Bj2eMQrPiW4BDgmYtmppFfuJbrXYMJGVSCup8G7dpump"
HUB  = "DUcZCJLj8mbqLV58TzdfFrVAdeNoTKwAu5ykRt3RysRZ"
RPCS = ["https://api.mainnet-beta.solana.com",
        "https://solana-rpc.publicnode.com",
        "https://solana.drpc.org"]

def get(url, data=None, timeout=20):
    req = urllib.request.Request(url)
    if data is not None:
        req.add_header("Content-Type", "application/json")
        raw = json.dumps(data).encode()
    else:
        raw = None
    try:
        with urllib.request.urlopen(req, raw, timeout=timeout) as r:
            return json.loads(r.read().decode())
    except Exception as e:
        return {"__err": str(e)}

def rpc(method, params):
    body = {"jsonrpc":"2.0","id":1,"method":method,"params":params}
    for u in RPCS:
        res = get(u, body)
        if "__err" not in res and "result" in res:
            return res["result"]
        last = res
        time.sleep(0.4)
    return {"__err": last}

print("== RPC ==")
bal = rpc("getBalance", [HUB])
print("HUB balance:", bal)
time.sleep(0.3)
sigs = rpc("getSignaturesForAddress", [HUB, {"limit": 15}])
if isinstance(sigs, list):
    print(f"HUB recent sigs: {len(sigs)}")
    for s in sigs[:10]:
        print(" ", s.get("signature","")[:20], "slot", s.get("slot"), "t", s.get("blockTime"), "err", bool(s.get("err")))
else:
    print("HUB sigs:", sigs)
time.sleep(0.3)
acct = rpc("getAccountInfo", [MINT, {"encoding":"jsonParsed"}])
print("MINT acct:", json.dumps(acct)[:600])

print("\n== DEXSCREENER ==")
dex = get(f"https://api.dexscreener.com/latest/dex/tokens/{MINT}")
if "pairs" in dex and dex["pairs"]:
    for p in dex["pairs"][:3]:
        print(json.dumps({
            "dex": p.get("dexId"), "pair": p.get("pairAddress"),
            "priceUsd": p.get("priceUsd"),
            "liq": (p.get("liquidity") or {}).get("usd"),
            "fdv": p.get("fdv"), "mcap": p.get("marketCap"),
            "chg": p.get("priceChange"), "vol24": (p.get("volume") or {}).get("h24"),
        }, indent=1))
else:
    print("dex:", json.dumps(dex)[:400])

print("\n== RUGCHECK ==")
rc = get(f"https://api.rugcheck.xyz/v1/tokens/{MINT}/report")
if "token" in rc or "creator" in rc:
    print("creator:", rc.get("creator"), rc.get("creatorName"))
    print("mintAuthority:", rc.get("token",{}).get("mintAuthority"), "freeze:", rc.get("token",{}).get("freezeAuthority"))
    print("lpLockedPct:", (rc.get("markets") or [{}])[0].get("lp",{}).get("lpLockedPct") if rc.get("markets") else None)
    print("risks:", [r.get("name") for r in rc.get("risks",[])])
    tops = rc.get("topHolders", [])[:12]
    for h in tops:
        print("  holder", (h.get("owner") or h.get("address",""))[:12], h.get("pct"), "%", "insider" if h.get("insider") else "")
else:
    print("rugcheck:", json.dumps(rc)[:400])
