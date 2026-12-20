const { resolveVidnest } = require('/home/ghost/cine-vault-live/vidnest-resolver');
const ids = process.argv.slice(2);
(async () => {
  for (const id of ids) {
    const t0 = Date.now();
    let out = 'ERR';
    try {
      const r = await Promise.race([
        resolveVidnest(id, 'movie'),
        new Promise(r2 => setTimeout(() => r2({ __timeout: true }), 20000))
      ]);
      if (r && r.__timeout) out = 'TIMEOUT>20s';
      else if (r && r.url) out = 'HIT ' + r.url.slice(0, 70);
      else out = 'MISS ' + JSON.stringify(r).slice(0, 120);
    } catch (e) { out = 'ERR ' + e.message; }
    console.log(id, (Date.now() - t0) + 'ms', out);
  }
})();
