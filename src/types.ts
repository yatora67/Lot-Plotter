/**
 * Types and interfaces for the Lot Plotter application.
 */

export type UnitType = 'm' | 'ft';

export interface SurveySegment {
  id: string;
  type: 'line' | 'curve';
  isHidden?: boolean; // Toggled via UI to hide tie-lines from canvas plot but keep them in data/CSV
  
  // Line parameters
  bearing: string; // e.g. "N 45-30-00 E" or decimal "145.5"
  bearingType: 'quadrant' | 'azimuth';
  distance: number;
  unit: UnitType;

  // Curve parameters (if type === 'curve')
  curveDirection?: 'clockwise' | 'counterclockwise';
  radius?: number;
  arcLength?: number;
  chordBearing?: string;
  chordDistance?: number;

  // Metadata
  boundDescription?: string; // e.g. "lot 4" or "bounded by lot 4"
  color?: string; // Custom line color override for this segment
  textColor?: string; // Custom bearing/distance label color override for this segment
  
  // Cached calculated local offsets
  dx?: number; // relative delta X
  dy?: number; // relative delta Y
}

export interface GeographicVertex {
  id: string;
  lat: number;
  lng: number;
  segmentIndex: number;
  label: string;
}

export interface GoogleMapSettings {
  mapType: 'satellite' | 'roadmap';
  strokeColor: string;
  fillColor: string;
  fillOpacity: number;
  strokeWeight: number;
  showRoads: boolean;
  showLabels: boolean;
  showLandmarks: boolean;
  showCornerMarkers: boolean;
  showBearingCallouts: boolean;
}

export interface Lot {
  id: string;
  name: string;
  color: string;
  startPoint: { x: number; y: number }; // absolute coordinates
  startCoordinate?: { lat: number; lng: number }; // WGS84 Lat/Lng for P.O.B.
  segments: SurveySegment[];
  
  // Metadata
  description?: string;
  countyOrState?: string;
  startCoordinateDescription?: string;
  statedArea?: number; // the strictly given area from the TCT
  surveyorName?: string;
  dateCreated?: string;
}

export interface CalculatedVertex {
  id: string;
  x: number; // Cumulative X coordinate
  y: number; // Cumulative Y coordinate
  segmentIndex: number; // Segment that leads to this vertex
  label?: string;
}

export interface LotStatistics {
  perimeter: number; // in unit
  area: number; // in sq unit
  areaAcres: number;
  areaHectares: number;
  areaSqMeters: number;
  areaSqFeet: number;
  closureErrorX: number;
  closureErrorY: number;
  closureDistance: number;
  closurePrecisionRatio: number; // e.g. 5000 style (1 in 5000)
}

export type PaperSize = 'A4' | 'Letter' | 'Legal' | 'A3';
export type PaperOrientation = 'portrait' | 'landscape';
export type ExportScaleMode = 'auto' | 'inch';

export interface SurveyScaleCalculation {
  paperWidthMm: number;
  paperHeightMm: number;
  targetMarginMm: number;
  printableWidthMm: number;
  printableHeightMm: number;
  lotWidthMeters: number;
  lotHeightMeters: number;
  lotWidthUnit: number;
  lotHeightUnit: number;
  scaleWidth: number;
  scaleHeight: number;
  rawScaleRatio: number;
  standardScaleRatio: number;
  selectedScaleRatio: number;
  scaledLotWidthMm: number;
  scaledLotHeightMm: number;
  offsetXMm: number;
  offsetYMm: number;
  centerXTranslationMm: number;
  centerYTranslationMm: number;
}

export interface PaperScaleMetrics {
  paperWidthMm: number;
  paperHeightMm: number;
  marginMm: number;
  printableLeftMm: number;
  printableTopMm: number;
  printableWidthMm: number;
  printableHeightMm: number;
  printableWidthIn: number;
  printableHeightIn: number;
  viewMinX: number;
  viewMaxX: number;
  viewMinY: number;
  viewMaxY: number;
  viewWidthGround: number;
  viewHeightGround: number;
  minUnitsPerInchRaw: number;
  minScalePromptValue: number;
  minMetricRatio: number;
  standardMetricRatio: number;
  activePixelsPerGroundUnit: number;
  activeUnitsPerInch: number;
  activeMetricRatio: number;
  drawnWidthIn: number;
  drawnHeightIn: number;
  baseLeftPx: number;
  baseTopPx: number;
  finalLeftPx: number;
  finalTopPx: number;
  targetSvgWidthPx: number;
  targetSvgHeightPx: number;
  fitsPaper: boolean;
  overflowMessage: string | null;
}

