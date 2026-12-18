import {
  SurveySegment,
  CalculatedVertex,
  GeographicVertex,
  Lot,
  LotStatistics,
  UnitType,
  SurveyScaleCalculation,
  PaperSize,
  PaperOrientation,
  ExportScaleMode,
  PaperScaleMetrics
} from '../types';

/**
 * Computes geographic WGS84 coordinates (Latitude, Longitude) for each vertex
 * starting from a given Point 1 (P.O.B.) coordinate using direct geodetic formulas.
 */
export function calculateGeographicVertices(
  lot: Lot,
  startCoord: { lat: number; lng: number } = { lat: 14.599512, lng: 120.984221 }
): GeographicVertex[] {
  const vertices: GeographicVertex[] = [];
  const EARTH_RADIUS = 6371000; // Earth mean radius in meters

  let currentLat = startCoord.lat;
  let currentLng = startCoord.lng;

  // Point 1: Point of Beginning (P.O.B.)
  vertices.push({
    id: `geo-start-${lot.id}`,
    lat: currentLat,
    lng: currentLng,
    segmentIndex: -1,
    label: lot.startCoordinateDescription || 'Point 1 (P.O.B.)'
  });

  let ptNum = 2;
  lot.segments.forEach((seg, index) => {
    if (seg.isHidden) return; // Hidden segments are omitted

    // Same displacement the canvas uses (chord for curves), converted to meters
    const { dx: eastMeters, dy: northMeters } = calculateDisplacement(seg, 'm');

    // Delta latitude in degrees
    const deltaLatRad = northMeters / EARTH_RADIUS;
    const deltaLatDeg = (deltaLatRad * 180) / Math.PI;

    // Average latitude for longitude delta calculation
    const avgLatRad = ((currentLat + deltaLatDeg / 2) * Math.PI) / 180;

    // Delta longitude in degrees
    const deltaLngRad = eastMeters / (EARTH_RADIUS * Math.cos(avgLatRad));
    const deltaLngDeg = (deltaLngRad * 180) / Math.PI;

    currentLat += deltaLatDeg;
    currentLng += deltaLngDeg;

    vertices.push({
      id: `geo-${seg.id}`,
      lat: currentLat,
      lng: currentLng,
      segmentIndex: index,
      label: `Point ${ptNum}`
    });
    ptNum++;
  });

  return vertices;
}


/**
 * Normalizes a Quadrant Bearing string to standard N/S DD-MM-SS E/W style.
 * Returns { bearingStr: string, azimuth: number } or null if invalid.
 */
/**
 * Reads up to three numbers (degrees, minutes, seconds) from text and returns decimal degrees.
 * "123-45-30" -> 123.7583. Returns null when the text has no digits.
 */
export function parseDmsToDecimalDegrees(text: string): number | null {
  const nums = text.match(/\d+(?:\.\d+)?/g);
  if (!nums || nums.length === 0) return null;
  const deg = parseFloat(nums[0]) || 0;
  const min = nums.length > 1 ? parseFloat(nums[1]) || 0 : 0;
  const sec = nums.length > 2 ? parseFloat(nums[2]) || 0 : 0;
  return deg + min / 60 + sec / 3600;
}

/**
 * Finds the N/S letter that opens a quadrant bearing and the E/W letter that closes it.
 * Only standalone letters count (not the E in "DEG" or the S in "MINS"), and the words
 * NORTH/SOUTH/EAST/WEST are read as their letters.
 */
export function findQuadrantLetters(
  upperText: string
): { ns: 'N' | 'S'; ew: 'E' | 'W'; middle: string } | null {
  const normalized = upperText
    .replace(/\bNORTH\b/g, 'N')
    .replace(/\bSOUTH\b/g, 'S')
    .replace(/\bEAST\b/g, 'E')
    .replace(/\bWEST\b/g, 'W');
  const tokens = Array.from(normalized.matchAll(/(?<![A-Z])([NSEW])(?![A-Z])/g));
  const nsToken = tokens.find(t => t[1] === 'N' || t[1] === 'S');
  if (!nsToken || nsToken.index === undefined) return null;
  const nsIndex = nsToken.index;
  let ewToken: RegExpMatchArray | undefined;
  for (const t of tokens) {
    if ((t[1] === 'E' || t[1] === 'W') && t.index !== undefined && t.index > nsIndex) ewToken = t;
  }
  if (!ewToken || ewToken.index === undefined) return null;
  return {
    ns: nsToken[1] as 'N' | 'S',
    ew: ewToken[1] as 'E' | 'W',
    middle: normalized.substring(nsIndex + 1, ewToken.index)
  };
}

export function parseBearingToAzimuth(bearing: string, type: 'quadrant' | 'azimuth' = 'quadrant'): number {
  const clean = String(bearing ?? '').trim().toUpperCase().replace(/\s+/g, ' ');

  if (/^(?:DUE\s+)?NORTH$/.test(clean)) return 0;
  if (/^(?:DUE\s+)?EAST$/.test(clean)) return 90;
  if (/^(?:DUE\s+)?SOUTH$/.test(clean)) return 180;
  if (/^(?:DUE\s+)?WEST$/.test(clean)) return 270;

  const quadrant = type === 'azimuth' ? null : findQuadrantLetters(clean);

  if (!quadrant) {
    // Azimuth (or a bearing missing its N/S or E/W letter): read degrees-minutes-seconds
    const val = parseDmsToDecimalDegrees(clean);
    return val === null || !Number.isFinite(val) ? 0 : ((val % 360) + 360) % 360;
  }

  const startCoord = quadrant.ns;
  const endCoord = quadrant.ew;
  const decimalDegrees = parseDmsToDecimalDegrees(quadrant.middle) ?? 0;

  let azimuth = 0;
  if (startCoord === 'N' && endCoord === 'E') {
    azimuth = decimalDegrees;
  } else if (startCoord === 'S' && endCoord === 'E') {
    azimuth = 180 - decimalDegrees;
  } else if (startCoord === 'S' && endCoord === 'W') {
    azimuth = 180 + decimalDegrees;
  } else if (startCoord === 'N' && endCoord === 'W') {
    azimuth = 360 - decimalDegrees;
  }

  return (azimuth + 360) % 360;
}

/**
 * Formats a surveyor azimuth (clockwise from North) to traditional Quadrant Bearing notation.
 * When includeSeconds is true, formats to exact arcseconds (DD° MM' SS") instead of rounding to whole minutes.
 */
export function formatAzimuthToQuadrant(azimuth: number, includeSeconds: boolean = false): string {
  const normalized = (azimuth % 360 + 360) % 360;
  let prefix = 'N';
  let suffix = 'E';
  let angle = 0;

  if (normalized >= 0 && normalized < 90) {
    prefix = 'N';
    suffix = 'E';
    angle = normalized;
  } else if (normalized >= 90 && normalized < 180) {
    prefix = 'S';
    suffix = 'E';
    angle = 180 - normalized;
  } else if (normalized >= 180 && normalized < 270) {
    prefix = 'S';
    suffix = 'W';
    angle = normalized - 180;
  } else {
    prefix = 'N';
    suffix = 'W';
    angle = 360 - normalized;
  }

  if (includeSeconds) {
    let totalSeconds = Math.round(angle * 3600);
    const maxSeconds = 90 * 3600;
    if (totalSeconds > maxSeconds) totalSeconds = maxSeconds;
    const degrees = Math.floor(totalSeconds / 3600);
    const rem = totalSeconds % 3600;
    const minutes = Math.floor(rem / 60);
    const seconds = rem % 60;
    const minStr = minutes < 10 ? `0${minutes}` : `${minutes}`;
    const secStr = seconds < 10 ? `0${seconds}` : `${seconds}`;
    return `${prefix} ${degrees}° ${minStr}' ${secStr}" ${suffix}`;
  }

  let degrees = Math.floor(angle);
  let minutes = Math.round((angle - degrees) * 60);
  
  if (minutes >= 60) {
    degrees += 1;
    minutes -= 60;
  }

  // Return formatted quadrant bearing e.g. N 45° 30' 00" E
  const minStr = minutes < 10 ? `0${minutes}` : `${minutes}`;
  
  return `${prefix} ${degrees}° ${minStr}' 00" ${suffix}`;
}

const FEET_TO_METERS = 0.3048;

function normalizeUnit(unit: string | undefined): UnitType {
  const u = String(unit || '').trim().toLowerCase();
  return u === 'ft' || u === 'feet' || u === 'foot' ? 'ft' : 'm';
}

/**
 * Converts a length between meters and feet.
 */
export function convertLength(value: number, from: UnitType | string | undefined, to: UnitType | string | undefined): number {
  const f = normalizeUnit(from);
  const t = normalizeUnit(to);
  if (f === t) return value;
  return f === 'ft' ? value * FEET_TO_METERS : value / FEET_TO_METERS;
}

/**
 * The unit a lot's plane coordinates are expressed in: the unit of the first visible segment
 * (the same rule the UI, exports and scale tools use).
 */
export function getLotUnit(segments: SurveySegment[]): UnitType {
  const first = segments.find(s => !s.isHidden) || segments[0];
  return first ? normalizeUnit(first.unit) : 'm';
}

/**
 * Length a segment's displacement covers (chord for curves), in the segment's own unit.
 */
function getSegmentChordLength(segment: SurveySegment): number {
  return segment.type === 'curve' ? segment.chordDistance || segment.distance : segment.distance;
}

