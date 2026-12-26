#!/usr/bin/env node
'use strict';

/**
 * Seed the catalog.
 *
 * Board and case records are HARVESTED LIVE from manufacturer spec pages, so
 * every number carries a sourceUrl you can click. Anything we cannot harvest
 * is either left null (the engine then says "cannot confirm") or supplied with
 * an explicit `confidence` marker. Nothing is invented and marked verified.
 */

const store = require('../lib/store');
const harvest = require('../lib/harvest');
const specsLib = require('../lib/specs');
const { inferFormFactorFromModel } = require('../lib/formfactors');

function specsId(brand, model) {
  return specsLib.deriveId(brand, model);
}

const BOARDS = [
  ['gigabyte', 'https://www.gigabyte.com/Motherboard/B550-EAGLE-WIFI6/sp'],
  ['gigabyte', 'https://www.gigabyte.com/Motherboard/B550-EAGLE/sp'],
  ['gigabyte', 'https://www.gigabyte.com/Motherboard/B550-AORUS-ELITE/sp'],
  ['gigabyte', 'https://www.gigabyte.com/Motherboard/B550-AORUS-PRO/sp'],
  ['gigabyte', 'https://www.gigabyte.com/Motherboard/B550M-DS3H/sp'],
  ['gigabyte', 'https://www.gigabyte.com/Motherboard/B550M-AORUS-PRO-P/sp'],
  ['gigabyte', 'https://www.gigabyte.com/Motherboard/B550I-AORUS-PRO-AX/sp'],
  ['gigabyte', 'https://www.gigabyte.com/Motherboard/B650-EAGLE-AX/sp'],
  ['gigabyte', 'https://www.gigabyte.com/Motherboard/X570-AORUS-ELITE/sp'],
  ['gigabyte', 'https://www.gigabyte.com/Motherboard/B760M-DS3H-AX/sp'],
];

const CASES = {
  fractal: [
    'https://www.fractal-design.com/products/cases/pop-series/pop-2-air/pop-2-air-black-tg-rgb',
    'https://www.fractal-design.com/products/cases/pop-series/pop-2-vision/pop-2-vision-black-rgb',
    'https://www.fractal-design.com/products/cases/meshify-series/meshify-3/meshify-3-ambience-pro-rgb-black-tg-light-tint',
    'https://www.fractal-design.com/products/cases/meshify-series/meshify-3-xl/meshify-3-xl-ambience-pro-rgb-black-tg-light-tint',
    'https://www.fractal-design.com/products/cases/north-series/north-xl-momentum-edition/north-xl-momentum-edition',
    'https://www.fractal-design.com/products/cases/torrent-series/torrent-2',
    'https://www.fractal-design.com/products/cases/define-series/define-one/define-one-light-solid',
    'https://www.fractal-design.com/products/cases/epoch-series/epoch-xl/epoch-xl-white-tg-clear-tint',
    'https://www.fractal-design.com/products/cases/era-series/era-2/era-2-charcoal-gray',
    'https://www.fractal-design.com/products/cases/terra-series/terra',
  ],
  'lian-li': [
    'https://lian-li.com/product/lancool-217',
    'https://lian-li.com/product/lancool-207',
    'https://lian-li.com/product/o11-dynamic-mini-v2',
    'https://lian-li.com/product/o11-vision-compact',
    'https://lian-li.com/product/a3-matx',
    'https://lian-li.com/product/vector-v100',
    'https://lian-li.com/product/b4-matx',
    'https://lian-li.com/product/sup-01',
  ],
  corsair: [
    'https://www.corsair.com/us/en/p/pc-cases/cc-9011200-ww/4000d-airflow-tempered-glass-mid-tower-atx-case-black',
    'https://www.corsair.com/us/en/p/pc-cases/cc-9011210-ww/5000d-airflow-tempered-glass-mid-tower-atx-case-black',
    'https://www.corsair.com/us/en/p/pc-cases/cc-9011198-ww/4000d-tempered-glass-mid-tower-atx-case-black',
  ],
};

