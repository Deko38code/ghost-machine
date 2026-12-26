'use strict';

const store = require('./store');
const fit = require('./fit');
const deals = require('./deals');
const harvest = require('./harvest');
const specs = require('./specs');
const { normalizeFormFactor, inferFormFactorFromModel, formFactor } = require('./formfactors');

/**
 * The autoflow. One call takes whatever the user knows — a board model, a URL,
 * a pile of part names — and returns a ranked, reasoned case list plus a cart.
 * Every step is recorded in `trace` so the UI can show the agent working.
 */
async function run(input = {}, opts = {}) {
  const trace = [];
  const t0 = Date.now();
  const step = (name, detail, data) => {
    trace.push({ step: name, detail, at: Date.now() - t0, data: data || undefined });
  };

  // ---------------------------------------------------------- 1. RESOLVE BOARD
  step('resolve_board', 'Identifying the motherboard.');
  const boardRes = await resolveBoard(input.board || input, opts);
  step('resolve_board', boardRes.detail, {
    model: boardRes.board && boardRes.board.model,
    formFactor: boardRes.board && boardRes.board.formFactor,
    confidence: boardRes.confidence,
  });
  if (!boardRes.board) {
    return {
      ok: false,
      error: boardRes.error || 'Could not identify a motherboard.',
      trace,
      hint: 'Pass {board:{model:"B550 EAGLE WIFI6"}} or {board:{formFactor:"MICRO_ATX"}} or {board:{url:"https://..."}}.',
    };
  }

  // ---------------------------------------------------------- 2. RESOLVE BUILD
  step('resolve_build', 'Normalising GPU / cooler / PSU / radiator.');
  const build = resolveBuild(input.build || input);
  step('resolve_build', describeBuild(build), build);

  // ------------------------------------------------------------- 3. CANDIDATES
  step('candidates', 'Filtering the case catalog by mount compatibility.');
  const cases = store.all('cases');
  const fp = fit.resolveBoardFootprint(boardRes.board);
  const supportedFiltered = cases.filter((c) => {
    const sup = fit.normalizeSupported(c);
    if (!sup.length) return true; // keep, engine will mark UNKNOWN
    if (!fp || !fp.formFactorId) return true;
    if (fp.exactOnly) return sup.includes(fp.formFactorId);
    return sup.includes(fp.formFactorId);
  });
  step('candidates', `${supportedFiltered.length} of ${cases.length} catalog cases can mount this board.`);

  // -------------------------------------------------------------- 4. EVALUATE
  step('evaluate', 'Running deterministic clearance checks.');
  let results = supportedFiltered.map((c) => ({
    case: c,
    fit: fit.evaluate(boardRes.board, c, build, opts.fit || {}),
  }));

  if (input.budgetUsd) {
    results = results.map((r) => ({
      ...r,
      budget: r.case.priceUsd == null ? 'unknown'
        : r.case.priceUsd <= input.budgetUsd ? 'within'
        : 'over',
    }));
  }

  const ranked = fit.rank(results);
  const viable = ranked.filter((r) => r.fit.verdict !== fit.VERDICT.NO_FIT);
  step('evaluate',
    `${ranked.filter((r) => r.fit.verdict === 'FIT_VERIFIED').length} verified fit(s), `
    + `${ranked.filter((r) => r.fit.verdict === 'FIT_TIGHT').length} tight, `
    + `${ranked.filter((r) => r.fit.verdict === 'UNKNOWN').length} unconfirmed, `
    + `${ranked.filter((r) => r.fit.verdict === 'NO_FIT').length} rejected.`);

  // -------------------------------------------------------------- 5. DEAL LINKS
  const limit = Math.max(1, Math.min(input.limit || 8, 20));
  const top = viable.slice(0, limit);
  step('deals', 'Building retailer links' + (input.liveDeals ? ' and pulling live prices.' : '.'));
  const withDeals = await Promise.all(top.map(async (r) => {
    let deal = null;
    try {
      deal = await deals.shop(r.case, {
        regions: input.regions || ['US'],
        live: Boolean(input.liveDeals),
        adapters: input.adapters,
      });
    } catch (err) {
      deal = { error: err.message, links: deals.links(`${r.case.brand} ${r.case.model}`, { regions: input.regions || ['US'] }) };
    }
    return { ...r, deal };
  }));

  // -------------------------------------------------------------- 6. RECOMMEND
  const best = withDeals[0] || null;
  step('recommend', best
    ? `Recommendation: ${best.case.brand} ${best.case.model} — ${best.fit.verdictLabel}.`
    : 'No catalog case passed the checks.');

  return {
    ok: true,
    board: boardRes.board,
    boardConfidence: boardRes.confidence,
    build,
    summary: {
      candidates: cases.length,
      mountable: supportedFiltered.length,
      viable: viable.length,
      verified: ranked.filter((r) => r.fit.verdict === 'FIT_VERIFIED').length,
    },
    best: best && shapeResult(best),
    results: withDeals.map(shapeResult),
    rejected: ranked.filter((r) => r.fit.verdict === 'NO_FIT').slice(0, 10).map((r) => ({
      id: r.case.id,
      brand: r.case.brand,
      model: r.case.model,
      reason: r.fit.reason,
    })),
    trace,
    elapsedMs: Date.now() - t0,
  };
}