/**
 * Calculates dx and dy displacements for a survey segment.
 * When lotUnit is given, the result is converted into that unit so meter and foot courses can share one plot.
 */
export function calculateDisplacement(segment: SurveySegment, lotUnit?: UnitType): { dx: number; dy: number } {
  // Curves plot along their chord (chord bearing + chord distance), falling back to the plain bearing/distance.
  const bearing = segment.type === 'curve' ? segment.chordBearing || segment.bearing : segment.bearing;
  const azimuth = parseBearingToAzimuth(bearing, segment.bearingType);
  const rad = (azimuth * Math.PI) / 180;
  const rawLength = getSegmentChordLength(segment);
  const length = lotUnit ? convertLength(rawLength, segment.unit, lotUnit) : rawLength;

  return {
    dx: length * Math.sin(rad),
    dy: length * Math.cos(rad)
  };
}

/**
 * Rewrites a segment so its displacement equals (adjDX, adjDY), given in lotUnit.
 * Distances are stored back in the segment's own unit; bearings keep arcseconds.
 * For curves the chord bearing/distance are updated and the arc length is scaled with the chord.
 */
function applyAdjustedVector(seg: SurveySegment, adjDX: number, adjDY: number, lotUnit: UnitType): SurveySegment {
  const newLengthLot = Math.hypot(adjDX, adjDY);
  const newLength = convertLength(newLengthLot, lotUnit, seg.unit);
  let newAzimuth = Math.atan2(adjDX, adjDY) * (180 / Math.PI);
  newAzimuth = (newAzimuth + 360) % 360;
  const newBearing = formatAzimuthToQuadrant(newAzimuth, true);

  if (seg.type === 'curve') {
    const oldChord = getSegmentChordLength(seg);
    const ratio = oldChord > 0 ? newLength / oldChord : 1;
    return {
      ...seg,
      // Only overwrite the main bearing when it was standing in for a missing chord bearing
      ...(seg.chordBearing ? {} : { bearing: newBearing }),
      chordBearing: newBearing,
      bearingType: 'quadrant' as const,
      chordDistance: parseFloat(newLength.toFixed(3)),
      distance: parseFloat((seg.distance * ratio).toFixed(3)),
      ...(typeof seg.arcLength === 'number' ? { arcLength: parseFloat((seg.arcLength * ratio).toFixed(3)) } : {})
    };
  }

  return {
    ...seg,
    bearing: newBearing,
    bearingType: 'quadrant' as const,
    distance: parseFloat(newLength.toFixed(3))
  };
}

/**
 * Calculates cumulative vertices along a chain of segments, in the lot's unit (see getLotUnit).
 */
export function calculateVertices(lot: Lot): CalculatedVertex[] {
  const lotUnit = getLotUnit(lot.segments);
  const vertices: CalculatedVertex[] = [];
  let currentX = lot.startPoint?.x || 0;
  let currentY = lot.startPoint?.y || 0;

  // Point 1: Point of Beginning (P.O.B.) at start origin
  vertices.push({
    id: `v-start-${lot.id}`,
    x: currentX,
    y: currentY,
    segmentIndex: -1,
    label: lot.startCoordinateDescription || 'Point 1 (P.O.B.)'
  });

  let ptNum = 2;
  lot.segments.forEach((seg, index) => {
    if (seg.isHidden) return; // Hidden segments are completely omitted from geometry
    const { dx, dy } = calculateDisplacement(seg, lotUnit);
    currentX += dx;
    currentY += dy;
    vertices.push({
      id: `v-${seg.id}`,
      x: currentX,
      y: currentY,
      segmentIndex: index,
      label: `Point ${ptNum}`
    });
    ptNum++;
  });

  return vertices;
}

/**
 * Maps each visible (non-hidden) segment ID to its 1-indexed active course number (1, 2, 3...),
 * so Point 1 -> Point 2 on the canvas is always Line/Course #1 even when a leading BLLM/tie-line is hidden.
 */
export function getActiveCourseNumberMap(segments: SurveySegment[]): Map<string, number> {
  const map = new Map<string, number>();
  let activeNum = 0;
  for (const seg of segments) {
    if (!seg.isHidden) {
      activeNum += 1;
      map.set(seg.id, activeNum);
    }
  }
  return map;
}

export interface RawSegmentCornerMeta {
  fromCorner?: string;
  toCorner?: string;
  boundDescription?: string;
}

/**
 * Ensures any extracted BLLM / monument tie-line connecting to Corner 1 is marked isHidden: true
 * so the monument point/tie-line is always hidden and Active Course #1 begins cleanly at Point 1 -> Point 2.
 */
export function enforceMonumentTieLineHidden(
  segments: SurveySegment[],
  rawMeta: RawSegmentCornerMeta[] = [],
  sourceText?: string
): SurveySegment[] {
  if (!segments || segments.length === 0) return segments;

  const monumentRegex = /\b(bllm|blbm|mbm|bbm|pbm|bm|b\.l\.l\.m\.|b\.b\.m\.|m\.b\.m\.|prs[\s-]*92|mon\.?|monument|tie[\s-]*point|tie[\s-]*line|triangulation|ref(?:erence)?\s*(?:mon|point|pt))\b/i;
  const cornerOneRegex = /^(?:corner\s*|cor\.?\s*|pt\.?\s*|point\s*)?1\b|^p\.?o\.?b\.?$|point\s*(?:of\s*)?beginning/i;
  const cornerTwoRegex = /^(?:corner\s*|cor\.?\s*|pt\.?\s*|point\s*)?2\b/i;
  const zeroCornerRegex = /^(?:corner\s*|cor\.?\s*|pt\.?\s*|point\s*)?0\b/i;
  const numericCornerRegex = /^(?:corner\s*|cor\.?\s*|pt\.?\s*|point\s*)?\d+\b/i;

  let foundFirstActiveCorner = false;
  const updated = segments.map((seg, idx) => {
    const meta = rawMeta[idx] || {};
    const fromCorner = String(meta.fromCorner || '').trim();
    const toCorner = String(meta.toCorner || '').trim();
    const boundDesc = String(meta.boundDescription || seg.boundDescription || '').trim();

    const isExplicitOneToTwo = cornerOneRegex.test(fromCorner) && cornerTwoRegex.test(toCorner);
    if (isExplicitOneToTwo) {
      foundFirstActiveCorner = true;
      return seg.isHidden ? { ...seg, isHidden: false } : seg;
    }

    if (seg.isHidden) {
      if (!foundFirstActiveCorner && cornerOneRegex.test(toCorner)) {
        foundFirstActiveCorner = true;
      }
      return seg;
    }

    const isMonumentRef =
      monumentRegex.test(`${fromCorner} ${boundDesc}`) ||
      (!foundFirstActiveCorner && idx <= 1 && monumentRegex.test(toCorner) && !numericCornerRegex.test(toCorner));
    const isZeroToOne = zeroCornerRegex.test(fromCorner) && cornerOneRegex.test(toCorner);
    const isLeadingToCornerOne =
      !foundFirstActiveCorner &&
      idx <= 1 &&
      segments.length >= 4 &&
      cornerOneRegex.test(toCorner) &&
      (!fromCorner || zeroCornerRegex.test(fromCorner) || !numericCornerRegex.test(fromCorner));

    if (isMonumentRef || isZeroToOne || isLeadingToCornerOne) {
      if (cornerOneRegex.test(toCorner)) foundFirstActiveCorner = true;
      return { ...seg, isHidden: true };
    }

    foundFirstActiveCorner = true;
    return seg;
  });

  // Safety geometry check when deed/OCR text or metadata references a monument (e.g. "from BLLM No. 1")
  // and the model omitted fromCorner/toCorner & isHidden on segments[0].
  const firstMeta = rawMeta[0] || {};
  const firstExplicitOneToTwo =
    cornerOneRegex.test(String(firstMeta.fromCorner || '').trim()) &&
    cornerTwoRegex.test(String(firstMeta.toCorner || '').trim());
  const firstMetaText = `${firstMeta.fromCorner || ''} ${firstMeta.toCorner || ''} ${firstMeta.boundDescription || ''}`;
  const mentionsMonument =
    (typeof sourceText === 'string' &&
      /\b(?:from|of)\s+(?:bllm|blbm|mbm|bbm|pbm|bm|b\.l\.l\.m\.|b\.b\.m\.|m\.b\.m\.|monument|mon\.?|tie[\s-]*point)\b/i.test(sourceText)) ||
    monumentRegex.test(firstMetaText);

  if (updated.length >= 4 && !updated[0].isHidden && !firstExplicitOneToTwo && mentionsMonument) {
    const withZeroClosure = computeLotStatistics({
      id: 'tie-check-all',
      name: 'tie-check-all',
      color: '',
      startPoint: { x: 0, y: 0 },
      segments: updated
    }).closureDistance;
    const withoutZeroClosure = computeLotStatistics({
      id: 'tie-check-rest',
      name: 'tie-check-rest',
      color: '',
      startPoint: { x: 0, y: 0 },
      segments: updated.slice(1)
    }).closureDistance;

    if (withoutZeroClosure < withZeroClosure * 0.35 && withZeroClosure - withoutZeroClosure > 2) {
      updated[0] = { ...updated[0], isHidden: true };
    }
  }

  return updated;
}

/**
 * Computes lot statistics including area, perimeter, and error of closure.
 */
