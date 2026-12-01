/*
 * SPRING Environmental Impact Engine
 * ----------------------------------
 * Implements the scientific-defensibility rules from the impact-engine spec:
 *  - never fabricates precision or causality
 *  - separates observed / self-reported / modeled / missing data
 *  - propagates uncertainty instead of hiding it
 *  - returns NOT_SCIENTIFICALLY_CALCULABLE rather than guessing when a
 *    cited impact factor is missing
 *  - flags outliers and duplicate activity instances before aggregation
 *
 * This module intentionally ships with an EMPTY impact-factor table
 * (data/impact-factors.json). Populating that file with real, cited
 * factors is a separate, deliberate step — not something this engine
 * does automatically.
 */
const fs = require('fs');
const path = require('path');

const FACTORS_PATH = path.join(__dirname, '..', 'data', 'impact-factors.json');
const SOURCES_PATH = path.join(__dirname, '..', 'data', 'data-sources.json');

// A single, documented, configurable threshold for flagging implausible
// self-reported quantities. Rationale: without per-category statistical
// baselines we cannot derive a rigorous outlier bound, so this is a coarse
// sanity check only (catches obvious data-entry/fraud cases like "10,000,000
// liters in a 5-minute activity"), not a statistical outlier test. Replace
// with category-specific z-score/IQR bounds once enough real usage data
// exists to estimate a distribution.
const OUTLIER_QUANTITY_THRESHOLD = 100000; // any single activity's declared quantity above this is flagged for review, unit-agnostic coarse guard

function loadJSON(p, fallback) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fallback; }
}

function getFactors() { return loadJSON(FACTORS_PATH, { factors: [] }).factors || []; }
function getSources() { return loadJSON(SOURCES_PATH, { sources: [] }).sources || []; }

function findFactor(activityIdOrCategory) {
  const factors = getFactors();
  return factors.find(f => f.activity_id === activityIdOrCategory || f.category === activityIdOrCategory) || null;
}

// --- Uncertainty propagation -------------------------------------------------
// For I = quantity * impact_factor, relative uncertainties add in quadrature
// (independent-variable assumption; documented, not silently assumed away).
function propagateProductUncertainty(quantity, qUncertainty, factor, fUncertainty) {
  if (!quantity || !factor) return null;
  const relQ = qUncertainty ? qUncertainty / quantity : 0;
  const relF = fUncertainty ? fUncertainty / factor : 0;
  const relI = Math.sqrt(relQ * relQ + relF * relF);
  const impact = quantity * factor;
  return { impact, uncertainty: impact * relI, assumption: 'independent_variables' };
}

function sumWithUncertainty(items) {
  // items: [{value, uncertainty}], independent-uncertainty assumption documented.
  const value = items.reduce((s, i) => s + (i.value || 0), 0);
  const uncertainty = Math.sqrt(items.reduce((s, i) => s + Math.pow(i.uncertainty || 0, 2), 0));
  return { value, uncertainty };
}

// --- Duplicate / outlier protection -----------------------------------------
function detectDuplicates(activities) {
  const seen = new Set();
  return activities.map(a => {
    const id = a.activity_instance_id || a.id;
    const isDup = id && seen.has(id);
    if (id) seen.add(id);
    return { ...a, impact_status: isDup ? 'REJECTED' : (a.impact_status || 'VALID'), duplicate: !!isDup };
  });
}

function detectOutliers(activities) {
  return activities.map(a => {
    const q = Number(a.quantity);
    if (Number.isFinite(q) && q > OUTLIER_QUANTITY_THRESHOLD) {
      return { ...a, impact_status: 'REVIEW', outlier: true, outlier_reason: `quantity ${q} exceeds coarse sanity threshold ${OUTLIER_QUANTITY_THRESHOLD}` };
    }
    return a;
  });
}

// --- Data quality / confidence -----------------------------------------------
// Documented weighting (equal-weight average across the axes the spec lists as
// mandatory). This is a simple, transparent starting scheme — not a validated
// psychometric model — precisely so it never overstates its own rigor.
function dataQualityScore({ hasSource, hasUncertainty, timeAligned, geoAligned, unitCompatible, sampleOk, verified }) {
  const axes = [hasSource, hasUncertainty, timeAligned, geoAligned, unitCompatible, sampleOk, verified];
  const known = axes.filter(v => v !== null && v !== undefined);
  if (!known.length) return 0;
  const score = known.filter(Boolean).length / known.length;
  return Math.round(score * 100);
}

function confidenceFromQuality(score, sampleSize) {
  if (sampleSize !== undefined && sampleSize < 5) return 'INSUFFICIENT_DATA';
  if (score >= 80) return 'HIGH';
  if (score >= 50) return 'MEDIUM';
  if (score > 0) return 'LOW';
  return 'INSUFFICIENT_DATA';
}

