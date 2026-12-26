'use strict';

const { normalizeFormFactor, inferFormFactorFromModel } = require('./formfactors');

const MM = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const m = String(v).match(/(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?/i);
  if (!m) return null;
  let n = parseFloat(m[1].replace(',', '.'));
  const unit = (m[2] || 'mm').toLowerCase();
  if (unit === 'cm') n *= 10;
  if (unit === 'm') n *= 1000;
  return Math.round(n * 10) / 10;
};

function numOr(v) {
  if (v === null || v === undefined) return null;
  const n = parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : null;
}

/**
 * Chassis size class -> board form factors it accepts.
 * "Mid Tower" / "Full Tower" are ATX class in every retail line.
 */
function inferSupportFromSize(sizeText) {
  const s = String(sizeText).toLowerCase();
  if (/super[\s-]*tower|ultra[\s-]*tower/.test(s)) return ['E_ATX', 'ATX', 'MICRO_ATX', 'MINI_ITX'];
  if (/full[\s-]*tower|mid[\s-]*tower|midi[\s-]*tower|\batx\b/.test(s)) return ['ATX', 'MICRO_ATX', 'MINI_ITX'];
  if (/micro[\s-]*(atx|-atx)|\bmatx\b|m-atx/.test(s)) return ['MICRO_ATX', 'MINI_ITX'];
  if (/mini[\s-]*(itx|-itx)|\bitx\b|\bsff\b|small[\s-]*form/.test(s)) return ['MINI_ITX'];
  return [];
}

/**
 * Parse a dimension triple. Two forms:
 *   labelled:   "(D) 480.9mm x (W) 235mm x (H) 491.7mm"
 *   positional: "466 x 453 x 230 mm"
 * Positional triples are ambiguous across vendors (H×L×W vs L×W×H), so we only
 * return fields we can prove. Unlabelled orderings come back as raw values.
 */
function parseDimensionTriple(text) {
  const s = String(text);
  const labelled = [...s.matchAll(/\(\s*([LWDH])\s*\)\s*[:=]?\s*(\d{2,4}(?:[.,]\d)?)\s*(?:mm)?/gi)];
  if (labelled.length >= 3) {
    const out = {};
    for (const [, axis, val] of labelled) {
      const n = parseFloat(val.replace(',', '.'));
      if (!Number.isFinite(n) || n < 60 || n > 900) continue;
      const key = axis.toUpperCase();
      if (key === 'H') out.heightMm = n;
      if (key === 'L' || key === 'D') out.lengthMm = n;
      if (key === 'W') out.widthMm = n;
    }
    return Object.keys(out).length >= 2 ? out : null;
  }
  const m = s.match(/(\d{2,4}(?:[.,]\d)?)\s*(?:mm)?\s*[x×*]\s*(\d{2,4}(?:[.,]\d)?)\s*(?:mm)?\s*[x×*]\s*(\d{2,4}(?:[.,]\d)?)/i);
  if (!m) return null;
  const nums = [m[1], m[2], m[3]].map((v) => parseFloat(v.replace(',', '.')));
  if (nums.some((n) => !Number.isFinite(n) || n < 60 || n > 900)) return null;
  return { raw: nums, ambiguous: true };
}

/** Strip a full HTML page down to readable text, keeping block boundaries. */
function htmlToText(html) {
  return String(html)
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6]|td|th|section)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[ \t ]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

/**
 * Corsair / Shopify-ish "tech specs" payloads embed pairs like
 *   {"code":"Maximum GPU Length","value":"360mm"}
 * Collect them into a flat map. Also catches the adjacent table markup form.
 */