export function computeLotStatistics(lot: Lot): LotStatistics {
  const vertices = calculateVertices(lot);
  const activeSegments = lot.segments.filter(s => !s.isHidden);
  const lotUnit = getLotUnit(lot.segments);

  // Perimeter in the lot's unit (arc length for curves)
  let perimeter = 0;
  activeSegments.forEach(seg => {
    perimeter += convertLength(seg.distance, seg.unit, lotUnit);
  });

  // Calculate closure error
  let sumDX = 0;
  let sumDY = 0;
  activeSegments.forEach(seg => {
    const { dx, dy } = calculateDisplacement(seg, lotUnit);
    sumDX += dx;
    sumDY += dy;
  });

  const closureDistance = Math.sqrt(sumDX * sumDX + sumDY * sumDY);
  const closurePrecisionRatio = closureDistance > 0.001 && perimeter > 0
    ? Math.round(perimeter / closureDistance)
    : 999999; // Represents near-perfect closure

  // Compute area using the Shoelace formula on coordinates
  let areaRaw = 0;
  const n = vertices.length;
  if (n > 2) {
    for (let i = 0; i < n; i++) {
      const current = vertices[i];
      const next = vertices[(i + 1) % n];
      areaRaw += (current.x * next.y) - (next.x * current.y);
    }
    areaRaw = Math.abs(areaRaw * 0.5);
  }

  // Coordinates (and so the raw area) are in the lot's unit
  const designUnit: UnitType = lotUnit;

  let areaSqMeters = 0;
  let areaSqFeet = 0;

  if (designUnit === 'm') {
    areaSqMeters = areaRaw;
    areaSqFeet = areaRaw * 10.7639104;
  } else {
    areaSqFeet = areaRaw;
    areaSqMeters = areaRaw / 10.7639104;
  }

  const areaHectares = areaSqMeters / 10000;
  const areaAcres = areaSqFeet / 43560;

  return {
    perimeter,
    area: designUnit === 'm' ? areaSqMeters : areaSqFeet,
    areaAcres,
    areaHectares,
    areaSqMeters,
    areaSqFeet,
    closureErrorX: sumDX,
    closureErrorY: sumDY,
    closureDistance,
    closurePrecisionRatio
  };
}

/**
 * Adjusts boundaries using Bowditch Compass Rule to guarantee perfect polygon closure.
 */
export function adjustViaCompassRule(lot: Lot): Lot {
  const stats = computeLotStatistics(lot);
  const totalDist = stats.perimeter;
  
  if (totalDist === 0 || stats.closureDistance < 0.0001) {
    return lot; // no adjustment needed
  }

  const lotUnit = getLotUnit(lot.segments);

  const adjustedSegments = lot.segments.map(seg => {
    if (seg.isHidden) return seg; // Do not adjust tie-lines

    const { dx, dy } = calculateDisplacement(seg, lotUnit);
    const weight = convertLength(seg.distance, seg.unit, lotUnit) / totalDist;
    const adjDX = dx - stats.closureErrorX * weight;
    const adjDY = dy - stats.closureErrorY * weight;

    return applyAdjustedVector(seg, adjDX, adjDY, lotUnit);
  });

  return {
    ...lot,
    segments: adjustedSegments
  };
}

export interface SpecificAdjustmentResult {
  lot: Lot;
  adjustedIds: string[];
  beforeClosure: number;
  afterClosure: number;
}

/**
 * Closes a lot's closure error strictly by adjusting ONLY the specified selected segment IDs.
 * Unselected segments and hidden tie-lines remain completely untouched.
 * - If 1 segment is selected, it absorbs 100% of the closure error.
 * - If multiple segments are selected, the closure error is distributed proportionally (Bowditch-weighted)
 *   exclusively across those selected segments.
 */
export function adjustSpecificSegmentsToClose(
  lot: Lot,
  targetSegmentIds: string[]
): SpecificAdjustmentResult {
  const beforeStats = computeLotStatistics(lot);
  const targetSet = new Set(targetSegmentIds);
  const eligibleSegments = lot.segments.filter(
    (seg) => targetSet.has(seg.id) && !seg.isHidden
  );

  if (eligibleSegments.length === 0 || beforeStats.closureDistance < 0.0001) {
    return {
      lot,
      adjustedIds: [],
      beforeClosure: beforeStats.closureDistance,
      afterClosure: beforeStats.closureDistance
    };
  }

  const lotUnit = getLotUnit(lot.segments);
  const eligibleIdsSet = new Set(eligibleSegments.map((s) => s.id));
  const lengthInLotUnit = (seg: SurveySegment) =>
    Math.max(0, Number.isFinite(seg.distance) ? convertLength(seg.distance, seg.unit, lotUnit) : 0);
  const selectedTotalDist = eligibleSegments.reduce((sum, seg) => sum + lengthInLotUnit(seg), 0);

  const adjustedSegments = lot.segments.map((seg) => {
    if (!eligibleIdsSet.has(seg.id)) {
      return seg; // Leave all unselected and hidden segments strictly untouched
    }

    const weight =
      eligibleSegments.length === 1
        ? 1
        : selectedTotalDist > 0
          ? lengthInLotUnit(seg) / selectedTotalDist
          : 1 / eligibleSegments.length;

    const { dx, dy } = calculateDisplacement(seg, lotUnit);
    const adjDX = dx - beforeStats.closureErrorX * weight;
    const adjDY = dy - beforeStats.closureErrorY * weight;

    return applyAdjustedVector(seg, adjDX, adjDY, lotUnit);
  });

  const adjustedLot: Lot = {
    ...lot,
    segments: adjustedSegments
  };
  const afterStats = computeLotStatistics(adjustedLot);

  return {
    lot: adjustedLot,
    adjustedIds: eligibleSegments.map((s) => s.id),
    beforeClosure: beforeStats.closureDistance,
    afterClosure: afterStats.closureDistance
  };
}

export type DirectionFlipMode = 'ns' | 'ew' | 'reverse';

function flipBearingString(bearing: string, bearingType: 'quadrant' | 'azimuth' | undefined, mode: DirectionFlipMode): string {
  const trimmed = bearing.trim().toUpperCase();
  const match = trimmed.match(/^([NS])\s*(.+?)\s*([EW])$/i);
  if (match && bearingType !== 'azimuth') {
    const ns = match[1].toUpperCase();
    const mid = match[2].trim();
    const ew = match[3].toUpperCase();
    const nextNs = mode === 'ns' || mode === 'reverse' ? (ns === 'N' ? 'S' : 'N') : ns;
    const nextEw = mode === 'ew' || mode === 'reverse' ? (ew === 'E' ? 'W' : 'E') : ew;
    return `${nextNs} ${mid} ${nextEw}`;
  }
  const az = parseBearingToAzimuth(bearing, bearingType);
  let nextAz = az;
  if (mode === 'ns') nextAz = (180 - az + 360) % 360;
  else if (mode === 'ew') nextAz = (360 - az) % 360;
  else nextAz = (az + 180) % 360;
  return formatAzimuthToQuadrant(nextAz, true);
}

function flipSegmentDirection(seg: SurveySegment, mode: DirectionFlipMode): SurveySegment {
  const flippedBearing = flipBearingString(seg.bearing, seg.bearingType, mode);
  if (seg.type === 'curve' && seg.chordBearing) {
    return {
      ...seg,
      bearing: flippedBearing,
      chordBearing: flipBearingString(seg.chordBearing, seg.bearingType, mode),
      bearingType: 'quadrant' as const
    };
  }
  return { ...seg, bearing: flippedBearing, bearingType: 'quadrant' as const };
}

/**
 * Flips N/S, E/W, or 180° reverse direction strictly on selected non-hidden segments.
 */
export function flipSpecificSegmentsDirection(
  lot: Lot,
  targetSegmentIds: string[],
  mode: DirectionFlipMode
): Lot {
  const targetSet = new Set(targetSegmentIds);
  return {
    ...lot,
    segments: lot.segments.map((seg) => {
      if (!targetSet.has(seg.id) || seg.isHidden) return seg;
      const flippedBearing = flipBearingString(seg.bearing, seg.bearingType, mode);
      if (seg.type === 'curve') {
        const flippedChord = flipBearingString(seg.chordBearing || seg.bearing, seg.bearingType, mode);
        return {
          ...seg,
          bearing: flippedBearing,
          chordBearing: flippedChord,
          bearingType: 'quadrant' as const
        };
      }
      return {
        ...seg,
        bearing: flippedBearing,
        bearingType: 'quadrant' as const
      };
    })
  };
}

/**
 * Rotates bearing degrees clockwise by deltaDegrees strictly on selected non-hidden segments.
 */
export function rotateSpecificSegmentsDegrees(
  lot: Lot,
  targetSegmentIds: string[],
  deltaDegrees: number
): Lot {
  if (!Number.isFinite(deltaDegrees) || Math.abs(deltaDegrees) < 1e-6) return lot;
  const targetSet = new Set(targetSegmentIds);
  return {
    ...lot,
    segments: lot.segments.map((seg) => {
      if (!targetSet.has(seg.id) || seg.isHidden) return seg;
      const az = parseBearingToAzimuth(seg.bearing, seg.bearingType);
      const nextAz = (az + (deltaDegrees % 360) + 360) % 360;
      const nextBearing = formatAzimuthToQuadrant(nextAz, true);
      if (seg.type === 'curve') {
        const chordAz = parseBearingToAzimuth(seg.chordBearing || seg.bearing, seg.bearingType);
        const nextChordAz = (chordAz + (deltaDegrees % 360) + 360) % 360;
        return {
          ...seg,
          bearing: nextBearing,
          chordBearing: formatAzimuthToQuadrant(nextChordAz, true),
          bearingType: 'quadrant' as const
        };
      }
      return {
        ...seg,
        bearing: nextBearing,
        bearingType: 'quadrant' as const
      };
    })
  };
}

