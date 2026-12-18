import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseBearingToAzimuth,
  computeLotStatistics,
  adjustViaCompassRule,
  adjustSpecificSegmentsToClose,
  getPerfectClosureCorrection,
  calculateGeographicVertices,
  findQuadrantSwapCorrection,
  generateCorrectionVariants,
  LOT_PRESETS
} from './surveyMath';
import type { Lot, SurveySegment } from '../types';

const close = (actual: number, expected: number, tol = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= tol, `expected ${expected}, got ${actual}`);

const lotOf = (segments: SurveySegment[]): Lot => ({
  id: 't',
  name: 't',
  color: '',
  startPoint: { x: 0, y: 0 },
  segments
});

const line = (id: string, bearing: string, distance: number, unit: 'm' | 'ft' = 'm'): SurveySegment => ({
  id,
  type: 'line',
  bearing,
  bearingType: 'quadrant',
  distance,
  unit
});

test('parses quadrant bearings in symbol, dash and word styles', () => {
  close(parseBearingToAzimuth('N 45-30-00 E'), 45.5);
  close(parseBearingToAzimuth("N 45° 30' W"), 314.5);
  close(parseBearingToAzimuth('S 45 DEG 30 MIN W'), 225.5);
  close(parseBearingToAzimuth('SOUTH 45 DEG. WEST'), 225);
  close(parseBearingToAzimuth('S. 45 D. 30 M. W.'), 225.5);
  close(parseBearingToAzimuth('N 10 DEG 15 MIN 30 SEC E'), 10 + 15 / 60 + 30 / 3600);
  close(parseBearingToAzimuth('N 10 D 15 M 30 S E'), 10 + 15 / 60 + 30 / 3600);
  close(parseBearingToAzimuth('N45E'), 45);
  close(parseBearingToAzimuth('DUE WEST'), 270);
});

test('keeps minutes and seconds on azimuth bearings', () => {
  close(parseBearingToAzimuth('123-45-30', 'azimuth'), 123 + 45 / 60 + 30 / 3600);
  close(parseBearingToAzimuth('123-45-30'), 123 + 45 / 60 + 30 / 3600);
  close(parseBearingToAzimuth('123.5', 'azimuth'), 123.5);
});

test('mixed meter and foot courses plot in one consistent unit', () => {
  const stats = computeLotStatistics(lotOf([line('1', 'N 0-00 E', 10, 'm'), line('2', 'S 0-00 E', 10 / 0.3048, 'ft')]));
  close(stats.closureDistance, 0, 1e-9);
  close(stats.perimeter, 20, 1e-9);
});

test('snap seal closes a lot measured in feet', () => {
  const sealed = getPerfectClosureCorrection(LOT_PRESETS[1].segments);
  const stats = computeLotStatistics(lotOf(sealed));
  assert.ok(stats.closureDistance < 0.01, `closure ${stats.closureDistance}`);
});

test('compass rule closes to within millimetres', () => {
  for (const preset of LOT_PRESETS) {
    const adjusted = adjustViaCompassRule(preset);
    const stats = computeLotStatistics(adjusted);
    assert.ok(stats.closureDistance < 0.005, `${preset.name}: closure ${stats.closureDistance}`);
  }
});

const curveLot = (): Lot =>
  lotOf([
    line('1', 'N 0-00 E', 100),
    line('2', 'S 90-00 E', 100),
    {
      id: '3',
      type: 'curve',
      bearing: 'S 45-00 W',
      chordBearing: 'S 44-00-00 W',
      chordDistance: 141,
      bearingType: 'quadrant',
      distance: 150,
      arcLength: 150,
      unit: 'm'
    }
  ]);

test('compass rule adjusts curve chords and keeps arc longer than chord', () => {
  const adjusted = adjustViaCompassRule(curveLot());
  const stats = computeLotStatistics(adjusted);
  assert.ok(stats.closureDistance < 0.005, `closure ${stats.closureDistance}`);
  const curve = adjusted.segments[2];
  assert.ok((curve.chordDistance ?? 0) > 0);
  assert.ok(curve.distance > (curve.chordDistance ?? 0), 'arc length should stay longer than the chord');
  assert.equal(curve.bearing, 'S 45-00 W', 'tangent bearing is left alone when a chord bearing exists');
});

test('closing selected segments works with curves and feet', () => {
  const res = adjustSpecificSegmentsToClose(curveLot(), ['3']);
  assert.ok(res.afterClosure < 0.005, `closure ${res.afterClosure}`);
  const feet = adjustSpecificSegmentsToClose(LOT_PRESETS[1], ['pres-f4']);
  assert.ok(feet.afterClosure < 0.005, `closure ${feet.afterClosure}`);
});

test('map coordinates use the chord for curves', () => {
  const lot = lotOf([
    {
      id: 'c',
      type: 'curve',
      bearing: 'N 0-00 E',
      chordBearing: 'N 0-00 E',
      chordDistance: 100,
      bearingType: 'quadrant',
      distance: 150,
      unit: 'm'
    }
  ]);
  const geo = calculateGeographicVertices(lot, { lat: 0, lng: 0 });
  const metersNorth = (geo[1].lat * Math.PI / 180) * 6371000;
  close(metersNorth, 100, 1e-6);
});

test('quadrant typo flipper handles decimal bearings', () => {
  const segs = [
    line('1', 'N 0.0 E', 50),
    line('2', 'S 90.0 E', 50),
    line('3', 'N 0.0 E', 50), // should be S
    line('4', 'N 90.0 W', 50)
  ];
  const fixed = findQuadrantSwapCorrection(segs);
  assert.ok(fixed, 'expected a correction');
  close(computeLotStatistics(lotOf(fixed!)).closureDistance, 0, 1e-6);
});

test('area match scales to the stated area in the lot unit', () => {
  // 100 ft square = 10,000 sq ft; stated 40,000 sq ft should double each side
  const square = [
    line('1', 'N 0-00 E', 100, 'ft'),
    line('2', 'S 90-00 E', 100, 'ft'),
    line('3', 'S 0-00 E', 100, 'ft'),
    line('4', 'N 90-00 W', 100, 'ft')
  ];
  const variant = generateCorrectionVariants(square, 40000).find(v => v.id === 'var-scale-area');
  assert.ok(variant, 'expected area variant');
  close(computeLotStatistics(lotOf(variant!.segments)).area, 40000, 0.5);
});