// --- Per-activity calculation -------------------------------------------------
// Returns a full, reproducible calculation record. If no cited impact factor
// exists for this activity/category, the record explicitly says so instead of
// returning a number.
function computeActivityImpact(activity) {
  const category = activity.category || activity.impact_type || null;
  const factor = findFactor(activity.activity_id || activity.id) || (category ? findFactor(category) : null);
  const record = {
    metric_id: `activity:${activity.activity_instance_id || activity.id || 'unknown'}`,
    category,
    input_values: { quantity: activity.quantity ?? null },
    units: { quantity_unit: activity.unit_of_action || null },
    source_ids: [],
    formula: 'impact = quantity * impact_factor',
    assumptions: [],
    result: null,
    uncertainty: null,
    confidence: 'INSUFFICIENT_DATA',
    data_quality_score: 0,
    status: 'NOT_SCIENTIFICALLY_CALCULABLE',
    reason: null,
    engine_version: '1.0.0',
    timestamp: new Date().toISOString(),
  };
  if (!factor) {
    record.reason = category
      ? `No cited impact factor is on file for category "${category}" yet. Add one to data/impact-factors.json with a real source before this can be calculated.`
      : 'Activity has no category/id to look up an impact factor for.';
    return record;
  }
  const quantity = Number(activity.quantity ?? 1);
  const propagated = propagateProductUncertainty(quantity, activity.quantity_uncertainty, factor.impact_factor, factor.uncertainty);
  record.source_ids = [factor.impact_factor_source].filter(Boolean);
  record.assumptions = [propagated?.assumption].filter(Boolean);
  record.result = propagated ? { value: propagated.impact, unit: factor.impact_factor_unit } : null;
  record.uncertainty = propagated ? propagated.uncertainty : null;
  const quality = dataQualityScore({
    hasSource: !!factor.impact_factor_source,
    hasUncertainty: factor.uncertainty !== undefined && factor.uncertainty !== null,
    timeAligned: !!factor.impact_factor_year,
    geoAligned: !!factor.geographic_scope,
    unitCompatible: !!factor.impact_factor_unit,
    sampleOk: null,
    verified: activity.evidence_type === 'VERIFIED' ? true : null,
  });
  record.data_quality_score = quality;
  record.confidence = confidenceFromQuality(quality);
  record.status = propagated ? 'CALCULATED' : 'NOT_SCIENTIFICALLY_CALCULABLE';
  return record;
}

// --- Individual / community aggregation --------------------------------------
function computeUserImpact(activities) {
  const clean = detectOutliers(detectDuplicates(activities || [])).filter(a => a.impact_status !== 'REJECTED');
  const byCategory = {};
  clean.forEach(a => {
    const rec = computeActivityImpact(a);
    const cat = rec.category || 'uncategorized';
    if (!byCategory[cat]) byCategory[cat] = { calculated: [], missing: 0, reviewFlags: 0 };
    if (rec.status === 'CALCULATED') byCategory[cat].calculated.push(rec);
    else byCategory[cat].missing += 1;
    if (a.outlier) byCategory[cat].reviewFlags += 1;
  });
  const result = {};
  Object.entries(byCategory).forEach(([cat, info]) => {
    if (info.calculated.length) {
      const summed = sumWithUncertainty(info.calculated.map(r => ({ value: r.result.value, uncertainty: r.uncertainty })));
      result[cat] = {
        value: summed.value,
        unit: info.calculated[0].result.unit,
        uncertainty: summed.uncertainty,
        confidence: confidenceFromQuality(Math.min(...info.calculated.map(r => r.data_quality_score)), info.calculated.length),
        calculated_activities: info.calculated.length,
        missing_factor_activities: info.missing,
        flagged_for_review: info.reviewFlags,
        label: 'Estimated impact of recorded SPRING activities',
      };
    } else {
      result[cat] = {
        value: null,
        status: 'NOT_SCIENTIFICALLY_CALCULABLE',
        reason: 'No cited impact factor on file for this category yet.',
        recorded_activity_count: info.missing,
        flagged_for_review: info.reviewFlags,
        label: 'Observed activity count only (no scientific impact factor available)',
      };
    }
  });
  return result;
}

function computeCommunityImpact(allUserActivities) {
  // allUserActivities: { [username]: activity[] }
  const perUser = {};
  const combined = [];
  Object.entries(allUserActivities || {}).forEach(([username, acts]) => {
    perUser[username] = computeUserImpact(acts);
    (acts || []).forEach(a => combined.push(a));
  });
  const community = computeUserImpact(combined);
  return { community, perUser, user_count: Object.keys(allUserActivities || {}).length };
}

// Population coverage / normalized comparisons ONLY when a compatible
// reference population number is explicitly supplied by the caller — this
// engine never assumes a default reference population.
function populationCoverage(springUsers, referencePopulation, denominatorMeta) {
  if (!referencePopulation || referencePopulation <= 0) {
    return { status: 'not_calculable', reason: 'Reference population is zero, missing, or invalid.' };
  }
  if (!denominatorMeta || denominatorMeta.compatibility_status !== 'compatible') {
    return { status: 'insufficient denominator compatibility', denominatorMeta: denominatorMeta || null };
  }
  return {
    status: 'calculated',
    coverage_percent: (springUsers / referencePopulation) * 100,
    label: 'SPRING users as a percentage of the reference population (not an environmental-impact claim)',
  };
}

module.exports = {
  getFactors, getSources, findFactor,
  computeActivityImpact, computeUserImpact, computeCommunityImpact,
  populationCoverage, detectDuplicates, detectOutliers,
  dataQualityScore, confidenceFromQuality,
};
