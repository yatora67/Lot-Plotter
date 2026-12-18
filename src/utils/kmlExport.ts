import {
  GeographicVertex,
  Lot,
  LotStatistics,
  SurveySegment,
  UnitType
} from '../types';
import { TiePointSelection } from '../components/PhilippineTiePointSelector';
import { calculateGeographicVertices } from './surveyMath';

export interface BuildLotKmlOptions {
  lot: Lot;
  startCoordinate: { lat: number; lng: number };
  statistics: LotStatistics;
  title?: string;
  lotNo?: string;
  owner?: string;
  statedAreaText?: string;
  strokeHex?: string;
  fillHex?: string;
  fillOpacity?: number;
  tiePointSelection?: TiePointSelection | null;
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Converts a CSS #RRGGBB (or #RGB) color and opacity [0..1] into KML aabbggrr format.
 */
export function hexToKmlColor(hex: string | undefined, opacity: number = 1): string {
  const clampedOpacity = Math.max(0, Math.min(1, Number.isFinite(opacity) ? opacity : 1));
  const alphaHex = Math.round(clampedOpacity * 255)
    .toString(16)
    .padStart(2, '0');

  const cleaned = (hex || '#EF4444').trim().replace(/^#/, '');
  let r = 'ef';
  let g = '44';
  let b = '44';

  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    r = cleaned.slice(0, 2).toLowerCase();
    g = cleaned.slice(2, 4).toLowerCase();
    b = cleaned.slice(4, 6).toLowerCase();
  } else if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    r = (cleaned[0] + cleaned[0]).toLowerCase();
    g = (cleaned[1] + cleaned[1]).toLowerCase();
    b = (cleaned[2] + cleaned[2]).toLowerCase();
  }

  return `${alphaHex}${b}${g}${r}`;
}

export function sanitizeKmlFileName(
  exportFileName?: string,
  exportLotNo?: string,
  activePlotName?: string,
  exportTitle?: string
): string {
  const raw =
    exportFileName?.trim() ||
    (exportLotNo?.trim() ? `Lot_${exportLotNo.trim()}_Boundaries` : '') ||
    activePlotName?.trim() ||
    exportTitle?.trim() ||
    'lot-boundaries';

  const stripped = raw
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\.(csv|map|png|pdf|kml)$/i, '')
    .trim();

  const base = stripped || 'lot-boundaries';
  return `${base}.kml`;
}

function formatCoord(lng: number, lat: number): string {
  return `${lng.toFixed(8)},${lat.toFixed(8)},0`;
}

function buildLotSummaryDescription(options: {
  lotNo?: string;
  owner?: string;
  statedAreaText?: string;
  statistics: LotStatistics;
  unit: UnitType;
  startCoordinate: { lat: number; lng: number };
  courseCount: number;
}): string {
  const { lotNo, owner, statedAreaText, statistics, unit, startCoordinate, courseCount } = options;
  const lines: string[] = [];

  if (lotNo?.trim()) lines.push(`Lot No.: ${lotNo.trim()}`);
  if (owner?.trim()) lines.push(`Owner / Claimant: ${owner.trim()}`);
  lines.push(`Boundary Courses: ${courseCount}`);
  if (statedAreaText?.trim()) lines.push(`Title / Stated Area: ${statedAreaText.trim()}`);
  lines.push(
    `Computed Area: ${statistics.areaSqMeters.toLocaleString(undefined, { maximumFractionDigits: 2 })} sq.m. (${statistics.areaHectares.toFixed(4)} ha | ${statistics.areaSqFeet.toLocaleString(undefined, { maximumFractionDigits: 2 })} sq.ft | ${statistics.areaAcres.toFixed(4)} ac)`
  );
  lines.push(`Perimeter: ${statistics.perimeter.toFixed(2)} ${unit}`);
  lines.push(
    `Closure Error: ${statistics.closureDistance.toFixed(3)} ${unit} (1 in ${Math.round(statistics.closurePrecisionRatio || 0).toLocaleString()})`
  );
  lines.push(
    `Point 1 (P.O.B.) WGS84: ${startCoordinate.lat.toFixed(6)}, ${startCoordinate.lng.toFixed(6)}`
  );

  return lines.join('\n');
}