function shapeResult(r) {
  return {
    id: r.case.id,
    brand: r.case.brand,
    model: r.case.model,
    priceUsd: r.case.priceUsd ?? null,
    formFactors: fit.normalizeSupported(r.case),
    verdict: r.fit.verdict,
    verdictLabel: r.fit.verdictLabel,
    reason: r.fit.reason,
    mountingConfidence: r.fit.mountingConfidence,
    tightestMarginMm: r.fit.tightestMarginMm,
    margins: r.fit.margins,
    checks: r.fit.checks,
    warnings: r.fit.warnings.map((w) => w.detail),
    unknowns: r.fit.unknownFields.map((u) => u.label),
    confidence: r.case.confidence || 'listed',
    sourceUrl: r.case.sourceUrl || null,
    specs: {
      maxGpuLengthMm: r.case.maxGpuLengthMm ?? null,
      maxCpuCoolerHeightMm: r.case.maxCpuCoolerHeightMm ?? null,
      maxPsuLengthMm: r.case.maxPsuLengthMm ?? null,
      radiatorSupport: r.case.radiatorSupport || [],
      expansionSlots: r.case.expansionSlots ?? null,
      dimensions: [r.case.heightMm, r.case.lengthMm, r.case.widthMm],
      rearPanel: r.case.rearPanel || null,
    },
    deal: r.deal || null,
    budget: r.budget || null,
  };
}

/**
 * Work out which board the user means, in order of trust:
 *   1. exact catalog id
 *   2. catalog model match
 *   3. live harvest of a supplier URL
 *   4. form factor stated outright
 *   5. model-name inference (chipset suffix convention)
 */
async function resolveBoard(input) {
  const catalog = store.all('boards');
  const q = input.board || input;

  if (q.id) {
    const hit = catalog.find((b) => b.id === q.id);
    if (hit) return { board: hit, confidence: 'catalog', detail: `Found ${hit.brand} ${hit.model} in the catalog.` };
  }

  const model = q.model || q.boardModel || (typeof q === 'string' ? q : null);
  if (model) {
    const needle = String(model).toLowerCase().replace(/\s+/g, ' ').trim();
    const scored = catalog
      .map((b) => ({ b, score: similarity(`${b.brand} ${b.model}`.toLowerCase(), needle) }))
      .sort((a, z) => z.score - a.score);
    if (scored.length && scored[0].score >= 0.62) {
      const hit = scored[0].b;
      return {
        board: hit,
        confidence: scored[0].score >= 0.92 ? 'catalog-exact' : 'catalog-fuzzy',
        detail: `Matched "${model}" to ${hit.brand} ${hit.model} (${Math.round(scored[0].score * 100)}% name match).`,
        alternatives: scored.slice(1, 4).filter((s) => s.score > 0.45).map((s) => s.b.model),
      };
    }
  }

  if (q.url) {
    const r = await harvest.harvestUrl(q.url);
    if (r.ok && r.kind === 'board') {
      const ff = q.formFactor
        ? normalizeFormFactor(q.formFactor)
        : (r.record.formFactor || inferFormFactorFromModel(r.model));
      const board = {
        id: r.id,
        brand: r.brand,
        model: r.model,
        formFactor: ff,
        sourceUrl: r.sourceUrl,
        confidence: ff ? 'harvested' : 'partial',
        harvestedAt: new Date().toISOString(),
      };
      return { board, confidence: 'harvested', detail: `Harvested ${r.brand} ${r.model} from ${r.sourceUrl}.` };
    }
    return { board: null, error: `Could not harvest a motherboard from ${q.url} (${r.error || 'no specs found'}).` };
  }

  const ffInput = q.formFactor || q.boardFormFactor;
  if (ffInput) {
    const ff = normalizeFormFactor(ffInput);
    if (ff) {
      const meta = formFactor(ff);
      return {
        board: {
          id: `generic-${ff.toLowerCase()}`,
          brand: 'Generic',
          model: `${meta.label} board`,
          formFactor: ff,
          antennaJacks: q.antennaJacks ?? 0,
          confidence: 'declared',
        },
        confidence: 'declared',
        detail: `Using declared form factor ${meta.label} (${meta.rearEdgeMm}×${meta.depthMm} mm, ${meta.holes} standoffs).`,
      };
    }
    return { board: null, error: `Unrecognised form factor "${ffInput}".` };
  }

  return { board: null, error: 'No motherboard given.' };
}

