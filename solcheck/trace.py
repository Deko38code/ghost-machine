#!/usr/bin/env python3
import json, urllib.request, time

HUB = "DUcZCJLj8mbqLV58TzdfFrVAdeNoTKwAu5ykRt3RysRZ"
RPCS = ["https://api.mainnet-beta.solana.com",
        "https://solana-rpc.publicnode.com",
        "https://solana.drpc.org"]

def post(url, body, timeout=25):
    req = urllib.request.Request(url, json.dumps(body).encode(),
        {"Content-Type":"application/json","User-Agent":"Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode())

def rpc(method, params):
    body={"jsonrpc":"2.0","id":1,"method":method,"params":params}
    for u in RPCS:
        try:
            res=post(u,body)
            if "result" in res: return res["result"]
        except Exception as e:
            last=str(e)
        time.sleep(0.4)
    return {"__err":last}

def get(url, timeout=25):
    req=urllib.request.Request(url, headers={"User-Agent":"Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read().decode())
    except Exception as e:
        return {"__err":str(e)}

sigs = rpc("getSignaturesForAddress",[HUB,{"limit":12}])
print("== HUB recent tx decoded ==")
if not isinstance(sigs,list):
    print(sigs); raise SystemExit
for s in sigs:
    sg=s["signature"]
    tx=rpc("getTransaction",[sg,{"encoding":"jsonParsed","maxSupportedTransactionVersion":0}])
    if not isinstance(tx,dict) or "transaction" not in tx:
        print(sg[:16],"-> no tx"); time.sleep(0.2); continue
    meta=tx.get("meta") or {}
    msg=tx["transaction"]["message"]
    keys=[k["pubkey"] if isinstance(k,dict) else k for k in msg.get("accountKeys",[])]
    pre=meta.get("preBalances",[]); post_=meta.get("postBalances",[])
    # net deltas in SOL
    deltas=[]
    for i,k in enumerate(keys):
        if i>=len(pre) or i>=len(post_): continue
        d=(post_[i]-pre[i])/1e9
        if abs(d)>0.0001:
            deltas.append((k[:10], round(d,5)))
    # describe instructions
    insts=msg.get("instructions",[])
    desc=[]
    for ix in insts:
        pid=ix.get("programId","")
        kind=ix.get("parsed",{}).get("type") if isinstance(ix.get("parsed"),dict) else (ix.get("program") or "")
        info=ix.get("parsed",{}).get("info",{}) if isinstance(ix.get("parsed"),dict) else {}
        d={"prog":pid[:12],"kind":kind}
        if info:
            d["src"]=(info.get("source") or "")[:10]
            d["dst"]=(info.get("destination") or "")[:10]
            d["amt"]=info.get("lamports") or info.get("amount")
        desc.append(d)
    print(f"\n{sg[:20]} slot {tx['slot']} t {tx['blockTime']}")
    print("  deltas:", deltas)
    print("  ix:", desc[:5])

print("\n== DEX (retry with UA) ==")
dex=get(f"https://api.dexscreener.com/latest/dex/tokens/Bj2eMQrPiW4BDgmYtmppFfuJbrXYMJGVSCup8G7dpump")
print(json.dumps(dex)[:300] if "__err" in dex else len(dex.get("pairs",[])))
if "pairs" in dex:
    for p in dex["pairs"][:2]:
        print(json.dumps({"px":p.get("priceUsd"),"liq":(p.get("liquidity")or{}).get("usd"),
            "fdv":p.get("fdv"),"chg":p.get("priceChange"),"vol24":(p.get("volume")or{}).get("h24")}))
