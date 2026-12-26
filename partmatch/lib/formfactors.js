'use strict';

/**
 * Motherboard form factors and the ATX standoff grid.
 *
 * The important, load-bearing fact: Micro-ATX and Mini-ITX mounting holes are a
 * SUBSET of the ATX hole grid. They are not "similar" or "usually compatible" —
 * they are the same standard positions (ATX spec 2.2 / microATX spec 1.2).
 *
 * Therefore: if a case accepts the form factor, the screw holes line up by
 * standard. There is nothing to estimate. The only failure modes are:
 *   1. case is smaller than the board's form factor
 *   2. case is an OEM/proprietary chassis with a non-standard tray
 *   3. board is wider than the form factor claims (a few vendor "E-ATX" boards)
 *
 * Dimensions below are rearEdge x depth in millimetres:
 *   rearEdge  = the edge that runs along the rear I/O panel (horizontal in a tower)
 *   depth     = how far the board extends forward from the rear panel
 */

const FORM_FACTORS = {
  ATX: {
    id: 'ATX',
    label: 'ATX',
    rearEdgeMm: 305,
    depthMm: 244,
    holes: 9,
    rank: 40,
    aliases: ['atx', 'standard atx', 'full atx'],
  },
  MICRO_ATX: {
    id: 'MICRO_ATX',
    label: 'Micro-ATX',
    rearEdgeMm: 244,
    depthMm: 244,
    holes: 8,
    rank: 30,
    aliases: ['micro-atx', 'microatx', 'matx', 'm-atx', 'uatx', 'micro atx', 'μatx'],
  },
  MINI_ITX: {
    id: 'MINI_ITX',
    label: 'Mini-ITX',
    rearEdgeMm: 170,
    depthMm: 170,
    holes: 4,
    rank: 20,
    aliases: ['mini-itx', 'miniiitx', 'itx', 'mini itx', 'm-itx'],
  },
  E_ATX: {
    id: 'E_ATX',
    label: 'E-ATX',
    rearEdgeMm: 330,
    depthMm: 305,
    holes: 9,
    rank: 50,
    // E-ATX is NOT a single standard — vendors ship 305x330, 305x272, 280x330...
    // So we never auto-pass E-ATX. It requires an explicit per-case listing.
    exactOnly: true,
    aliases: ['e-atx', 'eatx', 'extended atx', 'e atx', 'xl-atx', 'xl atx'],
  },
  THIN_MINI_ITX: {
    id: 'THIN_MINI_ITX',
    label: 'Thin Mini-ITX',
    rearEdgeMm: 170,
    depthMm: 170,
    holes: 4,
    rank: 10,
    aliases: ['thin mini-itx', 'thin mini itx'],
  },
  FLEX_ATX: {
    id: 'FLEX_ATX',
    label: 'Flex-ATX',
    rearEdgeMm: 229,
    depthMm: 191,
    holes: 6,
    rank: 25,
    aliases: ['flex-atx', 'flexatx', 'flex atx'],
  },
};

/** Anything a case advertises in "motherboard support". */
const CASE_SUPPORT_VALUES = ['E_ATX', 'ATX', 'MICRO_ATX', 'MINI_ITX'];

const ALIAS_INDEX = (() => {
  const idx = new Map();
  for (const ff of Object.values(FORM_FACTORS)) {
    idx.set(ff.id.toLowerCase(), ff.id);
    idx.set(ff.label.toLowerCase(), ff.id);
    for (const a of ff.aliases) idx.set(a.toLowerCase(), ff.id);
  }
  return idx;
})();

function normalizeFormFactor(input) {
  if (!input) return null;
  const key = String(input).trim().toLowerCase().replace(/\s+/g, ' ');
  if (ALIAS_INDEX.has(key)) return ALIAS_INDEX.get(key);
  const squeezed = key.replace(/[\s_-]/g, '');
  for (const [alias, id] of ALIAS_INDEX) {
    if (alias.replace(/[\s_-]/g, '') === squeezed) return id;
  }
  return null;
}

function formFactor(id) {
  const n = normalizeFormFactor(id) || id;
  return FORM_FACTORS[n] || null;
}

/**
 * Infer the form factor from a motherboard model string.
 * This is reliable because the naming convention is near-universal:
 *   "B550M DS3H"     -> M suffix  -> Micro-ATX
 *   "B550I AORUS"    -> I suffix  -> Mini-ITX
 *   "B550 EAGLE"     -> no suffix -> ATX
 * Only used as a fallback when the catalog has no verified row.
 */
function inferFormFactorFromModel(model) {
  if (!model) return null;
  const m = String(model).toUpperCase().replace(/\s+/g, ' ').trim();

  // explicit words win
  if (/\bE-?ATX\b/.test(m)) return 'E_ATX';
  if (/\b(THIN\s*)?MINI-?ITX\b/.test(m)) return 'THIN_MINI_ITX';
  if (/\bM-?ATX\b|\bMICRO-?ATX\b/.test(m)) return 'MICRO_ATX';
  if (/\bFLEX-?ATX\b/.test(m)) return 'FLEX_ATX';
  if (/\bATX\b/.test(m)) return 'ATX';

  // chipset-prefix + size letter, e.g. B550M, X570I, Z790M, B650E-I
  const chip = m.match(/\b(?:[ABHXZWB]\d{3}[A-Z]{0,2}|X99|X79|TRX40|WRX80)\s*([MI])\b/);
  if (chip) {
    if (chip[1] === 'M') return 'MICRO_ATX';
    if (chip[1] === 'I') return 'MINI_ITX';
  }
  // "B650E-I", "Z690-I", "X670E-I"
  if (/\b[A-Z]\d{3}[A-Z]?-I\b/.test(m)) return 'MINI_ITX';
  // "B550M-" / "B550M " already covered; catch "…M2" style suffixes
  if (/\b[A-Z]\d{3}M\d?\b/.test(m)) return 'MICRO_ATX';

  // a bare chipset name is effectively always ATX in retail
  if (/\b(?:[ABHXZWB]\d{3}[A-Z]{0,2}|X99|X79|X299|TRX40|WRX80)\b/.test(m)) return 'ATX';

  return null;
}

module.exports = {
  FORM_FACTORS,
  CASE_SUPPORT_VALUES,
  normalizeFormFactor,
  formFactor,
  inferFormFactorFromModel,
};