export interface SavedPlot {
  id: string;
  userId?: string;
  name: string;
  dateSaved: string;
  updatedAt?: string;
  deletedAt?: string; // ISO timestamp when moved to Trash (auto-purged after 7 days)
  segments: SurveySegment[];
  closurePrecision?: number; // DENR closure denominator (e.g. 1 in 5000)
  linearMisclosure?: number; // Gap in meters
  startCoordinate?: { lat: number; lng: number };
  activeTiePointSelection?: any;
  statedArea?: number;
  exportTitle?: string;
  exportLotNo?: string;
  exportOwner?: string;
  exportArea?: string;
  exportFileName?: string;
  exportBoundaries?: { id: string; text: string; color?: string; rotation?: number; x?: number; y?: number }[];
  lineColor?: string;
  textColor?: string;
  pointColor?: string;
  showBearings?: boolean;
  labelMode?: 'none' | 'numbers' | 'full';
  gridSnapEnabled?: boolean;
  compassRuleApplied?: boolean;
}

export interface WorkspaceState {
  lots: Lot[];
  activeLotId: string;
  selectedSegmentId: string | null;
  draggedVertexIndex: number | null;
  unitPreference: UnitType;
  gridSnapEnabled: boolean;
  pan: { x: number; y: number };
  zoom: number;
  editorMode: 'select' | 'draw' | 'measure';
  labelMode: 'none' | 'numbers' | 'full';
  showBearings: boolean;
  compassRuleApplied: boolean;
  viewMode: 'canvas' | 'map';
  mapSettings: GoogleMapSettings;
}

export type UserRole = 'superadmin' | 'admin' | 'elder' | 'user';
export type UserStatus = 'active' | 'pending' | 'suspended';
export type UiModePreference = 'elder' | 'standard';

export interface AdminUserRecord {
  uid: string;
  email: string;
  displayName?: string;
  adminAlias?: string; // Internal name or firm note visible only within Admin Portal
  photoURL?: string;
  role: UserRole;
  uiPreference?: UiModePreference;
  status: UserStatus;
  notes?: string;
  lastLoginAt?: string;
  createdAt?: string;
  plotCount?: number;
}

export interface AdminPlotRecord extends SavedPlot {
  ownerUid?: string;
  ownerEmail?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetId?: string;
  details: string;
}

export interface SystemBroadcast {
  id: string;
  message: string;
  type: 'info' | 'warning' | 'urgent';
  active: boolean;
  createdAt: string;
  authorEmail: string;
}

export interface TiePointRecord {
  id: string;
  name: string;
  type: 'BLLM' | 'MBM' | 'PRS92' | 'PBM';
  northing?: number;
  easting?: number;
  lat: number;
  lng: number;
  elevation?: number;
  zone?: string;
  municipality: string;
  province: string;
  notes?: string;
  createdBy?: string;
  createdAt?: string;
}

export type LearningCategory =
  | 'ocr_text'
  | 'bearing_quadrant'
  | 'tie_line'
  | 'unit_scale'
  | 'variant_preference';

export interface LearningTriggerContext {
  sourceKind?: 'document' | 'deed_text' | 'ocr_text' | 'manual';
  unit?: UnitType;
  refineFocus?: string;
  cueText?: string;
}

export interface UserLearningPattern {
  id: string;
  userId: string;
  category: LearningCategory;
  patternKey: string;
  title: string;
  description: string;
  incorrectPattern: string;
  correctedPattern: string;
  preferredVariantId?: string;
  triggerContext?: LearningTriggerContext;
  confidenceCount: number;
  active: boolean;
  lastAppliedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LearningRuleCandidate {
  id: string;
  submittedByUid: string;
  patternKey: string;
  category: LearningCategory;
  title: string;
  description: string;
  incorrectPattern: string;
  correctedPattern: string;
  preferredVariantId?: string;
  triggerContext?: LearningTriggerContext;
  supportCount: number;
  status: 'pending' | 'approved' | 'rejected';
  reviewedByEmail?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GlobalLearningRule {
  id: string;
  patternKey?: string;
  category: LearningCategory;
  title: string;
  description: string;
  incorrectPattern: string;
  correctedPattern: string;
  preferredVariantId?: string;
  triggerContext?: LearningTriggerContext;
  priorityWeight: number;
  active: boolean;
  source: 'admin_approved' | 'consensus_auto' | 'admin_authored';
  approvedByEmail?: string;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdaptiveLearningPolicy {
  consensusAutoPromoteEnabled: boolean;
  consensusThreshold: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface AIScanBaseline {
  scanId: string;
  sourceKind: 'document' | 'deed_text' | 'ocr_text';
  refineFocus?: string;
  rawSegments: SurveySegment[];
  extractedRawText?: string;
  statedArea?: number;
  initialClosureError: number;
  capturedAt: number;
  committedPatternKeys: string[];
}

export interface LearningPromptHint {
  scope: 'personal' | 'global';
  category: LearningCategory;
  title: string;
  incorrectPattern: string;
  correctedPattern: string;
  confidence: number;
}