/**
 * Boards we know by model name. Form factor comes from the vendor naming
 * convention (M suffix = micro-ATX, I suffix = mini-ITX, bare = ATX), and the
 * footprint comes from the form-factor standard itself — ATX is 305x244 mm by
 * definition, not by measurement. Marked `listed-spec` so it is clearly
 * distinguishable from a page we actually read.
 */
const CURATED_BOARDS = [
  ['GIGABYTE', 'B550 AORUS MASTER', 'ATX', 'AM4', 'B550', false],
  ['GIGABYTE', 'B550 AORUS PRO AC', 'ATX', 'AM4', 'B550', true],
  ['GIGABYTE', 'B550 AORUS ELITE', 'ATX', 'AM4', 'B550', false],
  ['GIGABYTE', 'B550 AORUS ELITE AX', 'ATX', 'AM4', 'B550', true],
  ['GIGABYTE', 'B550 GAMING X', 'ATX', 'AM4', 'B550', false],
  ['GIGABYTE', 'B550 UD AC', 'ATX', 'AM4', 'B550', true],
  ['GIGABYTE', 'B550M DS3H', 'MICRO_ATX', 'AM4', 'B550', false],
  ['GIGABYTE', 'B550M AORUS PRO', 'MICRO_ATX', 'AM4', 'B550', false],
  ['GIGABYTE', 'B550M AORUS PRO AX', 'MICRO_ATX', 'AM4', 'B550', true],
  ['GIGABYTE', 'B550M K', 'MICRO_ATX', 'AM4', 'B550', false],
  ['GIGABYTE', 'B550M S2H', 'MICRO_ATX', 'AM4', 'B550', false],
  ['GIGABYTE', 'B550I AORUS PRO AX', 'MINI_ITX', 'AM4', 'B550', true],
  ['GIGABYTE', 'B650 EAGLE AX', 'ATX', 'AM5', 'B650', true],
  ['GIGABYTE', 'B650M DS3H', 'MICRO_ATX', 'AM5', 'B650', false],
  ['GIGABYTE', 'B650I AORUS ULTRA', 'MINI_ITX', 'AM5', 'B650', true],
  ['ASUS', 'ROG STRIX B550-F GAMING', 'ATX', 'AM4', 'B550', false],
  ['ASUS', 'TUF GAMING B550-PLUS', 'ATX', 'AM4', 'B550', false],
  ['ASUS', 'PRIME B550M-A', 'MICRO_ATX', 'AM4', 'B550', false],
  ['ASUS', 'ROG STRIX B550-I GAMING', 'MINI_ITX', 'AM4', 'B550', false],
  ['MSI', 'MAG B550 TOMAHAWK', 'ATX', 'AM4', 'B550', false],
  ['MSI', 'B550M PRO-VDH WIFI', 'MICRO_ATX', 'AM4', 'B550', true],
  ['MSI', 'MPG B550I GAMING EDGE WIFI', 'MINI_ITX', 'AM4', 'B550', true],
  ['ASRock', 'B550 STEEL LEGEND', 'ATX', 'AM4', 'B550', false],
  ['ASRock', 'B550M PRO4', 'MICRO_ATX', 'AM4', 'B550', false],
  ['ASRock', 'B550M-ITX/ac', 'MINI_ITX', 'AM4', 'B550', true],
];

/** Facts that a spec page cannot give us, sourced from the owner directly. */
const BOARD_OVERRIDES = {
  'gigabyte-b550-eagle-wifi6': {
    antennaJacks: 1,
    wifi: true,
    notes: 'Onboard RTL8851BE WiFi 6 in M2_WIFI, 1T1R, one rear antenna jack. '
      + 'Owner-confirmed: a straight stick antenna was fouled by the top panel lip in a recessed-frame case.',
  },
  'gigabyte-b550-eagle': { antennaJacks: 0, wifi: false },
};