/**
 * Replaces quadrant angle theta with (90° - theta) strictly on selected non-hidden segments.
 */
export function complementSpecificSegmentsAngle(
  lot: Lot,
  targetSegmentIds: string[]
): Lot {
  const targetSet = new Set(targetSegmentIds);
  const complementAzimuth = (az: number) => {
    const n = (az % 360 + 360) % 360;
    if (n < 90) return 90 - n;
    if (n < 180) return 270 - n;
    if (n < 270) return 450 - n;
    return 630 - n;
  };
  return {
    ...lot,
    segments: lot.segments.map((seg) => {
      if (!targetSet.has(seg.id) || seg.isHidden) return seg;
      const az = parseBearingToAzimuth(seg.bearing, seg.bearingType);
      const nextBearing = formatAzimuthToQuadrant(complementAzimuth(az), true);
      if (seg.type === 'curve') {
        const chordAz = parseBearingToAzimuth(seg.chordBearing || seg.bearing, seg.bearingType);
        return {
          ...seg,
          bearing: nextBearing,
          chordBearing: formatAzimuthToQuadrant(complementAzimuth(chordAz), true),
          bearingType: 'quadrant' as const
        };
      }
      return {
        ...seg,
        bearing: nextBearing,
        bearingType: 'quadrant' as const
      };
    })
  };
}

export interface SpecificMeasurementOptions {
  distanceDelta?: number;
  distanceScale?: number;
  unit?: UnitType;
  convertDistanceForUnit?: boolean;
}

/**
 * Adjusts distance measurements and/or units strictly on selected non-hidden segments.
 */
export function adjustSpecificSegmentsMeasurement(
  lot: Lot,
  targetSegmentIds: string[],
  options: SpecificMeasurementOptions
): Lot {
  const targetSet = new Set(targetSegmentIds);
  return {
    ...lot,
    segments: lot.segments.map((seg) => {
      if (!targetSet.has(seg.id) || seg.isHidden) return seg;
      let nextDist = Number.isFinite(seg.distance) ? seg.distance : 0;
      let nextChordDist = seg.chordDistance;
      let nextUnit = seg.unit;

      if (options.unit && options.unit !== seg.unit) {
        if (options.convertDistanceForUnit) {
          const factor = options.unit === 'ft' ? 3.280839895 : 0.3048;
          nextDist *= factor;
          if (typeof nextChordDist === 'number') nextChordDist *= factor;
        }
        nextUnit = options.unit;
      }

      if (typeof options.distanceScale === 'number' && Number.isFinite(options.distanceScale) && options.distanceScale > 0) {
        nextDist *= options.distanceScale;
        if (typeof nextChordDist === 'number') nextChordDist *= options.distanceScale;
      }

      if (typeof options.distanceDelta === 'number' && Number.isFinite(options.distanceDelta)) {
        nextDist = Math.max(0, nextDist + options.distanceDelta);
        if (typeof nextChordDist === 'number') nextChordDist = Math.max(0, nextChordDist + options.distanceDelta);
      }

      return {
        ...seg,
        distance: parseFloat(nextDist.toFixed(3)),
        ...(typeof nextChordDist === 'number' ? { chordDistance: parseFloat(nextChordDist.toFixed(3)) } : {}),
        unit: nextUnit
      };
    })
  };
}

export interface SpecificCorrectionSuggestion {
  id: string;
  category: 'direction' | 'degrees' | 'measurement' | 'combined';
  title: string;
  detail: string;
  beforeClosure: number;
  afterClosure: number;
  lot: Lot;
}

/**
 * Diagnoses smart Direction, Degrees, Measurement, and Full Closure corrections
 * restricted strictly to the specified selected segment IDs.
 */
export function diagnoseSpecificSegmentsCorrections(
  lot: Lot,
  targetSegmentIds: string[]
): SpecificCorrectionSuggestion[] {
  const beforeStats = computeLotStatistics(lot);
  const targetSet = new Set(targetSegmentIds);
  const eligible = lot.segments.filter((s) => targetSet.has(s.id) && !s.isHidden);
  if (eligible.length === 0) return [];

  const suggestions: SpecificCorrectionSuggestion[] = [];
  const beforeClosure = beforeStats.closureDistance;

  // 1. Best Direction Fix (N/S, E/W, or 180° flips on selected lines only)
  let bestDirLot: Lot | null = null;
  let bestDirClosure = beforeClosure;
  let bestDirModes: DirectionFlipMode[] = [];

  if (eligible.length <= 4) {
    const modes: (DirectionFlipMode | null)[] = [null, 'ns', 'ew', 'reverse'];
    const totalCombos = Math.pow(4, eligible.length);
    for (let mask = 1; mask < totalCombos; mask++) {
      let tmp = mask;
      const chosenModes = new Map<string, DirectionFlipMode>();
      const usedModes: DirectionFlipMode[] = [];
      for (let idx = 0; idx < eligible.length; idx++) {
        const m = modes[tmp % 4];
        tmp = Math.floor(tmp / 4);
        if (m) {
          chosenModes.set(eligible[idx].id, m);
          usedModes.push(m);
        }
      }
      const candLot: Lot = {
        ...lot,
        segments: lot.segments.map((seg) => {
          const m = chosenModes.get(seg.id);
          if (!m) return seg;
          return flipSegmentDirection(seg, m);
        })
      };
      const st = computeLotStatistics(candLot);
      if (st.closureDistance < bestDirClosure - 0.01) {
        bestDirClosure = st.closureDistance;
        bestDirLot = candLot;
        bestDirModes = usedModes;
      }
    }
  } else {
    for (const m of ['ns', 'ew', 'reverse'] as DirectionFlipMode[]) {
      const candLot = flipSpecificSegmentsDirection(lot, targetSegmentIds, m);
      const st = computeLotStatistics(candLot);
      if (st.closureDistance < bestDirClosure - 0.01) {
        bestDirClosure = st.closureDistance;
        bestDirLot = candLot;
        bestDirModes = [m];
      }
    }
  }

  if (bestDirLot && bestDirClosure < beforeClosure - 0.05) {
    const uniqueModes = Array.from(new Set(bestDirModes));
    const modeDesc = uniqueModes
      .map((m) => (m === 'ns' ? 'N↔S' : m === 'ew' ? 'E↔W' : '180° Reverse'))
      .join(', ');
    suggestions.push({
      id: 'smart-dir',
      category: 'direction',
      title: `Fix Direction (${modeDesc})`,
      detail: `Corrects N/S or E/W quadrant direction on ${eligible.length === 1 ? 'selected line' : `${eligible.length} selected lines`} only.`,
      beforeClosure,
      afterClosure: bestDirClosure,
      lot: bestDirLot
    });
  }

  // 2. Best Degrees Fix (90°-θ complement, ±90°, or optimal degree rotation Δ° keeping lengths intact)
  let bestDegLot: Lot | null = null;
  let bestDegClosure = beforeClosure;
  let bestDegLabel = '';

  const compLot = complementSpecificSegmentsAngle(lot, targetSegmentIds);
  const compStats = computeLotStatistics(compLot);
  if (compStats.closureDistance < bestDegClosure - 0.05) {
    bestDegClosure = compStats.closureDistance;
    bestDegLot = compLot;
    bestDegLabel = '90°−θ Angle Complement';
  }

  for (const angle of [90, -90]) {
    const rotLot = rotateSpecificSegmentsDegrees(lot, targetSegmentIds, angle);
    const st = computeLotStatistics(rotLot);
    if (st.closureDistance < bestDegClosure - 0.05) {
      bestDegClosure = st.closureDistance;
      bestDegLot = rotLot;
      bestDegLabel = `${angle > 0 ? '+' : ''}${angle}° Rotation`;
    }
  }

  // Exact vector rotation solver: rotate ONLY selected lines' vector sum to oppose unselected lines
  let selDX = 0;
  let selDY = 0;
  let restDX = 0;
  let restDY = 0;
  const diagLotUnit = getLotUnit(lot.segments);
  lot.segments.forEach((seg) => {
    if (seg.isHidden) return;
    const { dx, dy } = calculateDisplacement(seg, diagLotUnit);
    if (targetSet.has(seg.id)) {
      selDX += dx;
      selDY += dy;
    } else {
      restDX += dx;
      restDY += dy;
    }
  });

  if (Math.hypot(selDX, selDY) > 0.01 && Math.hypot(restDX, restDY) > 0.01) {
    const curSelAz = (Math.atan2(selDX, selDY) * 180 / Math.PI + 360) % 360;
    const targetAz = (Math.atan2(-restDX, -restDY) * 180 / Math.PI + 360) % 360;
    let deltaDeg = ((targetAz - curSelAz + 540) % 360) - 180;
    if (Math.abs(deltaDeg) > 0.02) {
      const rotOptLot = rotateSpecificSegmentsDegrees(lot, targetSegmentIds, deltaDeg);
      const st = computeLotStatistics(rotOptLot);
      if (st.closureDistance < bestDegClosure - 0.05) {
        bestDegClosure = st.closureDistance;
        bestDegLot = rotOptLot;
        bestDegLabel = `Adjust Degrees by ${deltaDeg >= 0 ? '+' : ''}${deltaDeg.toFixed(2)}°`;
      }
    }
  }

  if (bestDegLot && bestDegClosure < beforeClosure - 0.05) {
    suggestions.push({
      id: 'smart-deg',
      category: 'degrees',
      title: `Fix Degrees (${bestDegLabel})`,
      detail: `Adjusts angle degrees on selected line(s) only while preserving original distances.`,
      beforeClosure,
      afterClosure: bestDegClosure,
      lot: bestDegLot
    });
  }

  // 3. Best Measurement Fix (decimal ×0.1/×10, ft↔m, or optimal length scaling along current bearings)
  let bestMeasLot: Lot | null = null;
  let bestMeasClosure = beforeClosure;
  let bestMeasLabel = '';

  const measPresets: Array<{ scale: number; label: string }> = [
    { scale: 0.1, label: '÷10 Decimal Shift' },
    { scale: 10, label: '×10 Decimal Shift' },
    { scale: 0.3048, label: 'ft → m (×0.3048)' },
    { scale: 3.28084, label: 'm → ft (×3.2808)' }
  ];
  for (const p of measPresets) {
    const cand = adjustSpecificSegmentsMeasurement(lot, targetSegmentIds, { distanceScale: p.scale });
    const st = computeLotStatistics(cand);
    if (st.closureDistance < bestMeasClosure - 0.05) {
      bestMeasClosure = st.closureDistance;
      bestMeasLot = cand;
      bestMeasLabel = p.label;
    }
  }

  const selLenSq = selDX * selDX + selDY * selDY;
  if (selLenSq > 0.001) {
    const optScale = ((-restDX * selDX) + (-restDY * selDY)) / selLenSq;
    if (optScale > 0.05 && optScale < 20 && Math.abs(optScale - 1) > 0.001) {
      const cand = adjustSpecificSegmentsMeasurement(lot, targetSegmentIds, { distanceScale: optScale });
      const st = computeLotStatistics(cand);
      if (st.closureDistance < bestMeasClosure - 0.05) {
        bestMeasClosure = st.closureDistance;
        bestMeasLot = cand;
        bestMeasLabel = `Scale Length ×${optScale.toFixed(3)}`;
      }
    }
  }

  if (bestMeasLot && bestMeasClosure < beforeClosure - 0.05) {
    suggestions.push({
      id: 'smart-meas',
      category: 'measurement',
      title: `Fix Measurement (${bestMeasLabel})`,
      detail: `Adjusts distance on selected line(s) only while preserving original bearings.`,
      beforeClosure,
      afterClosure: bestMeasClosure,
      lot: bestMeasLot
    });
  }

  // 4. Full Bearing (Degrees + Direction) + Measurement Closure on Selected Lines Only
  if (beforeClosure >= 0.001) {
    const fullRes = adjustSpecificSegmentsToClose(lot, targetSegmentIds);
    if (fullRes.adjustedIds.length > 0 && fullRes.afterClosure < beforeClosure) {
      suggestions.push({
        id: 'smart-combined',
        category: 'combined',
        title: `Full Closure (Degrees + Direction + Length)`,
        detail: `Adjusts bearing and length of ${eligible.length === 1 ? 'selected line' : `${eligible.length} selected lines`} only for exact 0.00 closure.`,
        beforeClosure,
        afterClosure: fullRes.afterClosure,
        lot: fullRes.lot
      });
    }
  }

  // Sort by lowest resulting closure error, preferring simpler single-dimension fixes when tied near 0
  suggestions.sort((a, b) => a.afterClosure - b.afterClosure);
  return suggestions;
}

