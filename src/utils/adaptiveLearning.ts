import {
  AIScanBaseline,
  GlobalLearningRule,
  LearningCategory,
  LearningPromptHint,
  LearningTriggerContext,
  SurveySegment,
  UnitType,
  UserLearningPattern
} from '../types';
import {
  computeLotStatistics,
  parseBearingToAzimuth,
  SpecificCorrectionSuggestion
} from './surveyMath';

export interface LearnedDraftPattern {
  patternKey: string;
  category: LearningCategory;
  title: string;
  description: string;
  incorrectPattern: string;
  correctedPattern: string;
  preferredVariantId: string;
  triggerContext: LearningTriggerContext;
}

export interface RankedVariant {
  id: string;
  name: string;
  description: string;
  segments: SurveySegment[];
  learnedReason?: string;
  isRecommended?: boolean;
  learnedScore?: number;
}

export interface RankedSpecificSuggestion extends SpecificCorrectionSuggestion {
  learnedReason?: string;
  isRecommended?: boolean;
}

const GUEST_PATTERNS_KEY = 'lot_plotter_adaptive_learning_patterns_v1';
const AUTO_LEARN_ENABLED_KEY = 'lot_plotter_auto_learn_enabled_v1';

export function getAutoLearnEnabled(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_LEARN_ENABLED_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function setAutoLearnEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_LEARN_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

export function loadGuestLearningPatterns(): UserLearningPattern[] {
  try {
    const raw = localStorage.getItem(GUEST_PATTERNS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGuestLearningPatterns(patterns: UserLearningPattern[]): void {
  try {
    localStorage.setItem(GUEST_PATTERNS_KEY, JSON.stringify(patterns.slice(0, 120)));
  } catch {
    // ignore storage errors
  }
}

export function clearGuestLearningPatterns(): void {
  try {
    localStorage.removeItem(GUEST_PATTERNS_KEY);
  } catch {
    // ignore storage errors
  }
}

/**
 * Normalizes strings into safe, bounded, PII-free pattern text.
 */
export function sanitizePatternString(value: unknown, maxLen = 180): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[`$<>{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Produces a Firestore-safe deterministic ID / patternKey slug (`^[a-zA-Z0-9_-]+$`).
 */
export function makePatternKey(parts: string[]): string {
  const joined = parts
    .map((p) => (p || '').toLowerCase().replace(/[^a-z0-9]+/g, '_'))
    .join('__')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  const slug = joined || 'pattern';
  return slug.slice(0, 96);
}

function extractQuadrantLetters(bearing: string): { ns: string; ew: string; degMinSec: string } | null {
  const m = bearing.trim().toUpperCase().match(/^([NS])\s*([\d°'"`.\-\s]+)\s*([EW])$/);
  if (!m) return null;
  return {
    ns: m[1],
    degMinSec: m[2].replace(/\s+/g, ' ').trim(),
    ew: m[3]
  };
}

function calcClosure(segments: SurveySegment[]): number {
  if (segments.length === 0) return 0;
  return computeLotStatistics({
    id: 'tmp',
    name: 'tmp',
    color: '#5A5A40',
    startPoint: { x: 0, y: 0 },
    segments
  }).closureDistance;
}

/**
 * Extracts generalized, privacy-safe correction patterns from comparing the stabilized
 * workspace state against the initial AI scan baseline.
 */
export function extractLearningPatternsFromDiff(params: {
  baseline: AIScanBaseline;
  currentSegments: SurveySegment[];
  currentDeedText?: string;
  selectedVariantId?: string;
  appliedSpecificSuggestionId?: string;
}): LearnedDraftPattern[] {
  const {
    baseline,
    currentSegments,
    currentDeedText,
    selectedVariantId,
    appliedSpecificSuggestionId
  } = params;

  const rawSegs = baseline.rawSegments;
  if (!rawSegs || rawSegs.length === 0) return [];

  const beforeClosure = baseline.initialClosureError;
  const afterClosure = calcClosure(currentSegments);
  const closureImproved =
    afterClosure < beforeClosure - 0.05 ||
    (beforeClosure > 0.2 && afterClosure <= 0.1) ||
    (afterClosure < 0.05 && currentSegments.length >= 3);

  const unit: UnitType = (currentSegments[0]?.unit || rawSegs[0]?.unit || 'm') === 'ft' ? 'ft' : 'm';
  const baseContext: LearningTriggerContext = {
    sourceKind: baseline.sourceKind,
    unit,
    ...(baseline.refineFocus ? { refineFocus: sanitizePatternString(baseline.refineFocus, 80) } : {})
  };

  const results: LearnedDraftPattern[] = [];
  const seenKeys = new Set<string>(baseline.committedPatternKeys || []);

  const pushDraft = (draft: LearnedDraftPattern) => {
    if (seenKeys.has(draft.patternKey)) return;
    seenKeys.add(draft.patternKey);
    results.push({
      ...draft,
      title: sanitizePatternString(draft.title, 150),
      description: sanitizePatternString(draft.description, 380),
      incorrectPattern: sanitizePatternString(draft.incorrectPattern, 180),
      correctedPattern: sanitizePatternString(draft.correctedPattern, 180)
    });
  };

  // 1. Tie-Line Skip / Hidden Toggle Detection
  const firstRaw = rawSegs[0];
  const firstCurrentMatchById = currentSegments.find((s) => s.id === firstRaw.id);
  const droppedFirstCourse =
    rawSegs.length >= 3 &&
    currentSegments.length <= rawSegs.length - 1 &&
    !firstCurrentMatchById;
  const hidFirstCourse = Boolean(!firstRaw.isHidden && firstCurrentMatchById?.isHidden);
  const usedTieVariant =
    selectedVariantId === 'var-tie' ||
    selectedVariantId === 'var-tie2' ||
    selectedVariantId === 'var-long-tie-skip';

  if ((droppedFirstCourse || hidFirstCourse || usedTieVariant) && (closureImproved || hidFirstCourse || usedTieVariant)) {
    const key = makePatternKey([
      'tie_line',
      baseline.sourceKind,
      selectedVariantId || (hidFirstCourse ? 'mark_hidden' : 'exclude_course1')
    ]);
    pushDraft({
      patternKey: key,
      category: 'tie_line',
      title: usedTieVariant === true && selectedVariantId === 'var-tie2'
        ? 'Exclude Initial Two Monument Tie-Lines'
        : 'Flag Initial Monument Connecting Line as Tie-Line',
      description:
        'Connecting courses from reference monuments (e.g. BLLM / MBM to Corner 1) should be marked isHidden: true or excluded from boundary closure.',
      incorrectPattern: 'Reference monument connecting course treated as active lot perimeter',
      correctedPattern: 'Mark connecting monument leg (e.g. BLLM/MBM to Corner 1) with isHidden: true before perimeter loop',
      preferredVariantId: selectedVariantId && selectedVariantId.startsWith('var-tie') ? selectedVariantId : 'var-tie',
      triggerContext: baseContext
    });
  }

  // 2. Quadrant / Direction Flip Detection (N<->S, E<->W, or 180 deg)
  let nsFlips = 0;
  let ewFlips = 0;

  const curById = new Map<string, SurveySegment>(currentSegments.map((s) => [s.id, s]));
  for (let i = 0; i < rawSegs.length; i++) {
    const r = rawSegs[i];
    const c = curById.get(r.id) || (rawSegs.length === currentSegments.length ? currentSegments[i] : undefined);
    if (!c || c.isHidden || r.isHidden) continue;

    const rq = extractQuadrantLetters(r.bearing);
    const cq = extractQuadrantLetters(c.bearing);
    if (rq && cq && rq.degMinSec === cq.degMinSec && (rq.ns !== cq.ns || rq.ew !== cq.ew)) {
      if (rq.ns !== cq.ns) nsFlips++;
      if (rq.ew !== cq.ew) ewFlips++;
    }
  }

  if ((nsFlips > 0 || ewFlips > 0) && (closureImproved || selectedVariantId === 'var-flip')) {
    const flipLabel =
      nsFlips > 0 && ewFlips > 0
        ? '180° Reverse / N↔S + E↔W Quadrant Flip'
        : nsFlips > 0
          ? 'N ↔ S Quadrant Letter Correction'
          : 'E ↔ W Quadrant Letter Correction';
    const key = makePatternKey([
      'bearing_quadrant',
      baseline.sourceKind,
      nsFlips > 0 ? 'ns' : '',
      ewFlips > 0 ? 'ew' : ''
    ]);
    pushDraft({
      patternKey: key,
      category: 'bearing_quadrant',
      title: flipLabel,
      description:
        'Scanned title prints frequently blur N/S or E/W quadrant letters while keeping angle digits accurate; verify printed quadrant letters directly from glyphs.',
      incorrectPattern: 'Misread N/S or E/W quadrant prefix/suffix letter',
      correctedPattern: `Double-check N/S and E/W quadrant letters visually and apply ${flipLabel} only when clearly ambiguous`,
      preferredVariantId: 'var-flip',
      triggerContext: baseContext
    });
  }

  // 3. Unit / Decimal Scaling Correction Detection
  const rawUnits = rawSegs.map((s) => s.unit);
  const curUnits = currentSegments.map((s) => s.unit);
  const unitSwitchedFromFtToM =
    rawUnits.filter((u) => u === 'ft').length >= Math.ceil(rawUnits.length / 2) &&
    curUnits.filter((u) => u === 'm').length >= Math.ceil(curUnits.length / 2);
  const unitSwitchedFromMToFt =
    rawUnits.filter((u) => u === 'm').length >= Math.ceil(rawUnits.length / 2) &&
    curUnits.filter((u) => u === 'ft').length >= Math.ceil(curUnits.length / 2);

  if (unitSwitchedFromFtToM || unitSwitchedFromMToFt) {
    const fromU = unitSwitchedFromFtToM ? 'ft' : 'm';
    const toU = unitSwitchedFromFtToM ? 'm' : 'ft';
    pushDraft({
      patternKey: makePatternKey(['unit_scale', baseline.sourceKind, `${fromU}_to_${toU}`]),
      category: 'unit_scale',
      title: `Prefer Default Unit "${toU}" Over "${fromU}"`,
      description: `User converted scanned courses from ${fromU} to ${toU} after AI extraction.`,
      incorrectPattern: `Extracted segment unit: "${fromU}"`,
      correctedPattern: `Default segment unit should be "${toU}" when units are omitted or unclear`,
      preferredVariantId: '',
      triggerContext: baseContext
    });
  }

  // Detect 10x / 0.1x OCR decimal point drop (e.g. 2579 vs 25.79)
  for (let i = 0; i < rawSegs.length; i++) {
    const r = rawSegs[i];
    const c = curById.get(r.id);
    if (!c || r.distance <= 0 || c.distance <= 0) continue;
    const ratio = c.distance / r.distance;
    if (Math.abs(ratio - 0.1) < 0.005 || Math.abs(ratio - 0.01) < 0.001 || Math.abs(ratio - 10) < 0.05) {
      pushDraft({
        patternKey: makePatternKey(['ocr_decimal_shift', baseline.sourceKind, ratio < 1 ? 'div10' : 'mul10']),
        category: 'ocr_text',
        title: ratio < 1 ? 'OCR Missing Decimal Point Repair (÷10 / ÷100)' : 'OCR Shifted Decimal Point Repair (×10)',
        description:
          'OCR dropped or shifted decimal points in distance measurements (e.g. reading 25.79 as 2579); verify decimal alignment directly from sharp image glyphs.',
        incorrectPattern: 'Dropped or shifted decimal separator in numeric distance',
        correctedPattern: 'Preserve exact decimal separator printed in document distances',
        preferredVariantId: '',
        triggerContext: baseContext
      });
      break;
    }
  }

  // 4. Bearing Degree/Minute Digit OCR Repair
  for (let i = 0; i < rawSegs.length; i++) {
    const r = rawSegs[i];
    const c = curById.get(r.id);
    if (!c || c.isHidden || r.isHidden) continue;
    const rq = extractQuadrantLetters(r.bearing);
    const cq = extractQuadrantLetters(c.bearing);
    if (rq && cq && rq.ns === cq.ns && rq.ew === cq.ew && rq.degMinSec !== cq.degMinSec) {
      const azDiff = Math.abs(parseBearingToAzimuth(r.bearing) - parseBearingToAzimuth(c.bearing));
      if (azDiff >= 0.5 && closureImproved) {
        pushDraft({
          patternKey: makePatternKey(['ocr_angle_digit', baseline.sourceKind]),
          category: 'ocr_text',
          title: 'OCR Bearing Angle Digit Verification',
          description:
            'Scanned degree or minute digits (e.g. 3 vs 8, 5 vs 6, 1 vs 7, 0 vs 9) required manual repair to close boundary traversal.',
          incorrectPattern: 'Confused degree/minute glyphs (e.g. 3/8, 5/6, 1/7, 0/9)',
          correctedPattern: 'Carefully distinguish 3 vs 8, 5 vs 6, 1 vs 7, and 0 vs 9 when reading bearings',
          preferredVariantId: appliedSpecificSuggestionId || '',
          triggerContext: baseContext
        });
        break;
      }
    }
  }

  // 5. Raw OCR Text Edited Before Parsing (generalized pattern without storing literal parcel text)
  if (
    baseline.extractedRawText &&
    currentDeedText &&
    baseline.extractedRawText.trim() !== currentDeedText.trim()
  ) {
    pushDraft({
      patternKey: makePatternKey(['ocr_text_line_edit', baseline.sourceKind]),
      category: 'ocr_text',
      title: 'Deed Text Transcription Precision Check',
      description: 'Surveyor adjusted raw OCR deed transcription formatting before boundary parsing.',
      incorrectPattern: 'OCR raw transcription punctuation or line-break mismatch',
      correctedPattern: 'Keep exact printed punctuation, decimals, and corner-to-corner sequence without inventing words',
      preferredVariantId: '',
      triggerContext: baseContext
    });
  }

  // 6. Plot Correction Doctor Variant or Specific-Line Doctor Affinity
  if (selectedVariantId && selectedVariantId !== 'var-raw') {
    const variantLabels: Record<string, string> = {
      'var-compass': 'Bowditch Compass Rule Adjustment',
      'var-tie': 'Exclude Course #1 (Filter Tie-line)',
      'var-tie2': 'Exclude Courses #1 & #2 (Two Tie-lines)',
      'var-long-tie-skip': 'Exclude Up To Long Distance Monument Tie-Line',
      'var-snap': 'Perfect Snap Seal (Final Course Closure)',
      'var-flip': 'Direction Flipper (Quadrant Typo Fix)',
      'var-scale-area': 'Strict Match to TCT Stated Area'
    };
    pushDraft({
      patternKey: makePatternKey(['variant_pref', baseline.sourceKind, selectedVariantId]),
      category: 'variant_preference',
      title: `Prefer "${variantLabels[selectedVariantId] || selectedVariantId}"`,
      description: 'Surveyor selected this Plot Correction Doctor variant to resolve scan closure.',
      incorrectPattern: 'Default Variant 0 (Original OCR)',
      correctedPattern: variantLabels[selectedVariantId] || selectedVariantId,
      preferredVariantId: selectedVariantId,
      triggerContext: baseContext
    });
  }

  if (appliedSpecificSuggestionId && closureImproved) {
    const specificLabels: Record<string, string> = {
      'smart-dir': 'Specific Line Auto Fix: Direction Quadrant',
      'smart-deg': 'Specific Line Auto Fix: Rotate / Complement Degrees',
      'smart-meas': 'Specific Line Auto Fix: Scale / Decimal Measurement',
      'smart-combined': 'Specific Line Auto Fix: Full Closure'
    };
    pushDraft({
      patternKey: makePatternKey(['specific_pref', baseline.sourceKind, appliedSpecificSuggestionId]),
      category: 'variant_preference',
      title: specificLabels[appliedSpecificSuggestionId] || 'Specific Line Closure Fix',
      description: 'Surveyor resolved misclosure using this targeted Specific Line Doctor fix.',
      incorrectPattern: 'Unclosed scanned course(s)',
      correctedPattern: specificLabels[appliedSpecificSuggestionId] || appliedSpecificSuggestionId,
      preferredVariantId: appliedSpecificSuggestionId,
      triggerContext: baseContext
    });
  }

  return results;
}

function isParcelSpecificText(val: string): boolean {
  if (!val) return false;
  // Filter out literal bearings (N 72-15-00 E), literal meter lengths, or full deed-line quotes from earlier parcels
  return (
    /\b[NS]\s*\d{1,3}[\s°\-']+\d{1,2}/i.test(val) ||
    /\b(thence|point\s+\d+|lot\s+\d+|bllm|corner\s+\d+)\b/i.test(val)
  );
}

/**
 * Selects the top-K sanitized, strictly generalized prompt hints from personal & global rules
 * relevant to the active AI scan context (never passes prior parcel numbers/bearings).
 */
export function selectPromptHintsForScan(params: {
  personalPatterns: UserLearningPattern[];
  globalRules: GlobalLearningRule[];
  sourceKind: 'document' | 'deed_text' | 'ocr_text';
  refineFocus?: string;
  maxHints?: number;
}): LearningPromptHint[] {
  const { personalPatterns, globalRules, sourceKind, refineFocus = '', maxHints = 6 } = params;
  const focusLower = refineFocus.toLowerCase();

  type ScoredHint = LearningPromptHint & { score: number };
  const candidates: ScoredHint[] = [];

  for (const g of globalRules) {
    if (!g.active) continue;
    const corrected = sanitizePatternString(g.correctedPattern, 140);
    if (!corrected || isParcelSpecificText(corrected)) continue;
    let score = (g.priorityWeight || 5) * 4 + Math.min(20, (g.usageCount || 0) * 0.5);
    if (g.triggerContext?.sourceKind === sourceKind) score += 6;
    if (focusLower && g.title.toLowerCase().includes(focusLower)) score += 8;
    candidates.push({
      scope: 'global',
      category: g.category,
      title: sanitizePatternString(g.title, 120),
      incorrectPattern: sanitizePatternString(g.incorrectPattern, 140),
      correctedPattern: corrected,
      confidence: g.priorityWeight || 5,
      score
    });
  }

  for (const p of personalPatterns) {
    if (!p.active) continue;
    // Skip legacy parcel-specific OCR line edits stored from earlier scans
    if (p.patternKey?.startsWith('ocr_text_line_edit') && isParcelSpecificText(p.correctedPattern)) continue;
    const corrected = sanitizePatternString(p.correctedPattern, 140);
    if (!corrected || isParcelSpecificText(corrected)) continue;
    let score = Math.min(35, (p.confidenceCount || 1) * 5) + 8;
    if (p.triggerContext?.sourceKind === sourceKind) score += 6;
    if (focusLower && p.title.toLowerCase().includes(focusLower)) score += 8;
    candidates.push({
      scope: 'personal',
      category: p.category,
      title: sanitizePatternString(p.title, 120),
      incorrectPattern: sanitizePatternString(p.incorrectPattern, 140),
      correctedPattern: corrected,
      confidence: p.confidenceCount || 1,
      score
    });
  }

  candidates.sort((a, b) => b.score - a.score);

  const deduped: LearningPromptHint[] = [];
  const seen = new Set<string>();
  for (const c of candidates) {
    const sig = `${c.category}:${c.correctedPattern.toLowerCase()}`;
    if (seen.has(sig)) continue;
    seen.add(sig);
    deduped.push({
      scope: c.scope,
      category: c.category,
      title: c.title,
      incorrectPattern: c.incorrectPattern,
      correctedPattern: c.correctedPattern,
      confidence: c.confidence
    });
    if (deduped.length >= maxHints) break;
  }

  return deduped;
}

/**
 * Dynamically re-ranks Plot Correction Doctor variants using geometric closure quality
 * combined with learned personal & global rule affinities.
 */
export function rankVariantsWithLearning(
  variants: Array<{ id: string; name: string; description: string; segments: SurveySegment[] }>,
  personalPatterns: UserLearningPattern[],
  globalRules: GlobalLearningRule[]
): RankedVariant[] {
  if (variants.length === 0) return [];

  const affinityByVariant = new Map<string, { score: number; reason: string }>();

  const addAffinity = (variantId: string, boost: number, reason: string) => {
    const existing = affinityByVariant.get(variantId);
    if (!existing) {
      affinityByVariant.set(variantId, { score: boost, reason });
    } else {
      existing.score += boost;
      if (boost > 10) existing.reason = reason;
    }
  };

  for (const p of personalPatterns) {
    if (!p.active) continue;
    const boost = Math.min(35, (p.confidenceCount || 1) * 8);
    if (p.preferredVariantId) {
      addAffinity(
        p.preferredVariantId,
        boost,
        `Matches your past fixes (${p.confidenceCount}× learned)`
      );
    } else if (p.category === 'tie_line') {
      addAffinity('var-tie', boost * 0.8, `Matches your past tie-line skips (${p.confidenceCount}× learned)`);
    } else if (p.category === 'bearing_quadrant') {
      addAffinity('var-flip', boost * 0.8, `Matches your past quadrant fixes (${p.confidenceCount}× learned)`);
    }
  }

  for (const g of globalRules) {
    if (!g.active) continue;
    const boost = (g.priorityWeight || 5) * 4;
    if (g.preferredVariantId) {
      addAffinity(g.preferredVariantId, boost, `Global rule: ${g.title}`);
    } else if (g.category === 'tie_line') {
      addAffinity('var-tie', boost * 0.75, `Global rule: ${g.title}`);
    } else if (g.category === 'bearing_quadrant') {
      addAffinity('var-flip', boost * 0.75, `Global rule: ${g.title}`);
    }
  }

  const rawVariant = variants.find((v) => v.id === 'var-raw');
  const rawClosure = rawVariant ? calcClosure(rawVariant.segments) : Infinity;

  const scored: RankedVariant[] = variants.map((v) => {
    const closure = calcClosure(v.segments);
    const aff = affinityByVariant.get(v.id);

    // Geometric closure score (0–60 pts): reward variants that dramatically reduce closure error
    let geoScore = 0;
    if (v.id === 'var-raw') {
      geoScore = closure < 0.05 ? 65 : 10;
    } else {
      if (closure < 0.05) geoScore += 50;
      else if (closure < 0.5) geoScore += 35;
      else if (closure < 2.0) geoScore += 20;

      if (rawClosure > 0.1 && closure < rawClosure * 0.5) {
        geoScore += 18;
      }
      // Compass rule on already nearly-closed lots is helpful, but skip-tie variants that cut huge closure gaps get higher natural priority
      if (v.id === 'var-snap' && rawClosure > 5) {
        geoScore -= 12; // Snap seal on huge gap is less likely right than tie-line skip or quadrant flip
      }
    }

    const affScore = aff ? aff.score : 0;
    const totalScore = geoScore + affScore;

    return {
      ...v,
      learnedReason: aff?.reason,
      learnedScore: totalScore
    };
  });

  scored.sort((a, b) => (b.learnedScore || 0) - (a.learnedScore || 0));

  if (scored.length > 0 && (scored[0].learnedReason || (scored[0].id !== 'var-raw' && (scored[0].learnedScore || 0) >= 45))) {
    scored[0] = {
      ...scored[0],
      isRecommended: true,
      learnedReason:
        scored[0].learnedReason ||
        (scored[0].id !== 'var-raw' ? 'Best closure improvement for this scan' : undefined)
    };
  }

  return scored;
}

/**
 * Re-ranks Specific Line Auto Fix suggestions using learned affinity weights alongside closure error.
 */
export function rankSpecificSuggestionsWithLearning(
  suggestions: SpecificCorrectionSuggestion[],
  personalPatterns: UserLearningPattern[],
  globalRules: GlobalLearningRule[]
): RankedSpecificSuggestion[] {
  if (suggestions.length === 0) return [];

  const prefScores = new Map<string, { score: number; reason: string }>();

  for (const p of personalPatterns) {
    if (!p.active) continue;
    const boost = Math.min(30, (p.confidenceCount || 1) * 7);
    if (p.preferredVariantId?.startsWith('smart-')) {
      prefScores.set(p.preferredVariantId, {
        score: (prefScores.get(p.preferredVariantId)?.score || 0) + boost,
        reason: `Preferred in your past edits (${p.confidenceCount}×)`
      });
    } else if (p.category === 'bearing_quadrant') {
      prefScores.set('smart-dir', {
        score: (prefScores.get('smart-dir')?.score || 0) + boost * 0.8,
        reason: 'Matches your past direction fixes'
      });
    } else if (p.category === 'unit_scale' || p.category === 'ocr_text') {
      prefScores.set('smart-meas', {
        score: (prefScores.get('smart-meas')?.score || 0) + boost * 0.6,
        reason: 'Matches your past measurement fixes'
      });
    }
  }

  for (const g of globalRules) {
    if (!g.active) continue;
    const boost = (g.priorityWeight || 5) * 3;
    if (g.preferredVariantId?.startsWith('smart-')) {
      prefScores.set(g.preferredVariantId, {
        score: (prefScores.get(g.preferredVariantId)?.score || 0) + boost,
        reason: `Global rule: ${g.title}`
      });
    }
  }

  const ranked = suggestions.map((s) => {
    const pref = prefScores.get(s.id);
    const closureScore = s.afterClosure < 0.05 ? 60 : Math.max(0, 40 - s.afterClosure * 2);
    return {
      ...s,
      learnedReason: pref?.reason,
      _rankScore: closureScore + (pref?.score || 0)
    };
  });

  ranked.sort((a, b) => b._rankScore - a._rankScore);

  return ranked.map(({ _rankScore, ...rest }, idx) => ({
    ...rest,
    isRecommended: idx === 0 && Boolean(rest.learnedReason || rest.afterClosure < 0.05)
  }));
}