function extractCodeValuePairs(html) {
  const map = new Map();
  const re = /\{"code"\s*:\s*"([^"]{2,60})"\s*,\s*"value"\s*:\s*"([^"]{0,120})"/g;
  let m;
  while ((m = re.exec(html))) {
    const code = m[1].trim();
    const value = m[2].trim();
    // Spec lists repeat the same code; the longest value is the complete one
    // (e.g. "120mm,140mm,240mm,280mm,360mm" beats "280mm,360mm").
    const existing = map.get(code);
    if (existing === undefined || (value && value.length > existing.length)) {
      map.set(code, value);
    }
  }
  return map;
}

/**
 * Pull "Label ... Value" pairs out of plain spec-table text.
 * Lines like "Maximum GPU length 360 mm" or "CPU cooler height: 170mm".
 */
const SPEC_VOCAB_RE = /\b(motherboard|form\s*factor|dimensions?|gpu|vga|graphics\s*card|video\s*card|cpu|cooler|psu|power\s*supply|radiator|expansion|case|drive|bay|fan|weight|clearance|length|height|width|depth|compatib|support|slots?|capacity)\b/i;

function looksLikeSpecLabel(line) {
  if (line.length < 4 || line.length > 52) return false;
  if (/[.!?]$/.test(line)) return false;
  if (/\d{2,}/.test(line)) return false;          // labels don't carry measurements
  if (line.split(' ').length > 7) return false;
  return SPEC_VOCAB_RE.test(line);
}

function extractTextPairs(text) {
  const map = new Map();
  // Only non-empty lines, so a blank line can never break label->value pairing.
  const lines = text.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const cleaned = lines[i];

    // "Label: value" or "Label   value" on one line
    const m = cleaned.match(/^([A-Za-z][A-Za-z0-9 .()\/"'-]{2,45}?)\s*[:|]\s*([0-9][0-9.,]*(?:\s?(?:mm|cm|kg|lbs|"|inch|in))?.*)$/);
    if (m) {
      const label = m[1].trim();
      const value = m[2].trim();
      if (!map.has(label)) map.set(label, value.slice(0, 140));
      continue;
    }

    // "Label\nvalue" on separate lines — common in hand-built spec blocks
    // (Fractal, Lian Li, SilverStone, DeepCool). Pair when the label is a real
    // spec label and the next line opens with a measurement or a form factor.
    if (looksLikeSpecLabel(cleaned)) {
      const next = lines[i + 1];
      if (next && next.length <= 90
          && (/^(?:up\s*to\s*|max\.?\s*)?[\d(]/i.test(next) || /^(atx|micro|mini|e-atx|itx)\b/i.test(next))) {
        if (!map.has(cleaned)) map.set(cleaned, next);
      }
    }
  }
  return map;
}

function pick(map, patterns) {
  const hit = pickWithKey(map, patterns);
  return hit ? hit.value : null;
}

function pickWithKey(map, patterns) {
  for (const p of patterns) {
    for (const [k, v] of map) {
      if (p.test(k) && v) return { key: k, value: v };
    }
  }
  return null;
}

/** "(L × W × H)" -> ['L','W','H']; returns null when no explicit order. */
function axisOrderFromLabel(label) {
  const m = String(label).match(/\(([LWHDwhdl](?:\s*[x×*\/,]\s*[LWHDwhdl]){2,3})\)/);
  if (!m) return null;
  return m[1].split(/[^LWHDwhdl]/i).filter(Boolean).map((c) => {
    const u = c.toUpperCase();
    return u === 'D' ? 'L' : u;
  });
}

/**
 * Turn a spec map (label -> value) into a normalised case record fragment.
 * Each field records where it came from so the engine can report confidence.
 */