/**
 * High-quality sample presets so user can experiment immediately.
 */
export const LOT_PRESETS: Lot[] = [
  {
    id: 'preset-郊区住宅',
    name: 'Suburban Residential Block',
    color: '#0EA5E9',
    startPoint: { x: 0, y: 0 },
    startCoordinateDescription: 'Steel Rebar Corner Marker',
    description: 'A typical L-shaped modern house division with slight angles and high precision requirement.',
    segments: [
      { id: 'pres-s1', type: 'line', bearing: 'N 72-15-00 E', bearingType: 'quadrant', distance: 45.5, unit: 'm' },
      { id: 'pres-s2', type: 'line', bearing: 'S 17-45-00 E', bearingType: 'quadrant', distance: 30.0, unit: 'm' },
      { id: 'pres-s3', type: 'line', bearing: 'S 72-15-00 W', bearingType: 'quadrant', distance: 25.0, unit: 'm' },
      { id: 'pres-s4', type: 'line', bearing: 'S 17-45-00 E', bearingType: 'quadrant', distance: 15.0, unit: 'm' },
      { id: 'pres-s5', type: 'line', bearing: 'S 72-15-00 W', bearingType: 'quadrant', distance: 20.5, unit: 'm' },
      { id: 'pres-s6', type: 'line', bearing: 'N 17-45-00 W', bearingType: 'quadrant', distance: 45.0, unit: 'm' }
    ]
  },
  {
    id: 'preset-农田',
    name: 'Historic Country Homestead',
    color: '#10B981',
    startPoint: { x: 100, y: 100 },
    startCoordinateDescription: 'Ancient Oak tree trunk center',
    description: 'An old parcel description from colonial days incorporating slight closure errors that need compass rule adjustment.',
    segments: [
      { id: 'pres-f1', type: 'line', bearing: 'N 12-30-00 W', bearingType: 'quadrant', distance: 120.0, unit: 'ft' },
      { id: 'pres-f2', type: 'line', bearing: 'N 88-15-00 E', bearingType: 'quadrant', distance: 250.0, unit: 'ft' },
      { id: 'pres-f3', type: 'line', bearing: 'S 15-45-00 E', bearingType: 'quadrant', distance: 140.0, unit: 'ft' },
      { id: 'pres-f4', type: 'line', bearing: 'S 85-20-00 W', bearingType: 'quadrant', distance: 260.0, unit: 'ft' } // Doesn't close perfectly until adjusted!
    ]
  },
  {
    id: 'preset-梯形',
    name: 'Trapezoidal Wedge',
    color: '#F59E0B',
    startPoint: { x: 50, y: -50 },
    startCoordinateDescription: 'BM Ref Pin (Elev 12.4m)',
    description: 'A sharp, narrow lot facing a busy commercial avenue.',
    segments: [
      { id: 'pres-w1', type: 'line', bearing: 'N 00-00-00 E', bearingType: 'quadrant', distance: 60.0, unit: 'm' },
      { id: 'pres-w2', type: 'line', bearing: 'S 60-30-00 E', bearingType: 'quadrant', distance: 42.5, unit: 'm' },
      { id: 'pres-w3', type: 'line', bearing: 'S 00-00-00 W', bearingType: 'quadrant', distance: 40.0, unit: 'm' },
      { id: 'pres-w4', type: 'line', bearing: 'N 90-00-00 W', bearingType: 'quadrant', distance: 37.0, unit: 'm' }
    ]
  }
];

/**
 * Scans every segment, tries standard flip combinations (flip N/S, flip E/W, flip both),
 * and checks if it dramatically improves closure distance.
 */
export function findQuadrantSwapCorrection(segments: SurveySegment[]): SurveySegment[] | null {
  if (segments.length < 2) return null;
  
  let bestSegments = [...segments];
  const originalStats = computeLotStatistics({ id: 'temp', name: 'temp', color: '', startPoint: { x: 0, y: 0 }, segments });
  let bestClosure = originalStats.closureDistance;
  let improved = false;
  
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg.isHidden || seg.type !== 'line') continue;
    
    const bearing = seg.bearing.trim().toUpperCase();
    const regex = /^([NS])\.?\s*([\d°º'’′"″`.:,\-\s]+?)\s*([EW])\.?$/i;
    const match = bearing.match(regex);
    if (!match) continue;
    
    const pre = match[1];
    const mid = match[2];
    const suf = match[3];
    
    const altPre = pre === 'N' ? 'S' : 'N';
    const altSuf = suf === 'E' ? 'W' : 'E';
    
    const candidates = [
      `${altPre} ${mid} ${suf}`,
      `${pre} ${mid} ${altSuf}`,
      `${altPre} ${mid} ${altSuf}`
    ];
    
    for (const cand of candidates) {
      const testSegs = segments.map((s, idx) => {
        if (idx === i) return { ...s, bearing: cand };
        return s;
      });
      const testStats = computeLotStatistics({ id: 'temp', name: 'temp', color: '', startPoint: { x: 0, y: 0 }, segments: testSegs });
      
      if (testStats.closureDistance < bestClosure - 1.0 && testStats.closureDistance < bestClosure * 0.85) {
        bestClosure = testStats.closureDistance;
        bestSegments = testSegs;
        improved = true;
      }
    }
  }
  
  return improved ? bestSegments : null;
}

/**
 * Tweak the final course segment's bearing and distance to close-seal the lot perfectly to (0,0).
 */