const CASE_OVERRIDES = {
  'corsair-4000d-airflow': {
    rearPanel: {
      style: 'recessed',
      knownIssue: 'owner-reported: rear WiFi antenna levered by the top panel lip',
    },
    notes: 'Rear frame is recessed with the top panel finishing above the I/O cutout. '
      + 'Owner hit this directly with a B550 EAGLE WIFI6 antenna.',
  },
};

const GPUS = [
  { id: 'nvidia-rtx-4090-fe', brand: 'NVIDIA', model: 'GeForce RTX 4090 (Founders)', lengthMm: 304, slots: 3, recommendedPsuW: 850 },
  { id: 'nvidia-rtx-4080-super-fe', brand: 'NVIDIA', model: 'GeForce RTX 4080 SUPER (Founders)', lengthMm: 310, slots: 3, recommendedPsuW: 750 },
  { id: 'nvidia-rtx-4070-ti-super', brand: 'NVIDIA', model: 'GeForce RTX 4070 Ti SUPER', lengthMm: 305, slots: 3, recommendedPsuW: 700 },
  { id: 'nvidia-rtx-4070-super-fe', brand: 'NVIDIA', model: 'GeForce RTX 4070 SUPER (Founders)', lengthMm: 244, slots: 2, recommendedPsuW: 650 },
  { id: 'nvidia-rtx-4070-fe', brand: 'NVIDIA', model: 'GeForce RTX 4070 (Founders)', lengthMm: 244, slots: 2, recommendedPsuW: 650 },
  { id: 'nvidia-rtx-3080-fe', brand: 'NVIDIA', model: 'GeForce RTX 3080 (Founders)', lengthMm: 285, slots: 2, recommendedPsuW: 750 },
  { id: 'nvidia-rtx-3070-fe', brand: 'NVIDIA', model: 'GeForce RTX 3070 (Founders)', lengthMm: 242, slots: 2, recommendedPsuW: 650 },
  { id: 'nvidia-rtx-3060-ti-fe', brand: 'NVIDIA', model: 'GeForce RTX 3060 Ti (Founders)', lengthMm: 242, slots: 2, recommendedPsuW: 600 },
  { id: 'nvidia-rtx-3060-12gb', brand: 'NVIDIA', model: 'GeForce RTX 3060 12GB', lengthMm: 242, slots: 2, recommendedPsuW: 550 },
  { id: 'amd-rx-7900-xtx', brand: 'AMD', model: 'Radeon RX 7900 XTX', lengthMm: 287, slots: 3, recommendedPsuW: 800 },
  { id: 'amd-rx-7800-xt', brand: 'AMD', model: 'Radeon RX 7800 XT', lengthMm: 267, slots: 2, recommendedPsuW: 700 },
  { id: 'amd-rx-6700-xt', brand: 'AMD', model: 'Radeon RX 6700 XT', lengthMm: 267, slots: 2, recommendedPsuW: 650 },
  { id: 'amd-rx-6600', brand: 'AMD', model: 'Radeon RX 6600', lengthMm: 200, slots: 2, recommendedPsuW: 450 },
];

const COOLERS = [
  { id: 'amd-wraith-stealth', brand: 'AMD', model: 'Wraith Stealth (stock, 65W)', heightMm: 54, type: 'air', tdpW: 65 },
  { id: 'noctua-nh-d15', brand: 'Noctua', model: 'NH-D15', heightMm: 165, type: 'air', tdpW: 220 },
  { id: 'noctua-nh-u12s', brand: 'Noctua', model: 'NH-U12S', heightMm: 158, type: 'air', tdpW: 180 },
  { id: 'cm-hyper-212', brand: 'Cooler Master', model: 'Hyper 212', heightMm: 159, type: 'air', tdpW: 150 },
  { id: 'tr-peerless-assassin', brand: 'Thermalright', model: 'Peerless Assassin 120 SE', heightMm: 155, type: 'air', tdpW: 245 },
  { id: 'tr-assassin-king', brand: 'Thermalright', model: 'Assassin King 120 SE', heightMm: 154, type: 'air', tdpW: 180 },
  { id: 'arctic-lf3-240', brand: 'Arctic', model: 'Liquid Freezer III 240', heightMm: 63, type: 'aio', tdpW: 250 },
  { id: 'arctic-lf3-360', brand: 'Arctic', model: 'Liquid Freezer III 360', heightMm: 63, type: 'aio', tdpW: 300 },
];