function normaliseCaseSpecs(map, sourceUrl) {
  const out = { sourceUrl, fetchedAt: new Date().toISOString() };

  const gpu = MM(pick(map, [
    /max(imum)?\s+(video\s+card|vga|gpu|graphics)/i,
    /(gpu|vga|graphics\s*card|video\s*card)\D{0,12}(max(imum)?\D{0,8})?(length|clearance)/i,
    /(length|clearance)\D{0,10}(gpu|vga|graphics)/i,
  ]));
  if (gpu !== null) out.maxGpuLengthMm = gpu;

  const cooler = MM(pick(map, [
    /max(imum)?\s+(cpu\s+)?cooler\s+height/i,
    /(cpu\s*)?cooler\D{0,12}(max(imum)?\D{0,8})?(height|clearance)/i,
    /(height|clearance)\D{0,10}cooler/i,
  ]));
  if (cooler !== null) out.maxCpuCoolerHeightMm = cooler;

  const psu = MM(pick(map, [
    /max(imum)?\s+psu\s+length/i,
    /psu\D{0,12}(max(imum)?\D{0,8})?(length)/i,
    /power\s+supply\D{0,12}(max(imum)?\D{0,8})?(length)/i,
  ]));
  if (psu !== null) out.maxPsuLengthMm = psu;

  const height = MM(pick(map, [/^case\s+height$/i, /^height$/i, /case\s+dimensions?\s*\(?h/i]));
  if (height !== null) out.heightMm = height;

  const length = MM(pick(map, [/^case\s+length$/i, /^depth$/i, /case\s+dimensions?\s*\(?[dl]/i]));
  if (length !== null) out.lengthMm = length;

  const width = MM(pick(map, [/^case\s+width$/i, /^width$/i]));
  if (width !== null) out.widthMm = width;

  // Fall back to a single "Dimensions" field written as a triple.
  if (out.heightMm == null || out.lengthMm == null || out.widthMm == null) {
    const hit = pickWithKey(map, [/dimensions/i]);
    if (hit) {
      // The label itself often declares the axis order: "(L × W × H)".
      const order = axisOrderFromLabel(hit.key);
      const triple = parseDimensionTriple(hit.value);
      if (triple && !triple.ambiguous) {
        if (out.heightMm == null) out.heightMm = triple.heightMm;
        if (out.lengthMm == null) out.lengthMm = triple.lengthMm;
        if (out.widthMm == null) out.widthMm = triple.widthMm;
      } else if (triple && triple.ambiguous && order) {
        const mapped = {};
        order.forEach((axis, idx) => {
          const v = triple.raw[idx];
          if (axis === 'H') mapped.heightMm = v;
          if (axis === 'L') mapped.lengthMm = v;
          if (axis === 'W') mapped.widthMm = v;
        });
        if (out.heightMm == null && mapped.heightMm) out.heightMm = mapped.heightMm;
        if (out.lengthMm == null && mapped.lengthMm) out.lengthMm = mapped.lengthMm;
        if (out.widthMm == null && mapped.widthMm) out.widthMm = mapped.widthMm;
      } else if (triple && triple.ambiguous) {
        out.dimensionsRawMm = triple.raw;
      }
    }
  }

  const slots = pick(map, [/expansion\s+slots?/i, /pci\s+(e\s+)?slots/i]);
  if (slots) {
    // "7 horizontal + 2 vertical" -> 7. Take the first integer, not all digits.
    const m = String(slots).match(/\d+/);
    if (m) out.expansionSlots = parseInt(m[0], 10);
  }

  // Union every radiator-related field: vendors split it per position
  // ("Radiator Support - Front/Top/Rear") and also give a combined list.
  const radSizes = new Set();
  for (const [k, v] of map) {
    if (!/radiator/i.test(k)) continue;
    const withUnit = [...String(v).matchAll(/(\d{3})\s*mm/gi)].map((m) => parseInt(m[1], 10));
    // Some vendors write "120, 240, 360" with the unit implied by the label.
    const bare = /radiator/i.test(k) ? [...String(v).matchAll(/\b(\d{3})\b/g)].map((m) => parseInt(m[1], 10)) : [];
    for (const n of [...withUnit, ...bare]) {
      if ([120, 140, 240, 280, 360, 420, 480].includes(n)) radSizes.add(n);
    }
  }
  if (radSizes.size) out.radiatorSupport = [...radSizes].sort((a, b) => a - b).map(String);

  const size = pick(map, [/case\s+size/i, /case\s+form\s+factor/i, /^type$/i]);
  if (size) out.caseSize = String(size).trim().slice(0, 40);

  // Motherboard support: explicit key if present, otherwise derived from the
  // chassis size class, which is how every retail vendor words it anyway.
  const mb = pick(map, [/motherboard\s+(support|form\s+factor|compatibility)/i, /supported\s+motherboard/i]);
  let found = [];
  if (mb) {
    for (const token of String(mb).split(/[,/;|]|\band\b/)) {
      const n = normalizeFormFactor(token);
      if (n && !found.includes(n)) found.push(n);
    }
  }
  if (!found.length && size) found = inferSupportFromSize(String(size));
  if (found.includes('ATX')) {
    for (const implied of ['MICRO_ATX', 'MINI_ITX']) {
      if (!found.includes(implied)) found.push(implied);
    }
  }
  if (found.length) out.supportedFormFactors = found;

  const psuForm = pick(map, [/power\s+supply\s+(form\s+factor|type)/i, /psu\s+(form\s+factor|type)/i]);
  if (psuForm) {
    if (/sfx-l/i.test(psuForm)) out.psuFormFactor = 'SFX-L';
    else if (/sfx/i.test(psuForm)) out.psuFormFactor = 'SFX';
    else if (/atx/i.test(psuForm)) out.psuFormFactor = 'ATX';
  }

  const bays = pick(map, [/drive\s+bays?/i, /3\.5/i]);
  if (bays) {
    const m35 = String(bays).match(/(\d+)\s*(?:x\s*)?3\.5/i) || String(bays).match(/3\.5\D{0,4}(\d+)/i);
    const m25 = String(bays).match(/(\d+)\s*(?:x\s*)?2\.5/i) || String(bays).match(/2\.5\D{0,4}(\d+)/i);
    if (m35 || m25) out.bays = { '3.5': m35 ? +m35[1] : 0, '2.5': m25 ? +m25[1] : 0 };
  }

  const weight = pick(map, [/^weight$/i]);
  if (weight) out.weightKg = MM(weight) !== null && /kg/i.test(weight) ? MM(weight) : null;

  return out;
}

/**
 * Turn a motherboard spec map into a normalised board record.
 * Gigabyte writes "ATX Form Factor; 30.5cm x 24.4cm" which gives us both the
 * form factor and the exact footprint in one field.
 */
function normaliseBoardSpecs(map, sourceUrl) {
  const out = { sourceUrl, fetchedAt: new Date().toISOString() };

  const ffRaw = pick(map, [/form\s*factor/i, /^dimensions/i, /board\s*size/i]);
  if (ffRaw) {
    const ff = normalizeFormFactor(String(ffRaw).split(/[;,]/)[0]);
    if (ff) out.formFactor = ff;
    const dims = String(ffRaw).match(/(\d{2,3}(?:\.\d)?)\s*cm\s*[x×*]\s*(\d{2,3}(?:\.\d)?)\s*cm/i);
    if (dims) {
      const a = parseFloat(dims[1]) * 10;
      const b = parseFloat(dims[2]) * 10;
      // The longer edge runs along the rear I/O panel.
      out.rearEdgeMm = Math.max(a, b);
      out.depthMm = Math.min(a, b);
    }
  }
  // Not every vendor fills "Form Factor" — fall back to any dimension field.
  if (!out.rearEdgeMm) {
    const dimSrc = pick(map, [/dimension/i]);
    if (dimSrc) {
      const dims = String(dimSrc).match(/(\d{2,3}(?:\.\d)?)\s*cm\s*[x×*]\s*(\d{2,3}(?:\.\d)?)\s*cm/i);
      if (dims) {
        const a = parseFloat(dims[1]) * 10;
        const b = parseFloat(dims[2]) * 10;
        out.rearEdgeMm = Math.max(a, b);
        out.depthMm = Math.min(a, b);
      }
    }
  }

  const socket = pick(map, [/^socket/i, /cpu\s*socket/i]);
  if (socket) out.socket = String(socket).trim().slice(0, 20);

  const chip = pick(map, [/^chipset/i]);
  if (chip) out.chipset = String(chip).trim().slice(0, 30);

  const wifi = pick(map, [/wireless/i, /wi-?fi/i, /wlan/i]);
  if (wifi) {
    const v = String(wifi);
    const hasModule = !/^(n\/?a|none|no|-|0)$/i.test(v.trim());
    out.wifi = hasModule;
    if (hasModule) out.wifiModule = v.slice(0, 60);
  }

  return out;
}

/** Turn a spec map into a normalised GPU / cooler / PSU record. */
function normalisePartSpecs(kind, map, sourceUrl) {
  const out = { sourceUrl, fetchedAt: new Date().toISOString() };
  if (kind === 'gpu') {
    const len = MM(pick(map, [/card\s+length/i, /^length$/i, /dimensions?/i]));
    if (len !== null) out.lengthMm = len;
    const slots = pick(map, [/slot\s+(width|thickness)/i, /thickness/i]);
    if (slots) {
      const t = numOr(slots);
      if (t !== null) out.slots = t >= 3 ? Math.ceil(t / 20) || 2 : Math.ceil(t);
    }
    const power = numOr(pick(map, [/recommended\s+(psu|power)/i, /psu\s+requirement/i]));
    if (power !== null) out.recommendedPsuW = power;
  }
  if (kind === 'cooler') {
    const h = MM(pick(map, [/height/i, /dimensions?/i]));
    if (h !== null) out.heightMm = h;
    const tdp = numOr(pick(map, [/tdp/i, /cooling\s+capacity/i]));
    if (tdp !== null) out.tdpW = tdp;
  }
  if (kind === 'psu') {
    const len = MM(pick(map, [/^length$/i, /dimensions?/i]));
    if (len !== null) out.lengthMm = len;
    const w = numOr(pick(map, [/(wattage|power|output)/i]));
    if (w !== null) out.watts = w;
  }
  return out;
}

/**
 * Plausibility gate for harvested numbers.
 * A scraper that reads "358 mm" into a cooler-height field is worse than one
 * that returns null, because null makes the engine say "cannot confirm" while a
 * bad number produces a confident wrong answer.
 */
const CASE_LIMITS = {
  maxGpuLengthMm: [140, 700],
  maxCpuCoolerHeightMm: [30, 260],
  maxPsuLengthMm: [90, 420],
  heightMm: [140, 950],
  lengthMm: [140, 950],
  widthMm: [80, 400],
  expansionSlots: [1, 12],
};

const RAD_SIZES = [120, 140, 240, 280, 360, 420, 480];

function saneCaseRecord(rec, issues = []) {
  const out = { ...rec };
  for (const [field, [lo, hi]] of Object.entries(CASE_LIMITS)) {
    const v = out[field];
    if (v === null || v === undefined) continue;
    const n = typeof v === 'number' ? v : parseFloat(v);
    if (!Number.isFinite(n) || n < lo || n > hi) {
      issues.push(`${field}=${JSON.stringify(v)} rejected (outside ${lo}-${hi})`);
      out[field] = null;
    } else {
      out[field] = n;
    }
  }
  if (Array.isArray(out.radiatorSupport)) {
    out.radiatorSupport = out.radiatorSupport
      .map((v) => parseInt(v, 10))
      .filter((n) => RAD_SIZES.includes(n))
      .sort((a, b) => a - b)
      .map(String);
  }
  // A cooler taller than the case is taller than the case. Catch the obvious
  // scrape error where a GPU length landed in the cooler field.
  if (out.maxCpuCoolerHeightMm && out.heightMm
      && out.maxCpuCoolerHeightMm > out.heightMm - 100) {
    issues.push(`maxCpuCoolerHeightMm=${out.maxCpuCoolerHeightMm} implausible for a ${out.heightMm} mm case`);
    out.maxCpuCoolerHeightMm = null;
  }
  if (issues.length) out.validationIssues = issues;
  return out;
}

function slug(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90);
}

function deriveId(brand, model) {
  return slug(`${brand || ''}-${model || ''}`).replace(/^-/, '');
}

function guessFormFactor(name) {
  return inferFormFactorFromModel(name);
}

module.exports = {
  MM,
  parseDimensionTriple,
  inferSupportFromSize,
  htmlToText,
  extractCodeValuePairs,
  extractTextPairs,
  normaliseCaseSpecs,
  saneCaseRecord,
  CASE_LIMITS,
  RAD_SIZES,
  normaliseBoardSpecs,
  normalisePartSpecs,
  slug,
  deriveId,
  guessFormFactor,
};