export function getPerfectClosureCorrection(segments: SurveySegment[]): SurveySegment[] {
  const visibleIndices: number[] = [];
  segments.forEach((seg, idx) => {
    if (!seg.isHidden) visibleIndices.push(idx);
  });
  if (visibleIndices.length < 2) return segments;

  const targetIdx = visibleIndices[visibleIndices.length - 1];
  const targetUnit = segments[targetIdx]?.unit || 'm';
  const lotUnit = getLotUnit(segments);

  const partialLot = {
    id: 'partial',
    name: 'partial',
    color: '',
    startPoint: { x: 0, y: 0 },
    segments: segments.filter((_, idx) => idx !== targetIdx)
  };
  
  const vertices = calculateVertices(partialLot);
  const lastV = vertices[vertices.length - 1];
  
  const dx = -lastV.x;
  const dy = -lastV.y;
  
  // Plot coordinates are in the lot's unit, so convert to the target segment's own unit
  const requiredDistWorld = Math.sqrt(dx * dx + dy * dy);
  const requiredDistInTargetUnit = convertLength(requiredDistWorld, lotUnit, targetUnit);
  let azimuth = Math.atan2(dx, dy) * (180 / Math.PI);
  azimuth = (azimuth + 360) % 360;
  
  const closingBearing = formatAzimuthToQuadrant(azimuth, true);
  
  return segments.map((seg, idx) => {
    if (idx === targetIdx) {
      return {
        ...seg,
        type: 'line' as const,
        bearing: closingBearing,
        bearingType: 'quadrant' as const,
        distance: parseFloat(requiredDistInTargetUnit.toFixed(3))
      };
    }
    return seg;
  });
}

/**
 * Automates creating diverse correction options so user can toggle through them.
 */
export function generateCorrectionVariants(segments: SurveySegment[], statedArea?: number): Array<{ id: string; name: string; description: string; segments: SurveySegment[] }> {
  if (segments.length === 0) return [];
  const list: Array<{ id: string; name: string; description: string; segments: SurveySegment[] }> = [];
  
  // 1. Raw OCR Interpret
  list.push({
    id: 'var-raw',
    name: 'Original OCR Transcription',
    description: 'Direct verbatim interpretation of boundaries found by Gemini. Best if you prefer to make manual corrections.',
    segments: [...segments]
  });
  
  // 2. Compass Rule Adjusted
  const compLot = adjustViaCompassRule({
    id: 'temp', name: 'temp', color: '', startPoint: { x: 0, y: 0 }, segments
  });
  list.push({
    id: 'var-compass',
    name: 'Bowditch Compass Rule Adjustment',
    description: 'Distributes the closing gap mathematically across every single segment. Perfect for normal surveyed titles with decimal variance.',
    segments: compLot.segments
  });
  
  // 3. Smart Exclude Suspect Tie-Line (only when first course is not already hidden)
  const visibleCount = segments.filter(s => !s.isHidden).length;
  const firstVisibleIdx = segments.findIndex(s => !s.isHidden);
  if (visibleCount >= 3 && firstVisibleIdx === 0) {
    const firstSeg = segments[0];
    const restVisible = segments.slice(1).filter(s => !s.isHidden);
    const avgRest = restVisible.length > 0
      ? restVisible.reduce((acc, s) => acc + s.distance, 0) / restVisible.length
      : 0;
    const isFirstLong = avgRest > 0 && firstSeg.distance > avgRest * 1.5;
    list.push({
      id: 'var-tie',
      name: 'Hide Course #1 (Filter Tie-line)',
      description: isFirstLong
        ? `Hides the first parsed course (${firstSeg.distance} ${firstSeg.unit}), which appears to be a very long reference monument tie-line.`
        : `Hides the first parsed course. Often Course #1 is actually a reference monument tie-line, creating a massive offset.`,
      segments: segments.map((s, idx) => (idx === 0 ? { ...s, isHidden: true } : s))
    });
  }

  // 4. Smart Exclude First Two Courses
  if (visibleCount >= 4 && !segments[0]?.isHidden) {
    list.push({
      id: 'var-tie2',
      name: 'Hide Courses #1 & #2 (Two Tie-lines)',
      description: 'Hides the first two courses. Often technical descriptions use two legs to connect a distant monument reference point to the actual lot boundary.',
      segments: segments.map((s, idx) => (idx < 2 ? { ...s, isHidden: true } : s))
    });
  }

  // 5. Smart Exclude Up To Longest Initial Distance Segment (Dynamic Tie-line Auto Skip)
  if (visibleCount >= 3) {
    const maxSearchIndex = Math.min(4, segments.length - 2); // check within first few segments
    let longestIdx = -1;
    let longestDistance = 0;
    
    for (let i = 0; i <= maxSearchIndex; i++) {
      if (segments[i].isHidden) continue;
      if (segments[i].distance > longestDistance) {
        longestDistance = segments[i].distance;
        longestIdx = i;
      }
    }
    
    // Create this variant if the longest is not immediately the first visible segment (to avoid duplicating 'var-tie')
    if (longestIdx > Math.max(0, firstVisibleIdx) && longestIdx < segments.length - 1) {
      list.push({
        id: 'var-long-tie-skip',
        name: `Hide Tie-Lines Up To Long Segment`,
        description: `Hides all initial segments up to the exceptionally long leg (${longestDistance} ${segments[longestIdx].unit || 'ft'}), starting the boundary plot after it.`,
        segments: segments.map((s, idx) => (idx <= longestIdx ? { ...s, isHidden: true } : s))
      });
    }
  }
  
  // 6. Force Close Seal (Snap back to Corner 1)
  if (segments.length >= 2) {
    list.push({
      id: 'var-snap',
      name: 'Perfect Snap Seal (Correct final course)',
      description: 'Rewrites the last course bearing and length to snap the tract boundary perfectly tight back to Point 1 (0, 0).',
      segments: getPerfectClosureCorrection(segments)
    });
  }
  
  // 7. Flip reversed OCR Quadrants (N/S or E/W errors)
  const flipped = findQuadrantSwapCorrection(segments);
  if (flipped) {
    list.push({
      id: 'var-flip',
      name: 'Correct Common Quadrant Typos (Direction Flipper)',
      description: 'Corrects mirrored N/S or E/W errors on distorted angles. Useful when the scanner swapped key letters.',
      segments: flipped
    });
  }

  // 8. Auto-Scale to match Stated Area exactly
  if (statedArea !== undefined && statedArea > 0) {
    const compLot = adjustViaCompassRule({ id: 't', name: '', color: '', startPoint: { x: 0, y: 0 }, segments });
    const stats = computeLotStatistics(compLot);
    
    // The stated area is entered/extracted in the lot's unit (sq m for meter lots, sq ft for feet lots)
    const computedArea = stats.area;
    if (computedArea > 0) {
      const ratio = statedArea / computedArea;
      const scale = Math.sqrt(ratio);
      
      if (scale >= 0.1 && scale <= 10) {
        list.push({
          id: 'var-scale-area',
          name: 'Strict Match to TCT Total Area',
          description: `Dynamically scales distances by ${scale.toFixed(3)}x to match strictly the extracted TCT total area (${statedArea} sq ${getLotUnit(segments)}). Preserves original shape.`,
          segments: compLot.segments.map(seg => {
            if (seg.isHidden) return seg;
            const scaleField = (v: number | undefined) =>
              typeof v === 'number' ? { value: parseFloat((v * scale).toFixed(3)) } : null;
            const chord = scaleField(seg.chordDistance);
            const arc = scaleField(seg.arcLength);
            const radius = scaleField(seg.radius);
            return {
              ...seg,
              distance: parseFloat((seg.distance * scale).toFixed(3)),
              ...(chord ? { chordDistance: chord.value } : {}),
              ...(arc ? { arcLength: arc.value } : {}),
              ...(radius ? { radius: radius.value } : {})
            };
          })
        });
      }
    }
  }
  
  return list;
}

/**
 * Rounds a raw scale ratio UP to the nearest standard engineering scale factor.
 */
export function roundUpToStandardSurveyScale(rawScale: number): number {
  if (rawScale <= 0) return 100;
  const STANDARD_SCALES = [
    10, 20, 25, 30, 40, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500,
    600, 750, 1000, 1250, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000,
    12500, 15000, 20000, 25000, 50000, 100000
  ];
  for (const s of STANDARD_SCALES) {
    if (s >= rawScale) {
      return s;
    }
  }
  return Math.ceil(rawScale / 5000) * 5000;
}

/**
 * Calculates the optimal map scale factor to fit a custom lot plot onto a specific paper size
 * adhering strictly to GIS and land surveying computational rules.
 */