/** Normalise a build description into numbers the engine can compare. */
function resolveBuild(input = {}) {
  const out = {};
  const gpus = store.all('gpus');
  const coolers = store.all('coolers');
  const psus = store.all('psus');

  const gpu = input.gpu || (input.gpuLengthMm != null ? { lengthMm: input.gpuLengthMm } : null);
  if (gpu) {
    if (typeof gpu === 'string') {
      const hit = matchByName(gpus, gpu);
      out.gpu = hit ? pick(hit, ['id', 'brand', 'model', 'lengthMm', 'slots', 'recommendedPsuW']) : { name: gpu };
    } else if (gpu.id) {
      const hit = gpus.find((g) => g.id === gpu.id);
      out.gpu = hit ? pick(hit, ['id', 'brand', 'model', 'lengthMm', 'slots', 'recommendedPsuW']) : { ...gpu };
    } else if (!gpu.lengthMm && gpu.name) {
      // Parsed from free text ("rtx 3060") — try to resolve real dimensions.
      const hit = matchByName(gpus, gpu.name);
      out.gpu = hit
        ? pick(hit, ['id', 'brand', 'model', 'lengthMm', 'slots', 'recommendedPsuW'])
        : { ...gpu };
    } else {
      out.gpu = { ...gpu };
    }
  }

  const cooler = input.cooler || (input.coolerHeightMm != null ? { heightMm: input.coolerHeightMm } : null);
  if (cooler) {
    if (typeof cooler === 'string') {
      const hit = matchByName(coolers, cooler);
      out.cooler = hit ? pick(hit, ['id', 'brand', 'model', 'heightMm', 'tdpW', 'type']) : { name: cooler };
    } else if (cooler.id) {
      const hit = coolers.find((c) => c.id === cooler.id);
      out.cooler = hit ? pick(hit, ['id', 'brand', 'model', 'heightMm', 'tdpW', 'type']) : { ...cooler };
    } else if (!cooler.heightMm && cooler.name) {
      const hit = matchByName(coolers, cooler.name);
      out.cooler = hit ? pick(hit, ['id', 'brand', 'model', 'heightMm', 'tdpW', 'type']) : { ...cooler };
    } else {
      out.cooler = { ...cooler };
    }
  }

  const psu = input.psu || (input.psuLengthMm != null ? { lengthMm: input.psuLengthMm } : null);
  if (psu) {
    if (typeof psu === 'string') {
      const hit = matchByName(psus, psu);
      out.psu = hit ? pick(hit, ['id', 'brand', 'model', 'lengthMm', 'watts', 'formFactor']) : { name: psu };
    } else if (psu.id) {
      const hit = psus.find((p) => p.id === psu.id);
      out.psu = hit ? pick(hit, ['id', 'brand', 'model', 'lengthMm', 'watts', 'formFactor']) : { ...psu };
    } else if (!psu.lengthMm && !psu.watts && psu.name) {
      const hit = matchByName(psus, psu.name);
      out.psu = hit ? pick(hit, ['id', 'brand', 'model', 'lengthMm', 'watts', 'formFactor']) : { ...psu };
    } else {
      out.psu = { ...psu };
    }
  }

  if (input.radiator) out.radiator = { ...input.radiator };
  if (input.storage) out.storage = { ...input.storage };
  return out;
}

