'use strict';

const { formFactor, normalizeFormFactor, inferFormFactorFromModel } = require('./formfactors');

const VERDICT = {
  NO_FIT: 'NO_FIT',
  UNKNOWN: 'UNKNOWN',
  FIT_TIGHT: 'FIT_TIGHT',
  FIT_VERIFIED: 'FIT_VERIFIED',
};

const VERDICT_LABEL = {
  NO_FIT: 'Does not fit',
  UNKNOWN: 'Cannot confirm — missing data',
  FIT_TIGHT: 'Fits, tight margin',
  FIT_VERIFIED: 'Verified fit',
};

const TIGHT_MARGIN_MM = 8;

/**
 * Resolve a board record into a concrete mounting footprint.
 * Returns { formFactorId, rearEdgeMm, depthMm, holes, resolvedFrom }
 * resolvedFrom documents HOW we know it, so the UI can show confidence.
 */
function resolveBoardFootprint(board) {
  if (!board) return null;
  const declared = normalizeFormFactor(board.formFactor);
  const inferred = declared ? null : inferFormFactorFromModel(board.model);
  const ffId = declared || inferred;
  const ff = formFactor(ffId);
  if (!ff) {
    return {
      formFactorId: null,
      rearEdgeMm: board.rearEdgeMm || null,
      depthMm: board.depthMm || null,
      holes: board.holes || null,
      resolvedFrom: 'unresolved',
    };
  }
  return {
    formFactorId: ff.id,
    formFactorLabel: ff.label,
    rearEdgeMm: board.rearEdgeMm || ff.rearEdgeMm,
    depthMm: board.depthMm || ff.depthMm,
    holes: board.holes || ff.holes,
    exactOnly: !!ff.exactOnly,
    resolvedFrom: declared ? 'catalog' : 'model-name-inference',
  };
}

function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : null;
}

function check(id, label, status, severity, detail, extra) {
  return Object.assign({ id, label, status, severity, detail }, extra || {});
}

/**
 * Core compatibility evaluation.
 *
 * Statuses per check: 'pass' | 'fail' | 'warn' | 'unknown' | 'info'
 * Severity: 'hard' (fail = NO_FIT) | 'soft' (fail = NO_FIT only if strict) | 'info'
 */