export function calculateOptimalSurveyScale(
  vertices: CalculatedVertex[],
  paperWidthMm: number = 210,
  paperHeightMm: number = 297,
  targetMarginMm: number = 20,
  lotUnit: UnitType = 'm',
  overrideScaleRatio?: number
): SurveyScaleCalculation {
  // 1. Printable Area
  const printableWidthMm = Math.max(10, paperWidthMm - (2 * targetMarginMm));
  const printableHeightMm = Math.max(10, paperHeightMm - (2 * targetMarginMm));

  // 2. Lot Bounding Box
  let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
  if (!vertices || vertices.length === 0) {
    xMin = 0; xMax = 10; yMin = 0; yMax = 10;
  } else {
    vertices.forEach(v => {
      if (v.x < xMin) xMin = v.x;
      if (v.x > xMax) xMax = v.x;
      if (v.y < yMin) yMin = v.y;
      if (v.y > yMax) yMax = v.y;
    });
  }

  const lotWidthUnit = Math.max(0.001, xMax - xMin);
  const lotHeightUnit = Math.max(0.001, yMax - yMin);

  // Convert lot dimensions from meters to millimeters (multiply by 1000)
  const CONVERSION_FT_TO_M = 0.3048;
  const lotWidthMeters = lotUnit === 'ft' ? lotWidthUnit * CONVERSION_FT_TO_M : lotWidthUnit;
  const lotHeightMeters = lotUnit === 'ft' ? lotHeightUnit * CONVERSION_FT_TO_M : lotHeightUnit;

  // 3. Scaling Ratios
  const scaleWidth = (lotWidthMeters * 1000) / printableWidthMm;
  const scaleHeight = (lotHeightMeters * 1000) / printableHeightMm;

  // 4. Max Scale Factor
  const rawScaleRatio = Math.max(scaleWidth, scaleHeight);
  const standardScaleRatio = roundUpToStandardSurveyScale(rawScaleRatio);

  const selectedScaleRatio = overrideScaleRatio && overrideScaleRatio > 0 
    ? overrideScaleRatio 
    : standardScaleRatio;

  // 5. Centering Coordinates
  const scaledLotWidthMm = (lotWidthMeters * 1000) / selectedScaleRatio;
  const scaledLotHeightMm = (lotHeightMeters * 1000) / selectedScaleRatio;

  const offsetXMm = (printableWidthMm - scaledLotWidthMm) / 2;
  const offsetYMm = (printableHeightMm - scaledLotHeightMm) / 2;

  const centerXTranslationMm = targetMarginMm + offsetXMm;
  const centerYTranslationMm = targetMarginMm + offsetYMm;

  return {
    paperWidthMm,
    paperHeightMm,
    targetMarginMm,
    printableWidthMm,
    printableHeightMm,
    lotWidthMeters,
    lotHeightMeters,
    lotWidthUnit,
    lotHeightUnit,
    scaleWidth,
    scaleHeight,
    rawScaleRatio,
    standardScaleRatio,
    selectedScaleRatio,
    scaledLotWidthMm,
    scaledLotHeightMm,
    offsetXMm,
    offsetYMm,
    centerXTranslationMm,
    centerYTranslationMm
  };
}

export interface RawTctBoundaryNote {
  text?: string;
  fromPoint?: number;
  toPoint?: number;
  adjoiningProperty?: string;
  direction?: string;
}

export interface CanvasBoundaryNote {
  id: string;
  text: string;
  color?: string;
  rotation?: number;
  x?: number;
  y?: number;
}

/**
 * Converts extracted TCT boundary notes (e.g. "Pt. 1 - 4 by Lot 6") and/or per-segment boundDescriptions
 * into canvas Note overlays with smart outward coordinates positioned near their corresponding boundary span.
 */
