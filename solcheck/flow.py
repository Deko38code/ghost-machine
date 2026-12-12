#!/usr/bin/env python3
import json, urllib.request, time
HUB="DUcZCJLj8mbqLV58TzdfFrVAdeNoTKwAu5ykRt3RysRZ"
DEP="7ncGa8Y9pBeMzCcMSPdw7KGVTnSb3SCmngArpuPkuf6M"
RPCS=["https://api.mainnet-beta.solana.com","https://solana-rpc.publicnode.com","https://solana.drpc.org"]
def rpc(m,p):
    body={"jsonrpc":"2.0","id":1,"method":m,"params":p}
    for u in RPCS:
        try:
            req=urllib.request.Request(u,json.dumps(body).encode(),{"Content-Type":"application/json","User-Agent":"Mozilla/5.0"})
            r=json.loads(urllib.request.urlopen(req,timeout=25).read().decode())
            if "result" in r: return r["result"]
        except Exception as e: last=str(e)
        time.sleep(0.3)
    return {"__err":locals().get("last","err")}

print("DEPLOYER balance:", rpc("getBalance",[DEP]))
print("DEPLOYER sigs:", len(rpc("getSignaturesForAddress",[DEP,{"limit":5}]) or []))

sigs=rpc("getSignaturesForAddress",[HUB,{"limit":60}]);
ins=outs=0; outbig=[]; inbig=[]
if isinstance(sigs,list):
    for s in sigs:
        tx=rpc("getTransaction",[s["signature"],{"encoding":"jsonParsed","maxSupportedTransactionVersion":0}])
        if not isinstance(tx,dict) or "transaction" not in tx: continue
        meta=tx.get("meta") or {}; msg=tx["transaction"]["message"]
        keys=[k["pubkey"] if isinstance(k,dict) else k for k in msg.get("accountKeys",[])]
        pre=meta.get("preBalances",[]); postv=meta.get("postBalances",[])
        hub_i = keys.index(HUB) if HUB in keys else -1
        if hub_i<0 or hub_i>=len(pre): continue
        d=(postv[hub_i]-pre[hub_i])/1e9
        if d>0: ins+=1
        else:
            outs+=1
            if abs(d)>0.05: outbig.append((round(d,3), s.get("blockTime")))
    print(f"HUB over {len(sigs)} sigs: inbound {ins} · outbound {outs}")
    print("largest outbound (SOL, time):", sorted(outbig)[:10])