/** Loose natural-language build parse: "rtx 3060, 240mm aio, 750w psu". */
function parseBuildText(text) {
  const out = {};
  const s = String(text || '');
  const gpu = s.match(/\b(rtx|gtx|rx)\s?(\d{4})\s?(ti|super|xt|xtx)?\b/i);
  if (gpu) out.gpu = { name: `${gpu[1].toUpperCase()} ${gpu[2]}${gpu[3] ? ' ' + gpu[3].toUpperCase() : ''}` };
  const aio = s.match(/\b(120|240|280|360|420)\s?mm\s?(aio|rad|radiator|liquid)/i);
  if (aio) out.radiator = { frontMm: parseInt(aio[1], 10) };
  const tower = s.match(/\b(\d{2,3})\s?mm\s?(air\s?cooler|tower|cooler)\b/i);
  if (tower) out.cooler = { heightMm: parseInt(tower[1], 10) };
  const psu = s.match(/\b(\d{3,4})\s?w(att)?\b/i);
  if (psu) out.psu = { watts: parseInt(psu[1], 10) };
  const gpuLen = s.match(/gpu\s?(?:length\s?)?(\d{3})\s?mm/i);
  if (gpuLen) out.gpu = { ...(out.gpu || {}), lengthMm: parseInt(gpuLen[1], 10) };
  return out;
}

function tokensOf(s) {
  return new Set(String(s).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((t) => t.length > 1));
}

/**
 * How well a product name answers a search query.
 * Coverage of the QUERY tokens matters, not Jaccard — a catalog name carries
 * brand and variant words the user never typed ("GeForce", "Founders"), and
 * Jaccard punishes those until nothing matches.
 */
function queryCoverage(name, query) {
  const nt = tokensOf(name);
  const qt = tokensOf(query);
  if (!qt.size) return 0;
  let hit = 0;
  for (const t of qt) if (nt.has(t)) hit++;
  const cover = hit / qt.size;
  const nCompact = String(name).toLowerCase().replace(/[^a-z0-9]/g, '');
  const qCompact = String(query).toLowerCase().replace(/[^a-z0-9]/g, '');
  const contiguous = qCompact && nCompact.includes(qCompact) ? 1 : 0;
  return cover * 0.85 + contiguous * 0.15;
}

function matchByName(rows, needle) {
  const q = String(needle);
  const qTokens = tokensOf(q);
  let best = null;
  let bestScore = 0;
  let bestExtra = Infinity;

  for (const r of rows) {
    const name = `${r.brand || ''} ${r.model || ''}`;
    const s = queryCoverage(name, q);
    if (s < 0.8) continue;
    // Prefer the tightest name when scores tie: "rtx 3060" must resolve to the
    // 3060, not the 3060 Ti that happens to share the same card length.
    const rTokens = tokensOf(name);
    let extra = 0;
    for (const t of rTokens) if (!qTokens.has(t)) extra++;
    if (s > bestScore + 0.02 || (s >= bestScore - 0.02 && extra < bestExtra)) {
      best = r;
      bestScore = Math.max(s, bestScore);
      bestExtra = extra;
    }
  }
  return bestScore >= 0.8 ? best : null;
}

function pick(obj, keys) {
  const out = {};
  for (const k of keys) if (obj[k] !== undefined) out[k] = obj[k];
  return out;
}

/** Cheap token-overlap similarity, good enough for part names. */
function similarity(a, b) {
  const norm = (v) => String(v).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const A = norm(a);
  const B = norm(b);
  if (!A || !B) return 0;
  if (A === B) return 1;
  if (A.includes(B) || B.includes(A)) return 0.94;
  const at = new Set(A.split(' ').filter((t) => t.length > 1));
  const bt = new Set(B.split(' ').filter((t) => t.length > 1));
  let inter = 0;
  for (const t of at) if (bt.has(t)) inter++;
  const union = at.size + bt.size - inter;
  return union ? inter / union : 0;
}

function describeBuild(build) {
  const bits = [];
  const label = (part, unit) => part.model || part.name
    || (part[unit] != null ? `${part[unit]} mm` : 'unresolved');
  if (build.gpu) bits.push(`GPU ${label(build.gpu, 'lengthMm')}`);
  if (build.cooler) bits.push(`cooler ${label(build.cooler, 'heightMm')}`);
  if (build.psu) bits.push(`PSU ${label(build.psu, 'lengthMm')}${build.psu.watts ? ` (${build.psu.watts} W)` : ''}`);
  if (build.radiator) {
    const r = build.radiator;
    bits.push(`front ${r.frontMm || '?'} mm rad`);
  }
  if (!bits.length) return 'no clearance constraints supplied — form factor only';
  if (build.gpu && !build.gpu.lengthMm) bits.push('(GPU length unknown — only slot count checked)');
  return bits.join(' · ');
}

module.exports = { run, resolveBoard, resolveBuild, parseBuildText, similarity, shapeResult };