const PSUS = [
  { id: 'corsair-rm850e', brand: 'Corsair', model: 'RM850e', watts: 850, lengthMm: 140, formFactor: 'ATX' },
  { id: 'corsair-rm1000e', brand: 'Corsair', model: 'RM1000e', watts: 1000, lengthMm: 140, formFactor: 'ATX' },
  { id: 'seasonic-focus-gx-750', brand: 'Seasonic', model: 'Focus GX-750', watts: 750, lengthMm: 140, formFactor: 'ATX' },
  { id: 'bequiet-pure-power-12m-700', brand: 'be quiet!', model: 'Pure Power 12 M 700W', watts: 700, lengthMm: 160, formFactor: 'ATX' },
  { id: 'evga-supernova-750-g6', brand: 'EVGA', model: 'SuperNOVA 750 G6', watts: 750, lengthMm: 150, formFactor: 'ATX' },
  { id: 'corsair-sf750', brand: 'Corsair', model: 'SF750', watts: 750, lengthMm: 100, formFactor: 'SFX' },
];

async function main() {
  const dryRun = process.argv.includes('--dry');
  const log = [];

  console.log('Harvesting motherboards...');
  const boards = [];
  for (const [, url] of BOARDS) {
    const r = await harvest.harvestUrl(url, { kind: 'board' });
    if (!r.ok) { log.push(`BOARD FAIL ${url} (${r.error || r.status})`); continue; }
    const ff = r.record.formFactor || inferFormFactorFromModel(r.model);
    if (!ff) { log.push(`BOARD NO-FF ${url}`); continue; }
    const id = r.id;
    const rec = {
      id,
      brand: r.brand,
      model: r.model,
      formFactor: ff,
      rearEdgeMm: r.record.rearEdgeMm || null,
      depthMm: r.record.depthMm || null,
      socket: r.record.socket || null,
      chipset: r.record.chipset || null,
      wifi: r.record.wifi ?? null,
      wifiModule: r.record.wifiModule || null,
      antennaJacks: r.record.wifi ? 1 : 0,
      sourceUrl: r.sourceUrl,
      fetchedAt: r.record.fetchedAt,
      confidence: 'harvested',
      ...(BOARD_OVERRIDES[id] || {}),
    };
    boards.push(rec);
    console.log(`  ok  ${rec.brand} ${rec.model}  ${rec.formFactor} ${rec.rearEdgeMm || '?'}x${rec.depthMm || '?'}`);
  }

  console.log('\nHarvesting cases...');
  const cases = [];
  for (const [brand, urls] of Object.entries(CASES)) {
    for (const url of urls) {
      const r = await harvest.harvestUrl(url, { kind: 'case' });
      if (!r.ok) { log.push(`CASE FAIL ${url} (${r.error || r.status})`); continue; }
      const filled = r.specFieldsFound;
      if (filled < 1) { log.push(`CASE NO-SPECS ${url}`); continue; }
      const id = r.id;
      const rec = {
        id,
        brand: r.brand,
        model: r.model,
        supportedFormFactors: r.record.supportedFormFactors || null,
        caseSize: r.record.caseSize || null,
        heightMm: r.record.heightMm ?? null,
        lengthMm: r.record.lengthMm ?? null,
        widthMm: r.record.widthMm ?? null,
        maxGpuLengthMm: r.record.maxGpuLengthMm ?? null,
        maxCpuCoolerHeightMm: r.record.maxCpuCoolerHeightMm ?? null,
        maxPsuLengthMm: r.record.maxPsuLengthMm ?? null,
        radiatorSupport: r.record.radiatorSupport || [],
        expansionSlots: r.record.expansionSlots ?? null,
        psuFormFactor: r.record.psuFormFactor || null,
        bays: r.record.bays || null,
        priceUsd: null,
        sourceUrl: r.sourceUrl,
        fetchedAt: r.record.fetchedAt,
        confidence: filled >= 6 ? 'verified' : 'partial',
        ...(CASE_OVERRIDES[id] || {}),
      };
      if (!rec.supportedFormFactors) {
        // No published board list: fall back to the size class, then to the
        // product name, and flag that it was inferred rather than published.
        let inferred = specsLib.inferSupportFromSize(rec.caseSize || '');
        if (!inferred.length) {
          const nameHit = inferFormFactorFromModel(`${rec.model} ${url}`);
          if (nameHit) inferred = nameHit === 'MINI_ITX' ? ['MINI_ITX']
            : nameHit === 'MICRO_ATX' ? ['MICRO_ATX', 'MINI_ITX']
            : ['ATX', 'MICRO_ATX', 'MINI_ITX'];
        }
        if (inferred.length) {
          rec.supportedFormFactors = inferred;
          rec.supportInferredFromSize = true;
        }
      }
      const sane = specsLib.saneCaseRecord(rec);
      if (sane.validationIssues) {
        console.log(`  !!  ${rec.model}: ${sane.validationIssues.join('; ')}`);
      }
      cases.push(sane);
      console.log(`  ok  ${String(rec.brand).padEnd(16)} ${String(rec.model).slice(0, 34).padEnd(35)} `
        + `gpu=${rec.maxGpuLengthMm || '?'} cool=${rec.maxCpuCoolerHeightMm || '?'} `
        + `mb=${(rec.supportedFormFactors || []).join('/') || '?'} ${rec.confidence}`);
    }
  }

  // Curated board rows fill in the models whose vendor URLs we could not reach
  // (Gigabyte rate-limits aggressive fetches).
  const haveIds = new Set(boards.map((b) => b.id));
  for (const [brand, model, ff, socket, chipset, wifi] of CURATED_BOARDS) {
    const id = specsId(brand, model);
    if (haveIds.has(id)) continue;
    const meta = require('../lib/formfactors').formFactor(ff);
    boards.push({
      id,
      brand,
      model,
      formFactor: ff,
      rearEdgeMm: meta.rearEdgeMm,
      depthMm: meta.depthMm,
      socket,
      chipset,
      wifi,
      wifiModule: null,
      antennaJacks: wifi ? 1 : 0,
      sourceUrl: null,
      confidence: 'listed-spec',
      note: 'Form factor from the vendor model suffix; footprint from the ATX/microATX/Mini-ITX standard.',
      ...(BOARD_OVERRIDES[id] || {}),
    });
    haveIds.add(id);
  }

  if (dryRun) {
    console.log('\n--dry: not writing');
  } else {
    store.replaceAll('boards', boards);
    store.replaceAll('cases', cases);
    store.replaceAll('gpus', GPUS.map((g) => ({ ...g, confidence: 'listed' })));
    store.replaceAll('coolers', COOLERS.map((c) => ({ ...c, confidence: 'listed' })));
    store.replaceAll('psus', PSUS.map((p) => ({ ...p, confidence: 'listed' })));
    console.log(`\nWrote ${boards.length} boards, ${cases.length} cases, `
      + `${GPUS.length} GPUs, ${COOLERS.length} coolers, ${PSUS.length} PSUs to ${store.DATA_DIR}`);
  }

  if (log.length) {
    console.log('\nSkipped:');
    for (const l of log) console.log('  ' + l);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