export function buildCanvasBoundaryNotes(
  segments: SurveySegment[],
  rawBoundaryNotes: RawTctBoundaryNote[] = []
): CanvasBoundaryNote[] {
  const visibleSegments = segments.filter(s => !s.isHidden);
  if (visibleSegments.length === 0) return [];

  const verts = calculateVertices({
    id: 'notes-calc',
    name: 'notes-calc',
    color: '',
    startPoint: { x: 0, y: 0 },
    segments: visibleSegments
  });

  // Corner vertices 1..N (exclude duplicate closing vertex if present)
  const cornerCount = visibleSegments.length;
  const corners = verts.slice(0, cornerCount);
  if (corners.length === 0) return [];

  const xs = verts.map(v => v.x);
  const ys = verts.map(v => v.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const lotSpan = Math.max(maxX - minX, maxY - minY, 10);

  const cx = corners.reduce((acc, v) => acc + v.x, 0) / corners.length;
  const cy = corners.reduce((acc, v) => acc + v.y, 0) / corners.length;
  const outwardPush = Math.max(lotSpan * 0.14, 3.5);

  const computePositionForSpan = (
    fromPt?: number,
    toPt?: number,
    directionHint?: string,
    fallbackIdx: number = 0
  ): { x: number; y: number } => {
    if (cornerCount === 1 && verts.length >= 2) {
      const mx = (verts[0].x + verts[1].x) / 2;
      const my = (verts[0].y + verts[1].y) / 2;
      return {
        x: parseFloat(mx.toFixed(2)),
        y: parseFloat((my + outwardPush * 0.5).toFixed(2))
      };
    }

    if (
      typeof fromPt === 'number' &&
      Number.isFinite(fromPt) &&
      fromPt >= 1 &&
      fromPt <= cornerCount
    ) {
      const startIdx = Math.round(fromPt) - 1;
      const validToPt =
        typeof toPt === 'number' && Number.isFinite(toPt) && toPt >= 1 && toPt <= cornerCount
          ? Math.round(toPt)
          : ((startIdx + 1) % cornerCount) + 1;
      const endIdx = validToPt - 1;

      const spanVerts: { x: number; y: number }[] = [];
      let curr = startIdx;
      let steps = 0;
      while (steps <= cornerCount) {
        spanVerts.push(corners[curr]);
        if (curr === endIdx) break;
        curr = (curr + 1) % cornerCount;
        steps++;
      }

      const mx = spanVerts.reduce((acc, v) => acc + v.x, 0) / spanVerts.length;
      const my = spanVerts.reduce((acc, v) => acc + v.y, 0) / spanVerts.length;
      const vx = mx - cx;
      const vy = my - cy;
      const vLen = Math.hypot(vx, vy);

      if (vLen > 0.05) {
        const ux = vx / vLen;
        const uy = vy / vLen;
        const maxProj = spanVerts.reduce(
          (best, p) => Math.max(best, (p.x - cx) * ux + (p.y - cy) * uy),
          vLen
        );
        const totalDist = Math.max(0, maxProj - vLen) + outwardPush;
        // Because canvas notes render with textAnchor="start", give left-side notes extra horizontal clearance
        const xMultiplier = ux < -0.1 ? 2.1 : 1.0;
        return {
          x: parseFloat((mx + ux * totalDist * xMultiplier).toFixed(2)),
          y: parseFloat((my + uy * totalDist).toFixed(2))
        };
      }
    }

    const dir = (directionHint || '').trim().toUpperCase();
    if (dir) {
      const midX = (minX + maxX) / 2;
      const midY = (minY + maxY) / 2;
      let dx = 0;
      let dy = 0;
      if (dir.includes('N')) dy += 1;
      if (dir.includes('S')) dy -= 1;
      if (dir.includes('E')) dx += 1;
      if (dir.includes('W')) dx -= 1;
      if (dx !== 0 || dy !== 0) {
        return {
          x: parseFloat((midX + dx * (lotSpan * 0.5 + outwardPush * 0.5)).toFixed(2)),
          y: parseFloat((midY + dy * (lotSpan * 0.5 + outwardPush * 0.5)).toFixed(2))
        };
      }
    }

    return {
      x: parseFloat((minX - outwardPush).toFixed(2)),
      y: parseFloat((maxY + outwardPush * 0.6 - fallbackIdx * Math.max(lotSpan * 0.12, 3)).toFixed(2))
    };
  };

  const results: CanvasBoundaryNote[] = [];
  const seenTexts = new Set<string>();

  if (Array.isArray(rawBoundaryNotes)) {
    rawBoundaryNotes.forEach((raw, idx) => {
      const adjoining = (raw.adjoiningProperty || '')
        .replace(/^bounded\s+by\s*/i, '')
        .replace(/^by\s+/i, '')
        .trim();
      let formattedText = (raw.text || '').trim();

      if (
        typeof raw.fromPoint === 'number' &&
        typeof raw.toPoint === 'number' &&
        adjoining
      ) {
        formattedText = `Pt. ${Math.round(raw.fromPoint)} - ${Math.round(raw.toPoint)} by ${adjoining}`;
      } else if (!formattedText && adjoining) {
        formattedText = `by ${adjoining}`;
      }

      if (!formattedText) return;
      const key = formattedText.toLowerCase();
      if (seenTexts.has(key)) return;
      seenTexts.add(key);

      const pos = computePositionForSpan(raw.fromPoint, raw.toPoint, raw.direction, idx);
      results.push({
        id: `tct-note-${idx}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: formattedText,
        x: pos.x,
        y: pos.y
      });
    });
  }

  // Fallback / supplement: group consecutive visible segments sharing the same inline boundDescription
  if (results.length === 0) {
    let runStartIdx = -1;
    let runDesc = '';

    const flushRun = (endSegIdx: number) => {
      if (runStartIdx === -1 || !runDesc) return;
      const fromPt = runStartIdx + 1;
      const toPt = ((endSegIdx + 1) % cornerCount) + 1;
      const cleanDesc = runDesc.replace(/^bounded\s+by\s*/i, '').replace(/^by\s+/i, '').trim();
      if (!cleanDesc) return;
      const formattedText = `Pt. ${fromPt} - ${toPt} by ${cleanDesc}`;
      const key = formattedText.toLowerCase();
      if (!seenTexts.has(key)) {
        seenTexts.add(key);
        const pos = computePositionForSpan(fromPt, toPt, undefined, results.length);
        results.push({
          id: `seg-note-${runStartIdx}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          text: formattedText,
          x: pos.x,
          y: pos.y
        });
      }
    };

    visibleSegments.forEach((seg, idx) => {
      const desc = (seg.boundDescription || '').trim();
      if (desc && desc.toLowerCase() === runDesc.toLowerCase()) {
        // continue current contiguous run
      } else {
        if (runStartIdx !== -1) flushRun(idx - 1);
        if (desc) {
          runStartIdx = idx;
          runDesc = desc;
        } else {
          runStartIdx = -1;
          runDesc = '';
        }
      }
    });
    if (runStartIdx !== -1) {
      flushRun(visibleSegments.length - 1);
    }
  }

  return results;
}

export function getPaperDimensionsMm(
  paperSize: PaperSize,
  orientation: PaperOrientation
): { widthMm: number; heightMm: number } {
  let w = 210;
  let h = 297;
  if (paperSize === 'Letter') {
    w = 215.9;
    h = 279.4;
  } else if (paperSize === 'Legal') {
    w = 215.9;
    h = 355.6;
  } else if (paperSize === 'A3') {
    w = 297;
    h = 420;
  }
  return orientation === 'landscape' ? { widthMm: h, heightMm: w } : { widthMm: w, heightMm: h };
}

export interface ComputePaperScaleParams {
  vertices: CalculatedVertex[];
  notes?: Array<{ text: string; x?: number; y?: number }>;
  lotUnit: UnitType;
  paperSize: PaperSize;
  orientation: PaperOrientation;
  marginMm: number;
  headerReserveMm?: number;
  footerReserveMm?: number;
  scaleMode: ExportScaleMode;
  inchValue: number;
  inchUnit: UnitType;
  offsetXIn?: number;
  offsetYIn?: number;
  forceAutoScale?: boolean;
}

export function computePaperScaleMetrics(params: ComputePaperScaleParams): PaperScaleMetrics {
  const {
    vertices,
    notes = [],
    lotUnit,
    paperSize,
    orientation,
    marginMm: rawMarginMm,
    headerReserveMm = 54,
    footerReserveMm = 36,
    scaleMode,
    inchValue,
    inchUnit,
    offsetXIn = 0,
    offsetYIn = 0,
    forceAutoScale = false
  } = params;

  const DPI = 300;
  const MM_PER_INCH = 25.4;
  const MM_TO_PX = DPI / MM_PER_INCH;
  const FT_PER_METER = 3.280839895;

  const { widthMm: paperWidthMm, heightMm: paperHeightMm } = getPaperDimensionsMm(paperSize, orientation);
  const maxSafeMargin = Math.max(0, Math.floor(Math.min(paperWidthMm, paperHeightMm) / 2) - 5);
  const marginMm = Math.max(0, Math.min(maxSafeMargin, Number.isFinite(rawMarginMm) ? rawMarginMm : 5));

  const printableLeftMm = marginMm;
  const printableTopMm = Math.max(marginMm, headerReserveMm);
  const printableWidthMm = Math.max(20, paperWidthMm - marginMm * 2);
  const printableBottomReserveMm = Math.max(marginMm, footerReserveMm);
  const printableHeightMm = Math.max(35, paperHeightMm - printableTopMm - printableBottomReserveMm);

  const printableWidthIn = printableWidthMm / MM_PER_INCH;
  const printableHeightIn = printableHeightMm / MM_PER_INCH;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  if (!vertices || vertices.length === 0) {
    minX = 0;
    maxX = 10;
    minY = 0;
    maxY = 10;
  } else {
    vertices.forEach(v => {
      if (v.x < minX) minX = v.x;
      if (v.x > maxX) maxX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.y > maxY) maxY = v.y;
    });
  }

  const rawGroundW = Math.max(0.1, maxX - minX);
  const rawGroundH = Math.max(0.1, maxY - minY);
  const padX = Math.max(rawGroundW * 0.08, 1.5);
  const padY = Math.max(rawGroundH * 0.08, 1.5);

  const viewMinX = minX - padX;
  const viewMaxX = maxX + padX;
  const viewMinY = minY - padY;
  const viewMaxY = maxY + padY;
  const viewWidthGround = viewMaxX - viewMinX;
  const viewHeightGround = viewMaxY - viewMinY;

  const toDisplayUnit = (valInLotUnit: number) => {
    if (lotUnit === inchUnit) return valInLotUnit;
    return lotUnit === 'm' ? valInLotUnit * FT_PER_METER : valInLotUnit / FT_PER_METER;
  };

  const viewWInDisplayUnit = toDisplayUnit(viewWidthGround);
  const viewHInDisplayUnit = toDisplayUnit(viewHeightGround);

  const minUnitsPerInchRaw = Math.max(
    viewWInDisplayUnit / Math.max(0.5, printableWidthIn),
    viewHInDisplayUnit / Math.max(0.5, printableHeightIn)
  );
  const minScalePromptValue = Math.max(1, Math.ceil(minUnitsPerInchRaw));

  const minMetersPerInchRaw = inchUnit === 'm' ? minUnitsPerInchRaw : minUnitsPerInchRaw / FT_PER_METER;
  const minMetricRatio = Math.max(1, Math.ceil((minMetersPerInchRaw * 1000) / MM_PER_INCH));
  const standardMetricRatio = roundUpToStandardSurveyScale(minMetricRatio);

  let activeUnitsPerInch = minScalePromptValue;
  if (!forceAutoScale && scaleMode === 'inch') {
    activeUnitsPerInch = inchValue > 0 ? inchValue : minScalePromptValue;
  }

  const groundUnitsPerInch =
    lotUnit === inchUnit
      ? activeUnitsPerInch
      : lotUnit === 'm'
      ? activeUnitsPerInch / FT_PER_METER
      : activeUnitsPerInch * FT_PER_METER;

  const activePixelsPerGroundUnit = DPI / Math.max(0.0001, groundUnitsPerInch);
  const metersPerInchActive = inchUnit === 'm' ? activeUnitsPerInch : activeUnitsPerInch / FT_PER_METER;
  const activeMetricRatio = Math.round((metersPerInchActive * 1000) / MM_PER_INCH);

  const targetSvgWidthPx = viewWidthGround * activePixelsPerGroundUnit;
  const targetSvgHeightPx = viewHeightGround * activePixelsPerGroundUnit;
  const drawnWidthIn = targetSvgWidthPx / DPI;
  const drawnHeightIn = targetSvgHeightPx / DPI;

  const printableLeftPx = printableLeftMm * MM_TO_PX;
  const printableTopPx = printableTopMm * MM_TO_PX;
  const printableWidthPx = printableWidthMm * MM_TO_PX;
  const printableHeightPx = printableHeightMm * MM_TO_PX;

  const baseLeftPx = printableLeftPx + (printableWidthPx - targetSvgWidthPx) / 2;
  const printableCenterTopPx = printableTopPx + (printableHeightPx - targetSvgHeightPx) / 2;
  const paperHeightPx = paperHeightMm * MM_TO_PX;
  const paperCenterTopPx = (paperHeightPx - targetSvgHeightPx) / 2;
  const verticalSlackPx = Math.max(0, printableHeightPx - targetSvgHeightPx);
  const safeGapPx = Math.min(verticalSlackPx / 2, 100);
  const minAllowedTopPx = printableTopPx + safeGapPx;
  const maxAllowedTopPx = Math.max(minAllowedTopPx, printableTopPx + printableHeightPx - targetSvgHeightPx - safeGapPx);
  const baseTopPx =
    verticalSlackPx > 0
      ? Math.max(minAllowedTopPx, Math.min(maxAllowedTopPx, Math.min(printableCenterTopPx, paperCenterTopPx)))
      : printableCenterTopPx;

  const safeOffsetX = Number.isFinite(offsetXIn) ? offsetXIn : 0;
  const safeOffsetY = Number.isFinite(offsetYIn) ? offsetYIn : 0;
  // Horizontal: + moves right, - moves left. Vertical: + moves up, - moves down.
  const finalLeftPx = baseLeftPx + safeOffsetX * DPI;
  const finalTopPx = baseTopPx - safeOffsetY * DPI;

  const epsPx = 4;
  const exceedsSize = activeUnitsPerInch < minUnitsPerInchRaw - 0.02;
  const exceedsLeft = finalLeftPx < printableLeftPx - epsPx;
  const exceedsRight = finalLeftPx + targetSvgWidthPx > printableLeftPx + printableWidthPx + epsPx;
  const exceedsTop = finalTopPx < printableTopPx - epsPx;
  const exceedsBottom = finalTopPx + targetSvgHeightPx > printableTopPx + printableHeightPx + epsPx;

  let overflowMessage: string | null = null;
  if (exceedsSize) {
    overflowMessage = `Scale ${activeUnitsPerInch.toLocaleString(undefined, { maximumFractionDigits: 1 })} is below the minimum ${minScalePromptValue} ${inchUnit === 'm' ? 'm' : 'ft'}/in needed to fit this paper.`;
  } else if (exceedsLeft || exceedsRight || exceedsTop || exceedsBottom) {
    overflowMessage = 'Placement adjustment shifts part of the plot outside the printable area.';
  }

  return {
    paperWidthMm,
    paperHeightMm,
    marginMm,
    printableLeftMm,
    printableTopMm,
    printableWidthMm,
    printableHeightMm,
    printableWidthIn,
    printableHeightIn,
    viewMinX,
    viewMaxX,
    viewMinY,
    viewMaxY,
    viewWidthGround,
    viewHeightGround,
    minUnitsPerInchRaw,
    minScalePromptValue,
    minMetricRatio,
    standardMetricRatio,
    activePixelsPerGroundUnit,
    activeUnitsPerInch,
    activeMetricRatio,
    drawnWidthIn,
    drawnHeightIn,
    baseLeftPx,
    baseTopPx,
    finalLeftPx,
    finalTopPx,
    targetSvgWidthPx,
    targetSvgHeightPx,
    fitsPaper: !overflowMessage,
    overflowMessage
  };
}

