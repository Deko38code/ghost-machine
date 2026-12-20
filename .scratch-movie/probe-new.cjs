const fs = require('fs');
const base = 'http://10.0.0.210:8081';
(async () => {
  const tr = JSON.parse(fs.readFileSync('tr.json','utf8'));
  const rows = tr.newReleases || [];
  async function probe(r) {
    const id = r.imdb_id || r.id;
    const t0 = Date.now();
    try {
      const res = await fetch(`${base}/api/stream?imdb=${encodeURIComponent(id)}&type=movie`, { signal: AbortSignal.timeout(20000) });
      const j = await res.json().catch(() => ({}));
      return { title: r.title, id, ms: Date.now()-t0, status: res.status,
        provider: j.provider || j.source || null, direct: !!(j.direct || j.url), warming: !!j.warming,
        fallback: j.fallback || null, keys: Object.keys(j).join(',') };
    } catch (e) { return { title: r.title, id, ms: Date.now()-t0, error: e.name + ': ' + e.message }; }
  }
  const out = [];
  for (const r of rows) { const p = await probe(r); out.push(p); console.log(JSON.stringify(p)); }
  const ok = out.filter(o => o.direct).length;
  const warm = out.filter(o => o.warming).length;
  const bad = out.filter(o => o.error || (!o.direct && !o.warming && !o.provider)).length;
  console.log(`\nSUMMARY: ${out.length} titles | direct ${ok} | warming ${warm} | no-source/err ${bad}`);
})();