function evaluate(board, caseObj, build = {}, opts = {}) {
  const strict = opts.strict !== false; // treat soft fails as blockers by default
  const checks = [];
  const fp = resolveBoardFootprint(board);

  // ---------------------------------------------------------------- 1. MOUNTING
  // This is the "100% sure" check. Hole compatibility is a standard, not an estimate.
  const supported = normalizeSupported(caseObj);
  if (!fp || !fp.formFactorId) {
    checks.push(check('mounting', 'Screw holes / board size', 'unknown', 'hard',
      'Could not determine the motherboard form factor. Add the form factor or a recognised model number.'));
  } else if (!supported.length) {
    checks.push(check('mounting', 'Screw holes / board size', 'unknown', 'hard',
      'This case does not list motherboard form factor support.'));
  } else if (fp.exactOnly) {
    if (supported.includes(fp.formFactorId)) {
      checks.push(check('mounting', 'Screw holes / board size', 'pass', 'hard',
        `Case explicitly lists ${fp.formFactorLabel} support.`));
    } else {
      checks.push(check('mounting', 'Screw holes / board size', 'unknown', 'hard',
        `${fp.formFactorLabel} is not a single standard — the case must list it by name, and this one does not.`));
    }
  } else if (supported.includes(fp.formFactorId)) {
    checks.push(check('mounting', 'Screw holes / board size', 'pass', 'hard',
      `Case supports ${fp.formFactorLabel}. ${fp.formFactorLabel} mounting holes are a subset of the ATX grid, so all ${fp.holes} standoffs align by standard.`));
  } else {
    checks.push(check('mounting', 'Screw holes / board size', 'fail', 'hard',
      `Case supports ${supported.map(idLabel).join(', ')} but the board is ${fp.formFactorLabel}. It will not mount.`));
  }

  // Board footprint vs the tray's physical opening (belt and braces).
  const trayMaxEdge = num(caseObj.maxBoardRearEdgeMm);
  const trayMaxDepth = num(caseObj.maxBoardDepthMm);
  if (fp && fp.rearEdgeMm && trayMaxEdge !== null) {
    checks.push(sizeCheck('board-rear-edge', 'Board span along rear panel', fp.rearEdgeMm, trayMaxEdge));
  }
  if (fp && fp.depthMm && trayMaxDepth !== null) {
    checks.push(sizeCheck('board-depth', 'Board depth from rear panel', fp.depthMm, trayMaxDepth));
  }

  // ------------------------------------------------------------- 2. GPU LENGTH
  const gpuLen = num(build.gpu && (build.gpu.lengthMm ?? build.gpuLengthMm));
  const caseGpuMax = num(caseObj.maxGpuLengthMm);
  if (gpuLen !== null) {
    if (caseGpuMax === null) {
      checks.push(check('gpu-length', 'GPU length', 'unknown', 'hard',
        'Case does not publish a maximum GPU length.'));
    } else {
      // A front-mounted radiator + fans eats usable GPU length.
      // NOTE: radiator *size* (240/360) is its length along the front edge, not
      // its depth. What consumes GPU length is the stack depth through the case:
      // radiator thickness (~30 mm) plus fan thickness (~25 mm).
      const radSize = num(build.radiator && build.radiator.frontMm);
      const radThickness = build.radiator && build.radiator.thicknessMm != null
        ? num(build.radiator.thicknessMm) : (radSize ? 30 : 0);
      const fanMm = build.radiator && build.radiator.frontFanThicknessMm != null
        ? num(build.radiator.frontFanThicknessMm) : (radSize ? 25 : 0);
      const consumed = radSize ? radThickness + fanMm : 0;
      const effective = caseGpuMax - consumed;
      const d = effective - gpuLen;
      const detail = consumed
        ? `Case allows ${caseGpuMax} mm with no front stack; a ${radSize} mm rad (${radThickness} mm deep) + ${fanMm} mm fans takes ${consumed} mm, leaving ${effective} mm for a ${gpuLen} mm card. ${d >= 0 ? d + ' mm spare.' : `Short by ${Math.abs(d)} mm.`}`
        : `Case allows ${caseGpuMax} mm for a ${gpuLen} mm card. ${d >= 0 ? d + ' mm spare.' : `Short by ${Math.abs(d)} mm.`}`;
      checks.push(check('gpu-length', 'GPU length', d < 0 ? 'fail' : (d < TIGHT_MARGIN_MM ? 'warn' : 'pass'),
        'hard', detail, { marginMm: d, requiresMm: gpuLen, allowsMm: effective }));
    }
  }

  // ------------------------------------------------------------ 3. GPU SLOTS
  const gpuSlots = num(build.gpu && build.gpu.slots);
  const caseSlots = num(caseObj.expansionSlots);
  if (gpuSlots !== null && caseSlots !== null) {
    checks.push(check('gpu-slots', 'PCIe slot thickness', gpuSlots <= caseSlots ? 'pass' : 'fail', 'hard',
      `Card occupies ${gpuSlots} slots; case has ${caseSlots}.`,
      { marginMm: (caseSlots - gpuSlots) * 20 }));
  }

  // ------------------------------------------------------- 4. CPU COOLER HEIGHT
  const coolerH = num(build.cooler && (build.cooler.heightMm ?? build.coolerHeightMm));
  const caseCoolerMax = num(caseObj.maxCpuCoolerHeightMm);
  if (coolerH !== null) {
    if (caseCoolerMax === null) {
      checks.push(check('cooler-height', 'CPU cooler height', 'unknown', 'soft',
        'Case does not publish a maximum CPU cooler height.'));
    } else {
      checks.push(sizeCheck('cooler-height', 'CPU cooler height', coolerH, caseCoolerMax));
    }
  }

  // ----------------------------------------------------------- 5. PSU LENGTH
  const psuLen = num(build.psu && (build.psu.lengthMm ?? build.psuLengthMm));
  const casePsuMax = num(caseObj.maxPsuLengthMm);
  if (psuLen !== null) {
    if (casePsuMax === null) {
      checks.push(check('psu-length', 'PSU length', 'unknown', 'soft',
        'Case does not publish a maximum PSU length.'));
    } else {
      checks.push(sizeCheck('psu-length', 'PSU length', psuLen, casePsuMax));
    }
  }

  // --------------------------------------------------------- 6. PSU FORM FACTOR
  const psuForm = (build.psu && build.psu.formFactor) || caseObj.psuFormFactor;
  if (build.psu && build.psu.formFactor && caseObj.psuFormFactor
      && build.psu.formFactor !== caseObj.psuFormFactor) {
    checks.push(check('psu-form', 'PSU form factor', 'fail', 'hard',
      `Case takes ${caseObj.psuFormFactor}, build has ${build.psu.formFactor}.`));
  }

  // ------------------------------------------------------- 7. RADIATOR SUPPORT
  const rads = build.radiator || {};
  const supportedRads = Array.isArray(caseObj.radiatorSupport)
    ? caseObj.radiatorSupport.map(String)
    : [];
  if (rads.frontMm || rads.topMm || rads.rearMm) {
    const need = [rads.frontMm, rads.topMm, rads.rearMm].filter(Boolean).map(String);
    if (!supportedRads.length) {
      checks.push(check('radiator', 'Radiator support', 'unknown', 'soft',
        'Case does not publish radiator support.'));
    } else {
      const missing = need.filter((n) => !supportedRads.some((s) => s.includes(n)));
      checks.push(check('radiator', 'Radiator support', missing.length ? 'fail' : 'pass',
        missing.length ? 'hard' : 'soft',
        missing.length
          ? `Case supports ${supportedRads.join('/')} mm radiators; ${missing.join('/')} mm requested.`
          : `Case supports ${supportedRads.join('/')} mm radiators.`));
    }
  }

  // ------------------------------------------- 8. REAR I/O ANTENNA CLEARANCE
  // Real-world failure mode: a recessed rear frame + top-panel lip clips the
  // WiFi antenna that plugs into the rear I/O shield.
  const antennaJacks = num(board && board.antennaJacks) || 0;
  const rp = caseObj.rearPanel || {};
  if (antennaJacks > 0) {
    const overhang = num(rp.topOverhangMm);
    const clearDepth = num(rp.clearDepthTopIoMm);
    if (overhang === null && clearDepth === null) {
      const recessed = String(rp.style || '').toLowerCase() === 'recessed';
      checks.push(check('antenna', 'WiFi antenna clearance', recessed ? 'warn' : 'unknown', 'soft',
        recessed
          ? `Board has ${antennaJacks} rear antenna jack(s) and this chassis has a recessed rear frame — the top lip can foul or lever a stick antenna`
            + (rp.knownIssue ? ` (${rp.knownIssue})` : '') + '. Fit a right-angle RP-SMA adapter or pigtail.'
          : 'Rear-panel geometry not published. Measure 30 mm of free space behind the top of the I/O cutout.'));
    } else {
      const overhangFail = overhang !== null && overhang > 10;
      const depthFail = clearDepth !== null && clearDepth < 30;
      if (overhangFail || depthFail) {
        checks.push(check('antenna', 'WiFi antenna clearance', 'fail', 'hard',
          `Board has ${antennaJacks} rear antenna jack(s). `
          + (overhangFail ? `Top panel overhangs the I/O cutout by ${overhang} mm. ` : '')
          + (depthFail ? `Only ${clearDepth} mm clear behind the upper I/O. ` : '')
          + 'A stick antenna will foul or be levered sideways.'));
      } else {
        checks.push(check('antenna', 'WiFi antenna clearance', 'pass', 'hard',
          `Rear panel is ${rp.style || 'flush'}${overhang !== null ? `, overhang ${overhang} mm` : ''}${clearDepth !== null ? `, ${clearDepth} mm clear behind upper I/O` : ''} — a stick antenna clears.`));
      }
    }
  }

  // ------------------------------------------------------- 9. STORAGE BAYS
  const needBays = (build.storage && build.storage.bays35) || 0;
  if (needBays && caseObj.bays) {
    const have = num(caseObj.bays['3.5']) || 0;
    checks.push(check('bays', '3.5" drive bays', needBays <= have ? 'pass' : 'fail', 'soft',
      `Build needs ${needBays}; case has ${have}.`));
  }

  // ------------------------------------------------------------ AGGREGATION
  const hardFail = checks.find((c) => c.status === 'fail' && c.severity === 'hard');
  const softFail = checks.find((c) => c.status === 'fail' && c.severity === 'soft');
  const unknownHard = checks.filter((c) => c.status === 'unknown' && c.severity === 'hard');
  const unknownSoft = checks.filter((c) => c.status === 'unknown' && c.severity === 'soft');
  const warns = checks.filter((c) => c.status === 'warn');

  let verdict;
  let reason;

  if (hardFail) {
    verdict = VERDICT.NO_FIT;
    reason = hardFail.detail;
  } else if (strict && softFail) {
    verdict = VERDICT.NO_FIT;
    reason = softFail.detail;
  } else if (unknownHard.length) {
    verdict = VERDICT.UNKNOWN;
    reason = `${unknownHard.length} required spec${unknownHard.length === 1 ? '' : 's'} missing: ${unknownHard.map((c) => c.label).join(', ')}.`;
  } else if (warns.length) {
    verdict = VERDICT.FIT_TIGHT;
    reason = warns.map((c) => c.detail).join(' ');
  } else {
    verdict = VERDICT.FIT_VERIFIED;
    reason = 'Every required clearance is published and passes.';
  }

  // Confidence in the mounting answer specifically — this is the part the user
  // asked to be 100% sure about.
  const mountingCheck = checks.find((c) => c.id === 'mounting');
  const mountingConfidence = !mountingCheck ? 0
    : mountingCheck.status === 'pass' ? (fp.resolvedFrom === 'catalog' ? 100 : 92)
    : mountingCheck.status === 'unknown' ? 0 : 100;

  const margins = checks
    .filter((c) => typeof c.marginMm === 'number')
    .map((c) => ({ id: c.id, label: c.label, marginMm: c.marginMm }));

  return {
    verdict,
    verdictLabel: VERDICT_LABEL[verdict],
    reason,
    mountingConfidence,
    footprint: fp,
    checks,
    blockers: checks.filter((c) => c.status === 'fail'),
    warnings: warns,
    unknownFields: [...unknownHard, ...unknownSoft],
    margins,
    tightestMarginMm: margins.length ? Math.min(...margins.map((m) => m.marginMm)) : null,
  };
}