export function buildLotKml(options: BuildLotKmlOptions): string {
  const {
    lot,
    startCoordinate,
    statistics,
    title,
    lotNo,
    owner,
    statedAreaText,
    strokeHex = '#EF4444',
    fillHex = strokeHex,
    fillOpacity = 0.35,
    tiePointSelection
  } = options;

  const geoVertices: GeographicVertex[] = calculateGeographicVertices(lot, startCoordinate);
  const activeSegments: SurveySegment[] = lot.segments.filter((s) => !s.isHidden);
  const primaryUnit: UnitType = (activeSegments[0]?.unit || lot.segments[0]?.unit || 'm') as UnitType;

  const docName =
    title?.trim() ||
    (lotNo?.trim() ? `Lot ${lotNo.trim()}` : '') ||
    lot.name?.trim() ||
    'Land Lot Plot';

  const summaryDescription = buildLotSummaryDescription({
    lotNo,
    owner,
    statedAreaText,
    statistics,
    unit: primaryUnit,
    startCoordinate,
    courseCount: activeSegments.length
  });

  const kmlStrokeColor = hexToKmlColor(strokeHex, 1);
  const kmlFillColor = hexToKmlColor(fillHex, fillOpacity);
  const kmlPointColor = hexToKmlColor('#1D4ED8', 1);
  const kmlTieColor = hexToKmlColor('#D97706', 1);

  // Build main boundary geometry
  let boundaryGeometryXml = '';
  if (geoVertices.length >= 3) {
    const ringPoints = [...geoVertices];
    const first = ringPoints[0];
    const last = ringPoints[ringPoints.length - 1];
    const alreadyClosed =
      Math.abs(first.lat - last.lat) < 1e-8 && Math.abs(first.lng - last.lng) < 1e-8;
    if (!alreadyClosed) {
      ringPoints.push(first);
    }

    const ringCoords = ringPoints.map((v) => formatCoord(v.lng, v.lat)).join('\n              ');
    boundaryGeometryXml = `        <Polygon>
          <tessellate>1</tessellate>
          <outerBoundaryIs>
            <LinearRing>
              <coordinates>
              ${ringCoords}
              </coordinates>
            </LinearRing>
          </outerBoundaryIs>
        </Polygon>`;
  } else {
    const lineCoords = geoVertices.map((v) => formatCoord(v.lng, v.lat)).join('\n            ');
    boundaryGeometryXml = `        <LineString>
          <tessellate>1</tessellate>
          <coordinates>
            ${lineCoords}
          </coordinates>
        </LineString>`;
  }

  // Individual course LineStrings
  const coursePlacemarksXml = activeSegments
    .map((seg, idx) => {
      const fromVertex = geoVertices[idx];
      const toVertex = geoVertices[idx + 1];
      if (!fromVertex || !toVertex) return '';

      const courseNum = idx + 1;
      const label = `${courseNum}. ${seg.bearing} (${seg.distance} ${seg.unit})`;
      const details: string[] = [
        `Course: #${courseNum}`,
        `Bearing: ${seg.bearing}`,
        `Distance: ${seg.distance} ${seg.unit}`
      ];
      if (seg.type === 'curve') {
        if (seg.radius) details.push(`Radius: ${seg.radius} ${seg.unit}`);
        if (seg.arcLength) details.push(`Arc Length: ${seg.arcLength} ${seg.unit}`);
        if (seg.chordBearing) details.push(`Chord Bearing: ${seg.chordBearing}`);
        if (seg.chordDistance) details.push(`Chord Distance: ${seg.chordDistance} ${seg.unit}`);
      }
      if (seg.boundDescription?.trim()) {
        details.push(`Adjacent / Note: ${seg.boundDescription.trim()}`);
      }

      return `      <Placemark>
        <name>${escapeXml(label)}</name>
        <description>${escapeXml(details.join('\n'))}</description>
        <styleUrl>#lotBoundaryStyle</styleUrl>
        <LineString>
          <tessellate>1</tessellate>
          <coordinates>
            ${formatCoord(fromVertex.lng, fromVertex.lat)}
            ${formatCoord(toVertex.lng, toVertex.lat)}
          </coordinates>
        </LineString>
      </Placemark>`;
    })
    .filter(Boolean)
    .join('\n');

  // Corner Point Placemarks (skip closing vertex if essentially identical to Corner 1)
  const cornerPlacemarksXml = geoVertices
    .map((vertex, idx) => {
      const isLast = idx === geoVertices.length - 1 && geoVertices.length > 1;
      const first = geoVertices[0];
      const matchesPob =
        isLast &&
        Math.abs(vertex.lat - first.lat) < 5e-6 &&
        Math.abs(vertex.lng - first.lng) < 5e-6;
      if (matchesPob) return '';

      const cornerName =
        idx === 0
          ? 'Corner 1 (P.O.B.)'
          : isLast
          ? `Corner ${idx + 1} (Closing Point)`
          : `Corner ${idx + 1}`;

      const desc = `Corner: ${cornerName}\nWGS84: ${vertex.lat.toFixed(6)}, ${vertex.lng.toFixed(6)}`;

      return `      <Placemark>
        <name>${escapeXml(cornerName)}</name>
        <description>${escapeXml(desc)}</description>
        <styleUrl>#cornerPointStyle</styleUrl>
        <Point>
          <coordinates>${formatCoord(vertex.lng, vertex.lat)}</coordinates>
        </Point>
      </Placemark>`;
    })
    .filter(Boolean)
    .join('\n');

  // Optional Cadastral Tie Point & Monument Tie-Line
  let tiePointFolderXml = '';
  if (tiePointSelection?.tiePoint) {
    const tp = tiePointSelection.tiePoint;
    const tpTitle = tp.name || 'Cadastral Tie Point';
    const tpDescLines = [
      `Monument: ${tpTitle}`,
      tp.code ? `Code: ${tp.code}` : '',
      `Location: ${tiePointSelection.municipality}, ${tiePointSelection.province}`,
      `WGS84: ${tp.lat.toFixed(6)}, ${tp.lng.toFixed(6)}`,
      tiePointSelection.tieLine
        ? `Tie Line to Corner 1: ${tiePointSelection.tieLine.bearing}, ${tiePointSelection.tieLine.distance} m`
        : ''
    ].filter(Boolean);

    const pob = geoVertices[0] || { lat: startCoordinate.lat, lng: startCoordinate.lng };
    const tieLinePlacemark =
      tiePointSelection.tieLine && tiePointSelection.tieLine.distance > 0
        ? `
      <Placemark>
        <name>${escapeXml(`Tie Line (${tiePointSelection.tieLine.bearing}, ${tiePointSelection.tieLine.distance} m)`)}</name>
        <description>${escapeXml(`Monument ${tpTitle} to Corner 1 (P.O.B.)`)}</description>
        <styleUrl>#tieLineStyle</styleUrl>
        <LineString>
          <tessellate>1</tessellate>
          <coordinates>
            ${formatCoord(tp.lng, tp.lat)}
            ${formatCoord(pob.lng, pob.lat)}
          </coordinates>
        </LineString>
      </Placemark>`
        : '';

    tiePointFolderXml = `
    <Folder>
      <name>Cadastral Tie Point</name>
      <Placemark>
        <name>${escapeXml(tpTitle)}</name>
        <description>${escapeXml(tpDescLines.join('\n'))}</description>
        <styleUrl>#tiePointStyle</styleUrl>
        <Point>
          <coordinates>${formatCoord(tp.lng, tp.lat)}</coordinates>
        </Point>
      </Placemark>${tieLinePlacemark}
    </Folder>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${escapeXml(docName)}</name>
    <description>${escapeXml(summaryDescription)}</description>
    <Style id="lotBoundaryStyle">
      <LineStyle>
        <color>${kmlStrokeColor}</color>
        <width>3</width>
      </LineStyle>
      <PolyStyle>
        <color>${kmlFillColor}</color>
        <fill>1</fill>
        <outline>1</outline>
      </PolyStyle>
    </Style>
    <Style id="cornerPointStyle">
      <IconStyle>
        <color>${kmlPointColor}</color>
        <scale>0.85</scale>
        <Icon>
          <href>http://maps.google.com/mapfiles/kml/paddle/blu-circle.png</href>
        </Icon>
      </IconStyle>
      <LabelStyle>
        <scale>0.85</scale>
      </LabelStyle>
    </Style>
    <Style id="tiePointStyle">
      <IconStyle>
        <color>${kmlTieColor}</color>
        <scale>0.95</scale>
        <Icon>
          <href>http://maps.google.com/mapfiles/kml/paddle/ylw-stars.png</href>
        </Icon>
      </IconStyle>
    </Style>
    <Style id="tieLineStyle">
      <LineStyle>
        <color>${kmlTieColor}</color>
        <width>2</width>
      </LineStyle>
    </Style>
    <Placemark>
      <name>${escapeXml(docName)}</name>
      <description>${escapeXml(summaryDescription)}</description>
      <styleUrl>#lotBoundaryStyle</styleUrl>
${boundaryGeometryXml}
    </Placemark>
    <Folder>
      <name>Boundary Courses</name>
${coursePlacemarksXml}
    </Folder>
    <Folder>
      <name>Corner Markers</name>
${cornerPlacemarksXml}
    </Folder>${tiePointFolderXml}
  </Document>
</kml>
`;
}