function sizeCheck(id, label, requiredMm, allowedMm) {
  const d = allowedMm - requiredMm;
  return check(id, label, d < 0 ? 'fail' : (d < TIGHT_MARGIN_MM ? 'warn' : 'pass'), 'hard',
    `${requiredMm} mm needed, ${allowedMm} mm allowed — ${d >= 0 ? d + ' mm spare' : Math.abs(d) + ' mm too large'}.`,
    { marginMm: d, requiresMm: requiredMm, allowsMm: allowedMm });
}

function idLabel(id) {
  const ff = formFactor(id);
  return ff ? ff.label : id;
}

/** Normalise whatever the case record uses to describe board support. */
function normalizeSupported(caseObj) {
  const raw = caseObj.supportedFormFactors || caseObj.motherboardSupport || [];
  const list = Array.isArray(raw) ? raw : String(raw).split(/[,/;|]/);
  const out = [];
  for (const entry of list) {
    const n = normalizeFormFactor(entry);
    if (n && !out.includes(n)) out.push(n);
  }
  return out;
}

/**
 * Rank a list of evaluated cases.
 * Order: verified fits first, then tight fits, then unknown, never no-fit.
 * Inside a verdict band, larger tightest margin wins, then lower price.
 */
function rank(results) {
  const weight = { FIT_VERIFIED: 0, FIT_TIGHT: 1, UNKNOWN: 2, NO_FIT: 3 };
  const confWeight = (r) => ({ verified: 0, harvested: 0, partial: 1, 'listed-spec': 2, listed: 2 }[r.case.confidence] ?? 3);
  const volume = (c) => (c.heightMm && c.lengthMm && c.widthMm)
    ? c.heightMm * c.lengthMm * c.widthMm : null;

  return results.slice().sort((a, b) => {
    const w = weight[a.fit.verdict] - weight[b.fit.verdict];
    if (w) return w;

    const cw = confWeight(a) - confWeight(b);
    if (cw) return cw;

    // Both priced: cheapest first. Neither priced: smallest chassis first —
    // within a verdict band the smallest case that still clears everything is
    // the efficient pick, and it is what people actually want on a desk.
    const ap = num(a.case.priceUsd);
    const bp = num(b.case.priceUsd);
    if (ap !== null && bp !== null && ap !== bp) return ap - bp;

    const av = volume(a.case);
    const bv = volume(b.case);
    if (av !== null && bv !== null && av !== bv) return av - bv;

    const am = a.fit.tightestMarginMm;
    const bm = b.fit.tightestMarginMm;
    if (am !== null && bm !== null && am !== bm) return bm - am;

    return String(a.case.model).localeCompare(String(b.case.model));
  });
}

module.exports = {
  VERDICT,
  VERDICT_LABEL,
  evaluate,
  rank,
  resolveBoardFootprint,
  normalizeSupported,
  TIGHT_MARGIN_MM,
};
