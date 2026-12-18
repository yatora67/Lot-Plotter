import React, { useState, useEffect, useRef } from 'react';
import { jsPDF } from "jspdf";
import {
  SurveySegment,
  UnitType,
  CalculatedVertex,
  Lot,
  GoogleMapSettings,
  SavedPlot,
  UserRole,
  UiModePreference,
  PaperSize,
  PaperOrientation,
  ExportScaleMode,
  UserLearningPattern,
  GlobalLearningRule,
  AIScanBaseline
} from './types';
import { PlotCanvas } from './components/PlotCanvas';
import { GoogleMapsOverlay } from './components/GoogleMapsOverlay';
import { InteractiveTutorial } from './components/InteractiveTutorial';
import { PhilippineTiePointSelector, TiePointSelection } from './components/PhilippineTiePointSelector';
import { CsvFormatModal } from './components/CsvFormatModal';
import { AdminPortal } from './components/AdminPortal';
import { ElderHomeView } from './components/ElderHomeView';
import { ElderWorkspace } from './components/ElderWorkspace';
import { ExportPlotModal } from './components/ExportPlotModal';
import { LandingPage } from './components/LandingPage';
import { 
  auth, 
  db, 
  googleProvider, 
  handleFirestoreError, 
  cleanForFirestore, 
  OperationType 
} from './firebase';
import { 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  User 
} from 'firebase/auth';
import { 
  collection, 
  doc, 
  setDoc, 
  updateDoc,
  deleteDoc, 
  deleteField,
  onSnapshot, 
  getDoc
} from 'firebase/firestore';
import { 
  parseBearingToAzimuth, 
  adjustViaCompassRule, 
  adjustSpecificSegmentsToClose,
  flipSpecificSegmentsDirection,
  rotateSpecificSegmentsDegrees,
  complementSpecificSegmentsAngle,
  adjustSpecificSegmentsMeasurement,
  diagnoseSpecificSegmentsCorrections,
  DirectionFlipMode,
  SpecificMeasurementOptions,
  computeLotStatistics,
  formatAzimuthToQuadrant,
  generateCorrectionVariants,
  getPerfectClosureCorrection,
  calculateVertices,
  buildCanvasBoundaryNotes,
  getPaperDimensionsMm,
  computePaperScaleMetrics,
  getActiveCourseNumberMap,
  enforceMonumentTieLineHidden
} from './utils/surveyMath';
import { buildLotKml, sanitizeKmlFileName } from './utils/kmlExport';
import {
  extractLearningPatternsFromDiff,
  selectPromptHintsForScan,
  loadGuestLearningPatterns,
  saveGuestLearningPatterns,
  makePatternKey
} from './utils/adaptiveLearning';
import {
  subscribeUserLearningPatterns,
  subscribeActiveGlobalRules,
  upsertUserLearningPatterns
} from './utils/adaptiveLearningFirestore';
import { 
  Compass, 
  Plus, 
  Trash2, 
  Sparkles, 
  RotateCcw, 
  AlertCircle, 
  CheckCircle, 
  Clipboard, 
  HelpCircle,
  Undo,
  Redo,
  UploadCloud,
  FileText,
  Loader,
  X,
  Download,
  FileSpreadsheet,
  Eye,
  EyeOff,
  History,
  Save,
  Edit2,
  ArrowRight,
  Layers,
  ShieldCheck,
  Check,
  FileCode,
  DraftingCompass,
  BookOpen,
  MapPin,
  Play,
  Globe,
  Search,
  Navigation,
  Info,
  RefreshCw,
  Sliders,
  LogOut,
  UserCheck,
  ShieldAlert,
  Radio,
  Award,
  Clock,
  SlidersHorizontal
} from 'lucide-react';

const TRASH_RETENTION_DAYS = 7;
const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;

const isPlotTrashExpired = (plot: SavedPlot, nowMs: number = Date.now()): boolean => {
  if (!plot.deletedAt) return false;
  const deletedMs = new Date(plot.deletedAt).getTime();
  return !Number.isNaN(deletedMs) && (nowMs - deletedMs >= TRASH_RETENTION_MS);
};

const getTrashTimeRemainingLabel = (deletedAt?: string): string => {
  if (!deletedAt) return `${TRASH_RETENTION_DAYS} days left`;
  const remainingMs = new Date(deletedAt).getTime() + TRASH_RETENTION_MS - Date.now();
  if (remainingMs <= 0) return 'Expiring now';
  const days = Math.floor(remainingMs / (24 * 60 * 60 * 1000));
  if (days >= 1) return `${days} day${days === 1 ? '' : 's'} left`;
  const hours = Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000)));
  return `${hours} hour${hours === 1 ? '' : 's'} left`;
};

const INITIAL_SEGMENTS: SurveySegment[] = [
  { id: 'seg-1', type: 'line', bearing: 'N 72° 15\' 00" E', bearingType: 'quadrant', distance: 120.0, unit: 'ft' },
  { id: 'seg-2', type: 'line', bearing: 'S 17° 45\' 00" E', bearingType: 'quadrant', distance: 85.0, unit: 'ft' },
  { id: 'seg-3', type: 'line', bearing: 'S 72° 15\' 00" W', bearingType: 'quadrant', distance: 120.0, unit: 'ft' },
  { id: 'seg-4', type: 'line', bearing: 'N 17° 45\' 00" W', bearingType: 'quadrant', distance: 85.0, unit: 'ft' }
];

export const SAMPLE_LOTS = [
  {
    id: 'sample-suburban',
    title: 'Standard Residential Lot',
    subtitle: '120 ft × 85 ft • 4 Corners • High Closure Precision',
    description: 'Rectangular suburban lot with classic 4-corner quadrant metes and bounds boundaries.',
    unit: 'ft' as UnitType,
    statedArea: 10200,
    segments: [
      { id: 'sub-1', type: 'line' as const, bearing: 'N 72° 15\' 00" E', bearingType: 'quadrant' as const, distance: 120.0, unit: 'ft' as UnitType },
      { id: 'sub-2', type: 'line' as const, bearing: 'S 17° 45\' 00" E', bearingType: 'quadrant' as const, distance: 85.0, unit: 'ft' as UnitType },
      { id: 'sub-3', type: 'line' as const, bearing: 'S 72° 15\' 00" W', bearingType: 'quadrant' as const, distance: 120.0, unit: 'ft' as UnitType },
      { id: 'sub-4', type: 'line' as const, bearing: 'N 17° 45\' 00" W', bearingType: 'quadrant' as const, distance: 85.0, unit: 'ft' as UnitType }
    ]
  },
  {
    id: 'sample-rural',
    title: 'Irregular Rural Acreage Parcel',
    subtitle: '6 Courses • ~1.2 Acres • Metes & Bounds Traversal',
    description: 'Multi-course rural property boundary with varying bearings, distances, and compass traversal.',
    unit: 'ft' as UnitType,
    statedArea: 53200,
    segments: [
      { id: 'rur-1', type: 'line' as const, bearing: 'N 24° 30\' 00" E', bearingType: 'quadrant' as const, distance: 245.5, unit: 'ft' as UnitType },
      { id: 'rur-2', type: 'line' as const, bearing: 'S 82° 15\' 00" E', bearingType: 'quadrant' as const, distance: 180.2, unit: 'ft' as UnitType },
      { id: 'rur-3', type: 'line' as const, bearing: 'S 15° 40\' 00" E', bearingType: 'quadrant' as const, distance: 310.0, unit: 'ft' as UnitType },
      { id: 'rur-4', type: 'line' as const, bearing: 'S 68° 50\' 00" W', bearingType: 'quadrant' as const, distance: 215.8, unit: 'ft' as UnitType },
      { id: 'rur-5', type: 'line' as const, bearing: 'N 42° 10\' 00" W', bearingType: 'quadrant' as const, distance: 195.4, unit: 'ft' as UnitType },
      { id: 'rur-6', type: 'line' as const, bearing: 'N 08° 20\' 00" E', bearingType: 'quadrant' as const, distance: 112.6, unit: 'ft' as UnitType }
    ]
  },
  {
    id: 'sample-metric',
    title: 'Subdivision Estate Block (Metric)',
    subtitle: '5 Courses • ~1,120 sq.m. • Survey Meters',
    description: 'Commercial subdivision parcel defined in meters with precise loop closure math.',
    unit: 'm' as UnitType,
    statedArea: 1120,
    segments: [
      { id: 'met-1', type: 'line' as const, bearing: 'N 45° 00\' 00" E', bearingType: 'quadrant' as const, distance: 45.0, unit: 'm' as UnitType },
      { id: 'met-2', type: 'line' as const, bearing: 'S 45° 00\' 00" E', bearingType: 'quadrant' as const, distance: 30.0, unit: 'm' as UnitType },
      { id: 'met-3', type: 'line' as const, bearing: 'S 12° 30\' 00" W', bearingType: 'quadrant' as const, distance: 25.0, unit: 'm' as UnitType },
      { id: 'met-4', type: 'line' as const, bearing: 'S 78° 15\' 00" W', bearingType: 'quadrant' as const, distance: 32.5, unit: 'm' as UnitType },
      { id: 'met-5', type: 'line' as const, bearing: 'N 22° 10\' 00" W', bearingType: 'quadrant' as const, distance: 28.0, unit: 'm' as UnitType }
    ]
  }
];

export default function App() {
  const [activeView, setActiveView] = useState<'home' | 'workspace' | 'admin'>('home');
  const [segments, setSegments] = useState<SurveySegment[]>([]);
  const [historyState, setHistoryState] = useState<{ stack: SurveySegment[][]; index: number }>({
    stack: [[]],
    index: 0
  });
  const segmentsHistory = historyState.stack;
  const historyIndex = historyState.index;
  const activeInlineEditKeyRef = useRef<string | null>(null);
  const [editingBoundaryDraft, setEditingBoundaryDraft] = useState<{
    id: string;
    bearing: string;
    distance: string;
  } | null>(null);

  const syncVariantsWithSegments = (segs: SurveySegment[], areaOverride?: number) => {
    if (segs.length === 0) {
      setPlotVariants([]);
      setActiveVariantIndex(-1);
      return;
    }
    const computed = generateCorrectionVariants(segs, areaOverride !== undefined ? areaOverride : statedArea);
    setPlotVariants(computed);
    setActiveVariantIndex(computed.length > 0 ? 0 : -1);
  };

  const pushSegmentsState = (
    newSegments: SurveySegment[],
    options: {
      refreshVariants?: boolean;
      resetHistory?: boolean;
      replaceTop?: boolean;
      statedAreaOverride?: number;
    } = {}
  ) => {
    const { refreshVariants = false, resetHistory = false, replaceTop = false, statedAreaOverride } = options;
    setSegments(newSegments);
    setHistoryState(prev => {
      if (resetHistory) {
        return { stack: [newSegments], index: 0 };
      }
      if (replaceTop && prev.stack.length > 0) {
        const nextStack = prev.stack.slice(0, prev.index + 1);
        nextStack[nextStack.length - 1] = newSegments;
        return { stack: nextStack, index: nextStack.length - 1 };
      }
      const sliced = prev.stack.slice(0, prev.index + 1);
      return { stack: [...sliced, newSegments], index: sliced.length };
    });
    if (refreshVariants) {
      syncVariantsWithSegments(newSegments, statedAreaOverride);
    }
  };

  const handleUndo = () => {
    if (historyState.index > 0) {
      const newIdx = historyState.index - 1;
      const targetSegs = historyState.stack[newIdx];
      activeInlineEditKeyRef.current = null;
      setHistoryState(prev => ({ ...prev, index: newIdx }));
      setSegments(targetSegs);
      setCompassRuleApplied(false);
      showToast("Undo performed");
    }
  };

  const handleRedo = () => {
    if (historyState.index < historyState.stack.length - 1) {
      const newIdx = historyState.index + 1;
      const targetSegs = historyState.stack[newIdx];
      activeInlineEditKeyRef.current = null;
      setHistoryState(prev => ({ ...prev, index: newIdx }));
      setSegments(targetSegs);
      setCompassRuleApplied(false);
      showToast("Redo performed");
    }
  };

  const [statedArea, setStatedArea] = useState<number | undefined>(undefined);
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [selectedSegmentIds, setSelectedSegmentIds] = useState<string[]>([]);
  const [selectedBoundaryId, setSelectedBoundaryId] = useState<string | null>(null);
  const [isMultiSelectMode, setIsMultiSelectMode] = useState<boolean>(false);
  const [doctorMode, setDoctorMode] = useState<'variants' | 'specific'>('variants');
  const [showAddBoundaryForm, setShowAddBoundaryForm] = useState<boolean>(false);
  const [correctorTab, setCorrectorTab] = useState<'smart' | 'bearing' | 'measure'>('smart');
  const [degreeShiftInput, setDegreeShiftInput] = useState<string>('5');
  const [distanceDeltaInput, setDistanceDeltaInput] = useState<string>('1');
  const [distanceScaleInput, setDistanceScaleInput] = useState<string>('1.00');
  const [convertUnitOnChange, setConvertUnitOnChange] = useState<boolean>(true);

  const handleStartBlankPlot = (launchTutorial: boolean = false) => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    activePlotIdRef.current = null;
    activePlotNameRef.current = "";
    lastSavedSignatureRef.current = "";
    setActivePlotId(null);
    setActivePlotName("");
    setIsEditingTopNavName(false);
    setAutosaveStatus('idle');
    pushSegmentsState([]);
    setStatedArea(undefined);
    setSelectedSegmentId(null);
    setSelectedSegmentIds([]);
    setIsMultiSelectMode(false);
    setExportTitle("");
    setExportLotNo("");
    setExportOwner("");
    setExportArea("");
    setExportFileName("");
    setExportBoundaries([]);
    setPlotVariants([]);
    setActiveVariantIndex(-1);
    setCompassRuleApplied(false);
    setScanFiles([]);
    hasScannedQueueRef.current = false;
    setHasScannedQueue(false);
    setDeedDescription('');
    setRefineFocus('');
    setDeedError(null);
    setDeedSuccess(null);
    extractedOcrTextRef.current = null;
    aiScanBaselineRef.current = null;
    setShowNewPlotConfirmModal(false);
    setElderStep(1);
    if (effectiveElderMode) {
      setWorkspaceTab('canvas');
    }
    try {
      localStorage.removeItem(getActiveDraftStorageKey(authUser?.uid));
    } catch {
      // ignore
    }
    setActiveView('workspace');
    if (launchTutorial === true) {
      setShowTutorial(true);
    }
  };

  const requestNewBlankPlot = () => {
    if (segments.length > 0 || exportBoundaries.length > 0) {
      setShowNewPlotConfirmModal(true);
    } else {
      handleStartBlankPlot(false);
      showToast("New plot started");
    }
  };

  const handleLoadSampleLot = (sample: typeof SAMPLE_LOTS[0]) => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    activePlotIdRef.current = null;
    activePlotNameRef.current = sample.title;
    lastSavedSignatureRef.current = "";
    setActivePlotId(null);
    setActivePlotName(sample.title);
    setIsEditingTopNavName(false);
    setAutosaveStatus('idle');
    pushSegmentsState(sample.segments, { refreshVariants: true, resetHistory: true, statedAreaOverride: sample.statedArea });
    setStatedArea(sample.statedArea);
    setExportTitle(sample.title);
    setExportLotNo(sample.id.toUpperCase());
    setExportBoundaries([]);
    setSelectedSegmentId(null);
    setSelectedSegmentIds([]);
    setIsMultiSelectMode(false);
    setCompassRuleApplied(false);
    setActiveView('workspace');
  };

  const handleLoadSavedPlot = (plot: SavedPlot) => {
    activePlotIdRef.current = plot.id;
    activePlotNameRef.current = plot.name;
    setActivePlotId(plot.id);
    setActivePlotName(plot.name);
    setIsEditingTopNavName(false);
    setSelectedSegmentId(null);
    setSelectedSegmentIds([]);
    setIsMultiSelectMode(false);
    pushSegmentsState(plot.segments, { refreshVariants: true, resetHistory: true, statedAreaOverride: plot.statedArea });
    setStatedArea(plot.statedArea);
    if (plot.startCoordinate) {
      setStartCoordinate(plot.startCoordinate);
      setLatInput(plot.startCoordinate.lat.toString());
      setLngInput(plot.startCoordinate.lng.toString());
    }
    if (plot.activeTiePointSelection !== undefined) {
      setActiveTiePointSelection(plot.activeTiePointSelection);
    }
    setExportTitle(plot.exportTitle || "");
    setExportLotNo(plot.exportLotNo || "");
    setExportOwner(plot.exportOwner || "");
    setExportArea(plot.exportArea || "");
    setExportFileName(plot.exportFileName || "");
    setExportBoundaries(plot.exportBoundaries || []);
    if (plot.lineColor) setLineColor(plot.lineColor);
    if (plot.textColor) setTextColor(plot.textColor);
    if (plot.pointColor) setPointColor(plot.pointColor);
    if (plot.showBearings !== undefined) setShowBearings(plot.showBearings);
    if (plot.labelMode) setLabelMode(plot.labelMode);
    if (plot.gridSnapEnabled !== undefined) setGridSnapEnabled(plot.gridSnapEnabled);
    if (plot.compassRuleApplied !== undefined) setCompassRuleApplied(plot.compassRuleApplied);
    setAutosaveStatus('saved');
    setElderStep(2);
    if (effectiveElderMode) {
      setWorkspaceTab('canvas');
    }
    setActiveView('workspace');
  };

  // Export states
  const [showExportModal, setShowExportModal] = useState(false);
  const [showNotesPanel, setShowNotesPanel] = useState(false);
  const [exportTitle, setExportTitle] = useState("");
  const [exportLotNo, setExportLotNo] = useState("");
  const [exportOwner, setExportOwner] = useState("");
  const [exportArea, setExportArea] = useState("");
  const [exportFileName, setExportFileName] = useState("");
  const [exportPaperSize, setExportPaperSize] = useState<PaperSize>('A4');
  const [exportPaperOrientation, setExportPaperOrientation] = useState<PaperOrientation>('portrait');
  const exportMarginMm = 5;
  const [exportAutoFit, setExportAutoFit] = useState<boolean>(true);
  const [exportInchValue, setExportInchValue] = useState<number>(21);
  const [exportInchUnit, setExportInchUnit] = useState<UnitType>('m');
  const [exportOffsetXIn, setExportOffsetXIn] = useState<number>(0);
  const [exportOffsetYIn, setExportOffsetYIn] = useState<number>(0);
  const [lineColor, setLineColor] = useState("#5A5A40");
  const [textColor, setTextColor] = useState("#2C2C24");
  const [pointColor, setPointColor] = useState("#5A5A40");
  const [showColorsPanel, setShowColorsPanel] = useState(false);
  const [exportPreviewUrl, setExportPreviewUrl] = useState<string | null>(null);
  const [exportBoundaries, setExportBoundaries] = useState<{ id: string, text: string, color?: string, rotation?: number, x?: number, y?: number }[]>([]);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  // Configuration modes
  const [workspaceTab, setWorkspaceTab] = useState<'canvas' | 'map'>('canvas');
  const [startCoordinate, setStartCoordinate] = useState<{ lat: number; lng: number }>({ lat: 14.599512, lng: 120.984221 });
  const [mapSettings, setMapSettings] = useState<GoogleMapSettings>({
    mapType: 'satellite',
    strokeColor: '#EF4444',
    fillColor: '#EF4444',
    fillOpacity: 0.35,
    strokeWeight: 3,
    showRoads: true,
    showLabels: true,
    showLandmarks: true,
    showCornerMarkers: true,
    showBearingCallouts: true,
  });

  // Philippine Cadastral Tie Point state
  const [activeTiePointSelection, setActiveTiePointSelection] = useState<TiePointSelection | null>(null);
  const [showCsvFormatModal, setShowCsvFormatModal] = useState<boolean>(false);

  // Google Maps Overlay State & Handlers
  const [mapSearchQuery, setMapSearchQuery] = useState('');
  const [isMapSearching, setIsMapSearching] = useState(false);
  const [mapSearchError, setMapSearchError] = useState<string | null>(null);
  const [mapSearchSuccess, setMapSearchSuccess] = useState<string | null>(null);
  const [latInput, setLatInput] = useState(startCoordinate.lat.toString());
  const [lngInput, setLngInput] = useState(startCoordinate.lng.toString());

  const handleSelectTiePoint = (selection: TiePointSelection) => {
    setActiveTiePointSelection(selection);
    const tp = selection.tiePoint;
    
    let p1Lat = tp.lat;
    let p1Lng = tp.lng;
    
    if (selection.tieLine && selection.tieLine.distance > 0) {
      const azi = parseBearingToAzimuth(selection.tieLine.bearing);
      const rad = (azi * Math.PI) / 180;
      const distMeters = selection.tieLine.unit === 'ft' 
        ? selection.tieLine.distance * 0.3048 
        : selection.tieLine.distance;
        
      const dLat = (distMeters * Math.cos(rad)) / 111320;
      const dLng = (distMeters * Math.sin(rad)) / (111320 * Math.cos((tp.lat * Math.PI) / 180));
      
      p1Lat = tp.lat + dLat;
      p1Lng = tp.lng + dLng;
    }
    
    setStartCoordinate({ lat: p1Lat, lng: p1Lng });
    setLatInput(p1Lat.toFixed(6));
    setLngInput(p1Lng.toFixed(6));
    showToast(`P.O.B. anchored to ${tp.name} (${selection.municipality})`);
  };

  const handleClearTiePoint = () => {
    setActiveTiePointSelection(null);
    showToast("Tie point anchor cleared");
  };

  const handleImportCsvSegments = (newSegments: SurveySegment[], overwrite: boolean) => {
    const cleanedSegments = newSegments.map(seg => ({ ...seg, boundDescription: undefined }));
    if (overwrite) {
      pushSegmentsState(cleanedSegments);
      const csvNotes = buildCanvasBoundaryNotes(newSegments);
      if (csvNotes.length > 0) {
        setExportBoundaries(csvNotes);
      }
      showToast(`Replaced plot with ${newSegments.length} boundary lines from CSV.`);
    } else {
      const combinedForNotes = [...segments.map(s => ({ ...s, boundDescription: undefined })), ...newSegments];
      const csvNotes = buildCanvasBoundaryNotes(combinedForNotes);
      if (csvNotes.length > 0) {
        setExportBoundaries(prev => {
          const existing = new Set(prev.map(n => n.text.trim().toLowerCase()));
          const additions = csvNotes.filter(n => !existing.has(n.text.trim().toLowerCase()));
          return additions.length > 0 ? [...prev, ...additions] : prev;
        });
      }
      pushSegmentsState([...segments, ...cleanedSegments]);
      showToast(`Appended ${newSegments.length} boundary lines from CSV.`);
    }
  };

  useEffect(() => {
    setLatInput(startCoordinate.lat.toString());
    setLngInput(startCoordinate.lng.toString());
  }, [startCoordinate]);

  const handleGeocodeSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!mapSearchQuery.trim()) return;

    setIsMapSearching(true);
    setMapSearchError(null);
    setMapSearchSuccess(null);

    try {
      let data: any = null;
      try {
        const proxyUrl = `/api/geocode?address=${encodeURIComponent(mapSearchQuery.trim())}`;
        const pRes = await fetch(proxyUrl);
        if (pRes.ok) {
          data = await pRes.json();
        }
      } catch {
        // Fall back to client fetch if server proxy is unavailable
      }

      if (!data || data.status === 'ERROR') {
        const apiKey = (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY || '';
        if (apiKey) {
          const directUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(mapSearchQuery.trim())}&key=${apiKey}`;
          const res = await fetch(directUrl);
          data = await res.json();
        }
      }

      if (data && data.status === 'OK' && data.results && data.results.length > 0) {
        const first = data.results[0];
        const location = first.geometry.location;
        const formattedAddress = first.formatted_address;

        const newCoord = { lat: location.lat, lng: location.lng };
        setStartCoordinate(newCoord);
        showToast(`P.O.B. location moved to: ${formattedAddress}`);
        setMapSearchSuccess(`P.O.B. moved to: ${formattedAddress}`);
        setMapSearchQuery('');
      } else if (data && data.status === 'ZERO_RESULTS') {
        setMapSearchError('Address or place not found. Please try a different query.');
      } else {
        setMapSearchError(`Geocoding error: ${data?.status || data?.error_message || 'Unable to find location'}`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to search location';
      setMapSearchError(msg);
    } finally {
      setIsMapSearching(false);
    }
  };

  const handleManualCoordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = parseFloat(latInput);
    const lng = parseFloat(lngInput);

    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setMapSearchError('Invalid latitude (-90 to 90) or longitude (-180 to 180).');
      return;
    }

    setMapSearchError(null);
    setStartCoordinate({ lat, lng });
    showToast(`Anchor set to (${lat.toFixed(6)}, ${lng.toFixed(6)})`);
    setMapSearchSuccess(`Point 1 (P.O.B.) re-anchored to coordinates.`);
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setMapSearchError('Geolocation is not supported by your browser.');
      return;
    }

    setIsMapSearching(true);
    setMapSearchError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setStartCoordinate({ lat, lng });
        showToast('P.O.B. updated to current GPS location.');
        setMapSearchSuccess('P.O.B. updated to current GPS position.');
        setIsMapSearching(false);
      },
      (err) => {
        setMapSearchError(`GPS Error: ${err.message}`);
        setIsMapSearching(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const [showBearings, setShowBearings] = useState<boolean>(true);
  const [labelMode, setLabelMode] = useState<'none' | 'numbers' | 'full'>('full');
  const [gridSnapEnabled, setGridSnapEnabled] = useState<boolean>(false);
  const [compassRuleApplied, setCompassRuleApplied] = useState<boolean>(false);

  // Bearing input helper fields
  const [bearDirection1, setBearDirection1] = useState<'N' | 'S'>('N');
  const [bearDegrees, setBearDegrees] = useState<string>('45');
  const [bearMinutes, setBearMinutes] = useState<string>('00');
  const [bearSeconds, setBearSeconds] = useState<string>('00');
  const [bearDirection2, setBearDirection2] = useState<'E' | 'W'>('E');
  
  const [distance, setDistance] = useState<string>('100');
  const [segmentUnit, setSegmentUnit] = useState<UnitType>('ft');
  const [boundDescription, setBoundDescription] = useState<string>('');

  // AI-Assisted parsed legal description state
  const [aiTab, setAiTab] = useState<'upload' | 'text'>('upload');
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [deedDescription, setDeedDescription] = useState<string>('');
  const [isParsingDeed, setIsParsingDeed] = useState<boolean>(false);
  const [isExtractingText, setIsExtractingText] = useState<boolean>(false);
  const [deedError, setDeedError] = useState<string | null>(null);
  const [deedSuccess, setDeedSuccess] = useState<string | null>(null);
  const [scanFiles, setScanFiles] = useState<Array<{ id: string; name: string; type: string; base64Data: string }>>([]);
  const [hasScannedQueue, setHasScannedQueue] = useState<boolean>(false);
  const hasScannedQueueRef = useRef<boolean>(false);
  const homeFileInputRef = useRef<HTMLInputElement | null>(null);

  const GUIDE_COMPLETED_STORAGE_KEY = 'lot_plotter_guide_completed';
  const [hasCompletedGuide, setHasCompletedGuide] = useState<boolean>(() => {
    try {
      return localStorage.getItem(GUIDE_COMPLETED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const markGuideCompleted = () => {
    setHasCompletedGuide(true);
    try {
      localStorage.setItem(GUIDE_COMPLETED_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage write errors
    }
  };

  const [showTutorial, setShowTutorial] = useState<boolean>(false);
  const [shortcutToast, setShortcutToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setShortcutToast(msg);
    setTimeout(() => {
      setShortcutToast(prev => (prev === msg ? null : prev));
    }, 2800);
  };

  // Local state for Doctor Plot variants and AI refinement focus
  const [plotVariants, setPlotVariants] = useState<Array<{ id: string; name: string; description: string; segments: SurveySegment[] }>>([]);
  const [activeVariantIndex, setActiveVariantIndex] = useState<number>(-1);
  const [refineFocus, setRefineFocus] = useState<string>('');

  // Silent background adaptive learning (administered in Admin Portal only)
  const [personalPatterns, setPersonalPatterns] = useState<UserLearningPattern[]>(() => loadGuestLearningPatterns());
  const [globalRules, setGlobalRules] = useState<GlobalLearningRule[]>([]);
  const personalPatternsRef = useRef<UserLearningPattern[]>(personalPatterns);
  const globalRulesRef = useRef<GlobalLearningRule[]>(globalRules);
  const aiScanBaselineRef = useRef<AIScanBaseline | null>(null);
  const extractedOcrTextRef = useRef<string | null>(null);
  const learningDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    personalPatternsRef.current = personalPatterns;
  }, [personalPatterns]);

  useEffect(() => {
    globalRulesRef.current = globalRules;
  }, [globalRules]);

  // Bulk copy paste states
  const [showBulkPasteArea, setShowBulkPasteArea] = useState<boolean>(false);
  const [bulkText, setBulkText] = useState<string>('');
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkSuccess, setBulkSuccess] = useState<boolean>(false);
  const [confirmBulkOverwrite, setConfirmBulkOverwrite] = useState<boolean>(false);

  const getUiPrefStorageKey = (uid?: string | null) =>
    `lot_plotter_ui_pref_${uid || 'guest'}`;

  const readLocalUiPref = (uid?: string | null): UiModePreference | null => {
    try {
      const raw = localStorage.getItem(getUiPrefStorageKey(uid));
      return raw === 'elder' || raw === 'standard' ? raw : null;
    } catch {
      return null;
    }
  };

  // Firebase Auth State & Cloud Sync
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<UserRole>('user');
  const [uiPreference, setUiPreference] = useState<UiModePreference | null>(() => readLocalUiPref(null));
  const [elderStep, setElderStep] = useState<1 | 2 | 3>(1);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [isRoleResolved, setIsRoleResolved] = useState<boolean>(false);
  const [savedPlots, setSavedPlots] = useState<SavedPlot[]>([]);
  const userKnowsApp = hasCompletedGuide || savedPlots.length > 0;
  const effectiveElderMode = uiPreference ? uiPreference === 'elder' : currentUserRole === 'elder';
  const [activePlotId, setActivePlotId] = useState<string | null>(null);
  const [activePlotName, setActivePlotName] = useState<string>("");
  const [isEditingTopNavName, setIsEditingTopNavName] = useState<boolean>(false);
  const [topNavNameInput, setTopNavNameInput] = useState<string>("");
  const [autosaveStatus, setAutosaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const activePlotIdRef = useRef<string | null>(null);
  const activePlotNameRef = useRef<string>("");
  const savedPlotsRef = useRef<SavedPlot[]>([]);
  const lastSavedSignatureRef = useRef<string>("");
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restoredForUidRef = useRef<string | null>(null);

  const getActiveDraftStorageKey = (uid?: string | null) =>
    `lot_plotter_active_draft_${uid || 'guest'}`;

  useEffect(() => {
    activePlotIdRef.current = activePlotId;
  }, [activePlotId]);

  useEffect(() => {
    activePlotNameRef.current = activePlotName;
  }, [activePlotName]);

  useEffect(() => {
    savedPlotsRef.current = savedPlots;
  }, [savedPlots]);

  const [newPlotName, setNewPlotName] = useState("");
  const [showSaveModal, setShowSaveModal] = useState<boolean>(false);
  const [showNewPlotConfirmModal, setShowNewPlotConfirmModal] = useState<boolean>(false);
  const [savePlotNameInput, setSavePlotNameInput] = useState<string>("");
  const [historyModalTab, setHistoryModalTab] = useState<'active' | 'trash'>('active');
  const [confirmPermanentDeleteId, setConfirmPermanentDeleteId] = useState<string | null>(null);
  const [confirmEmptyTrash, setConfirmEmptyTrash] = useState<boolean>(false);

  // System Settings: Tie Points Kill-Switch & Pop Broadcasts
  const [tiePointsFeatureEnabled, setTiePointsFeatureEnabled] = useState<boolean>(false);
  const [broadcastToast, setBroadcastToast] = useState<{ id: string; message: string; type: string } | null>(null);

  // Auto-dismiss broadcast pop notification after 7 seconds
  useEffect(() => {
    if (broadcastToast) {
      const timer = setTimeout(() => {
        setBroadcastToast(null);
      }, 7000);
      return () => clearTimeout(timer);
    }
  }, [broadcastToast]);

  const handleDismissBroadcast = (id: string) => {
    try {
      localStorage.setItem(`dismissed_bc_${id}`, 'true');
    } catch (e) {
      console.warn("Could not save broadcast dismissal to localStorage:", e);
    }
    setBroadcastToast(null);
  };

  // Listen to Global System Settings (Broadcasts & Feature Toggles)
  useEffect(() => {
    // 1. Config (Tie Points Kill-Switch)
    const unsubConfig = onSnapshot(doc(db, 'system_settings', 'config'), (snap) => {
      if (snap.exists()) {
        setTiePointsFeatureEnabled(Boolean(snap.data().tiePointsFeatureEnabled));
      }
    }, (err) => {
      console.warn("System config snapshot warning:", err);
    });

    // 2. Broadcast Toast (Transient non-intrusive pop notification)
    const unsubBroadcast = onSnapshot(doc(db, 'system_settings', 'broadcast'), (snap) => {
      if (snap.exists()) {
        const bData = snap.data();
        if (bData.active && bData.message) {
          const isDismissed = localStorage.getItem(`dismissed_bc_${bData.id}`);
          if (!isDismissed) {
            setBroadcastToast({
              id: bData.id || `bc_${Date.now()}`,
              message: bData.message,
              type: bData.type || 'info'
            });
          }
        } else {
          setBroadcastToast(null);
        }
      }
    }, (err) => {
      console.warn("Broadcast snapshot warning:", err);
    });

    return () => {
      unsubConfig();
      unsubBroadcast();
    };
  }, []);

  // Guard admin view if user signs out or switches to a non-admin account
  useEffect(() => {
    if (activeView === 'admin' && !isAuthLoading && isRoleResolved) {
      const isSuperAdminEmail = authUser?.email?.trim().toLowerCase() === 'juanmiguel.cesson@gmail.com';
      const hasAdminAccess = Boolean(authUser && (isSuperAdminEmail || currentUserRole === 'admin' || currentUserRole === 'superadmin'));
      if (!hasAdminAccess) {
        setActiveView('workspace');
      }
    }
  }, [activeView, isAuthLoading, isRoleResolved, authUser, currentUserRole]);

  // Canvas-only guard: never allow Google Maps tab when Elder / Simple Mode is active
  useEffect(() => {
    if (effectiveElderMode && workspaceTab !== 'canvas') {
      setWorkspaceTab('canvas');
    }
  }, [effectiveElderMode, workspaceTab]);

  const handleToggleUiMode = async (nextMode: UiModePreference) => {
    setUiPreference(nextMode);
    if (nextMode === 'elder') {
      setWorkspaceTab('canvas');
      setElderStep(segments.length > 0 ? 2 : 1);
    }
    try {
      localStorage.setItem(getUiPrefStorageKey(authUser?.uid), nextMode);
    } catch {
      // ignore storage errors
    }
    if (authUser) {
      try {
        await setDoc(doc(db, 'users', authUser.uid), { uiPreference: nextMode }, { merge: true });
      } catch (err) {
        console.warn("Could not save UI mode preference:", err);
      }
    }
    showToast(
      nextMode === 'elder'
        ? 'Switched to Simple Guided Mode (Canvas Only)'
        : 'Switched to Standard View'
    );
  };

  // Listen to Auth State and Sync Firestore or LocalStorage
  useEffect(() => {
    let unsubscribeFirestore: (() => void) | null = null;
    let unsubscribeUserDoc: (() => void) | null = null;
    let unsubscribeLearning: (() => void) | null = null;
    let unsubscribeGlobalLearning: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      // Clean up any previous user's Firestore listeners before switching accounts
      if (unsubscribeFirestore) {
        unsubscribeFirestore();
        unsubscribeFirestore = null;
      }
      if (unsubscribeUserDoc) {
        unsubscribeUserDoc();
        unsubscribeUserDoc = null;
      }
      if (unsubscribeLearning) {
        unsubscribeLearning();
        unsubscribeLearning = null;
      }
      if (unsubscribeGlobalLearning) {
        unsubscribeGlobalLearning();
        unsubscribeGlobalLearning = null;
      }

      setAuthUser(user);
      setIsAuthLoading(false);
      setIsRoleResolved(false);

      if (user) {
        const isSuperAdminEmail = user.email?.trim().toLowerCase() === 'juanmiguel.cesson@gmail.com';
        let detectedRole: UserRole = isSuperAdminEmail ? 'superadmin' : 'user';
        const nowIso = new Date().toISOString();
        const userDocRef = doc(db, 'users', user.uid);

        const resolveRoleFromData = (data: Record<string, any> | undefined): UserRole => {
          if (isSuperAdminEmail) return 'superadmin';
          if (data?.role === 'admin') return 'admin';
          if (data?.role === 'elder') return 'elder';
          return 'user';
        };

        // Check existing user doc and safely create/update user profile
        try {
          const userDocSnap = await getDoc(userDocRef);

          if (userDocSnap.exists()) {
            const data = userDocSnap.data();
            detectedRole = resolveRoleFromData(data);
            setCurrentUserRole(detectedRole);
            if (data.uiPreference === 'elder' || data.uiPreference === 'standard') {
              setUiPreference(data.uiPreference);
            } else {
              setUiPreference(readLocalUiPref(user.uid));
            }

            const updatePayload = cleanForFirestore({
              uid: user.uid,
              email: user.email || '',
              displayName: user.displayName || '',
              photoURL: user.photoURL || '',
              lastLoginAt: nowIso,
              ...(isSuperAdminEmail ? { role: 'superadmin' } : {}),
              ...(!data.status ? { status: 'active' } : {}),
              ...(!data.createdAt ? { createdAt: nowIso } : {})
            });
            await setDoc(userDocRef, updatePayload, { merge: true });
          } else {
            setCurrentUserRole(detectedRole);
            setUiPreference(readLocalUiPref(user.uid));
            const newProfilePayload = cleanForFirestore({
              uid: user.uid,
              email: user.email || '',
              displayName: user.displayName || '',
              photoURL: user.photoURL || '',
              role: isSuperAdminEmail ? 'superadmin' : 'user',
              status: 'active',
              createdAt: nowIso,
              lastLoginAt: nowIso
            });
            await setDoc(userDocRef, newProfilePayload);
          }

          // Live listener on user profile so Admin role changes take effect immediately
          unsubscribeUserDoc = onSnapshot(userDocRef, (snap) => {
            if (!snap.exists()) return;
            const liveData = snap.data();
            const liveRole = resolveRoleFromData(liveData);
            setCurrentUserRole(liveRole);
            if (liveData.uiPreference === 'elder' || liveData.uiPreference === 'standard') {
              setUiPreference(liveData.uiPreference);
            }
          }, (err) => {
            console.warn("User profile snapshot warning:", err);
          });
        } catch (err) {
          console.warn("Could not save user profile:", err);
          setCurrentUserRole(detectedRole);
          setUiPreference(readLocalUiPref(user.uid));
        } finally {
          setIsRoleResolved(true);
        }

        // Real-time Firestore query listener for signed-in user's saved plots
        try {
          const plotsRef = collection(db, 'users', user.uid, 'savedPlots');
          unsubscribeFirestore = onSnapshot(plotsRef, (snapshot) => {
            const cloudPlots: SavedPlot[] = [];
            const nowMs = Date.now();
            snapshot.forEach((docSnap) => {
              const data = docSnap.data() as SavedPlot;
              const plotWithId: SavedPlot = { ...data, id: data.id || docSnap.id };
              if (isPlotTrashExpired(plotWithId, nowMs)) {
                // Auto-delete plots that have been in Trash for >= 7 days
                deleteDoc(doc(db, 'users', user.uid, 'savedPlots', docSnap.id)).catch((err) => {
                  console.warn("Failed to auto-purge expired trash plot:", err);
                });
                return;
              }
              cloudPlots.push(plotWithId);
            });
            cloudPlots.sort((a, b) => new Date(b.dateSaved).getTime() - new Date(a.dateSaved).getTime());
            setSavedPlots(cloudPlots);

            // Detach activePlotId if the currently open plot was trashed
            if (activePlotIdRef.current) {
              const activeCloud = cloudPlots.find(p => p.id === activePlotIdRef.current);
              if (activeCloud?.deletedAt) {
                activePlotIdRef.current = null;
                setActivePlotId(null);
              }
            }
          }, (err) => {
            handleFirestoreError(err, OperationType.GET, `users/${user.uid}/savedPlots`);
          });
        } catch (err) {
          console.error("Firestore listener error:", err);
        }
        // Real-time Firestore listener for personal Adaptive Learning Memory + active Global Rules
        try {
          unsubscribeLearning = subscribeUserLearningPatterns(user.uid, (patterns) => {
            setPersonalPatterns(patterns);
          });
          unsubscribeGlobalLearning = subscribeActiveGlobalRules((rules) => {
            setGlobalRules(rules);
          });
        } catch (err) {
          console.warn("Adaptive learning listener error:", err);
        }
      } else {
        setCurrentUserRole('user');
        setUiPreference(readLocalUiPref(null));
        setIsRoleResolved(true);
        setPersonalPatterns(loadGuestLearningPatterns());
        setGlobalRules([]);
        // Fallback to local browser storage if signed out (filtering expired >7-day trash items)
        try {
          const stored = localStorage.getItem('lot_plotter_history');
          const parsed: SavedPlot[] = stored ? JSON.parse(stored) : [];
          const nowMs = Date.now();
          setSavedPlots(parsed.filter(p => !isPlotTrashExpired(p, nowMs)));
        } catch (e) {
          console.error("Failed to load saved plots from localStorage:", e);
        }
      }

      // Restore active open workspace draft (including notes) for this user/guest on first auth resolution
      const sessionKey = user?.uid || 'guest';
      if (restoredForUidRef.current !== sessionKey) {
        restoredForUidRef.current = sessionKey;
        try {
          const draftRaw = localStorage.getItem(getActiveDraftStorageKey(user?.uid));
          if (draftRaw) {
            const draft = JSON.parse(draftRaw);
            const hasContent =
              (Array.isArray(draft.segments) && draft.segments.length > 0) ||
              (Array.isArray(draft.exportBoundaries) && draft.exportBoundaries.length > 0);
            if (hasContent && latestWorkspaceRef.current.segments.length === 0 && latestWorkspaceRef.current.exportBoundaries.length === 0) {
              if (draft.activePlotId) {
                activePlotIdRef.current = draft.activePlotId;
                setActivePlotId(draft.activePlotId);
              }
              if (draft.activePlotName) {
                activePlotNameRef.current = draft.activePlotName;
                setActivePlotName(draft.activePlotName);
              }
              if (Array.isArray(draft.segments)) {
                setSegments(draft.segments);
                setHistoryState({ stack: [draft.segments], index: 0 });
                syncVariantsWithSegments(draft.segments, draft.statedArea);
              }
              if (draft.statedArea !== undefined) setStatedArea(draft.statedArea);
              if (draft.startCoordinate) {
                setStartCoordinate(draft.startCoordinate);
                setLatInput(draft.startCoordinate.lat.toString());
                setLngInput(draft.startCoordinate.lng.toString());
              }
              if (draft.activeTiePointSelection !== undefined) {
                setActiveTiePointSelection(draft.activeTiePointSelection);
              }
              setExportTitle(draft.exportTitle || "");
              setExportLotNo(draft.exportLotNo || "");
              setExportOwner(draft.exportOwner || "");
              setExportArea(draft.exportArea || "");
              setExportFileName(draft.exportFileName || "");
              setExportBoundaries(Array.isArray(draft.exportBoundaries) ? draft.exportBoundaries : []);
              if (draft.lineColor) setLineColor(draft.lineColor);
              if (draft.textColor) setTextColor(draft.textColor);
              if (draft.pointColor) setPointColor(draft.pointColor);
              if (draft.showBearings !== undefined) setShowBearings(draft.showBearings);
              if (draft.labelMode !== undefined) setLabelMode(draft.labelMode);
              if (draft.gridSnapEnabled !== undefined) setGridSnapEnabled(draft.gridSnapEnabled);
              if (draft.compassRuleApplied !== undefined) setCompassRuleApplied(draft.compassRuleApplied);
              setAutosaveStatus(draft.activePlotId ? 'saved' : 'idle');
            }
          }
        } catch (e) {
          console.warn("Could not restore active workspace draft:", e);
        }
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeFirestore) unsubscribeFirestore();
      if (unsubscribeUserDoc) unsubscribeUserDoc();
    };
  }, []);

  // Save local plots to localStorage only when signed out (excluding expired >7-day trash items)
  useEffect(() => {
    if (!authUser) {
      try {
        const nowMs = Date.now();
        const validPlots = savedPlots.filter(p => !isPlotTrashExpired(p, nowMs));
        localStorage.setItem('lot_plotter_history', JSON.stringify(validPlots));
      } catch (e) {
        console.error("Failed to save plots to localStorage:", e);
      }
    }
  }, [savedPlots, authUser]);

  const handleGoogleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast("Signed in with Google! Cloud sync active.");
    } catch (err: any) {
      console.error("Google sign in failed:", err);
      showToast("Sign in failed. Check popup permissions.");
    }
  };

  const handleSignOut = async () => {
    try {
      await flushPendingAutosave();
      await signOut(auth);
      activePlotIdRef.current = null;
      activePlotNameRef.current = "";
      lastSavedSignatureRef.current = "";
      setActivePlotId(null);
      setActivePlotName("");
      setIsEditingTopNavName(false);
      setAutosaveStatus('idle');
      showToast("Signed out. Using local browser storage.");
    } catch (err: any) {
      console.error("Sign out failed:", err);
    }
  };

  const renderAuthWidget = (compact: boolean = false) => {
    if (isAuthLoading) {
      return (
        <div className="flex items-center gap-1 px-2.5 py-1 bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl text-xs font-bold text-[#7A7A6F] shrink-0">
          <Loader className="w-3.5 h-3.5 animate-spin" />
        </div>
      );
    }

    if (authUser) {
      const hasAdminPrivileges = 
        authUser.email?.trim().toLowerCase() === 'juanmiguel.cesson@gmail.com' ||
        currentUserRole === 'admin' || 
        currentUserRole === 'superadmin';

      return (
        <div className="flex items-center gap-1.5 shrink-0">
          {hasAdminPrivileges && (
            <button
              type="button"
              onClick={() => {
                void flushPendingAutosave();
                setActiveView('admin');
              }}
              className="px-2 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-black rounded-xl transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              title="Open Dedicated Full-Screen Admin Control Portal"
              aria-label="Open Admin Portal"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span className={compact ? "hidden 2xl:inline" : "hidden sm:inline"}>Admin Portal</span>
            </button>
          )}

          <div
            className="flex items-center gap-1.5 bg-[#FAF9F5] border border-[#D6D6CF] px-2 py-1 rounded-xl shrink-0"
            title={`${authUser.displayName || authUser.email || 'Signed in'} • Cloud Sync Active`}
          >
            {authUser.photoURL ? (
              <img src={authUser.photoURL} alt={authUser.displayName || 'User'} className="w-5 h-5 rounded-full border border-[#D6D6CF] shrink-0" />
            ) : (
              <div className="w-5 h-5 rounded-full bg-[#5A5A40] text-white font-black text-[9px] flex items-center justify-center shrink-0">
                {authUser.displayName?.[0] || authUser.email?.[0] || 'U'}
              </div>
            )}
            <span className={compact ? "hidden 2xl:inline text-[11px] font-black text-[#2C2C24] truncate max-w-[90px]" : "hidden md:inline text-[11px] font-black text-[#2C2C24] truncate max-w-[110px]"}>
              {authUser.displayName || authUser.email?.split('@')[0]}
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" title="Cloud Sync Active" />
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="p-1.5 text-[#7A7A6F] hover:text-[#D32F2F] hover:bg-rose-50 border border-transparent hover:border-rose-200 rounded-xl transition-all cursor-pointer shrink-0"
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={handleGoogleSignIn}
        className="px-2.5 py-1.5 bg-white hover:bg-[#FAF9F5] border border-[#D6D6CF] text-[#2C2C24] text-xs font-black rounded-xl transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer group whitespace-nowrap shrink-0"
        title="Sign in with Google to sync saved plots across devices"
      >
        <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
        </svg>
        <span className={compact ? "hidden 2xl:inline" : "hidden sm:inline"}>Sign In with Google</span>
        <span className={compact ? "2xl:hidden" : "sm:hidden"}>Sign In</span>
      </button>
    );
  };

  const getDefaultPlotName = () => {
    return (
      exportTitle.trim() ||
      `Plot ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    );
  };

  const latestWorkspaceRef = useRef({
    segments,
    statedArea,
    startCoordinate,
    activeTiePointSelection,
    exportTitle,
    exportLotNo,
    exportOwner,
    exportArea,
    exportFileName,
    exportBoundaries,
    lineColor,
    textColor,
    pointColor,
    showBearings,
    labelMode,
    gridSnapEnabled,
    compassRuleApplied,
    authUser,
  });

  latestWorkspaceRef.current = {
    segments,
    statedArea,
    startCoordinate,
    activeTiePointSelection,
    exportTitle,
    exportLotNo,
    exportOwner,
    exportArea,
    exportFileName,
    exportBoundaries,
    lineColor,
    textColor,
    pointColor,
    showBearings,
    labelMode,
    gridSnapEnabled,
    compassRuleApplied,
    authUser,
  };

  const computeWorkspaceSignature = (
    ws: typeof latestWorkspaceRef.current,
    plotName: string
  ) =>
    JSON.stringify({
      name: plotName.trim(),
      segments: ws.segments,
      statedArea: ws.statedArea ?? null,
      startCoordinate: ws.startCoordinate,
      activeTiePointSelection: ws.activeTiePointSelection ?? null,
      exportTitle: ws.exportTitle,
      exportLotNo: ws.exportLotNo,
      exportOwner: ws.exportOwner,
      exportArea: ws.exportArea,
      exportFileName: ws.exportFileName,
      exportBoundaries: ws.exportBoundaries,
      lineColor: ws.lineColor,
      textColor: ws.textColor,
      pointColor: ws.pointColor,
      showBearings: ws.showBearings,
      labelMode: ws.labelMode,
      gridSnapEnabled: ws.gridSnapEnabled,
      compassRuleApplied: ws.compassRuleApplied,
    });

  const buildSavedPlotFromWorkspace = (
    plotId: string,
    plotName: string,
    ws: typeof latestWorkspaceRef.current
  ): SavedPlot => {
    const cleanPlotName = plotName.trim().slice(0, 200) || getDefaultPlotName().slice(0, 200);
    let closurePrecision: number | undefined = undefined;
    let linearMisclosure: number | undefined = undefined;
    if (ws.segments.length >= 3) {
      try {
        const stats = computeLotStatistics({
          id: plotId,
          name: cleanPlotName,
          color: '#5A5A40',
          startPoint: { x: 0, y: 0 },
          segments: ws.segments
        });
        closurePrecision = stats.closurePrecisionRatio;
        linearMisclosure = stats.closureDistance;
      } catch (err) {
        console.warn("Could not calculate closure stats on save:", err);
      }
    }

    return {
      id: plotId,
      ...(ws.authUser ? { userId: ws.authUser.uid } : {}),
      name: cleanPlotName,
      dateSaved: new Date().toLocaleString(),
      updatedAt: new Date().toISOString(),
      segments: ws.segments,
      closurePrecision,
      linearMisclosure,
      startCoordinate: ws.startCoordinate,
      activeTiePointSelection: ws.activeTiePointSelection,
      statedArea: ws.statedArea,
      exportTitle: ws.exportTitle.slice(0, 200),
      exportLotNo: ws.exportLotNo.slice(0, 100),
      exportOwner: ws.exportOwner.slice(0, 500),
      exportArea: ws.exportArea.slice(0, 200),
      exportFileName: ws.exportFileName.slice(0, 200),
      exportBoundaries: ws.exportBoundaries,
      lineColor: ws.lineColor,
      textColor: ws.textColor,
      pointColor: ws.pointColor,
      showBearings: ws.showBearings,
      labelMode: ws.labelMode,
      gridSnapEnabled: ws.gridSnapEnabled,
      compassRuleApplied: ws.compassRuleApplied
    };
  };

  const persistPlotRecord = async (
    plotId: string,
    plotName: string,
    options?: { toastMessage?: string; isAutosave?: boolean }
  ) => {
    const ws = latestWorkspaceRef.current;
    if (ws.segments.length === 0 && ws.exportBoundaries.length === 0) return;

    const payload = buildSavedPlotFromWorkspace(plotId, plotName, ws);
    const sig = computeWorkspaceSignature(ws, payload.name);

    activePlotIdRef.current = plotId;
    activePlotNameRef.current = payload.name;
    setActivePlotId(plotId);
    setActivePlotName(payload.name);
    lastSavedSignatureRef.current = sig;

    setSavedPlots(prev => [payload, ...prev.filter(p => p.id !== plotId)]);

    if (ws.authUser) {
      try {
        const cleanedPayload = cleanForFirestore(payload);
        await setDoc(doc(db, 'users', ws.authUser.uid, 'savedPlots', plotId), cleanedPayload, { merge: true });
        setAutosaveStatus('saved');
        if (!options?.isAutosave) {
          void recordAutoLearnedPatterns({ segmentsOverride: ws.segments, silent: true });
        }
        if (options?.toastMessage) showToast(options.toastMessage);
      } catch (err) {
        console.error("Firestore save error:", err);
        setAutosaveStatus('error');
        if (!options?.isAutosave) {
          showToast(`Saved "${payload.name}" (Local cache fallback)`);
        }
        handleFirestoreError(err, OperationType.WRITE, `users/${ws.authUser.uid}/savedPlots/${plotId}`);
      }
    } else {
      setAutosaveStatus('saved');
      if (!options?.isAutosave) {
        void recordAutoLearnedPatterns({ segmentsOverride: ws.segments, silent: true });
      }
      if (options?.toastMessage) showToast(options.toastMessage);
    }
  };

  const flushPendingAutosave = async () => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    const ws = latestWorkspaceRef.current;
    if (ws.segments.length === 0 && ws.exportBoundaries.length === 0) return;

    const existingId = activePlotIdRef.current;
    const isTrashed = existingId
      ? Boolean(savedPlotsRef.current.find(p => p.id === existingId && p.deletedAt))
      : false;
    const targetId = existingId && !isTrashed ? existingId : `plot-${Date.now()}`;
    const targetName =
      activePlotNameRef.current.trim() ||
      ws.exportTitle.trim() ||
      `Plot ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

    const currentSig = computeWorkspaceSignature(ws, targetName);
    if (currentSig === lastSavedSignatureRef.current && existingId && !isTrashed) {
      return;
    }

    setAutosaveStatus('saving');
    try {
      await persistPlotRecord(targetId, targetName, { isAutosave: true });
    } catch {
      // handled in persistPlotRecord
    }
  };

  // Persist active draft immediately to localStorage + debounced autosave to active saved plot (Firestore / History)
  useEffect(() => {
    const ws = latestWorkspaceRef.current;
    const hasContent = segments.length > 0 || exportBoundaries.length > 0;

    try {
      const draftKey = getActiveDraftStorageKey(authUser?.uid);
      if (hasContent) {
        localStorage.setItem(
          draftKey,
          JSON.stringify({
            activePlotId: activePlotIdRef.current,
            activePlotName: activePlotNameRef.current,
            segments,
            statedArea,
            startCoordinate,
            activeTiePointSelection,
            exportTitle,
            exportLotNo,
            exportOwner,
            exportArea,
            exportFileName,
            exportBoundaries,
            lineColor,
            textColor,
            pointColor,
            showBearings,
            labelMode,
            gridSnapEnabled,
            compassRuleApplied,
            updatedAt: new Date().toISOString(),
          })
        );
      } else {
        localStorage.removeItem(draftKey);
      }
    } catch (e) {
      console.warn("Could not persist active draft to localStorage:", e);
    }

    if (!hasContent) {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      return;
    }

    const currentName = activePlotNameRef.current.trim() || exportTitle.trim() || '';
    const currentSig = computeWorkspaceSignature(ws, currentName || getDefaultPlotName());
    if (currentSig === lastSavedSignatureRef.current && activePlotIdRef.current) {
      return;
    }

    setAutosaveStatus('saving');
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
    }

    autosaveTimerRef.current = setTimeout(() => {
      autosaveTimerRef.current = null;
      void flushPendingAutosave();
    }, 600);

    return () => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
    };
  }, [
    segments,
    statedArea,
    startCoordinate,
    activeTiePointSelection,
    exportTitle,
    exportLotNo,
    exportOwner,
    exportArea,
    exportFileName,
    exportBoundaries,
    lineColor,
    textColor,
    pointColor,
    showBearings,
    labelMode,
    gridSnapEnabled,
    compassRuleApplied,
    activePlotName,
    authUser,
  ]);

  // Flush pending autosave when leaving or hiding the page
  useEffect(() => {
    const handleVisibilityOrLeave = () => {
      if (document.visibilityState === 'hidden') {
        void flushPendingAutosave();
      }
    };
    const handlePageHide = () => {
      void flushPendingAutosave();
    };
    document.addEventListener('visibilitychange', handleVisibilityOrLeave);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrLeave);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
    };
  }, []);

  const openSavePlotModal = async () => {
    if (segments.length === 0 && exportBoundaries.length === 0) {
      showToast("Cannot save an empty plot. Add some boundaries or notes first!");
      return;
    }
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }

    // If editing an already-saved file, update that exact file instead of creating a duplicate
    const currentId = activePlotIdRef.current;
    const isTrashed = currentId
      ? Boolean(savedPlotsRef.current.find(p => p.id === currentId && p.deletedAt))
      : false;
    if (currentId && !isTrashed) {
      const nameToUse = activePlotNameRef.current.trim() || getDefaultPlotName();
      setAutosaveStatus('saving');
      await persistPlotRecord(currentId, nameToUse, {
        toastMessage: authUser
          ? `Saved changes to "${nameToUse}"!`
          : `Saved changes to "${nameToUse}" (Local Storage)!`
      });
      return;
    }

    setSavePlotNameInput(activePlotNameRef.current || "");
    setShowSaveModal(true);
  };

  const handleSaveCurrentPlot = async (e?: React.FormEvent, customNameOverride?: string) => {
    if (e) e.preventDefault();
    if (segments.length === 0 && exportBoundaries.length === 0) {
      showToast("Cannot save an empty plot. Add some boundaries or notes first!");
      return;
    }
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }

    const rawCustomName = customNameOverride !== undefined ? customNameOverride : newPlotName;
    const trimmedCustom = rawCustomName.trim();
    const isHistorySaveAsNew = customNameOverride === undefined && trimmedCustom.length > 0;

    const currentId = activePlotIdRef.current;
    const isTrashed = currentId
      ? Boolean(savedPlotsRef.current.find(p => p.id === currentId && p.deletedAt))
      : false;

    const plotId = (!isHistorySaveAsNew && currentId && !isTrashed)
      ? currentId
      : `plot-${Date.now()}`;
    const nameToUse =
      trimmedCustom ||
      (!isHistorySaveAsNew && activePlotNameRef.current.trim()) ||
      getDefaultPlotName();

    setAutosaveStatus('saving');
    await persistPlotRecord(plotId, nameToUse, {
      toastMessage: authUser
        ? `Saved "${nameToUse}" to your Google Cloud Account!`
        : `Saved "${nameToUse}" to Local Browser Storage!`
    });

    setNewPlotName("");
    setSavePlotNameInput("");
    setShowSaveModal(false);
  };

  const handleStartTopNavRename = () => {
    setTopNavNameInput(activePlotName || exportTitle.trim() || "");
    setIsEditingTopNavName(true);
  };

  const handleCommitTopNavRename = async () => {
    if (!isEditingTopNavName) return;
    setIsEditingTopNavName(false);
    const cleaned = topNavNameInput.trim().slice(0, 200);
    const nextName = cleaned || activePlotNameRef.current || exportTitle.trim() || "";
    if (!nextName) return;

    activePlotNameRef.current = nextName;
    setActivePlotName(nextName);

    const existingId = activePlotIdRef.current;
    const isTrashed = existingId
      ? Boolean(savedPlotsRef.current.find(p => p.id === existingId && p.deletedAt))
      : false;

    if (existingId && !isTrashed) {
      const updatedAt = new Date().toISOString();
      setSavedPlots(prev => prev.map(p => p.id === existingId ? { ...p, name: nextName, updatedAt } : p));
      lastSavedSignatureRef.current = computeWorkspaceSignature(latestWorkspaceRef.current, nextName);
      if (authUser) {
        try {
          await setDoc(
            doc(db, 'users', authUser.uid, 'savedPlots', existingId),
            { name: nextName, updatedAt },
            { merge: true }
          );
          setAutosaveStatus('saved');
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${authUser.uid}/savedPlots/${existingId}`);
        }
      } else {
        setAutosaveStatus('saved');
      }
      showToast(`Renamed plot to "${nextName}"`);
    } else if (segments.length > 0 || exportBoundaries.length > 0) {
      const newId = `plot-${Date.now()}`;
      setAutosaveStatus('saving');
      await persistPlotRecord(newId, nextName, {
        toastMessage: `Plot named "${nextName}" and saved!`
      });
    } else {
      showToast(`Plot name set to "${nextName}"`);
    }
  };

  const handleLoadPlot = (plot: SavedPlot) => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }

    const nextStartCoord = plot.startCoordinate || startCoordinate;
    const nextTiePoint = plot.activeTiePointSelection !== undefined ? plot.activeTiePointSelection : activeTiePointSelection;
    const nextLineColor = plot.lineColor || lineColor;
    const nextTextColor = plot.textColor || textColor;
    const nextPointColor = plot.pointColor || pointColor;
    const nextShowBearings = plot.showBearings !== undefined ? plot.showBearings : showBearings;
    const nextLabelMode = plot.labelMode !== undefined ? plot.labelMode : labelMode;
    const nextGridSnap = plot.gridSnapEnabled !== undefined ? plot.gridSnapEnabled : gridSnapEnabled;
    const nextCompass = plot.compassRuleApplied !== undefined ? plot.compassRuleApplied : compassRuleApplied;

    activePlotIdRef.current = plot.id;
    activePlotNameRef.current = plot.name;
    setActivePlotId(plot.id);
    setActivePlotName(plot.name);
    setIsEditingTopNavName(false);

    lastSavedSignatureRef.current = computeWorkspaceSignature(
      {
        ...latestWorkspaceRef.current,
        segments: plot.segments,
        statedArea: plot.statedArea,
        startCoordinate: nextStartCoord,
        activeTiePointSelection: nextTiePoint,
        exportTitle: plot.exportTitle || "",
        exportLotNo: plot.exportLotNo || "",
        exportOwner: plot.exportOwner || "",
        exportArea: plot.exportArea || "",
        exportFileName: plot.exportFileName || "",
        exportBoundaries: plot.exportBoundaries || [],
        lineColor: nextLineColor,
        textColor: nextTextColor,
        pointColor: nextPointColor,
        showBearings: nextShowBearings,
        labelMode: nextLabelMode,
        gridSnapEnabled: nextGridSnap,
        compassRuleApplied: nextCompass,
      },
      plot.name
    );

    pushSegmentsState(plot.segments, { refreshVariants: true, resetHistory: true, statedAreaOverride: plot.statedArea });
    setStatedArea(plot.statedArea);
    if (plot.startCoordinate) {
      setStartCoordinate(plot.startCoordinate);
      setLatInput(plot.startCoordinate.lat.toString());
      setLngInput(plot.startCoordinate.lng.toString());
    }
    if (plot.activeTiePointSelection !== undefined) {
      setActiveTiePointSelection(plot.activeTiePointSelection);
    }
    setExportTitle(plot.exportTitle || "");
    setExportLotNo(plot.exportLotNo || "");
    setExportOwner(plot.exportOwner || "");
    setExportArea(plot.exportArea || "");
    setExportFileName(plot.exportFileName || "");
    setExportBoundaries(plot.exportBoundaries || []);
    if (plot.lineColor) setLineColor(plot.lineColor);
    if (plot.textColor) setTextColor(plot.textColor);
    if (plot.pointColor) setPointColor(plot.pointColor);
    if (plot.showBearings !== undefined) setShowBearings(plot.showBearings);
    if (plot.labelMode !== undefined) setLabelMode(plot.labelMode);
    if (plot.gridSnapEnabled !== undefined) setGridSnapEnabled(plot.gridSnapEnabled);
    if (plot.compassRuleApplied !== undefined) setCompassRuleApplied(plot.compassRuleApplied);
    
    setSelectedSegmentId(null);
    setSelectedSegmentIds([]);
    setSelectedBoundaryId(null);
    setDoctorMode('variants');
    setAutosaveStatus('saved');
    setElderStep(2);
    if (effectiveElderMode) {
      setWorkspaceTab('canvas');
    }
    setActiveView('workspace');
    showToast(`Loaded "${plot.name}" and restored saved coordinates!`);
  };

  const [editingPlotId, setEditingPlotId] = useState<string | null>(null);
  const [editingPlotName, setEditingPlotName] = useState<string>("");

  // Move plot to 7-day Trash bin (avoids iframe-blocked window.confirm)
  const handleDeleteSavedPlot = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const deletedAt = new Date().toISOString();

    if (activePlotIdRef.current === id) {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      activePlotIdRef.current = null;
      setActivePlotId(null);
      setAutosaveStatus('idle');
    }

    setSavedPlots(prev => prev.map(p => p.id === id ? { ...p, deletedAt } : p));

    if (authUser) {
      try {
        await setDoc(doc(db, 'users', authUser.uid, 'savedPlots', id), { deletedAt }, { merge: true });
        showToast("Plot moved to Trash (auto-deletes after 7 days).");
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${authUser.uid}/savedPlots/${id}`);
      }
    } else {
      showToast("Plot moved to Trash (auto-deletes after 7 days).");
    }
  };

  // Restore plot from Trash back to Saved Plots
  const handleRestoreSavedPlot = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSavedPlots(prev => prev.map(p => {
      if (p.id !== id) return p;
      const { deletedAt: _removed, ...rest } = p;
      return rest;
    }));

    if (authUser) {
      try {
        await updateDoc(doc(db, 'users', authUser.uid, 'savedPlots', id), { deletedAt: deleteField() });
        showToast("Plot restored to Saved Plots.");
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${authUser.uid}/savedPlots/${id}`);
      }
    } else {
      showToast("Plot restored to Saved Plots.");
    }
  };

  // Permanently delete a plot from Trash
  const handlePermanentDeletePlot = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmPermanentDeleteId(null);
    if (activePlotIdRef.current === id) {
      activePlotIdRef.current = null;
      setActivePlotId(null);
      setAutosaveStatus('idle');
    }
    setSavedPlots(prev => prev.filter(p => p.id !== id));

    if (authUser) {
      try {
        await deleteDoc(doc(db, 'users', authUser.uid, 'savedPlots', id));
        showToast("Plot permanently deleted from Cloud Storage.");
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${authUser.uid}/savedPlots/${id}`);
      }
    } else {
      showToast("Plot permanently deleted.");
    }
  };

  // Empty all trashed plots permanently
  const handleEmptyTrash = async () => {
    const expiredOrTrashed = savedPlots.filter(p => Boolean(p.deletedAt));
    if (expiredOrTrashed.length === 0) {
      setConfirmEmptyTrash(false);
      return;
    }

    if (activePlotIdRef.current && expiredOrTrashed.some(p => p.id === activePlotIdRef.current)) {
      activePlotIdRef.current = null;
      setActivePlotId(null);
      setAutosaveStatus('idle');
    }

    setConfirmEmptyTrash(false);
    setConfirmPermanentDeleteId(null);
    setSavedPlots(prev => prev.filter(p => !p.deletedAt));

    if (authUser) {
      try {
        await Promise.all(
          expiredOrTrashed.map(p => deleteDoc(doc(db, 'users', authUser.uid, 'savedPlots', p.id)))
        );
        showToast("Trash emptied permanently.");
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${authUser.uid}/savedPlots`);
      }
    } else {
      showToast("Trash emptied permanently.");
    }
  };

  const handleStartRename = (id: string, currentName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingPlotId(id);
    setEditingPlotName(currentName);
  };

  const handleSaveRename = async (id: string, e?: React.FormEvent | React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (e && 'preventDefault' in e) e.preventDefault();
    const cleanName = editingPlotName.trim().slice(0, 200);
    if (cleanName) {
      const updatedAt = new Date().toISOString();
      setSavedPlots(prev => prev.map(p => p.id === id ? { ...p, name: cleanName, updatedAt } : p));
      if (activePlotIdRef.current === id) {
        activePlotNameRef.current = cleanName;
        setActivePlotName(cleanName);
        lastSavedSignatureRef.current = computeWorkspaceSignature(latestWorkspaceRef.current, cleanName);
      }
      if (authUser) {
        try {
          await setDoc(doc(db, 'users', authUser.uid, 'savedPlots', id), { name: cleanName, updatedAt }, { merge: true });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${authUser.uid}/savedPlots/${id}`);
        }
      }
    }
    setEditingPlotId(null);
  };

  const handleCancelRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingPlotId(null);
  };

  const getFormattedActiveBoundariesText = (segs: SurveySegment[]) => {
    const visible = segs.filter(s => !s.isHidden);
    const list = visible.length > 0 ? visible : segs;
    return list.map((seg) => `${seg.bearing}, ${seg.distance} ${seg.unit}`).join('\n');
  };

  const handleCopyAllBoundaries = () => {
    const text = getFormattedActiveBoundariesText(segments);
    navigator.clipboard.writeText(text);
    setBulkSuccess(true);
    setTimeout(() => setBulkSuccess(false), 2000);
  };

  const handleImportPastedBoundariesText = (overwrite: boolean) => {
    try {
      setBulkError(null);
      if (!bulkText.trim()) {
        setBulkError('Please enter or paste some text description boundaries.');
        return;
      }
      
      const defaultUnit = (segments.find(s => !s.isHidden) || segments[0])?.unit || segmentUnit || 'ft';
      const lines = bulkText.split(/\r?\n/);
      const parsed: SurveySegment[] = [];
      
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;

        // Strip leading course/line numbering so numbers like "1. " are not parsed as distance
        const cleanedLine = line.replace(/^(?:line|course|side|pt\.?|#)?\s*\d+\s*[\.\):\-]\s*/i, '');
        
        // Match directional bearing format e.g. "S. 14 deg. 32' E., 150 m"
        const bearingRegex = /(?<![A-Za-z])([NS])\.?\s*(\d.+?)\s*(?<![A-Za-z])([EW])\.?(?![A-Za-z])/i;
        const match = cleanedLine.match(bearingRegex);
        
        if (match) {
          const fullBearingMatch = match[0];
          const pre = match[1].toUpperCase();
          const mid = match[2];
          const suf = match[3].toUpperCase();
          
          // Compute clean normalized bearing preserving arcseconds
          const rawBearing = `${pre} ${mid} ${suf}`;
          const azi = parseBearingToAzimuth(rawBearing);
          const normalizedBearing = formatAzimuthToQuadrant(azi, true);
          
          const remainingText = cleanedLine.replace(fullBearingMatch, '').trim();
          const numMatch = remainingText.match(/(\d+(?:\.\d+)?)/);
          const distanceVal = numMatch ? parseFloat(numMatch[1]) : 100.0;
          
          let unit: 'ft' | 'm' = defaultUnit;
          if (/(?:^|\d|\s)(?:m|meter|meters)\b/i.test(remainingText)) {
            unit = 'm';
          } else if (/(?:^|\d|\s)(?:ft|foot|feet)\b/i.test(remainingText)) {
            unit = 'ft';
          }
          
          parsed.push({
            id: `seg-pasted-${Math.random().toString(36).substr(2, 9)}`,
            type: 'line',
            bearing: normalizedBearing,
            bearingType: 'quadrant',
            distance: distanceVal,
            unit
          });
        } else {
          // Fallback if simple numbers: angle and distance
          const parts = cleanedLine.split(/[\s,\t]+/);
          const nums = parts.map(p => parseFloat(p)).filter(v => !isNaN(v));
          if (nums.length >= 2) {
            const angle = nums[0];
            const distanceVal = nums[1];
            const closingBearing = formatAzimuthToQuadrant(angle, true);
            parsed.push({
              id: `seg-pasted-${Math.random().toString(36).substr(2, 9)}`,
              type: 'line',
              bearing: closingBearing,
              bearingType: 'quadrant',
              distance: distanceVal,
              unit: defaultUnit
            });
          }
        }
      }
      
      if (parsed.length === 0) {
        setBulkError("Could not recognize boundary patterns. Verify formatted text rows like 'N 45-30-00 W, 150 ft' or raw numbers like '185.5 125.0'.");
        return;
      }
      
      const nextSegs = overwrite ? parsed : [...segments, ...parsed];
      activeInlineEditKeyRef.current = null;
      pushSegmentsState(nextSegs, { refreshVariants: true });
      
      setBulkSuccess(true);
      setTimeout(() => setBulkSuccess(false), 2000);
      setBulkText('');
      setConfirmBulkOverwrite(false);
      setShowBulkPasteArea(false);
    } catch (err: any) {
      setBulkError(err.message || "Unknown error during copy-paste parsing.");
    }
  };

  const addIncomingFilesRef = useRef<((filesList: FileList | File[], options?: { autoStartScan?: boolean; replaceQueue?: boolean }) => Promise<void>) | null>(null);

  React.useEffect(() => {
    const handleGlobalPaste = async (e: ClipboardEvent) => {
      if (activeView !== 'workspace') return;
      if (e.clipboardData && e.clipboardData.files && e.clipboardData.files.length > 0) {
        const targetFiles = Array.from(e.clipboardData.files).filter(f => {
          const ext = f.name.split('.').pop()?.toLowerCase() || '';
          return (
            f.type === 'application/pdf' ||
            f.type.startsWith('image/') ||
            ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'avif', 'jfif'].includes(ext)
          );
        });
        if (targetFiles.length > 0) {
          e.preventDefault();
          setAiTab('upload');
          if (addIncomingFilesRef.current) {
            await addIncomingFilesRef.current(targetFiles, {
              autoStartScan: false,
              replaceQueue: hasScannedQueueRef.current
            });
          }
        }
      }
    };
    document.addEventListener('paste', handleGlobalPaste);
    return () => document.removeEventListener('paste', handleGlobalPaste);
  }, [activeView]);

  React.useEffect(() => {
    if (!selectedSegmentId) {
      activeInlineEditKeyRef.current = null;
      setEditingBoundaryDraft(null);
      return;
    }
    const target = segments.find(s => s.id === selectedSegmentId);
    if (!target) {
      activeInlineEditKeyRef.current = null;
      setEditingBoundaryDraft(null);
      return;
    }
    setEditingBoundaryDraft({
      id: target.id,
      bearing: target.bearing,
      distance: String(target.distance)
    });
  }, [selectedSegmentId]);

  React.useEffect(() => {
    if (segments.length > 0) {
      const computed = generateCorrectionVariants(segments);
      setPlotVariants(computed);
      setActiveVariantIndex(0);
    }
  }, []);

  // Hardcode current active single lot layer structure for canvas integration
  const singleLot: Lot = {
    id: 'single-lot-id',
    name: 'Active Boundary Plot',
    color: '#5A5A40',
    startPoint: { x: 0, y: 0 }, // ALWAYS point 1 / origin!
    startCoordinateDescription: activeTiePointSelection 
      ? `${activeTiePointSelection.tiePoint.name} (${activeTiePointSelection.municipality}, ${activeTiePointSelection.province})`
      : 'Point 1 (P.O.B.)',
    startCoordinate: startCoordinate,
    statedArea: statedArea,
    segments: segments
  };

  const statistics = computeLotStatistics(singleLot);

  const handleScaleToArea = (targetArea: number) => {
    if (!targetArea || targetArea <= 0) return;
    const currentArea = currentLotUnit === 'm' ? statistics.areaSqMeters : statistics.areaSqFeet;
    if (currentArea <= 0) return;
    
    // Distribute errors perfectly before scaling
    const closedLot = adjustViaCompassRule({ id: 'temp', name: 'temp', color: '', startPoint: { x: 0, y: 0 }, segments });
    const closedStats = computeLotStatistics(closedLot);
    const closedArea = currentLotUnit === 'm' ? closedStats.areaSqMeters : closedStats.areaSqFeet;
    if (closedArea <= 0) return;

    const ratio = targetArea / closedArea;
    const scale = Math.sqrt(ratio);
    
    const nextSegs = closedLot.segments.map(seg => ({
      ...seg,
      distance: seg.isHidden ? seg.distance : parseFloat((seg.distance * scale).toFixed(3))
    }));
    
    pushSegmentsState(nextSegs, { refreshVariants: true, statedAreaOverride: targetArea });
    setStatedArea(targetArea);
    setExportArea(`${targetArea.toLocaleString(undefined, {maximumFractionDigits: 3})} sq. ${currentLotUnit === 'm' ? 'Meters' : 'Feet'}`);
  };

  // Insert standard boundary course line (used by form submit and Ctrl+Enter shortcut)
  const submitBoundaryForm = () => {
    const deg = parseInt(bearDegrees) || 0;
    const min = parseInt(bearMinutes) || 0;
    const sec = parseInt(bearSeconds) || 0;
    const bearingStr = `${bearDirection1} ${deg}° ${min < 10 ? '0' + min : min}' ${sec < 10 ? '0' + sec : sec}" ${bearDirection2}`;

    const distVal = parseFloat(distance) || 0;
    if (distVal <= 0) {
      showToast("Boundary length must be greater than zero.");
      return;
    }

    const cleanedBound = boundDescription
      .trim()
      .replace(/^bounded\s+by\s*/i, '')
      .replace(/^by\s+/i, '')
      .trim();

    const newSeg: SurveySegment = {
      id: `seg-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      type: 'line',
      bearing: bearingStr,
      bearingType: 'quadrant',
      distance: distVal,
      unit: segmentUnit
    };

    const nextSegments = [...segments, newSeg];
    pushSegmentsState(nextSegments, { refreshVariants: true });

    if (cleanedBound) {
      const visibleCount = nextSegments.filter(s => !s.isHidden).length;
      const fromPt = visibleCount;
      const toPt = visibleCount + 1;
      const generated = buildCanvasBoundaryNotes(nextSegments, [
        {
          fromPoint: fromPt,
          toPoint: toPt,
          adjoiningProperty: cleanedBound
        }
      ]);
      if (generated.length > 0) {
        setExportBoundaries(prev => {
          const existing = new Set(prev.map(n => n.text.trim().toLowerCase()));
          const toAdd = generated.filter(n => !existing.has(n.text.trim().toLowerCase()));
          return toAdd.length > 0 ? [...prev, ...toAdd] : prev;
        });
      }
    }

    setCompassRuleApplied(false);
    setBoundDescription('');
    showToast(
      cleanedBound
        ? `Added boundary & note (Pt. ${nextSegments.filter(s => !s.isHidden).length}): ${bearingStr}, ${distVal} ${segmentUnit}`
        : `Added boundary: ${bearingStr}, ${distVal} ${segmentUnit}`
    );
  };

  const handleAddSegment = (e: React.FormEvent) => {
    e.preventDefault();
    submitBoundaryForm();
  };

  // Keyboard Shortcuts: Ctrl+Z (Undo), Ctrl+Y / Ctrl+Shift+Z (Redo), Ctrl+N (New Plot), Ctrl+S (Save Plot), Ctrl+Enter (Submit Boundary Entry)
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCtrlOrCmd = e.ctrlKey || e.metaKey;

      if (!isCtrlOrCmd) return;

      const key = e.key.toLowerCase();

      // 1. Undo: Ctrl+Z
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }

      // 2. Redo: Ctrl+Y or Ctrl+Shift+Z
      if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        handleRedo();
        return;
      }

      // 3. Ctrl+N: New Plot
      if (key === 'n') {
        e.preventDefault();
        requestNewBlankPlot();
      }

      // 4. Ctrl+S: Open Save Plot Modal
      if (key === 's') {
        e.preventDefault();
        openSavePlotModal();
      }

      // 5. Ctrl+Enter: Submit Boundary Entry Form
      if (e.key === 'Enter') {
        e.preventDefault();
        if (activeView === 'workspace') {
          submitBoundaryForm();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [segments, bearDegrees, bearMinutes, bearSeconds, bearDirection1, bearDirection2, distance, segmentUnit, boundDescription, activeView, exportTitle, newPlotName, historyIndex, segmentsHistory]);

  // Click on plot canvas draw callback
  const handleAddSegmentFromPoints = (dx: number, dy: number) => {
    const len = Math.sqrt(dx * dx + dy * dy);
    let azimuth = Math.atan2(dx, dy) * (180 / Math.PI);
    azimuth = (azimuth + 360) % 360;

    const bearing = formatAzimuthToQuadrant(azimuth);
    const newSeg: SurveySegment = {
      id: `seg-${Date.now()}`,
      type: 'line',
      bearing,
      bearingType: 'quadrant',
      distance: parseFloat(len.toFixed(1)),
      unit: segmentUnit
    };

    pushSegmentsState([...segments, newSeg], { refreshVariants: true });
    setCompassRuleApplied(false);
  };

  const handleDeleteSegment = (id: string) => {
    const updated = segments.filter(s => s.id !== id);
    activeInlineEditKeyRef.current = null;
    pushSegmentsState(updated, { refreshVariants: true });
    const remainingSelected = selectedSegmentIds.filter(item => item !== id);
    const nextSingle = selectedSegmentId === id ? (remainingSelected[0] ?? null) : selectedSegmentId;
    setSelectedSegmentId(nextSingle);
    setSelectedSegmentIds(remainingSelected);
    if (!nextSingle && remainingSelected.length === 0) {
      setDoctorMode('variants');
    }
    setCompassRuleApplied(false);
  };

  const handleUpdateSegment = (
    id: string,
    updatedFields: Partial<SurveySegment>,
    options: { inlineSessionKey?: string } = {}
  ) => {
    const updated = segments.map(seg => {
      if (seg.id === id) {
        return { ...seg, ...updatedFields };
      }
      return seg;
    });
    const sessionKey = options.inlineSessionKey;
    const shouldReplaceTop = Boolean(sessionKey && activeInlineEditKeyRef.current === sessionKey);
    if (sessionKey) {
      activeInlineEditKeyRef.current = sessionKey;
    } else {
      activeInlineEditKeyRef.current = null;
    }
    pushSegmentsState(updated, { refreshVariants: true, replaceTop: shouldReplaceTop });
    if (updatedFields.isHidden) {
      const remaining = selectedSegmentIds.filter(item => item !== id);
      const nextSingle = selectedSegmentId === id ? (remaining[0] ?? null) : selectedSegmentId;
      setSelectedSegmentId(nextSingle);
      setSelectedSegmentIds(remaining);
      if (!nextSingle && remaining.length === 0) {
        setDoctorMode('variants');
      }
    }
    setCompassRuleApplied(false);
  };

  const handleClearAll = () => {
    activeInlineEditKeyRef.current = null;
    pushSegmentsState([], { refreshVariants: true });
    setSelectedSegmentId(null);
    setSelectedSegmentIds([]);
    setSelectedBoundaryId(null);
    setIsMultiSelectMode(false);
    setDoctorMode('variants');
    setCompassRuleApplied(false);
    setPlotVariants([]);
    setActiveVariantIndex(-1);
    setExportBoundaries([]);
    setScanFiles([]);
    hasScannedQueueRef.current = false;
    setHasScannedQueue(false);
    setDeedDescription('');
    setRefineFocus('');
    setDeedError(null);
    setDeedSuccess(null);
    extractedOcrTextRef.current = null;
    aiScanBaselineRef.current = null;
  };

  const handleSelectBoundary = (id: string | null) => {
    setSelectedBoundaryId(id);
    if (id) {
      setSelectedSegmentId(null);
      setSelectedSegmentIds([]);
      setDoctorMode('variants');
    }
  };

  const handleToggleSegmentSelection = (
    id: string,
    additive: boolean = false,
    expandSelected: boolean = true
  ) => {
    const seg = segments.find(s => s.id === id);
    if (!seg) return;
    setSelectedBoundaryId(null);

    if (!additive) {
      const isAlreadySingleSelected =
        selectedSegmentId === id &&
        (selectedSegmentIds.length === 0 || (selectedSegmentIds.length === 1 && selectedSegmentIds[0] === id));
      if (isAlreadySingleSelected) {
        setSelectedSegmentId(null);
        setSelectedSegmentIds([]);
        setDoctorMode('variants');
        return;
      }
      setSelectedSegmentId(expandSelected ? id : null);
      if (!seg.isHidden) {
        setSelectedSegmentIds([id]);
        setDoctorMode('specific');
      }
      return;
    }

    if (seg.isHidden) {
      showToast('Hidden tie-lines cannot be selected for line correction.');
      return;
    }

    setSelectedSegmentIds(prev => {
      const base =
        prev.length === 0 &&
        selectedSegmentId &&
        selectedSegmentId !== id &&
        segments.some(s => s.id === selectedSegmentId && !s.isHidden)
          ? [selectedSegmentId]
          : prev;
      const exists = base.includes(id);
      const next = exists ? base.filter(item => item !== id) : [...base, id];
      if (next.length === 1) {
        if (expandSelected) {
          setSelectedSegmentId(next[0]);
        } else if (exists && selectedSegmentId === id) {
          setSelectedSegmentId(null);
        }
        setDoctorMode('specific');
      } else if (next.length > 1) {
        if (exists && selectedSegmentId === id) {
          setSelectedSegmentId(null);
        }
        setDoctorMode('specific');
      } else if (next.length === 0) {
        setSelectedSegmentId(null);
        setDoctorMode('variants');
      }
      return next;
    });
  };

  const handleSelectAllSegments = () => {
    const visibleIds = segments.filter(s => !s.isHidden).map(s => s.id);
    setSelectedSegmentIds(visibleIds);
    if (visibleIds.length > 0) {
      if (visibleIds.length === 1) {
        setSelectedSegmentId(visibleIds[0]);
      }
      setDoctorMode('specific');
    }
  };

  const handleClearSegmentSelection = () => {
    setSelectedSegmentIds([]);
    setSelectedSegmentId(null);
    setDoctorMode('variants');
  };

  const handleApplySpecificLineCorrection = () => {
    const visibleSegments = segments.filter(s => !s.isHidden);
    if (visibleSegments.length < 2) {
      showToast('You need at least 2 visible boundary lines to close the lot.');
      return;
    }

    const candidateIds =
      selectedSegmentIds.length > 0
        ? selectedSegmentIds
        : selectedSegmentId
          ? [selectedSegmentId]
          : [];
    const targetIds = candidateIds.filter(id => visibleSegments.some(s => s.id === id));

    if (targetIds.length === 0) {
      showToast('Select at least one boundary line first to correct.');
      return;
    }

    const result = adjustSpecificSegmentsToClose(singleLot, targetIds);
    if (result.beforeClosure < 0.0001) {
      showToast('Lot already closes cleanly — no correction needed.');
      return;
    }

    pushSegmentsState(result.lot.segments);
    setCompassRuleApplied(result.adjustedIds.length === visibleSegments.length);

    if (result.adjustedIds.length === 1) {
      const idx = visibleSegments.findIndex(s => s.id === result.adjustedIds[0]);
      showToast(
        `Corrected Course #${idx + 1} only — closure gap went from ${result.beforeClosure.toFixed(2)} to ${result.afterClosure.toFixed(2)} ${currentLotUnit}.`
      );
    } else {
      showToast(
        `Corrected ${result.adjustedIds.length} selected lines only — closure gap went from ${result.beforeClosure.toFixed(2)} to ${result.afterClosure.toFixed(2)} ${currentLotUnit}.`
      );
    }
  };

  const getActiveSpecificTargetIds = (): string[] => {
    const visibleSegments = segments.filter(s => !s.isHidden);
    const candidateIds =
      selectedSegmentIds.length > 0
        ? selectedSegmentIds
        : selectedSegmentId
          ? [selectedSegmentId]
          : [];
    return candidateIds.filter(id => visibleSegments.some(s => s.id === id));
  };

  const formatTargetCourseLabel = (targetIds: string[]): string => {
    if (targetIds.length === 1) {
      const visibleSegments = segments.filter(s => !s.isHidden);
      const idx = visibleSegments.findIndex(s => s.id === targetIds[0]);
      return idx >= 0 ? `Course #${idx + 1}` : 'selected line';
    }
    return `${targetIds.length} selected lines`;
  };

  const handleFlipSelectedDirection = (mode: DirectionFlipMode) => {
    const targetIds = getActiveSpecificTargetIds();
    if (targetIds.length === 0) {
      showToast('Select at least one boundary line first.');
      return;
    }
    const nextLot = flipSpecificSegmentsDirection(singleLot, targetIds, mode);
    pushSegmentsState(nextLot.segments);
    setCompassRuleApplied(false);
    const modeLabel = mode === 'ns' ? 'N ↔ S' : mode === 'ew' ? 'E ↔ W' : '180° Reverse';
    showToast(`Flipped ${modeLabel} direction on ${formatTargetCourseLabel(targetIds)} only.`);
  };

  const handleRotateSelectedDegrees = (deltaDeg: number) => {
    const targetIds = getActiveSpecificTargetIds();
    if (targetIds.length === 0) {
      showToast('Select at least one boundary line first.');
      return;
    }
    if (!Number.isFinite(deltaDeg) || Math.abs(deltaDeg) < 1e-6) {
      showToast('Enter a non-zero degree value.');
      return;
    }
    const nextLot = rotateSpecificSegmentsDegrees(singleLot, targetIds, deltaDeg);
    pushSegmentsState(nextLot.segments);
    setCompassRuleApplied(false);
    showToast(
      `Adjusted bearing degrees by ${deltaDeg >= 0 ? '+' : ''}${deltaDeg}° on ${formatTargetCourseLabel(targetIds)} only.`
    );
  };

  const handleComplementSelectedAngle = () => {
    const targetIds = getActiveSpecificTargetIds();
    if (targetIds.length === 0) {
      showToast('Select at least one boundary line first.');
      return;
    }
    const nextLot = complementSpecificSegmentsAngle(singleLot, targetIds);
    pushSegmentsState(nextLot.segments);
    setCompassRuleApplied(false);
    showToast(`Applied 90°−θ angle complement on ${formatTargetCourseLabel(targetIds)} only.`);
  };

  const handleAdjustSelectedMeasurement = (opts: SpecificMeasurementOptions, label: string) => {
    const targetIds = getActiveSpecificTargetIds();
    if (targetIds.length === 0) {
      showToast('Select at least one boundary line first.');
      return;
    }
    const nextLot = adjustSpecificSegmentsMeasurement(singleLot, targetIds, opts);
    pushSegmentsState(nextLot.segments);
    setCompassRuleApplied(false);
    showToast(`${label} on ${formatTargetCourseLabel(targetIds)} only.`);
  };

  const recordAutoLearnedPatterns = async (options?: {
    selectedVariantId?: string;
    appliedSpecificSuggestionId?: string;
    segmentsOverride?: SurveySegment[];
    deedTextOverride?: string;
    silent?: boolean;
  }) => {
    if (!aiScanBaselineRef.current) return;
    const baseline = aiScanBaselineRef.current;
    const drafts = extractLearningPatternsFromDiff({
      baseline,
      currentSegments: options?.segmentsOverride || segments,
      currentDeedText: options?.deedTextOverride ?? deedDescription,
      selectedVariantId: options?.selectedVariantId,
      appliedSpecificSuggestionId: options?.appliedSpecificSuggestionId
    });
    if (drafts.length === 0) return;

    baseline.committedPatternKeys.push(...drafts.map((d) => d.patternKey));

    if (authUser) {
      try {
        await upsertUserLearningPatterns(authUser.uid, drafts, personalPatternsRef.current);
      } catch (err) {
        console.warn('Adaptive pattern sync skipped:', err);
      }
    } else {
      const nowIso = new Date().toISOString();
      const next = [...personalPatternsRef.current];
      for (const draft of drafts) {
        const idx = next.findIndex((p) => p.patternKey === draft.patternKey);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            incorrectPattern: draft.incorrectPattern,
            correctedPattern: draft.correctedPattern,
            confidenceCount: (next[idx].confidenceCount || 1) + 1,
            updatedAt: nowIso
          };
        } else {
          next.unshift({
            id: `guest_${makePatternKey([draft.patternKey])}`,
            userId: 'guest',
            category: draft.category,
            patternKey: draft.patternKey,
            title: draft.title,
            description: draft.description,
            incorrectPattern: draft.incorrectPattern,
            correctedPattern: draft.correctedPattern,
            preferredVariantId: draft.preferredVariantId,
            triggerContext: draft.triggerContext,
            confidenceCount: 1,
            active: true,
            createdAt: nowIso,
            updatedAt: nowIso
          });
        }
      }
      setPersonalPatterns(next);
      saveGuestLearningPatterns(next);
    }
  };

  // Silent debounced post-scan background capture when manual segment edits stabilize
  useEffect(() => {
    if (!aiScanBaselineRef.current || segments.length === 0) return;
    if (learningDebounceRef.current) {
      clearTimeout(learningDebounceRef.current);
    }
    learningDebounceRef.current = setTimeout(() => {
      learningDebounceRef.current = null;
      void recordAutoLearnedPatterns({ segmentsOverride: segments, silent: true });
    }, 6500);
    return () => {
      if (learningDebounceRef.current) {
        clearTimeout(learningDebounceRef.current);
      }
    };
  }, [segments]);

  const handleApplySpecificLotResult = (nextLot: Lot, message: string, suggestionId?: string) => {
    pushSegmentsState(nextLot.segments);
    setCompassRuleApplied(false);
    void recordAutoLearnedPatterns({
      appliedSpecificSuggestionId: suggestionId,
      segmentsOverride: nextLot.segments,
      silent: true
    });
    showToast(message);
  };

  const handleSelectVariant = (index: number) => {
    if (index >= 0 && index < plotVariants.length) {
      const chosen = plotVariants[index];
      setActiveVariantIndex(index);
      pushSegmentsState(chosen.segments);
      setCompassRuleApplied(chosen.id === 'var-compass');
      void recordAutoLearnedPatterns({
        selectedVariantId: chosen.id,
        segmentsOverride: chosen.segments,
        silent: true
      });
    }
  };

  const handleGenerateVariantsForCurrent = () => {
    if (segments.length === 0) return;
    const computed = generateCorrectionVariants(segments, statedArea);
    setPlotVariants(computed);
    setActiveVariantIndex(0);
  };

  const handleApplyCompassAdjustment = () => {
    if (segments.length < 3) {
      showToast('You need at least 3 boundary course segments to auto-close the lot.');
      return;
    }
    const adjustedLot = adjustViaCompassRule(singleLot);
    pushSegmentsState(adjustedLot.segments);
    setCompassRuleApplied(true);
    void recordAutoLearnedPatterns({
      selectedVariantId: 'var-compass',
      segmentsOverride: adjustedLot.segments,
      silent: true
    });
    showToast('Lot lines adjusted and closed neatly!');
  };

  const handleCopyReport = () => {
    let report = `LOT PLOT SYSTEM REPORT\n`;
    report += `=========================\n`;
    report += `P.O.B (Point 1): Origin (0.00, 0.00)\n\n`;
    report += `COURSE BOUNDARY LIST:\n`;
    let activeCourseNum = 0;
    segments.forEach((seg) => {
      if (seg.isHidden) {
        report += `  Tie-Line (Hidden): Bearing: ${seg.bearing}, Distance: ${seg.distance} ${seg.unit}\n`;
      } else {
        activeCourseNum += 1;
        report += `  Course ${activeCourseNum}: Bearing: ${seg.bearing}, Distance: ${seg.distance} ${seg.unit}\n`;
      }
    });
    report += `\nGEO ANALYTICS:\n`;
    report += `  Perimeter Distance: ${statistics.perimeter.toFixed(1)} ${segmentUnit}\n`;
    report += `  Area: ${statistics.area.toLocaleString(undefined, {maximumFractionDigits:1})} sq ${segmentUnit}\n`;
    report += `  Acres equivalent: ${statistics.areaAcres.toFixed(3)} acres\n`;
    report += `  Closure Error separation: ${statistics.closureDistance.toFixed(3)} ${segmentUnit}\n`;
    
    navigator.clipboard.writeText(report);
    showToast('Boundary plot report copied to clipboard!');
  };

  const handleDownloadCSV = () => {
    const headers = ['NS', 'Deg', 'Min', 'EW', 'Distance'];
    const visibleSegs = singleLot.segments.filter(s => !s.isHidden);
    const targetSegs = visibleSegs.length > 0 ? visibleSegs : singleLot.segments;
    
    const rows = targetSegs.map((seg) => {
      let ns = '';
      let deg = '';
      let min = '';
      let ew = '';
      
      const match = seg.bearing.match(/([NSns])\s*(\d+)[^\da-zA-Z]*(\d+)[^\da-zA-Z]*(?:\d+[^\da-zA-Z]*)?([EWew])/);
      if (match) {
        ns = match[1].toUpperCase();
        deg = match[2];
        min = match[3];
        ew = match[4].toUpperCase();
      } else {
        const simpleMatch = seg.bearing.match(/([NSns])\s*(\d+)\s*([EWew])/);
        if (simpleMatch) {
          ns = simpleMatch[1].toUpperCase();
          deg = simpleMatch[2];
          ew = simpleMatch[3].toUpperCase();
        } else {
          deg = seg.bearing;
        }
      }

      return [
        ns,
        deg,
        min,
        ew,
        seg.distance
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = exportFileName ? `${exportFileName.endsWith('.csv') ? exportFileName : exportFileName + '.csv'}` : (exportLotNo ? `Lot_${exportLotNo}_Boundaries.csv` : "lot-boundaries.csv");
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadMAP = () => {
    let isMetrics = 1;

    const visibleSegs = singleLot.segments.filter(s => !s.isHidden);
    const targetSegs = visibleSegs.length > 0 ? visibleSegs : singleLot.segments;
    const mapLines = targetSegs.map((seg) => {
      let ns = '';
      let deg = '';
      let min = '';
      let sec = '';
      let ew = '';
      
      const match = seg.bearing.match(/([NSns])\s*(\d+)[^\da-zA-Z]*(\d+)[^\da-zA-Z]*(?:(\d+)[^\da-zA-Z]*)?([EWew])/);
      if (match) {
        ns = match[1].toUpperCase();
        deg = match[2];
        min = match[3];
        sec = match[4] || '';
        ew = match[5].toUpperCase();
      } else {
        const simpleMatch = seg.bearing.match(/([NSns])\s*(\d+)\s*([EWew])/);
        if (simpleMatch) {
          ns = simpleMatch[1].toUpperCase();
          deg = simpleMatch[2];
          ew = simpleMatch[3].toUpperCase();
        } else {
          deg = seg.bearing;
        }
      }
      
      if (!min) min = '00';
      if (!sec) sec = '';
      if (!ns) ns = 'N'; 
      if (!ew) ew = 'E';

      if (seg.unit === 'ft' || (seg.unit as string) === 'feet') {
         isMetrics = 0;
      }
      
      let line = `${ns}\t${deg}\t${min}\t${sec}\t${ew}\t${seg.distance}`;
      
      if (seg.type === 'curve') {
          // Add curve data: chord, radius, L/R
          const chord = seg.chordDistance || seg.distance;
          const radius = seg.radius || '';
          const lr = (seg.curveDirection === 'counterclockwise' || (seg.curveDirection as string) === 'left' || (seg.curveDirection as string) === 'Left') ? 'L' : ((seg.curveDirection === 'clockwise' || (seg.curveDirection as string) === 'right' || (seg.curveDirection as string) === 'Right') ? 'R' : '');
          line += `\t${chord}\t${radius}\t${lr}`;
      }
      
      return line;
    });

    mapLines.push('Azi:0');
    mapLines.push(`Metrics:${isMetrics}`);
    mapLines.push('Tilt:0');

    const mapContent = mapLines.join('\n');
    const blob = new Blob([mapContent], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    
    a.download = exportFileName ? `${exportFileName.endsWith('.map') ? exportFileName : exportFileName + '.map'}` : (exportLotNo ? `LotPlot - ${exportLotNo}.map` : "LotPlot.map");
    
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadKML = () => {
    const activeSegs = singleLot.segments.filter((s) => !s.isHidden);
    if (activeSegs.length === 0) {
      showToast('Add at least one visible boundary line before saving a KML file.');
      return;
    }

    const kmlContent = buildLotKml({
      lot: singleLot,
      startCoordinate,
      statistics,
      title: exportTitle || activePlotName || singleLot.name,
      lotNo: exportLotNo,
      owner: exportOwner,
      statedAreaText: exportArea || (statedArea ? `${statedArea} sq.${currentLotUnit}` : undefined),
      strokeHex: mapSettings.strokeColor || lineColor || '#EF4444',
      fillHex: mapSettings.fillColor || mapSettings.strokeColor || '#EF4444',
      fillOpacity: mapSettings.fillOpacity,
      tiePointSelection: activeTiePointSelection
    });

    const fileName = sanitizeKmlFileName(
      exportFileName,
      exportLotNo,
      activePlotName,
      exportTitle
    );

    const blob = new Blob([kmlContent], {
      type: 'application/vnd.google-earth.kml+xml;charset=utf-8;'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast(
      `Saved ${fileName} (P.O.B. ${startCoordinate.lat.toFixed(5)}, ${startCoordinate.lng.toFixed(5)})`
    );
  };

  const computeActiveExportMetrics = (
    forceAutoScale: boolean = false,
    overrideInchUnit?: UnitType
  ) => {
    const singleLotObj: Lot = {
      id: 'export-lot',
      name: exportTitle || 'Lot Plot',
      color: '#000',
      startPoint: { x: 0, y: 0 },
      segments: segments,
      statedArea: exportArea ? parseFloat(exportArea) : statedArea
    };
    const verts = calculateVertices(singleLotObj);
    const segUnit: UnitType = (segments.find(s => !s.isHidden) || segments[0])?.unit || segmentUnit || 'ft';
    const DPI = 300;
    const MM_TO_PX = DPI / 25.4;
    const safeMarginMm = 5;
    const marginPx = Math.round(safeMarginMm * MM_TO_PX);
    const headerStartPx = Math.max(marginPx, 50);

    let headerLines = 2;
    if (exportArea) headerLines += 1;
    if (exportTitle) headerLines += 1;
    if (exportLotNo) headerLines += 1;
    const ownerLines = exportOwner ? exportOwner.split('\n').length : 0;
    headerLines += ownerLines;

    const headerTextBottomPx =
      headerStartPx + 10 + headerLines * 50 + (exportTitle || exportLotNo || exportOwner ? 20 : 0);
    const compassBottomPx = headerStartPx + 205;
    const headerBottomPx = Math.max(headerTextBottomPx, compassBottomPx) + 25;
    const headerReserveMm = headerBottomPx / MM_TO_PX;

    const visibleCount = segments.filter(s => !s.isHidden).length;
    const perColumn = Math.ceil(visibleCount / 3);
    const tableHeightPx = perColumn > 0 ? perColumn * 45 + 30 : 0;
    const footerBottomPx = Math.max(marginPx, 50);
    const footerReserveMm = (tableHeightPx + footerBottomPx + 50) / MM_TO_PX;

    return computePaperScaleMetrics({
      vertices: verts,
      notes: exportBoundaries,
      lotUnit: segUnit,
      paperSize: exportPaperSize,
      orientation: exportPaperOrientation,
      marginMm: safeMarginMm,
      headerReserveMm,
      footerReserveMm,
      scaleMode: exportAutoFit ? 'auto' : 'inch',
      inchValue: exportInchValue,
      inchUnit: overrideInchUnit || exportInchUnit,
      offsetXIn: exportAutoFit ? 0 : exportOffsetXIn,
      offsetYIn: exportAutoFit ? 0 : exportOffsetYIn,
      forceAutoScale
    });
  };

  const openExportModal = () => {
    void flushPendingAutosave();
    const lotUnitForScale: UnitType = (segments.find(s => !s.isHidden) || segments[0])?.unit || segmentUnit || 'm';
    setExportInchUnit(lotUnitForScale);
    const m = computeActiveExportMetrics(false, lotUnitForScale);
    setExportInchValue(m.minScalePromptValue);
    setExportAutoFit(true);
    setExportOffsetXIn(0);
    setExportOffsetYIn(0);
    setShowExportModal(true);
  };

  const handleToggleAutoFitExport = (checked: boolean) => {
    setExportAutoFit(checked);
    if (checked) {
      setExportOffsetXIn(0);
      setExportOffsetYIn(0);
    } else {
      const m = computeActiveExportMetrics(false);
      setExportInchValue(m.minScalePromptValue);
    }
  };

  const handleChangeInchUnitExport = (nextUnit: UnitType) => {
    setExportInchUnit(nextUnit);
    const m = computeActiveExportMetrics(false, nextUnit);
    setExportInchValue(m.minScalePromptValue);
  };

  const handleFitAndCenterExport = () => {
    const m = computeActiveExportMetrics(false);
    setExportInchValue(m.minScalePromptValue);
    setExportOffsetXIn(0);
    setExportOffsetYIn(0);
  };

  const generateExportDataURL = (forceAutoScale: boolean = false): Promise<string> => {
    return new Promise((resolve, reject) => {
      const singleLotObj: Lot = {
        id: 'export-lot',
        name: exportTitle || 'Lot Plot',
        color: '#000',
        startPoint: { x: 0, y: 0 },
        segments: segments,
        statedArea: exportArea ? parseFloat(exportArea) : statedArea
      };

      const verts = calculateVertices(singleLotObj);
      const statistics = computeLotStatistics(singleLotObj);
      const metrics = computeActiveExportMetrics(forceAutoScale);

      const DPI = 300;
      const MM_TO_PX = DPI / 25.4;
      const canvasWidth = Math.round(metrics.paperWidthMm * MM_TO_PX);
      const canvasHeight = Math.round(metrics.paperHeightMm * MM_TO_PX);
      const marginPx = Math.round(metrics.marginMm * MM_TO_PX);

      const segUnit: UnitType = (segments.find(s => !s.isHidden) || segments[0])?.unit || segmentUnit || 'ft';
      const scale = metrics.activePixelsPerGroundUnit;

      // Resolve active notes with deterministic fallback coordinates matching metrics bounds
      let lotMinX = Infinity, lotMaxX = -Infinity, lotMinY = Infinity, lotMaxY = -Infinity;
      if (verts.length === 0) {
        lotMinX = 0; lotMaxX = 10; lotMinY = 0; lotMaxY = 10;
      } else {
        verts.forEach(v => {
          if (v.x < lotMinX) lotMinX = v.x;
          if (v.x > lotMaxX) lotMaxX = v.x;
          if (v.y < lotMinY) lotMinY = v.y;
          if (v.y > lotMaxY) lotMaxY = v.y;
        });
      }
      const lotGroundW = Math.max(0.1, lotMaxX - lotMinX);
      const lotGroundH = Math.max(0.1, lotMaxY - lotMinY);
      const activeNotes = exportBoundaries.filter(b => b.text && b.text.trim().length > 0);
      const resolvedNotes = activeNotes.map((bound, index) => {
        const hasSavedPos = bound.x !== undefined && bound.y !== undefined && Number.isFinite(bound.x) && Number.isFinite(bound.y);
        return {
          ...bound,
          hasSavedPos,
          resolvedX: hasSavedPos ? (bound.x as number) : lotMinX - Math.min(20, Math.max(lotGroundW * 0.14, 3)),
          resolvedY: hasSavedPos
            ? (bound.y as number)
            : lotMaxY + Math.min(10, Math.max(lotGroundH * 0.1, 2.5)) - index * Math.min(12, Math.max(lotGroundH * 0.08, 3))
        };
      });

      const svgViewX = metrics.viewMinX;
      const svgViewY = -metrics.viewMaxY;
      const svgViewWidth = metrics.viewWidthGround;
      const svgViewHeight = metrics.viewHeightGround;
      const targetSvgWidth = metrics.targetSvgWidthPx;
      const targetSvgHeight = metrics.targetSvgHeightPx;

      const escapeXml = (str: string) =>
        str
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&apos;');

      // Build SVG directly in ground units scaled to 300 DPI pixels
      let svgContent = '';
      const strokeW = (3.2 / scale).toFixed(4);
      const fontSizePx = (24 / scale).toFixed(4);
      const dotRadiusSmall = (6.5 / scale).toFixed(4);
      const dotRadiusStart = (9.5 / scale).toFixed(4);

      const visibleSegments = singleLotObj.segments.filter(seg => !seg.isHidden);

      visibleSegments.forEach((seg, visibleIdx) => {
        const v1 = verts[visibleIdx];
        const v2 = verts[visibleIdx + 1] || verts[0];
        if (!v1 || !v2) return;

        const x1 = v1.x;
        const y1 = -v1.y;
        const x2 = v2.x;
        const y2 = -v2.y;
        const exportLineStroke = escapeXml(seg.color || '#000000');
        const exportTextFill = escapeXml(seg.textColor || '#000000');

        svgContent += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${exportLineStroke}" stroke-width="${strokeW}" />`;

        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = dy / len;
        const ny = -dx / len;

        const textX = midX + nx * (16 / scale);
        const textY = midY + ny * (16 / scale);

        const angleRad = Math.atan2(dy, dx);
        let angleDeg = angleRad * (180 / Math.PI);
        if (angleDeg > 90 || angleDeg < -90) angleDeg += 180;

        const courseNum = visibleIdx + 1;
        svgContent += `<g transform="translate(${textX}, ${textY}) rotate(${angleDeg})">
          <text x="0" y="0" font-size="${fontSizePx}" font-family="'Times New Roman', serif" fill="${exportTextFill}" text-anchor="middle" dominant-baseline="middle">${courseNum}</text>
        </g>`;
      });

      verts.forEach((v, i) => {
        if (i > 0 && i === verts.length - 1) return;
        const vx = v.x;
        const vy = -v.y;
        const r = i === 0 ? dotRadiusStart : dotRadiusSmall;
        svgContent += `<circle cx="${vx}" cy="${vy}" r="${r}" fill="#000000" stroke="#000000" stroke-width="${strokeW}" />`;
      });

      const fullSvgString = `<svg xmlns="http://www.w3.org/2000/svg" width="${targetSvgWidth}" height="${targetSvgHeight}" viewBox="${svgViewX} ${svgViewY} ${svgViewWidth} ${svgViewHeight}">${svgContent}</svg>`;

      const canvas = document.createElement("canvas");
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("No canvas ctx"));

      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const img = new Image();
      const encodedData = window.btoa(unescape(encodeURIComponent(fullSvgString)));
      img.src = "data:image/svg+xml;base64," + encodedData;

      img.onload = () => {
        // Printable sheet border inside margin
        const printTopPx = Math.round(metrics.printableTopMm * MM_TO_PX);
        const printW = Math.round(metrics.printableWidthMm * MM_TO_PX);
        const printH = Math.round(metrics.printableHeightMm * MM_TO_PX);

        // Clip and draw lot plot + notes as additional features strictly within the printable plot region
        ctx.save();
        ctx.beginPath();
        ctx.rect(marginPx, printTopPx, printW, printH);
        ctx.clip();
        ctx.drawImage(img, metrics.finalLeftPx, metrics.finalTopPx, targetSvgWidth, targetSvgHeight);

        // Draw Notes separately with the same font as the title block so they never shift lot centering
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.font = "38px 'Times New Roman', serif";
        resolvedNotes.forEach((note, idx) => {
          const rawCanvasX = metrics.finalLeftPx + (note.resolvedX - metrics.viewMinX) * scale;
          const rawCanvasY = metrics.finalTopPx + (metrics.viewMaxY - note.resolvedY) * scale;
          const canvasX = note.hasSavedPos
            ? rawCanvasX
            : Math.max(marginPx + 16, Math.min(marginPx + printW - 220, rawCanvasX));
          const canvasY = note.hasSavedPos
            ? rawCanvasY
            : Math.max(printTopPx + 12 + idx * 48, Math.min(printTopPx + printH - 50, rawCanvasY));

          ctx.save();
          ctx.translate(canvasX, canvasY);
          if (note.rotation) {
            ctx.rotate((note.rotation * Math.PI) / 180);
          }
          ctx.fillStyle = note.color || textColor || '#2C2C24';
          note.text.split('\n').forEach((line, lineIdx) => {
            ctx.fillText(line || ' ', 0, lineIdx * 48);
          });
          ctx.restore();
        });
        ctx.restore();

        // Draw crisp North Compass inside top-left margin
        const headerStartPx = Math.max(marginPx, 50);
        const compassCenterX = marginPx + 85;
        const compassCenterY = headerStartPx + 118;
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(compassCenterX, compassCenterY, 55, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(compassCenterX, compassCenterY - 75);
        ctx.lineTo(compassCenterX, compassCenterY + 75);
        ctx.moveTo(compassCenterX - 75, compassCenterY);
        ctx.lineTo(compassCenterX + 75, compassCenterY);
        ctx.stroke();
        ctx.fillStyle = "#000";
        ctx.beginPath();
        ctx.moveTo(compassCenterX, compassCenterY - 75);
        ctx.lineTo(compassCenterX - 10, compassCenterY - 30);
        ctx.lineTo(compassCenterX + 10, compassCenterY - 30);
        ctx.fill();
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.font = "bold 40px sans-serif";
        ctx.fillText("N", compassCenterX, compassCenterY - 78);

        // Header text block
        ctx.fillStyle = "#000";
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.font = "38px 'Times New Roman', serif";
        let cursorY = headerStartPx + 10;
        const cursorX = marginPx + 210;

        const scaleUnitName = exportInchUnit === 'ft' ? 'feet' : 'meters';
        const scaleLabel = `Map Scale: 1 inch = ${metrics.activeUnitsPerInch.toLocaleString(undefined, { maximumFractionDigits: 1 })} ${scaleUnitName}`;
        const calculatedAreaStr = `${statistics.areaSqMeters.toLocaleString(undefined, { maximumFractionDigits: 3 })} square meters`;

        ctx.fillText(scaleLabel, cursorX, cursorY); cursorY += 50;
        ctx.fillText(`Calculated Area: ${calculatedAreaStr}`, cursorX, cursorY); cursorY += 50;
        if (exportArea) {
          ctx.fillText(`Override Area: ${exportArea}`, cursorX, cursorY); cursorY += 50;
        }
        if (exportTitle || exportLotNo || exportOwner) {
          cursorY += 20;
        }
        if (exportTitle) { ctx.fillText(`Title: ${exportTitle}`, cursorX, cursorY); cursorY += 50; }
        if (exportLotNo) { ctx.fillText(`Lot No.: ${exportLotNo}`, cursorX, cursorY); cursorY += 50; }
        if (exportOwner) {
          exportOwner.split('\n').forEach((ownerLine, idx) => {
            ctx.fillText(idx === 0 ? `Owner: ${ownerLine}` : `            ${ownerLine}`, cursorX, cursorY);
            cursorY += 50;
          });
        }

        // Course Table at bottom
        const footerBottomPx = Math.max(marginPx, 50);
        const perColumn = Math.ceil(visibleSegments.length / 3);
        const tableStartY = canvasHeight - footerBottomPx - perColumn * 45;
        if (visibleSegments.length > 0) {
          ctx.textAlign = "left";
          ctx.textBaseline = "top";
          ctx.font = "30px 'Times New Roman', serif";
          const columns = 3;
          const startX = marginPx;
          const columnSpacing = Math.round((canvasWidth - marginPx * 2) / columns);

          visibleSegments.forEach((seg, i) => {
            const col = Math.floor(i / perColumn);
            const row = i % perColumn;
            const x = startX + col * columnSpacing;
            const y = tableStartY + row * 45;
            const label = `${i + 1}. ${seg.bearing}  ${seg.distance} ${seg.unit || segUnit}`;
            ctx.fillText(label, x, y);
          });
        }

        resolve(canvas.toDataURL("image/png"));
      };
      img.onerror = () => reject(new Error("Failed to load SVG"));
    });
  };

  const handleDownloadPDF = async (forceAutoScale: boolean = false) => {
    try {
      const dataUrl = await generateExportDataURL(forceAutoScale);
      const { widthMm: pW, heightMm: pH } = getPaperDimensionsMm(exportPaperSize, exportPaperOrientation);

      const pdf = new jsPDF({
        orientation: exportPaperOrientation,
        unit: "mm",
        format: exportPaperSize.toLowerCase() as any
      });
      pdf.addImage(dataUrl, 'PNG', 0, 0, pW, pH);
      const fileName = exportFileName ? `${exportFileName.replace('.png', '')}.pdf` : (exportLotNo ? `Lot_${exportLotNo}.pdf` : `lot-plot-${exportPaperSize}.pdf`);
      pdf.save(fileName);
      setShowExportModal(false);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDownloadPNG = async (forceAutoScale: boolean = false) => {
    try {
      const dataUrl = await generateExportDataURL(forceAutoScale);
      const a = document.createElement("a");
      a.download = exportFileName ? `${exportFileName.endsWith('.png') ? exportFileName : exportFileName + '.png'}` : (exportLotNo ? `Lot_${exportLotNo}.png` : `lot-plot-${exportPaperSize}.png`);
      a.href = dataUrl;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setShowExportModal(false);
    } catch (err) {
      console.error(err);
    }
  };
  
  // UseEffect for live export sheet preview
  useEffect(() => {
    if (showExportModal) {
      const timer = setTimeout(() => {
        generateExportDataURL(false).then(setExportPreviewUrl).catch(console.error);
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [
    showExportModal,
    segments,
    exportTitle,
    exportLotNo,
    exportOwner,
    exportArea,
    exportPaperSize,
    exportPaperOrientation,
    exportAutoFit,
    exportInchValue,
    exportInchUnit,
    exportOffsetXIn,
    exportOffsetYIn,
    lineColor,
    textColor,
    pointColor,
    exportBoundaries
  ]);

  const handleAIRunDeedParser = async () => {
    if (!deedDescription.trim()) {
      setDeedError('Please paste some text describing boundary metes first.');
      return;
    }

    setIsParsingDeed(true);
    setDeedError(null);
    setDeedSuccess(null);

    try {
      const scanSourceKind: 'ocr_text' | 'deed_text' = extractedOcrTextRef.current ? 'ocr_text' : 'deed_text';
      const learningHints = selectPromptHintsForScan({
        personalPatterns: [],
        globalRules: globalRulesRef.current,
        sourceKind: scanSourceKind,
        refineFocus
      });

      const resp = await fetch('/api/parse-deed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          textDescription: deedDescription,
          refineFocus: refineFocus,
          learningContext: learningHints.length > 0 ? { hints: learningHints } : undefined
        })
      });

      const respText = await resp.text();
      let resJson;
      try { resJson = JSON.parse(respText); } catch { throw new Error(`Server returned HTML/Invalid. Likely file too large or request timeout. Preview: ${respText.substring(0, 100)}`); }
      if (!resp.ok || !resJson.success) {
        throw new Error(resJson.error || 'Failed parsing descriptive text deed. Verify configuration settings.');
      }

      const info = resJson.data;
      if (!info || !info.segments || info.segments.length === 0) {
        throw new Error('No valid segments could be recognized in the text provided.');
      }

      const validRawSegments = info.segments.filter((seg: any) => {
        if (!seg) return false;
        const dist = parseFloat(seg.distance);
        if (!Number.isFinite(dist) || dist <= 0) return false;
        if (seg.type !== 'curve' && (!seg.bearing || typeof seg.bearing !== 'string' || !seg.bearing.trim())) {
          return false;
        }
        return true;
      });
      if (validRawSegments.length === 0) {
        throw new Error('No valid bearing and distance courses were recognized in the text provided.');
      }

      const rawClientSegs: SurveySegment[] = validRawSegments.map((seg: any, idx: number) => ({
        id: `ai-${idx}-${Date.now()}`,
        type: seg.type || 'line',
        bearing: String(seg.bearing || '').trim(),
        bearingType: 'quadrant',
        distance: parseFloat(seg.distance),
        unit: seg.unit === 'm' ? 'm' : 'ft',
        isHidden: !!seg.isHidden,
        boundDescription: seg.boundDescription,
        curveDirection: seg.curveDirection,
        radius: seg.radius ? parseFloat(seg.radius) : undefined,
        arcLength: seg.arcLength ? parseFloat(seg.arcLength) : undefined,
        chordBearing: seg.chordBearing,
        chordDistance: seg.chordDistance ? parseFloat(seg.chordDistance) : undefined
      }));
      const clientSegs = enforceMonumentTieLineHidden(
        rawClientSegs,
        validRawSegments.map((s: any) => ({
          fromCorner: s?.fromCorner,
          toCorner: s?.toCorner,
          boundDescription: s?.boundDescription
        })),
        deedDescription
      );

      const extractedNotes = buildCanvasBoundaryNotes(
        clientSegs,
        Array.isArray(info.boundaryNotes) ? info.boundaryNotes : []
      );
      const cleanClientSegs = clientSegs.map(seg => ({ ...seg, boundDescription: undefined }));

      const extractedArea = info.statedArea ? (parseFloat(info.statedArea) || undefined) : undefined;
      const computed = generateCorrectionVariants(cleanClientSegs, extractedArea);

      const initialClosure = computeLotStatistics({
        id: 'baseline',
        name: 'baseline',
        color: '#5A5A40',
        startPoint: { x: 0, y: 0 },
        segments: cleanClientSegs
      }).closureDistance;

      const prevRawOcr = extractedOcrTextRef.current;
      aiScanBaselineRef.current = {
        scanId: `scan_${Date.now()}`,
        sourceKind: scanSourceKind,
        refineFocus: refineFocus || undefined,
        rawSegments: cleanClientSegs,
        extractedRawText: prevRawOcr || undefined,
        statedArea: extractedArea,
        initialClosureError: initialClosure,
        capturedAt: Date.now(),
        committedPatternKeys: []
      };
      extractedOcrTextRef.current = null;

      setSelectedSegmentId(null);
      setSelectedSegmentIds([]);
      setSelectedBoundaryId(null);
      setDoctorMode('variants');
      setPlotVariants(computed);
      setActiveVariantIndex(0);
      pushSegmentsState(cleanClientSegs);
      setExportBoundaries(extractedNotes);

      if (info.statedArea) {
        setStatedArea(parseFloat(info.statedArea) || undefined);
      } else {
        setStatedArea(undefined);
      }

      if (prevRawOcr && prevRawOcr.trim() !== deedDescription.trim()) {
        void recordAutoLearnedPatterns({
          segmentsOverride: cleanClientSegs,
          deedTextOverride: deedDescription,
          silent: true
        });
      }
      
      const clientStats = computeLotStatistics({
        id: 'verified-text',
        name: 'verified-text',
        color: '#5A5A40',
        startPoint: { x: 0, y: 0 },
        segments: cleanClientSegs
      });
      const activeCount = cleanClientSegs.filter(s => !s.isHidden).length;
      const hiddenCount = cleanClientSegs.length - activeCount;
      const lotUnit = (cleanClientSegs.find(s => !s.isHidden) || cleanClientSegs[0])?.unit || 'm';
      const closureSummary =
        clientStats.closureDistance <= Math.max(1.25, clientStats.perimeter * 0.008)
          ? `Closure verified (${clientStats.closureDistance.toFixed(2)} ${lotUnit}, 1:${clientStats.closurePrecisionRatio.toLocaleString()}).`
          : `Remaining gap: ${clientStats.closureDistance.toFixed(2)} ${lotUnit} — check variants below.`;

      setDeedSuccess(
        `Parsed ${activeCount} boundary course(s)${hiddenCount > 0 ? ` + ${hiddenCount} hidden tie-line` : ''}. ${closureSummary}${extractedNotes.length > 0 ? ` Added ${extractedNotes.length} boundary notes.` : ''}`
      );
      setCompassRuleApplied(false);
    } catch (e: any) {
      setDeedError(e.message || 'Verification of parser failed.');
    } finally {
      setIsParsingDeed(false);
    }
  };

  const analyzeDocuments = async (filesToAnalyze: Array<{ id: string; name: string; type: string; base64Data: string }>) => {
    if (!filesToAnalyze || filesToAnalyze.length === 0) {
      setDeedError("No files queued. Please select or drop some PDF pages or land title images first.");
      return;
    }

    extractedOcrTextRef.current = null;
    setIsParsingDeed(true);
    setDeedError(null);
    setDeedSuccess(null);

    try {
      const learningHints = selectPromptHintsForScan({
        personalPatterns: [],
        globalRules: globalRulesRef.current,
        sourceKind: 'document',
        refineFocus
      });

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 90000);
      let resp: Response;
      try {
        resp = await fetch('/api/parse-document', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            files: filesToAnalyze.map(f => ({
              base64Data: f.base64Data,
              mimeType: f.type
            })),
            refineFocus: refineFocus,
            learningContext: learningHints.length > 0 ? { hints: learningHints } : undefined
          })
        });
      } finally {
        clearTimeout(timeoutId);
      }

      const respText = await resp.text();
      let resJson;
      try { resJson = JSON.parse(respText); } catch { throw new Error(`Server returned HTML/Invalid. Likely file too large or request timeout. Preview: ${respText.substring(0, 100)}`); }
      if (!resp.ok || !resJson.success) {
         throw new Error(resJson.error || 'Failed to analyze technical description with Gemini.');
      }

      const info = resJson.data;
      if (!info || !info.segments || info.segments.length === 0) {
        throw new Error('No valid land boundaries could be recognized on the submitted document pages.');
      }

      const validRawSegments = info.segments.filter((seg: any) => {
        if (!seg) return false;
        const dist = parseFloat(seg.distance);
        if (!Number.isFinite(dist) || dist <= 0) return false;
        if (seg.type !== 'curve' && (!seg.bearing || typeof seg.bearing !== 'string' || !seg.bearing.trim())) {
          return false;
        }
        return true;
      });
      if (validRawSegments.length === 0) {
        throw new Error('No valid bearing and distance courses were recognized on the submitted document pages.');
      }

      const rawClientSegs: SurveySegment[] = validRawSegments.map((seg: any, idx: number) => ({
        id: `ai-doc-${idx}-${Date.now()}`,
        type: seg.type || 'line',
        bearing: String(seg.bearing || '').trim(),
        bearingType: 'quadrant',
        distance: parseFloat(seg.distance),
        unit: seg.unit === 'm' ? 'm' : 'ft',
        isHidden: !!seg.isHidden,
        boundDescription: seg.boundDescription,
        curveDirection: seg.curveDirection,
        radius: seg.radius ? parseFloat(seg.radius) : undefined,
        arcLength: seg.arcLength ? parseFloat(seg.arcLength) : undefined,
        chordBearing: seg.chordBearing,
        chordDistance: seg.chordDistance ? parseFloat(seg.chordDistance) : undefined
      }));
      const clientSegs = enforceMonumentTieLineHidden(
        rawClientSegs,
        validRawSegments.map((s: any) => ({
          fromCorner: s?.fromCorner,
          toCorner: s?.toCorner,
          boundDescription: s?.boundDescription
        })),
        info.startCoordinateDescription
      );

      const extractedNotes = buildCanvasBoundaryNotes(
        clientSegs,
        Array.isArray(info.boundaryNotes) ? info.boundaryNotes : []
      );
      const cleanClientSegs = clientSegs.map(seg => ({ ...seg, boundDescription: undefined }));

      const extractedArea = info.statedArea ? (parseFloat(info.statedArea) || undefined) : undefined;
      const computed = generateCorrectionVariants(cleanClientSegs, extractedArea);

      const initialClosure = computeLotStatistics({
        id: 'baseline-doc',
        name: 'baseline-doc',
        color: '#5A5A40',
        startPoint: { x: 0, y: 0 },
        segments: cleanClientSegs
      }).closureDistance;

      aiScanBaselineRef.current = {
        scanId: `scan_doc_${Date.now()}`,
        sourceKind: 'document',
        refineFocus: refineFocus || undefined,
        rawSegments: cleanClientSegs,
        statedArea: extractedArea,
        initialClosureError: initialClosure,
        capturedAt: Date.now(),
        committedPatternKeys: []
      };

      hasScannedQueueRef.current = true;
      setHasScannedQueue(true);
      activeInlineEditKeyRef.current = null;
      setSelectedSegmentId(null);
      setSelectedSegmentIds([]);
      setSelectedBoundaryId(null);
      setDoctorMode('variants');
      setPlotVariants(computed);
      setActiveVariantIndex(0);
      pushSegmentsState(cleanClientSegs);
      setExportBoundaries(extractedNotes);
      
      if (info.statedArea) {
        const parsedAreaNum = parseFloat(info.statedArea);
        const displayUnit = (cleanClientSegs.find(s => !s.isHidden) || cleanClientSegs[0])?.unit || 'ft';
        setStatedArea(parsedAreaNum || undefined);
        setExportArea(parsedAreaNum ? `${parsedAreaNum.toLocaleString(undefined)} sq.${displayUnit === 'm' ? 'm' : 'ft'}` : '');
      } else {
        setStatedArea(undefined);
        setExportArea('');
      }
      
      const clientStats = computeLotStatistics({
        id: 'verified-doc',
        name: 'verified-doc',
        color: '#5A5A40',
        startPoint: { x: 0, y: 0 },
        segments: cleanClientSegs
      });
      const activeCount = cleanClientSegs.filter(s => !s.isHidden).length;
      const hiddenCount = cleanClientSegs.length - activeCount;
      const lotUnit = (cleanClientSegs.find(s => !s.isHidden) || cleanClientSegs[0])?.unit || 'm';
      const verification = info.verification;
      const passLabel = verification?.recheckAttempted ? ' · 2-pass verified' : '';
      const closureSummary =
        clientStats.closureDistance <= Math.max(1.25, clientStats.perimeter * 0.008)
          ? `Closure verified (${clientStats.closureDistance.toFixed(2)} ${lotUnit}, 1:${clientStats.closurePrecisionRatio.toLocaleString()}${passLabel}).`
          : `Remaining gap: ${clientStats.closureDistance.toFixed(2)} ${lotUnit}${passLabel} — review Correction Doctor below.`;

      setDeedSuccess(
        `Extracted ${activeCount} boundary course(s)${hiddenCount > 0 ? ` + ${hiddenCount} hidden BLLM tie-line` : ''} from ${filesToAnalyze.length} page(s). ${closureSummary}${extractedNotes.length > 0 ? ` Added ${extractedNotes.length} boundary notes.` : ''}`
      );
      setCompassRuleApplied(false);
      showToast(
        extractedNotes.length > 0
          ? `Verified ${activeCount} lot courses & ${extractedNotes.length} boundary notes!`
          : `Verified ${activeCount} lot boundary courses!`
      );
    } catch (e: any) {
      if (e?.name === 'AbortError') {
        setDeedError('Reading the document timed out after 90 seconds. Please try uploading clearer or fewer pages at a time.');
      } else {
        setDeedError(e.message || 'Verification of documents failed.');
      }
    } finally {
      setIsParsingDeed(false);
    }
  };

  const handleAnalyzeQueuedDocuments = async () => {
    await analyzeDocuments(scanFiles);
  };

  const addIncomingFiles = async (
    filesList: FileList | File[],
    options: { autoStartScan?: boolean; replaceQueue?: boolean } = {}
  ) => {
    const { autoStartScan = false, replaceQueue = false } = options;
    setDeedError(null);
    setDeedSuccess(null);

    const resolveMimeType = (file: File): string => {
      if (file.type) {
        return file.type === 'image/jpg' ? 'image/jpeg' : file.type;
      }
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      if (ext === 'pdf') return 'application/pdf';
      if (ext === 'png') return 'image/png';
      if (ext === 'jpg' || ext === 'jpeg' || ext === 'jfif') return 'image/jpeg';
      if (ext === 'webp') return 'image/webp';
      if (ext === 'bmp') return 'image/bmp';
      if (ext === 'gif') return 'image/gif';
      if (ext === 'avif') return 'image/avif';
      return '';
    };

    const fileArray = Array.from(filesList);
    const results = await Promise.all(
      fileArray.map(async (file) => {
        const mime = resolveMimeType(file);
        const isPdf = mime === 'application/pdf';
        const isImage = mime.startsWith('image/');
        if (!isPdf && !isImage) {
          setDeedError(`Unsupported format for "${file.name}". PDF or standard Images only (PNG/JPEG/WebP).`);
          return null;
        }

        try {
          const encoded = await new Promise<{ base64: string; mimeType: string }>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const result = reader.result as string;
              const rawBase64 = result.split(',')[1] || result;
              if (isImage) {
                const img = new Image();
                img.onload = () => {
                  const canvas = document.createElement('canvas');
                  let width = img.width;
                  let height = img.height;
                  const maxDim = 2560;
                  if (width > maxDim || height > maxDim) {
                    if (width > height) {
                      height = Math.round((height * maxDim) / width);
                      width = maxDim;
                    } else {
                      width = Math.round((width * maxDim) / height);
                      height = maxDim;
                    }
                  }
                  canvas.width = width;
                  canvas.height = height;
                  const ctx = canvas.getContext('2d');
                  if (ctx) {
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillRect(0, 0, width, height);
                    ctx.imageSmoothingEnabled = true;
                    ctx.imageSmoothingQuality = 'high';
                    ctx.drawImage(img, 0, 0, width, height);
                    const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.92);
                    resolve({ base64: compressedDataUrl.split(',')[1], mimeType: 'image/jpeg' });
                  } else {
                    resolve({ base64: rawBase64, mimeType: mime });
                  }
                };
                img.onerror = () => resolve({ base64: rawBase64, mimeType: mime });
                img.src = result;
              } else {
                resolve({ base64: rawBase64, mimeType: mime });
              }
            };
            reader.onerror = () => reject(new Error(`Failed to read "${file.name}" locally.`));
            reader.readAsDataURL(file);
          });

          return {
            id: `file-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
            name: file.name,
            type: encoded.mimeType,
            base64Data: encoded.base64
          };
        } catch (err: any) {
          setDeedError(err.message || `Error loading part of "${file.name}".`);
          return null;
        }
      })
    );

    const loadedFiles = results.filter((f): f is { id: string; name: string; type: string; base64Data: string } => f !== null);

    if (loadedFiles.length > 0) {
      hasScannedQueueRef.current = false;
      setHasScannedQueue(false);
      if (replaceQueue) {
        extractedOcrTextRef.current = null;
        setScanFiles(loadedFiles);
      } else {
        setScanFiles(prev => [...prev, ...loadedFiles]);
      }
      if (autoStartScan) {
        await analyzeDocuments(loadedFiles);
      } else {
        setDeedSuccess(
          replaceQueue
            ? `Loaded ${loadedFiles.length} new page(s) (previous scan cleared). Add more pages or click "Auto-Extract Bounds".`
            : `Added ${loadedFiles.length} page(s) to queue. Add more or click "Auto-Extract Bounds" when ready.`
        );
      }
    }
  };
  addIncomingFilesRef.current = addIncomingFiles;

  const handleExtractTextFromQueuedDocuments = async () => {
    if (scanFiles.length === 0) {
      setDeedError("No files queued. Please select or drop some PDF pages or land title images first.");
      return;
    }

    setIsExtractingText(true);
    setDeedError(null);
    setDeedSuccess(null);

    try {
      const learningHints = selectPromptHintsForScan({
        personalPatterns: [],
        globalRules: globalRulesRef.current,
        sourceKind: 'ocr_text'
      });

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 90000);
      let resp: Response;
      try {
        resp = await fetch('/api/extract-deed-text', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            files: scanFiles.map(f => ({
              base64Data: f.base64Data,
              mimeType: f.type
            })),
            learningContext: learningHints.length > 0 ? { hints: learningHints } : undefined
          })
        });
      } finally {
        clearTimeout(timeoutId);
      }

      const respText = await resp.text();
      let resJson;
      try { resJson = JSON.parse(respText); } catch { throw new Error(`Server returned HTML/Invalid. Likely file too large or request timeout. Preview: ${respText.substring(0, 100)}`); }
      if (!resp.ok || !resJson.success) {
         throw new Error(resJson.error || 'Failed to extract text from document with Gemini.');
      }

      if (!resJson.text || !resJson.text.trim()) {
        throw new Error('No valid text could be recognized on the submitted document pages.');
      }

      hasScannedQueueRef.current = true;
      setHasScannedQueue(true);
      extractedOcrTextRef.current = resJson.text;
      setDeedDescription(resJson.text);
      setAiTab('text');
      setDeedSuccess('Text successfully extracted! You can edit the notes below or auto-extract boundaries.');
    } catch (e: any) {
      if (e?.name === 'AbortError') {
        setDeedError('Reading text from the document timed out after 90 seconds. Please try uploading clearer or fewer pages at a time.');
      } else {
        setDeedError(e.message || 'Failure during text extraction from document.');
      }
    } finally {
      setIsExtractingText(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await addIncomingFiles(files, {
        autoStartScan: false,
        replaceQueue: hasScannedQueueRef.current
      });
    }
    e.target.value = '';
  };

  const handleHomeFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      // Clear existing lot plot & previous scan state to start a fresh uploaded plot cleanly
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      activePlotIdRef.current = null;
      activePlotNameRef.current = "";
      lastSavedSignatureRef.current = "";
      setActivePlotId(null);
      setActivePlotName("");
      setIsEditingTopNavName(false);
      setAutosaveStatus('idle');
      setSelectedSegmentId(null);
      setSelectedSegmentIds([]);
      setSelectedBoundaryId(null);
      setIsMultiSelectMode(false);
      setDoctorMode('variants');
      setExportTitle("");
      setExportLotNo("");
      setExportOwner("");
      setExportArea("");
      setExportBoundaries([]);
      pushSegmentsState([]);
      setStatedArea(undefined);
      setPlotVariants([]);
      setActiveVariantIndex(-1);
      setDeedDescription('');
      setRefineFocus('');
      setDeedError(null);
      setDeedSuccess(null);
      extractedOcrTextRef.current = null;
      aiScanBaselineRef.current = null;
      hasScannedQueueRef.current = false;
      setHasScannedQueue(false);
      setActiveView('workspace');
      setWorkspaceTab('canvas');
      setAiTab('upload');
      await addIncomingFiles(files, { autoStartScan: true, replaceQueue: true });
    }
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(true);
  };

  const handleDragLeave = () => {
    setIsDraggingFile(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      await addIncomingFiles(files, {
        autoStartScan: false,
        replaceQueue: hasScannedQueueRef.current
      });
    }
  };

  const currentLotUnit = (segments.find(s => !s.isHidden) || segments[0])?.unit || 'ft';

  const renderBroadcastToast = () => {
    if (!broadcastToast) return null;
    return (
      <div className="fixed top-5 right-6 z-50 max-w-sm w-full bg-[#2C2C24] text-white p-4 rounded-2xl shadow-2xl border border-[#5A5A40] flex items-start justify-between gap-3 animate-fadeIn">
        <div className="flex items-start gap-2.5 min-w-0">
          <Radio className="w-4 h-4 text-amber-400 mt-0.5 shrink-0 animate-pulse" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                System Broadcast
              </span>
              <span className="text-[9px] text-stone-400 font-mono">
                · Auto-dismiss in 7s
              </span>
            </div>
            <p className="text-xs font-medium text-stone-200 leading-snug mt-1">
              {broadcastToast.message}
            </p>
          </div>
        </div>
        <button
          onClick={() => handleDismissBroadcast(broadcastToast.id)}
          className="text-stone-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer shrink-0"
          title="Dismiss notification"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };

  const renderSharedOverlays = () => (
    <>
      {/* Start New Blank Plot Confirmation Modal */}
      {showNewPlotConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2C24]/30 backdrop-blur-sm p-4">
          <div className="bg-[#FAF9F5] rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-[#D6D6CF]">
            <div className="p-4 md:p-5 border-b border-[#D6D6CF] flex justify-between items-center bg-white">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#5A5A40]" />
                <h2 className="text-sm font-black uppercase tracking-widest text-[#2C2C24]">Start New Blank Plot</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowNewPlotConfirmModal(false)}
                className="text-[#7A7A6F] hover:text-[#D32F2F] transition-colors rounded-full bg-[#EBEBE3] p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-[#4A4A3F] leading-relaxed">
                You currently have <span className="font-bold text-[#2C2C24]">{segments.length}</span> boundary {segments.length === 1 ? 'course' : 'courses'} on the canvas. Starting a new blank plot will clear the current workspace (you can save it first or use Undo afterward).
              </p>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#D6D6CF]">
                <button
                  type="button"
                  onClick={() => setShowNewPlotConfirmModal(false)}
                  className="px-3.5 py-2 bg-[#EBEBE3] hover:bg-[#D6D6CF] text-[#2C2C24] rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewPlotConfirmModal(false);
                    openSavePlotModal();
                  }}
                  className="px-3.5 py-2 bg-white hover:bg-[#EBEBE3] border border-[#D6D6CF] text-[#5A5A40] rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Current First</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleStartBlankPlot(false);
                    showToast("New plot started");
                  }}
                  className="px-4 py-2 bg-[#5A5A40] hover:bg-[#4E4E37] text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Plot</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Save Plot Custom Name Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2C24]/30 backdrop-blur-sm p-4">
          <div className="bg-[#FAF9F5] rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-[#D6D6CF]">
            <div className="p-4 md:p-5 border-b border-[#D6D6CF] flex justify-between items-center bg-white">
              <div className="flex items-center gap-2">
                <Save className="w-4 h-4 text-[#5A5A40]" />
                <h2 className="text-sm font-black uppercase tracking-widest text-[#2C2C24]">Save Lot Plot</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="text-[#7A7A6F] hover:text-[#D32F2F] transition-colors rounded-full bg-[#EBEBE3] p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveCurrentPlot(e, savePlotNameInput);
              }}
              className="p-5 space-y-4"
            >
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1.5">
                  Custom Lot Plot Name (Optional)
                </label>
                <input
                  type="text"
                  autoFocus
                  placeholder="Enter custom name (e.g. Lot 15B - Cruz Survey)"
                  value={savePlotNameInput}
                  onChange={(e) => setSavePlotNameInput(e.target.value)}
                  className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3.5 py-2.5 text-xs text-[#2C2C24] font-bold outline-none placeholder:text-[#ADADA6] focus:border-[#5A5A40] focus:ring-1 focus:ring-[#5A5A40]"
                />
                <p className="text-[11px] text-[#7A7A6F] mt-2 leading-relaxed">
                  Leave blank if you want to use the default name:{' '}
                  <span className="font-bold text-[#5A5A40]">{getDefaultPlotName()}</span>
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#D6D6CF]">
                <button
                  type="button"
                  onClick={() => setShowSaveModal(false)}
                  className="px-4 py-2 bg-[#EBEBE3] hover:bg-[#D6D6CF] text-[#2C2C24] rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#5A5A40] hover:bg-[#4E4E37] text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savePlotNameInput.trim() ? 'Save with Custom Name' : 'Save with Default Name'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Modal Overlay */}
      {showHistoryModal && (() => {
        const nowMs = Date.now();
        const activeSavedPlots = savedPlots.filter(p => !p.deletedAt);
        const trashedPlots = savedPlots
          .filter(p => Boolean(p.deletedAt) && !isPlotTrashExpired(p, nowMs))
          .sort((a, b) => new Date(b.deletedAt || 0).getTime() - new Date(a.deletedAt || 0).getTime());

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2C24]/30 backdrop-blur-sm p-4 md:p-8">
            <div className="bg-[#FAF9F5] rounded-3xl w-full max-w-[540px] max-h-[85vh] flex flex-col shadow-2xl overflow-hidden border border-[#D6D6CF]">
              <div className="p-4 md:p-5 border-b border-[#D6D6CF] flex justify-between items-center bg-white shrink-0">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-[#5A5A40]" />
                  <h2 className="text-sm font-black uppercase tracking-widest text-[#2C2C24]">Saved Plots &amp; History</h2>
                </div>
                <button onClick={() => setShowHistoryModal(false)} className="text-[#7A7A6F] hover:text-[#D32F2F] transition-colors rounded-full bg-[#EBEBE3] p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>
              
              {/* Storage Mode Banner */}
              <div className="px-4 py-2 bg-[#FAF9F5] border-b border-[#D6D6CF] flex items-center justify-between text-xs font-bold">
                {authUser ? (
                  <div className="flex items-center gap-2 text-emerald-800">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                    <span className="truncate">Cloud Sync: <span className="font-extrabold">{authUser.email}</span></span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between w-full gap-2 text-[#7A7A6F]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span className="truncate text-[11px]">Local Browser Storage Mode</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      className="px-2 py-1 bg-white hover:bg-[#FAF9F5] border border-[#D6D6CF] text-[#2C2C24] text-[11px] font-black rounded-lg transition-all shadow-2xs flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <svg className="w-3 h-3 shrink-0" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                      </svg>
                      <span>Sign In</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Saved Plots vs 7-Day Trash Tabs */}
              <div className="flex border-b border-[#D6D6CF] bg-[#EBEBE3]/60 px-4 pt-2 gap-2 text-xs font-bold shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setHistoryModalTab('active');
                    setConfirmPermanentDeleteId(null);
                    setConfirmEmptyTrash(false);
                  }}
                  className={`pb-2 px-3 flex items-center gap-1.5 border-b-2 transition-all cursor-pointer ${
                    historyModalTab === 'active'
                      ? 'border-[#5A5A40] text-[#2C2C24] font-black'
                      : 'border-transparent text-[#7A7A6F] hover:text-[#2C2C24]'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Saved Plots ({activeSavedPlots.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHistoryModalTab('trash');
                    setEditingPlotId(null);
                  }}
                  className={`pb-2 px-3 flex items-center gap-1.5 border-b-2 transition-all cursor-pointer ${
                    historyModalTab === 'trash'
                      ? 'border-rose-700 text-rose-900 font-black'
                      : 'border-transparent text-[#7A7A6F] hover:text-[#2C2C24]'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Trash ({trashedPlots.length})</span>
                </button>
              </div>

              {historyModalTab === 'active' ? (
                <>
                  <div className="p-4 bg-white border-b border-[#D6D6CF]">
                    <form onSubmit={(e) => { e.preventDefault(); handleSaveCurrentPlot(e); }} className="flex gap-2">
                      <input 
                        type="text" 
                        placeholder={activePlotId ? "Save as new copy (enter name)..." : "Custom plot name (leave blank for default)..."} 
                        value={newPlotName}
                        onChange={e => setNewPlotName(e.target.value)}
                        className="flex-1 bg-[#F5F5F0] border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs text-[#2C2C24] font-bold outline-none placeholder:text-[#ADADA6] focus:ring-1 focus:ring-[#5A5A40]"
                      />
                      <button 
                        type="submit"
                        disabled={segments.length === 0 && exportBoundaries.length === 0}
                        className="px-4 py-2 bg-[#5A5A40] disabled:bg-[#FAF9F5] disabled:text-[#ADADA6] text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-[#4E4E37] disabled:border disabled:border-[#D6D6CF] flex items-center gap-1.5 transition-all cursor-pointer"
                        title={activePlotId && !newPlotName.trim() ? "Update active saved plot" : "Save current plot state to history"}
                      >
                        <Save className="w-4 h-4" />
                        <span>{newPlotName.trim() ? 'Save Copy' : (activePlotId ? 'Update Plot' : 'Save Plot')}</span>
                      </button>
                    </form>
                  </div>

                  <div className="p-4 overflow-y-auto bg-[#F5F5F0] flex-1">
                    {activeSavedPlots.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                        <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-sm mb-3 text-[#ADADA6]">
                          <History className="w-6 h-6" />
                        </div>
                        <p className="text-xs text-[#7A7A6F] font-medium leading-relaxed">
                          No saved plots yet.<br/>Plot some boundaries and save them here<br/>to reload them later.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {activeSavedPlots.map((plot) => (
                          <div 
                            key={plot.id} 
                            onClick={() => { if (editingPlotId !== plot.id) { handleLoadPlot(plot); setShowHistoryModal(false); } }}
                            className={`group flex items-center justify-between gap-3 p-3 rounded-2xl border transition-all bg-white ${
                              editingPlotId === plot.id ? 'border-[#5A5A40] shadow-md ring-2 ring-amber-500/20' : 'border-[#D6D6CF] hover:border-[#5A5A40] hover:shadow-md cursor-pointer'
                            }`}
                          >
                            {editingPlotId === plot.id ? (
                              <div className="flex-1" onClick={e => e.stopPropagation()}>
                                <form onSubmit={(e) => handleSaveRename(plot.id, e)} className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    value={editingPlotName}
                                    onChange={e => setEditingPlotName(e.target.value)}
                                    autoFocus
                                    className="flex-1 bg-[#F5F5F0] border border-[#5A5A40] rounded-lg px-2.5 py-1.5 text-sm font-bold text-[#2C2C24] outline-none"
                                  />
                                  <button
                                    type="submit"
                                    className="px-3 py-1.5 bg-[#5A5A40] text-white rounded-lg text-xs font-black uppercase tracking-wider hover:bg-[#4E4E37] transition-all whitespace-nowrap"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={handleCancelRename}
                                    className="px-3 py-1.5 bg-[#EBEBE3] text-[#7A7A6F] rounded-lg text-xs font-black uppercase tracking-wider hover:bg-[#D6D6CF] transition-all whitespace-nowrap"
                                  >
                                    Cancel
                                  </button>
                                </form>
                              </div>
                            ) : (
                              <>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 mb-1">
                                    <span className="text-sm font-black text-[#2C2C24] truncate block group-hover:text-[#5A5A40]" title={plot.name}>
                                      {plot.name}
                                    </span>
                                    <span className="text-[9px] font-mono font-bold px-2 py-0.5 bg-[#EBEBE3] text-[#5A5A40] rounded-full shrink-0">
                                      {plot.segments.length} lines
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-3 text-[10px] text-[#7A7A6F] font-medium">
                                    <span>{plot.dateSaved}</span>
                                    {plot.statedArea && (
                                      <span className="flex items-center gap-1 before:content-['•'] before:text-[#D6D6CF]">
                                        {plot.statedArea} sq units
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0 bg-[#F5F5F0] rounded-lg p-1 opacity-80 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                                  <button 
                                    type="button"
                                    onClick={(e) => handleStartRename(plot.id, plot.name, e)}
                                    className="p-1.5 text-[#7A7A6F] hover:text-[#5A5A40] hover:bg-white rounded-md transition-all shadow-2xs cursor-pointer"
                                    title="Rename plot"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button 
                                    type="button"
                                    onClick={(e) => handleDeleteSavedPlot(plot.id, e)}
                                    className="p-1.5 text-[#7A7A6F] hover:text-[#D32F2F] hover:bg-white rounded-md transition-all shadow-2xs cursor-pointer"
                                    title="Move plot to Trash (auto-deletes in 7 days)"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-2 shrink-0">
                    <span className="text-[11px] font-semibold text-amber-900 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span>Items in Trash are automatically deleted after {TRASH_RETENTION_DAYS} days.</span>
                    </span>
                    {trashedPlots.length > 0 && (
                      confirmEmptyTrash ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={handleEmptyTrash}
                            className="px-2.5 py-1 bg-[#D32F2F] hover:bg-[#B71C1C] text-white rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer"
                          >
                            Confirm Empty
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmEmptyTrash(false)}
                            className="px-2 py-1 bg-white border border-[#D6D6CF] text-[#4A4A3F] rounded-lg text-[10px] font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmEmptyTrash(true)}
                          className="px-2.5 py-1 bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer shrink-0"
                        >
                          Empty Trash
                        </button>
                      )
                    )}
                  </div>

                  <div className="p-4 overflow-y-auto bg-[#F5F5F0] flex-1">
                    {trashedPlots.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                        <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-sm mb-3 text-[#ADADA6]">
                          <Trash2 className="w-6 h-6" />
                        </div>
                        <p className="text-xs text-[#7A7A6F] font-medium leading-relaxed">
                          Trash is empty.<br/>Deleted plots stay here for 7 days before permanent removal.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {trashedPlots.map((plot) => (
                          <div
                            key={plot.id}
                            className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-[#D6D6CF] bg-white/85"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-sm font-black text-[#4A4A3F] truncate" title={plot.name}>
                                  {plot.name}
                                </span>
                                <span className="text-[9px] font-mono font-bold px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-full shrink-0">
                                  {getTrashTimeRemainingLabel(plot.deletedAt)}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 text-[10px] text-[#7A7A6F] font-medium">
                                <span>{plot.segments.length} lines</span>
                                <span>Deleted {plot.deletedAt ? new Date(plot.deletedAt).toLocaleDateString() : ''}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => handleRestoreSavedPlot(plot.id, e)}
                                className="px-2.5 py-1.5 bg-[#FAF9F5] hover:bg-[#5A5A40] hover:text-white border border-[#D6D6CF] text-[#5A5A40] rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-all cursor-pointer"
                                title="Restore plot to Saved Plots"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Restore</span>
                              </button>

                              {confirmPermanentDeleteId === plot.id ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={(e) => handlePermanentDeletePlot(plot.id, e)}
                                    className="px-2 py-1.5 bg-[#D32F2F] hover:bg-[#B71C1C] text-white rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer"
                                  >
                                    Delete Forever
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); setConfirmPermanentDeleteId(null); }}
                                    className="px-2 py-1.5 bg-[#EBEBE3] text-[#4A4A3F] rounded-lg text-[10px] font-bold cursor-pointer"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); setConfirmPermanentDeleteId(plot.id); }}
                                  className="p-1.5 text-[#7A7A6F] hover:text-[#D32F2F] hover:bg-rose-50 rounded-lg transition-all cursor-pointer"
                                  title="Delete permanently now"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })()}

      {/* Export Config & Scaling/Placement Modal */}
      {showExportModal && (
        <ExportPlotModal
          isOpen={showExportModal}
          elderMode={effectiveElderMode}
          onClose={() => setShowExportModal(false)}
          paperSize={exportPaperSize}
          onChangePaperSize={setExportPaperSize}
          paperOrientation={exportPaperOrientation}
          onChangePaperOrientation={setExportPaperOrientation}
          autoFit={exportAutoFit}
          onToggleAutoFit={handleToggleAutoFitExport}
          inchValue={exportInchValue}
          onChangeInchValue={setExportInchValue}
          inchUnit={exportInchUnit}
          onChangeInchUnit={handleChangeInchUnitExport}
          offsetXIn={exportOffsetXIn}
          onChangeOffsetXIn={setExportOffsetXIn}
          offsetYIn={exportOffsetYIn}
          onChangeOffsetYIn={setExportOffsetYIn}
          onResetCenter={handleFitAndCenterExport}
          metrics={computeActiveExportMetrics(false)}
          exportFileName={exportFileName}
          onChangeExportFileName={setExportFileName}
          exportTitle={exportTitle}
          onChangeExportTitle={setExportTitle}
          exportLotNo={exportLotNo}
          onChangeExportLotNo={setExportLotNo}
          exportArea={exportArea}
          onChangeExportArea={setExportArea}
          exportOwner={exportOwner}
          onChangeExportOwner={setExportOwner}
          previewUrl={exportPreviewUrl}
          onDownloadCSV={handleDownloadCSV}
          onDownloadMAP={handleDownloadMAP}
          onDownloadKML={handleDownloadKML}
          onDownloadPNG={() => handleDownloadPNG(false)}
          onDownloadPDF={() => handleDownloadPDF(false)}
        />
      )}

      {/* Shortcut Toast Feedback Banner */}
      {shortcutToast && (
        <div className="fixed bottom-10 right-6 z-50 bg-[#2C2C24] text-white px-4 py-2.5 rounded-xl shadow-xl border border-[#5A5A40] text-xs font-bold flex items-center gap-2 animate-bounce">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{shortcutToast}</span>
        </div>
      )}

      {/* Interactive 5-Step Guided Tutorial Modal */}
      <InteractiveTutorial 
        isOpen={showTutorial} 
        onClose={() => {
          setShowTutorial(false);
          markGuideCompleted();
        }}
        onStartBlankPlot={() => {
          markGuideCompleted();
          handleStartBlankPlot(false);
        }}
      />

      {/* Philippine / Geoplotter CSV Format & File Upload Modal */}
      <CsvFormatModal
        isOpen={showCsvFormatModal}
        onClose={() => setShowCsvFormatModal(false)}
        onImportSegments={handleImportCsvSegments}
        currentUnit={currentLotUnit}
      />
    </>
  );

  if (activeView === 'admin') {
    return (
      <AdminPortal
        currentUserEmail={authUser?.email}
        currentUserUid={authUser?.uid}
        onExit={() => setActiveView('workspace')}
        onLoadPlotToWorkspace={(plot) => handleLoadPlot(plot)}
      />
    );
  }

  if (activeView === 'home') {
    if (effectiveElderMode) {
      return (
        <>
          <ElderHomeView
            hasActivePlot={segments.length > 0 || exportBoundaries.length > 0}
            activePlotName={activePlotName || exportTitle.trim() || 'Untitled Lot'}
            savedPlots={savedPlots}
            homeFileInputRef={homeFileInputRef}
            onHomeFileSelect={handleHomeFileSelect}
            onResumeWorkspace={() => {
              setWorkspaceTab('canvas');
              setActiveView('workspace');
            }}
            onStartBlankPlot={() => handleStartBlankPlot(false)}
            onLoadSavedPlot={handleLoadSavedPlot}
            onOpenHistory={() => {
              setHistoryModalTab('active');
              setConfirmPermanentDeleteId(null);
              setConfirmEmptyTrash(false);
              setShowHistoryModal(true);
            }}
            onSwitchToStandardView={() => { void handleToggleUiMode('standard'); }}
            renderAuthWidget={() => renderAuthWidget(false)}
            renderBroadcastToast={renderBroadcastToast}
          />
          {renderSharedOverlays()}
        </>
      );
    }

    return (
      <LandingPage
        hasActivePlot={segments.length > 0 || exportBoundaries.length > 0}
        activePlotName={activePlotName || exportTitle.trim() || ''}
        savedPlots={savedPlots}
        sampleLots={SAMPLE_LOTS}
        homeFileInputRef={homeFileInputRef}
        onHomeFileSelect={handleHomeFileSelect}
        onResumeWorkspace={() => setActiveView('workspace')}
        onLaunchPrimary={() => handleStartBlankPlot(!userKnowsApp)}
        onStartBlankPlot={() => handleStartBlankPlot(false)}
        onLoadSampleLot={handleLoadSampleLot}
        onLoadSavedPlot={handleLoadSavedPlot}
        onOpenHistory={() => {
          setHistoryModalTab('active');
          setConfirmPermanentDeleteId(null);
          setConfirmEmptyTrash(false);
          setShowHistoryModal(true);
        }}
        onOpenTutorial={() => {
          setActiveView('workspace');
          setShowTutorial(true);
        }}
        onSwitchToElderView={() => {
          void handleToggleUiMode('elder');
        }}
        renderAuthWidget={() => renderAuthWidget(false)}
        renderBroadcastToast={renderBroadcastToast}
        renderSharedOverlays={renderSharedOverlays}
      />
    );
  }

  if (effectiveElderMode) {
    return (
      <>
        <ElderWorkspace
          elderStep={elderStep}
          onChangeStep={setElderStep}
          onGoHome={() => {
            void flushPendingAutosave();
            setActiveView('home');
          }}
          onSwitchToStandardView={() => { void handleToggleUiMode('standard'); }}
          activePlotId={activePlotId}
          activePlotName={activePlotName}
          isEditingTopNavName={isEditingTopNavName}
          topNavNameInput={topNavNameInput}
          onChangeTopNavNameInput={setTopNavNameInput}
          onStartTopNavRename={handleStartTopNavRename}
          onCommitTopNavRename={() => { void handleCommitTopNavRename(); }}
          onCancelTopNavRename={() => setIsEditingTopNavName(false)}
          autosaveStatus={autosaveStatus}
          canUndo={historyIndex > 0}
          onUndo={handleUndo}
          onOpenHistory={() => {
            void flushPendingAutosave();
            setHistoryModalTab('active');
            setConfirmPermanentDeleteId(null);
            setConfirmEmptyTrash(false);
            setShowHistoryModal(true);
          }}
          onSavePlot={() => { void openSavePlotModal(); }}
          onRequestNewPlot={requestNewBlankPlot}
          renderAuthWidget={renderAuthWidget}
          renderBroadcastToast={renderBroadcastToast}
          aiTab={aiTab}
          onChangeAiTab={setAiTab}
          isDraggingFile={isDraggingFile}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onFileChange={handleFileChange}
          scanFiles={scanFiles}
          onClearScanFiles={() => {
            setScanFiles([]);
            hasScannedQueueRef.current = false;
            setHasScannedQueue(false);
          }}
          onRemoveScanFile={(id) => {
            setScanFiles(prev => {
              const next = prev.filter(f => f.id !== id);
              if (next.length === 0) {
                hasScannedQueueRef.current = false;
                setHasScannedQueue(false);
              }
              return next;
            });
          }}
          onAnalyzeQueuedDocuments={() => { void handleAnalyzeQueuedDocuments(); }}
          deedDescription={deedDescription}
          onChangeDeedDescription={setDeedDescription}
          onRunDeedParser={() => { void handleAIRunDeedParser(); }}
          isParsingDeed={isParsingDeed}
          isExtractingText={isExtractingText}
          deedError={deedError}
          deedSuccess={deedSuccess}
          bearDirection1={bearDirection1}
          onChangeBearDirection1={setBearDirection1}
          bearDegrees={bearDegrees}
          onChangeBearDegrees={setBearDegrees}
          bearMinutes={bearMinutes}
          onChangeBearMinutes={setBearMinutes}
          bearSeconds={bearSeconds}
          onChangeBearSeconds={setBearSeconds}
          bearDirection2={bearDirection2}
          onChangeBearDirection2={setBearDirection2}
          distance={distance}
          onChangeDistance={setDistance}
          segmentUnit={segmentUnit}
          onChangeSegmentUnit={setSegmentUnit}
          boundDescription={boundDescription}
          onChangeBoundDescription={setBoundDescription}
          onAddSegment={handleAddSegment}
          segments={segments}
          selectedSegmentId={selectedSegmentId}
          selectedSegmentIds={selectedSegmentIds}
          isMultiSelectMode={isMultiSelectMode}
          onSelectSegment={(id) => {
            setSelectedSegmentId(id);
            if (id) {
              const seg = segments.find(s => s.id === id);
              if (seg && !seg.isHidden && selectedSegmentIds.length <= 1) {
                setSelectedSegmentIds([id]);
              }
            } else if (selectedSegmentIds.length <= 1) {
              setSelectedSegmentIds([]);
            }
          }}
          onToggleSegmentSelection={handleToggleSegmentSelection}
          onToggleMultiSelectMode={() => setIsMultiSelectMode(prev => !prev)}
          onSelectAllSegments={handleSelectAllSegments}
          onClearSegmentSelection={handleClearSegmentSelection}
          onUpdateSegment={handleUpdateSegment}
          onDeleteSegment={handleDeleteSegment}
          statistics={statistics}
          currentLotUnit={currentLotUnit}
          onApplyCompassAdjustment={handleApplyCompassAdjustment}
          onApplySpecificLineCorrection={handleApplySpecificLineCorrection}
          onFlipSelectedDirection={handleFlipSelectedDirection}
          onRotateSelectedDegrees={handleRotateSelectedDegrees}
          onComplementSelectedAngle={handleComplementSelectedAngle}
          onAdjustSelectedMeasurement={handleAdjustSelectedMeasurement}
          onApplySpecificLotResult={handleApplySpecificLotResult}
          showBearings={showBearings}
          onToggleBearings={() => setShowBearings(prev => !prev)}
          labelMode={labelMode}
          onToggleCornerNumbers={() => setLabelMode(prev => prev === 'none' ? 'full' : 'none')}
          exportBoundaries={exportBoundaries}
          onAddBoundaryNote={(text) => setExportBoundaries(prev => [...prev, { id: crypto.randomUUID(), text }])}
          onUpdateBoundaryNote={(id, text, updates) => setExportBoundaries(prev => prev.map(b => b.id === id ? { ...b, text, ...(updates || {}) } : b))}
          onUpdateBoundaryPosition={(id, x, y) => setExportBoundaries(prev => prev.map(b => b.id === id ? { ...b, x, y } : b))}
          onRemoveBoundaryNote={(id) => setExportBoundaries(prev => prev.filter(b => b.id !== id))}
          exportTitle={exportTitle}
          onChangeExportTitle={setExportTitle}
          exportLotNo={exportLotNo}
          onChangeExportLotNo={setExportLotNo}
          exportOwner={exportOwner}
          onChangeExportOwner={setExportOwner}
          onDownloadPDF={() => handleDownloadPDF(true)}
          onDownloadPNG={() => handleDownloadPNG(true)}
          onDownloadKML={handleDownloadKML}
          singleLot={singleLot}
          gridSnapEnabled={gridSnapEnabled}
          lineColor={lineColor}
          textColor={textColor}
          pointColor={pointColor}
          onAddSegmentFromPoints={handleAddSegmentFromPoints}
        />
        {renderSharedOverlays()}
      </>
    );
  }

  return (
    <div className="flex flex-col h-screen w-full bg-[#F5F5F0] text-[#4A4A3F] font-sans selection:bg-[#EBEBE3]">
      {renderBroadcastToast()}
      
      {/* Micro Clean Header */}
      <header className="min-h-14 py-1.5 flex flex-wrap lg:flex-nowrap items-center justify-between px-3 md:px-5 bg-[#EBEBE3] border-b border-[#D6D6CF] shrink-0 gap-2">
        <div className="flex items-center gap-1.5 md:gap-2 min-w-0 flex-1 overflow-hidden">
          <button
            onClick={() => {
              void flushPendingAutosave();
              setActiveView('home');
            }}
            className="px-2 py-1.5 text-[10px] md:text-xs font-bold bg-[#FAF9F5] border border-[#D6D6CF] rounded-lg text-[#5A5A40] hover:bg-white transition-colors flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
            title="Return to Homepage"
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Home</span>
          </button>
          <span className="text-[#D6D6CF] shrink-0">|</span>

          {/* Active Plot File Name + Inline Rename */}
          {isEditingTopNavName ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleCommitTopNavRename();
              }}
              className="flex items-center gap-1 bg-white border border-[#5A5A40] rounded-xl px-2 py-1 shadow-2xs min-w-[110px] max-w-[210px] shrink-0"
            >
              <input
                type="text"
                autoFocus
                value={topNavNameInput}
                onChange={(e) => setTopNavNameInput(e.target.value)}
                onBlur={() => { void handleCommitTopNavRename(); }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    setIsEditingTopNavName(false);
                  }
                }}
                placeholder="Enter plot name..."
                maxLength={200}
                className="w-[105px] sm:w-[155px] text-xs font-black text-[#2C2C24] bg-transparent outline-none"
              />
              <button
                type="submit"
                onMouseDown={(e) => e.preventDefault()}
                className="p-0.5 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer shrink-0"
                title="Save plot name"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={handleStartTopNavRename}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#FAF9F5] hover:bg-white border border-[#D6D6CF] hover:border-[#5A5A40] rounded-xl transition-all cursor-pointer min-w-[76px] max-w-[180px] 2xl:max-w-[230px] flex-initial overflow-hidden group"
              title="Click to rename active lot plot"
            >
              <FileText className="w-3.5 h-3.5 text-[#5A5A40] shrink-0" />
              <span className="truncate text-[11px] md:text-xs font-black text-[#2C2C24]">
                {activePlotName || exportTitle.trim() || 'Untitled Plot'}
              </span>
              <Edit2 className="w-3 h-3 text-[#7A7A6F] group-hover:text-[#5A5A40] shrink-0" />
            </button>
          )}

          {autosaveStatus === 'saving' && (
            <span
              className="hidden md:inline-flex items-center gap-1 text-[10px] font-bold text-[#7A7A6F] shrink-0 whitespace-nowrap"
              title="Autosaving changes..."
            >
              <Loader className="w-3 h-3 animate-spin" />
              <span className="hidden 2xl:inline">Saving...</span>
            </span>
          )}
          {autosaveStatus === 'saved' && (
            <span
              className="hidden md:inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 shrink-0 whitespace-nowrap"
              title="All changes autosaved"
            >
              <Check className="w-3 h-3" />
              <span className="hidden 2xl:inline">Saved</span>
            </span>
          )}

          {/* View Mode Segmented Switcher */}
          <div className="flex bg-[#FAF9F5] p-0.5 rounded-xl border border-[#D6D6CF] text-xs font-bold shadow-2xs ml-0.5 shrink-0">
            <button
              onClick={() => setWorkspaceTab('canvas')}
              className={`px-2 xl:px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                workspaceTab === 'canvas'
                  ? 'bg-[#5A5A40] text-white shadow-xs'
                  : 'text-[#7A7A6F] hover:text-[#2C2C24]'
              }`}
              title="Canvas View"
            >
              <DraftingCompass className="w-3.5 h-3.5 shrink-0" />
              <span>Canvas<span className="hidden 2xl:inline"> View</span></span>
            </button>
            <button
              onClick={() => setWorkspaceTab('map')}
              className={`px-2 xl:px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                workspaceTab === 'map'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-[#7A7A6F] hover:text-[#2C2C24]'
              }`}
              title="Google Maps View"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span><span className="hidden 2xl:inline">Google </span>Maps<span className="hidden 2xl:inline"> View</span></span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1 md:gap-1.5 shrink-0 flex-wrap justify-end">
          <button
            onClick={handleUndo}
            disabled={historyIndex <= 0}
            className="p-1.5 text-xs font-bold bg-[#FAF9F5] border border-[#D6D6CF] rounded-lg text-[#5A5A40] hover:bg-white disabled:opacity-40 disabled:hover:bg-[#FAF9F5] transition-colors flex items-center justify-center cursor-pointer disabled:cursor-not-allowed shrink-0"
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
          >
            <Undo className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleRedo}
            disabled={historyIndex >= segmentsHistory.length - 1}
            className="p-1.5 text-xs font-bold bg-[#FAF9F5] border border-[#D6D6CF] rounded-lg text-[#5A5A40] hover:bg-white disabled:opacity-40 disabled:hover:bg-[#FAF9F5] transition-colors flex items-center justify-center cursor-pointer disabled:cursor-not-allowed shrink-0"
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
          >
            <Redo className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={requestNewBlankPlot}
            className="px-2 md:px-2.5 py-1.5 text-[10px] md:text-xs font-bold bg-[#FAF9F5] border border-[#D6D6CF] rounded-lg text-[#5A5A40] hover:bg-white transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            title="Start New Blank Plot"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">New Plot</span>
          </button>

          <button
            onClick={() => { void openSavePlotModal(); }}
            className="p-1.5 bg-[#FAF9F5] border border-[#D6D6CF] rounded-lg text-[#5A5A40] hover:bg-white transition-colors flex items-center justify-center cursor-pointer shrink-0"
            title={activePlotId ? `Save changes to "${activePlotName || 'current plot'}" (Ctrl+S)` : "Save Current Plot (Ctrl+S)"}
            aria-label="Save Plot"
          >
            <Save className="w-3.5 h-3.5" />
          </button>

          <button 
            onClick={() => {
              void flushPendingAutosave();
              setHistoryModalTab('active');
              setConfirmPermanentDeleteId(null);
              setConfirmEmptyTrash(false);
              setShowHistoryModal(true);
            }}
            className="p-1.5 bg-[#FAF9F5] border border-[#D6D6CF] rounded-lg text-[#5A5A40] hover:bg-white transition-colors flex items-center justify-center cursor-pointer shrink-0"
            title="History & Trash"
            aria-label="Plot History and Trash"
          >
            <History className="w-3.5 h-3.5" />
          </button>

          {!userKnowsApp && (
            <button 
              onClick={() => setShowTutorial(p => !p)}
              className="px-2 md:px-2.5 py-1.5 text-[10px] md:text-xs font-bold bg-[#FAF9F5] border border-[#D6D6CF] rounded-lg text-[#5A5A40] hover:bg-white transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              title="Open Quick Guide & Examples"
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">Guide & Examples</span>
              <span className="xl:hidden">Guide</span>
            </button>
          )}

          <button 
            onClick={openExportModal}
            className="px-2.5 md:px-3 py-1.5 text-[10px] md:text-xs font-bold bg-[#5A5A40] text-white rounded-lg hover:bg-[#4E4E37] shadow-xs flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0"
            title="Paper, Map Scale & Export"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={() => { void handleToggleUiMode('elder'); }}
            className="px-2 py-1.5 text-[10px] md:text-xs font-bold bg-[#FAF9F5] border border-[#D6D6CF] rounded-lg text-[#5A5A40] hover:bg-white transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            title="Switch to Simple Guided Mode (large text, step-by-step, Canvas only)"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden 2xl:inline">Simple View</span>
          </button>

          {/* Google Auth Login Widget */}
          <div className="ml-0.5 pl-1.5 border-l border-[#D6D6CF] shrink-0">
            {renderAuthWidget(true)}
          </div>
        </div>
      </header>

      {/* Simplified Dual Section Grid */}
      <div className="flex flex-col md:flex-row flex-1 overflow-y-auto md:overflow-hidden p-4 gap-4">
        
        {/* Interactive Survey Control Settings on Left (Spacious & Simplified) */}
        <div className="w-full md:w-[340px] flex flex-col gap-4 md:overflow-y-auto pr-1 shrink-0 h-auto md:h-full">
          
          {workspaceTab === 'map' ? (
            <>
              {/* Philippine Cadastral Geodetic Tie Point Selector (Controlled by Super Admin kill-switch) */}
              {tiePointsFeatureEnabled && (
                <PhilippineTiePointSelector
                  activeSelection={activeTiePointSelection}
                  onSelect={handleSelectTiePoint}
                  onClear={handleClearTiePoint}
                />
              )}

              {/* Point 1 (P.O.B.) Geographic Anchor Box */}
              <div className="bg-[#EBEBE3] border border-[#D6D6CF] rounded-2xl p-4 space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-[#5A5A40] uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-amber-700" /> Point 1 (P.O.B.) Anchor
                  </span>
                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    disabled={isMapSearching}
                    className="text-[10px] font-bold bg-[#5A5A40] text-white hover:bg-[#4E4E37] px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    title="Detect current device GPS location"
                  >
                    <Navigation className="w-3 h-3" /> GPS
                  </button>
                </div>

                {activeTiePointSelection && (
                  <div className="bg-amber-100/90 border border-amber-300 rounded-xl p-2 text-xs text-amber-950 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs">⚓</span>
                      <div className="truncate leading-tight">
                        <span className="font-bold text-[11px] block truncate text-amber-950">
                          {activeTiePointSelection.tiePoint.name}
                        </span>
                        <span className="text-[9px] text-amber-800 block truncate">
                          {activeTiePointSelection.municipality}, {activeTiePointSelection.province}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearTiePoint}
                      className="text-[9px] text-amber-800 hover:text-red-700 font-bold ml-2 underline cursor-pointer shrink-0"
                    >
                      Reset
                    </button>
                  </div>
                )}

                {/* Address Lookup Form */}
                <form onSubmit={handleGeocodeSearch} className="space-y-1.5">
                  <label className="text-[9px] text-[#7A7A6F] font-bold uppercase tracking-wide block">Search Address / Place</label>
                  <div className="flex items-center gap-1.5">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[#7A7A6F]" />
                      <input
                        type="text"
                        value={mapSearchQuery}
                        onChange={(e) => setMapSearchQuery(e.target.value)}
                        placeholder="Barangay, City, or Street..."
                        className="w-full bg-white border border-[#D6D6CF] rounded-xl pl-8 pr-2 py-1.5 text-xs font-bold text-[#2C2C24] placeholder:text-[#ADADA6] focus:outline-none focus:border-[#5A5A40]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isMapSearching}
                      className="bg-[#5A5A40] hover:bg-[#4E4E37] text-white px-3 py-1.5 rounded-xl text-xs font-bold uppercase transition-colors shrink-0 flex items-center gap-1 disabled:opacity-50 cursor-pointer shadow-xs"
                    >
                      {isMapSearching ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : 'Find'}
                    </button>
                  </div>
                </form>

                {/* Manual Lat / Lng inputs */}
                <form onSubmit={handleManualCoordSubmit} className="space-y-2 pt-2 border-t border-[#D6D6CF]/60">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[9px] text-[#7A7A6F] font-bold uppercase tracking-wide block">Latitude (°N)</label>
                      <input
                        type="number"
                        step="any"
                        value={latInput}
                        onChange={(e) => setLatInput(e.target.value)}
                        className="w-full bg-white border border-[#D6D6CF] rounded-lg px-2 py-1.5 text-xs font-mono font-bold text-[#2C2C24] focus:outline-none focus:border-[#5A5A40]"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] text-[#7A7A6F] font-bold uppercase tracking-wide block">Longitude (°E)</label>
                      <input
                        type="number"
                        step="any"
                        value={lngInput}
                        onChange={(e) => setLngInput(e.target.value)}
                        className="w-full bg-white border border-[#D6D6CF] rounded-lg px-2 py-1.5 text-xs font-mono font-bold text-[#2C2C24] focus:outline-none focus:border-[#5A5A40]"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full bg-white hover:bg-[#F5F5F0] text-[#5A5A40] border border-[#D6D6CF] py-1.5 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    Set Coordinates Manually
                  </button>
                </form>

                {mapSearchError && (
                  <div className="text-[10px] bg-rose-50 border border-rose-200 text-rose-800 p-2 rounded-xl flex items-start gap-1.5 leading-tight font-medium">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-600" />
                    <span>{mapSearchError}</span>
                  </div>
                )}

                {mapSearchSuccess && (
                  <div className="text-[10px] bg-emerald-50 border border-emerald-200 text-emerald-800 p-2 rounded-xl flex items-start gap-1.5 leading-tight font-medium">
                    <Check className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-600" />
                    <span>{mapSearchSuccess}</span>
                  </div>
                )}
              </div>

              {/* Map Layers & Style Controls Box */}
              <div className="bg-[#EBEBE3] border border-[#D6D6CF] rounded-2xl p-4 space-y-3 shadow-xs">
                <span className="text-[10px] font-black text-[#5A5A40] uppercase tracking-wider flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#5A5A40]" /> Map Layers & Custom Toggles
                </span>

                {/* Map Type Selector */}
                <div className="grid grid-cols-2 gap-1 bg-white p-1 rounded-xl border border-[#D6D6CF]">
                  {(['satellite', 'roadmap'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setMapSettings({ ...mapSettings, mapType: type })}
                      className={`py-1 text-xs font-black capitalize rounded-lg transition-all cursor-pointer ${
                        mapSettings.mapType === type
                          ? 'bg-[#5A5A40] text-white shadow-2xs'
                          : 'text-[#7A7A6F] hover:text-[#2C2C24]'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>

                {/* Feature Toggle Switches */}
                <div className="space-y-2 pt-1 font-bold text-xs text-[#2C2C24]">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="flex items-center gap-2">
                      {mapSettings.showRoads ? <Eye className="w-3.5 h-3.5 text-emerald-700" /> : <EyeOff className="w-3.5 h-3.5 text-[#7A7A6F]" />}
                      Roads & Street Grid
                    </span>
                    <input
                      type="checkbox"
                      checked={mapSettings.showRoads}
                      onChange={(e) => setMapSettings({ ...mapSettings, showRoads: e.target.checked })}
                      className="rounded border-[#D6D6CF] text-[#5A5A40] focus:ring-0 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="flex items-center gap-2">
                      {mapSettings.showLabels ? <Eye className="w-3.5 h-3.5 text-emerald-700" /> : <EyeOff className="w-3.5 h-3.5 text-[#7A7A6F]" />}
                      Place & City Labels
                    </span>
                    <input
                      type="checkbox"
                      checked={mapSettings.showLabels}
                      onChange={(e) => setMapSettings({ ...mapSettings, showLabels: e.target.checked })}
                      className="rounded border-[#D6D6CF] text-[#5A5A40] focus:ring-0 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="flex items-center gap-2">
                      {mapSettings.showCornerMarkers ? <Eye className="w-3.5 h-3.5 text-emerald-700" /> : <EyeOff className="w-3.5 h-3.5 text-[#7A7A6F]" />}
                      Corner Markers (Points)
                    </span>
                    <input
                      type="checkbox"
                      checked={mapSettings.showCornerMarkers}
                      onChange={(e) => setMapSettings({ ...mapSettings, showCornerMarkers: e.target.checked })}
                      className="rounded border-[#D6D6CF] text-[#5A5A40] focus:ring-0 cursor-pointer"
                    />
                  </label>
                </div>

                {/* Polygon Fill Opacity & Stroke Color */}
                <div className="space-y-2.5 pt-2 border-t border-[#D6D6CF]/60">
                  <div>
                    <div className="flex justify-between text-xs font-bold text-[#7A7A6F] mb-1">
                      <span>Fill Opacity</span>
                      <span className="font-mono text-[#2C2C24]">{Math.round(mapSettings.fillOpacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={mapSettings.fillOpacity}
                      onChange={(e) => setMapSettings({ ...mapSettings, fillOpacity: parseFloat(e.target.value) })}
                      className="w-full accent-[#5A5A40] bg-white rounded-lg cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-bold text-[#7A7A6F] mb-1.5">
                      <span>Boundary Line Color</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {['#EF4444', '#F59E0B', '#10B981', '#0EA5E9', '#EC4899', '#5A5A40', '#2C2C24'].map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setMapSettings({ ...mapSettings, strokeColor: color, fillColor: color })}
                          className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                            mapSettings.strokeColor === color ? 'scale-110 border-[#2C2C24] shadow-md' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#D6D6CF]/60">
                    <button
                      type="button"
                      onClick={handleDownloadKML}
                      className="w-full py-2 px-3 bg-[#5A5A40] hover:bg-[#494933] text-white rounded-xl text-xs font-black transition-colors flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                      title="Export georeferenced parcel polygon, courses, and corner markers for Google Earth"
                    >
                      <Globe className="w-3.5 h-3.5 shrink-0" />
                      <span>Save as KML (.kml)</span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : null}

          {workspaceTab === 'canvas' && (
            <>


              {/* Plot Doctor & Auto-Correction Station */}
              {segments.length > 0 && (() => {
                const visibleSegments = segments.filter(s => !s.isHidden);
                const activeTargetIds = (
                  selectedSegmentIds.length > 0
                    ? selectedSegmentIds
                    : selectedSegmentId
                      ? [selectedSegmentId]
                      : []
                ).filter(id => visibleSegments.some(s => s.id === id));
                const selectedCourseNumbers = activeTargetIds
                  .map(id => visibleSegments.findIndex(s => s.id === id) + 1)
                  .filter(num => num > 0);
                const hasLineSelected = activeTargetIds.length > 0;
                const isClosedCleanly = statistics.closureDistance < 0.001;
                const smartSuggestions =
                  hasLineSelected && !isClosedCleanly && visibleSegments.length >= 2
                    ? diagnoseSpecificSegmentsCorrections(singleLot, activeTargetIds)
                    : [];
                const parsedDeg = parseFloat(degreeShiftInput);
                const parsedDelta = parseFloat(distanceDeltaInput);
                const parsedScale = parseFloat(distanceScaleInput);
                const isSpecificMode = hasLineSelected && doctorMode === 'specific';

                return (
                <div className="bg-amber-50/50 border border-amber-300 rounded-2xl p-4 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black text-amber-800 uppercase tracking-widest flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 animate-pulse text-amber-700" />
                      <span>Plot Correction Doctor</span>
                    </span>
                    <span
                      className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        isSpecificMode
                          ? isClosedCleanly
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                          : 'text-amber-700 bg-amber-100'
                      }`}
                    >
                      {isSpecificMode
                        ? isClosedCleanly
                          ? 'Closed ✓'
                          : `Gap: ${statistics.closureDistance.toFixed(2)} ${currentLotUnit}`
                        : plotVariants.length > 0
                          ? `Variant ${activeVariantIndex + 1} of ${plotVariants.length}`
                          : 'Calculated'}
                    </span>
                  </div>

                  {/* Option Switcher inside Plot Correction Doctor — ONLY shown when a specific line is selected */}
                  {hasLineSelected && (
                    <div className="grid grid-cols-2 gap-1 bg-amber-100/70 p-1 rounded-xl border border-amber-200 animate-in fade-in duration-150">
                      <button
                        type="button"
                        onClick={() => setDoctorMode('variants')}
                        className={`py-1.5 px-2 rounded-lg text-[9.5px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                          !isSpecificMode
                            ? 'bg-white text-amber-950 shadow-2xs'
                            : 'text-amber-800 hover:bg-white/50'
                        }`}
                      >
                        Variants &amp; AI
                      </button>
                      <button
                        type="button"
                        onClick={() => setDoctorMode('specific')}
                        className={`py-1.5 px-2 rounded-lg text-[9.5px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1 ${
                          isSpecificMode
                            ? 'bg-white text-amber-950 shadow-2xs'
                            : 'text-amber-800 hover:bg-white/50'
                        }`}
                      >
                        <span>Specific Line</span>
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[8.5px] font-mono ${
                            isSpecificMode
                              ? 'bg-amber-600 text-white'
                              : 'bg-amber-600/90 text-white'
                          }`}
                        >
                          {selectedCourseNumbers.length === 1
                            ? `#${selectedCourseNumbers[0]}`
                            : selectedCourseNumbers.length}
                        </span>
                      </button>
                    </div>
                  )}

                  {!isSpecificMode ? (
                    <>
                      {/* Toggle Selector for Variants if they exist */}
                      {plotVariants.length > 0 ? (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-1 bg-white p-1 rounded-xl border border-amber-200 shadow-3xs">
                            <button
                              onClick={() => {
                                const nextIdx = (activeVariantIndex - 1 + plotVariants.length) % plotVariants.length;
                                handleSelectVariant(nextIdx);
                              }}
                              className="px-2 py-1 text-[10px] font-black text-amber-800 hover:bg-amber-100 rounded-lg transition-colors shrink-0"
                              title="Previous Plot Variation"
                            >
                              ← Prev
                            </button>
                            
                            <span className="text-[10px] font-black text-amber-950 truncate max-w-[150px] text-center px-1">
                              {plotVariants[activeVariantIndex]?.name}
                            </span>

                            <button
                              type="button"
                              onClick={() => {
                                const nextIdx = (activeVariantIndex + 1) % plotVariants.length;
                                handleSelectVariant(nextIdx);
                              }}
                              className="px-2 py-1 text-[10px] font-black text-amber-800 hover:bg-amber-100 rounded-lg transition-colors shrink-0"
                              title="Next Plot Variation (Check next interpretation)"
                            >
                              Next →
                            </button>
                          </div>

                          {/* Variation description */}
                          <p className="text-[10px] text-amber-800/80 leading-relaxed bg-white/50 p-2 rounded-xl border border-amber-100/60 italic font-medium">
                            {plotVariants[activeVariantIndex]?.description}
                          </p>

                          {/* Manual trigger to update variants for custom edited lines */}
                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={handleGenerateVariantsForCurrent}
                              className="text-[8px] font-bold text-amber-700 hover:text-amber-900 border border-amber-300 hover:bg-amber-100/50 px-2 py-0.5 rounded transition-all"
                            >
                              Reset Variations for Current Edits
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-2">
                          <button
                            type="button"
                            onClick={handleGenerateVariantsForCurrent}
                            className="py-1 px-3 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all"
                          >
                            Diagnose & Generate Plot Variants
                          </button>
                        </div>
                      )}

                      {/* AI Prompt Refinement Box - Directly beneath the variants for easy access */}
                      <div className="border-t border-amber-200/60 pt-2.5 space-y-1.5">
                        <span className="text-[8px] font-bold text-violet-800 uppercase tracking-widest block flex items-center gap-1">
                          <Sparkles className="w-2.5 h-2.5 text-violet-700" />
                          <span>AI Prompt Redo / Tweak Guidelines</span>
                        </span>
                        
                        <p className="text-[9px] text-[#7A7A6F] leading-tight">
                          If the scan was incorrect, define the correction below and trigger re-parsing:
                        </p>

                        <div className="flex gap-1">
                          <input
                            type="text"
                            value={refineFocus}
                            onChange={(e) => setRefineFocus(e.target.value)}
                            placeholder="e.g. 'remove initial segment', 'distance is in feet'"
                            className="flex-1 bg-white border border-violet-300 rounded-lg px-2 py-1 text-[10px] text-violet-950 font-medium placeholder-slate-400 outline-none focus:ring-1 focus:ring-violet-500"
                          />
                          {refineFocus && (
                            <button
                              type="button"
                              onClick={() => setRefineFocus('')}
                              className="px-1.5 bg-slate-100 hover:bg-slate-200 text-slate-500 rounded-md text-[9px] font-bold shrink-0"
                            >
                              Clear
                            </button>
                          )}
                        </div>

                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              if (scanFiles.length > 0) {
                                await handleAnalyzeQueuedDocuments();
                              } else if (deedDescription) {
                                await handleAIRunDeedParser();
                              } else {
                                showToast("To refine, please copy deed description or upload a document page first.");
                              }
                            }}
                            disabled={isExtractingText || isParsingDeed || (!scanFiles.length && !deedDescription)}
                            className="flex-1 py-1 bg-violet-700 hover:bg-violet-800 disabled:bg-violet-300 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-0.5"
                          >
                            {isParsingDeed ? "Refining..." : "Re-Scan with AI Focus"}
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    /* Specific Line Corrector inside Plot Correction Doctor */
                    <div className="bg-white/95 border border-amber-200 rounded-xl p-3 space-y-2.5 shadow-2xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setIsMultiSelectMode(prev => !prev)}
                          className={`px-2 py-1 rounded-lg text-[9px] font-extrabold border transition-colors cursor-pointer ${
                            isMultiSelectMode
                              ? 'bg-amber-600 border-amber-700 text-white shadow-2xs'
                              : 'bg-[#FAF9F5] border-[#D6D6CF] text-[#5A5A40] hover:bg-amber-50'
                          }`}
                          title="Toggle Multi-Select mode so every click adds or removes lines"
                        >
                          {isMultiSelectMode ? '✓ Multi-Select ON' : 'Multi-Select Lines'}
                        </button>
                        <button
                          type="button"
                          onClick={handleSelectAllSegments}
                          className="px-2 py-1 rounded-lg text-[9px] font-bold bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#D6D6CF] text-[#5A5A40] transition-colors cursor-pointer"
                          title="Select all visible boundary lines"
                        >
                          Select All
                        </button>
                        {activeTargetIds.length > 0 && (
                          <button
                            type="button"
                            onClick={handleClearSegmentSelection}
                            className="px-2 py-1 rounded-lg text-[9px] font-bold bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 transition-colors cursor-pointer"
                            title="Deselect lines and return to normal Doctor view"
                          >
                            Deselect ({activeTargetIds.length})
                          </button>
                        )}
                      </div>

                      {/* Course details header */}
                      {selectedCourseNumbers.length === 1 ? (() => {
                        const targetSeg = visibleSegments[selectedCourseNumbers[0] - 1];
                        return (
                          <div className="text-[9.5px] text-amber-950 font-medium bg-amber-50/80 p-2 rounded-lg border border-amber-200/60 leading-snug">
                            Target: <strong>Course #{selectedCourseNumbers[0]}</strong>
                            {targetSeg && (
                              <span className="font-mono text-amber-800 text-[9px] ml-1">
                                ({targetSeg.bearing}, {targetSeg.distance} {targetSeg.unit})
                              </span>
                            )}
                            <span className="block text-[8.5px] text-[#7A7A6F] mt-0.5">
                              Adjust quadrant, degrees, or measurements below — unselected lines stay untouched.
                            </span>
                          </div>
                        );
                      })() : (
                        <div className="text-[9.5px] text-amber-950 font-medium bg-amber-50/80 p-2 rounded-lg border border-amber-200/60 leading-snug">
                          Target: <strong>Courses {selectedCourseNumbers.map(n => `#${n}`).join(', ')}</strong> ({selectedCourseNumbers.length} lines)
                          <span className="block text-[8.5px] text-[#7A7A6F] mt-0.5">
                            Adjusting multiple lines simultaneously — unselected lines stay untouched.
                          </span>
                        </div>
                      )}

                      {/* Quick Course Line Switcher when multiple lines exist */}
                      {visibleSegments.length > 1 && (
                        <div className="space-y-1">
                          <span className="text-[8.5px] font-black uppercase tracking-wider text-[#7A7A6F] block">
                            Switch Selected Line
                          </span>
                          <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                            {visibleSegments.map((seg, vIdx) => {
                              const courseNum = vIdx + 1;
                              const isChosen = activeTargetIds.includes(seg.id);
                              return (
                                <button
                                  key={seg.id}
                                  type="button"
                                  onClick={(e) => {
                                    const additive = isMultiSelectMode || e.shiftKey;
                                    if (additive) {
                                      handleToggleSegmentSelection(seg.id, true);
                                    } else if (isChosen && activeTargetIds.length === 1) {
                                      handleClearSegmentSelection();
                                    } else {
                                      setSelectedSegmentId(seg.id);
                                      setSelectedSegmentIds([seg.id]);
                                      setDoctorMode('specific');
                                    }
                                  }}
                                  className={`px-2 py-0.5 rounded-md text-[9.5px] font-mono font-bold border transition-colors cursor-pointer ${
                                    isChosen
                                      ? 'bg-amber-600 border-amber-700 text-white shadow-2xs'
                                      : 'bg-[#FAF9F5] border-[#D6D6CF] text-[#5A5A40] hover:bg-amber-50'
                                  }`}
                                  title={`Course #${courseNum}: ${seg.bearing}, ${seg.distance} ${seg.unit}`}
                                >
                                  #{courseNum}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* 3 Sub-Tabs: Smart Fix | Direction & ° | Measurements */}
                      <div className="grid grid-cols-3 gap-1 bg-[#F5F5F0] p-0.5 rounded-lg border border-[#D6D6CF]">
                        {[
                          { id: 'smart' as const, label: 'Auto Fix' },
                          { id: 'bearing' as const, label: 'Dir & °' },
                          { id: 'measure' as const, label: 'Length / Unit' }
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setCorrectorTab(tab.id)}
                            className={`py-1 rounded-md text-[9px] font-extrabold transition-colors cursor-pointer ${
                              correctorTab === tab.id
                                ? 'bg-[#5A5A40] text-white shadow-2xs'
                                : 'text-[#5A5A40] hover:bg-white/80'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      {/* TAB 1: SMART DIAGNOSIS & AUTO-CLOSE */}
                      {correctorTab === 'smart' && (
                        <div className="space-y-1.5">
                          {activeTargetIds.length === 0 ? (
                            <div className="text-[9px] text-[#7A7A6F] bg-[#FAF9F5] border border-[#D6D6CF]/70 rounded-lg p-2 text-center">
                              Select 1 or more lines above to diagnose Direction, Degrees, Measurement, or Closure fixes.
                            </div>
                          ) : isClosedCleanly ? (
                            <div className="text-[9px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2 leading-snug">
                              Lot closes cleanly. Switch to <strong>Dir &amp; °</strong> or <strong>Length / Unit</strong> to edit selected line(s) directly.
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              {smartSuggestions.map((s) => (
                                <button
                                  key={s.id}
                                  type="button"
                                  onClick={() =>
                                    handleApplySpecificLotResult(
                                      s.lot,
                                      `${s.title} applied to ${formatTargetCourseLabel(activeTargetIds)} only — gap ${s.beforeClosure.toFixed(2)} → ${s.afterClosure.toFixed(2)} ${currentLotUnit}.`,
                                      s.id
                                    )
                                  }
                                  className="w-full text-left p-2 rounded-lg border border-amber-200 bg-amber-50/50 hover:bg-amber-100/70 transition-colors cursor-pointer flex items-center justify-between gap-2"
                                  title={s.detail}
                                >
                                  <div className="min-w-0">
                                    <span className="text-[9.5px] font-black text-[#2C2C24] block truncate">
                                      {s.title}
                                    </span>
                                    <span className="text-[8.5px] text-[#7A7A6F] block">
                                      Gap: {s.beforeClosure.toFixed(2)} → <strong className="text-amber-900">{s.afterClosure.toFixed(2)} {currentLotUnit}</strong>
                                    </span>
                                  </div>
                                  <span className="px-2 py-0.5 bg-amber-600 text-white rounded text-[8.5px] font-black uppercase shrink-0">
                                    Apply
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}

                          {!isClosedCleanly && visibleSegments.length >= 3 && (
                            <button
                              type="button"
                              onClick={handleApplyCompassAdjustment}
                              className="w-full py-1 px-2 bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#D6D6CF] text-[#5A5A40] rounded-lg text-[9px] font-bold transition-colors cursor-pointer"
                              title="Distribute closure error proportionally across all visible lines"
                            >
                              Or Adjust All Lines (Bowditch Rule)
                            </button>
                          )}
                        </div>
                      )}

                      {/* TAB 2: DIRECT DIRECTION & DEGREES */}
                      {correctorTab === 'bearing' && (
                        <div className="space-y-2">
                          <div className="space-y-1">
                            <span className="text-[8.5px] font-black uppercase tracking-wider text-[#7A7A6F] block">
                              Direction Quadrant (Selected Only)
                            </span>
                            <div className="grid grid-cols-3 gap-1">
                              <button
                                type="button"
                                disabled={activeTargetIds.length === 0}
                                onClick={() => handleFlipSelectedDirection('ns')}
                                className="py-1 px-1.5 bg-[#FAF9F5] hover:bg-amber-50 disabled:opacity-40 border border-[#D6D6CF] rounded-lg text-[9px] font-extrabold text-[#2C2C24] cursor-pointer disabled:cursor-not-allowed"
                              >
                                Flip N ↔ S
                              </button>
                              <button
                                type="button"
                                disabled={activeTargetIds.length === 0}
                                onClick={() => handleFlipSelectedDirection('ew')}
                                className="py-1 px-1.5 bg-[#FAF9F5] hover:bg-amber-50 disabled:opacity-40 border border-[#D6D6CF] rounded-lg text-[9px] font-extrabold text-[#2C2C24] cursor-pointer disabled:cursor-not-allowed"
                              >
                                Flip E ↔ W
                              </button>
                              <button
                                type="button"
                                disabled={activeTargetIds.length === 0}
                                onClick={() => handleFlipSelectedDirection('reverse')}
                                className="py-1 px-1.5 bg-[#FAF9F5] hover:bg-amber-50 disabled:opacity-40 border border-[#D6D6CF] rounded-lg text-[9px] font-extrabold text-[#2C2C24] cursor-pointer disabled:cursor-not-allowed"
                              >
                                Reverse 180°
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1 pt-1 border-t border-[#EBEBE3]">
                            <span className="text-[8.5px] font-black uppercase tracking-wider text-[#7A7A6F] block">
                              Rotate / Adjust Degrees (Selected Only)
                            </span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="any"
                                value={degreeShiftInput}
                                onChange={(e) => setDegreeShiftInput(e.target.value)}
                                placeholder="Deg"
                                className="w-16 bg-[#F5F5F0] border border-[#D6D6CF] rounded-lg px-2 py-1 text-[10px] font-mono font-bold text-[#2C2C24] text-center outline-none focus:border-amber-500"
                              />
                              <button
                                type="button"
                                disabled={activeTargetIds.length === 0 || isNaN(parsedDeg) || parsedDeg === 0}
                                onClick={() => handleRotateSelectedDegrees(-Math.abs(parsedDeg))}
                                className="flex-1 py-1 bg-[#FAF9F5] hover:bg-amber-50 disabled:opacity-40 border border-[#D6D6CF] rounded-lg text-[9px] font-extrabold text-[#2C2C24] cursor-pointer disabled:cursor-not-allowed"
                              >
                                −{isNaN(parsedDeg) ? 0 : Math.abs(parsedDeg)}°
                              </button>
                              <button
                                type="button"
                                disabled={activeTargetIds.length === 0 || isNaN(parsedDeg) || parsedDeg === 0}
                                onClick={() => handleRotateSelectedDegrees(Math.abs(parsedDeg))}
                                className="flex-1 py-1 bg-amber-600 hover:bg-amber-700 disabled:bg-amber-200 text-white rounded-lg text-[9px] font-extrabold cursor-pointer disabled:cursor-not-allowed"
                              >
                                +{isNaN(parsedDeg) ? 0 : Math.abs(parsedDeg)}°
                              </button>
                            </div>
                            <div className="grid grid-cols-3 gap-1 pt-0.5">
                              <button
                                type="button"
                                disabled={activeTargetIds.length === 0}
                                onClick={() => handleRotateSelectedDegrees(-90)}
                                className="py-1 bg-[#FAF9F5] hover:bg-amber-50 disabled:opacity-40 border border-[#D6D6CF] rounded-lg text-[8.5px] font-bold text-[#5A5A40] cursor-pointer disabled:cursor-not-allowed"
                              >
                                Rotate −90°
                              </button>
                              <button
                                type="button"
                                disabled={activeTargetIds.length === 0}
                                onClick={() => handleRotateSelectedDegrees(90)}
                                className="py-1 bg-[#FAF9F5] hover:bg-amber-50 disabled:opacity-40 border border-[#D6D6CF] rounded-lg text-[8.5px] font-bold text-[#5A5A40] cursor-pointer disabled:cursor-not-allowed"
                              >
                                Rotate +90°
                              </button>
                              <button
                                type="button"
                                disabled={activeTargetIds.length === 0}
                                onClick={handleComplementSelectedAngle}
                                className="py-1 bg-[#FAF9F5] hover:bg-amber-50 disabled:opacity-40 border border-[#D6D6CF] rounded-lg text-[8.5px] font-bold text-[#5A5A40] cursor-pointer disabled:cursor-not-allowed"
                                title="Swap angle within quadrant to 90° minus angle"
                              >
                                90°−θ Swap
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* TAB 3: DIRECT MEASUREMENTS & UNITS */}
                      {correctorTab === 'measure' && (
                        <div className="space-y-2">
                          <div className="space-y-1">
                            <span className="text-[8.5px] font-black uppercase tracking-wider text-[#7A7A6F] block">
                              Offset Distance ± (Selected Only)
                            </span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="any"
                                value={distanceDeltaInput}
                                onChange={(e) => setDistanceDeltaInput(e.target.value)}
                                placeholder="Len"
                                className="w-16 bg-[#F5F5F0] border border-[#D6D6CF] rounded-lg px-2 py-1 text-[10px] font-mono font-bold text-[#2C2C24] text-center outline-none focus:border-amber-500"
                              />
                              <button
                                type="button"
                                disabled={activeTargetIds.length === 0 || isNaN(parsedDelta) || parsedDelta === 0}
                                onClick={() =>
                                  handleAdjustSelectedMeasurement(
                                    { distanceDelta: -Math.abs(parsedDelta) },
                                    `Subtracted ${Math.abs(parsedDelta)} ${currentLotUnit}`
                                  )
                                }
                                className="flex-1 py-1 bg-[#FAF9F5] hover:bg-amber-50 disabled:opacity-40 border border-[#D6D6CF] rounded-lg text-[9px] font-extrabold text-[#2C2C24] cursor-pointer disabled:cursor-not-allowed"
                              >
                                −{isNaN(parsedDelta) ? 0 : Math.abs(parsedDelta)}
                              </button>
                              <button
                                type="button"
                                disabled={activeTargetIds.length === 0 || isNaN(parsedDelta) || parsedDelta === 0}
                                onClick={() =>
                                  handleAdjustSelectedMeasurement(
                                    { distanceDelta: Math.abs(parsedDelta) },
                                    `Added +${Math.abs(parsedDelta)} ${currentLotUnit}`
                                  )
                                }
                                className="flex-1 py-1 bg-amber-600 hover:bg-amber-700 disabled:bg-amber-200 text-white rounded-lg text-[9px] font-extrabold cursor-pointer disabled:cursor-not-allowed"
                              >
                                +{isNaN(parsedDelta) ? 0 : Math.abs(parsedDelta)}
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1 pt-1 border-t border-[#EBEBE3]">
                            <span className="text-[8.5px] font-black uppercase tracking-wider text-[#7A7A6F] block">
                              Scale Distance × (Selected Only)
                            </span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="any"
                                value={distanceScaleInput}
                                onChange={(e) => setDistanceScaleInput(e.target.value)}
                                placeholder="Scale"
                                className="w-16 bg-[#F5F5F0] border border-[#D6D6CF] rounded-lg px-2 py-1 text-[10px] font-mono font-bold text-[#2C2C24] text-center outline-none focus:border-amber-500"
                              />
                              <button
                                type="button"
                                disabled={activeTargetIds.length === 0 || isNaN(parsedScale) || parsedScale <= 0}
                                onClick={() =>
                                  handleAdjustSelectedMeasurement(
                                    { distanceScale: parsedScale },
                                    `Scaled length ×${parsedScale}`
                                  )
                                }
                                className="flex-1 py-1 bg-[#5A5A40] hover:bg-[#4E4E37] disabled:opacity-40 text-white rounded-lg text-[9px] font-extrabold cursor-pointer disabled:cursor-not-allowed"
                              >
                                Apply ×Scale
                              </button>
                            </div>
                            <div className="grid grid-cols-4 gap-1 pt-0.5">
                              {[
                                { label: '÷10', scale: 0.1 },
                                { label: '×10', scale: 10 },
                                { label: 'ft→m', scale: 0.3048 },
                                { label: 'm→ft', scale: 3.28084 }
                              ].map((preset) => (
                                <button
                                  key={preset.label}
                                  type="button"
                                  disabled={activeTargetIds.length === 0}
                                  onClick={() =>
                                    handleAdjustSelectedMeasurement(
                                      { distanceScale: preset.scale },
                                      `Scaled (${preset.label})`
                                    )
                                  }
                                  className="py-1 bg-[#FAF9F5] hover:bg-amber-50 disabled:opacity-40 border border-[#D6D6CF] rounded-lg text-[8.5px] font-bold text-[#5A5A40] cursor-pointer disabled:cursor-not-allowed"
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1 pt-1 border-t border-[#EBEBE3]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[8.5px] font-black uppercase tracking-wider text-[#7A7A6F]">
                                Unit (Selected Only)
                              </span>
                              <label className="flex items-center gap-1 text-[8.5px] font-semibold text-[#5A5A40] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={convertUnitOnChange}
                                  onChange={(e) => setConvertUnitOnChange(e.target.checked)}
                                  className="w-3 h-3 accent-[#5A5A40]"
                                />
                                <span>Convert values</span>
                              </label>
                            </div>
                            <div className="grid grid-cols-2 gap-1">
                              <button
                                type="button"
                                disabled={activeTargetIds.length === 0}
                                onClick={() =>
                                  handleAdjustSelectedMeasurement(
                                    { unit: 'm', convertDistanceForUnit: convertUnitOnChange },
                                    convertUnitOnChange ? 'Converted unit to meters (m)' : 'Set unit label to m'
                                  )
                                }
                                className="py-1 bg-[#FAF9F5] hover:bg-amber-50 disabled:opacity-40 border border-[#D6D6CF] rounded-lg text-[9px] font-extrabold text-[#2C2C24] cursor-pointer disabled:cursor-not-allowed"
                              >
                                Set Unit → m
                              </button>
                              <button
                                type="button"
                                disabled={activeTargetIds.length === 0}
                                onClick={() =>
                                  handleAdjustSelectedMeasurement(
                                    { unit: 'ft', convertDistanceForUnit: convertUnitOnChange },
                                    convertUnitOnChange ? 'Converted unit to feet (ft)' : 'Set unit label to ft'
                                  )
                                }
                                className="py-1 bg-[#FAF9F5] hover:bg-amber-50 disabled:opacity-40 border border-[#D6D6CF] rounded-lg text-[9px] font-extrabold text-[#2C2C24] cursor-pointer disabled:cursor-not-allowed"
                              >
                                Set Unit → ft
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                );
              })()}

              {/* Precise Course List (Active boundaries with collapsible Add Boundary Line at bottom) */}
              <div className="bg-[#EBEBE3] border border-[#D6D6CF] rounded-2xl p-4 flex flex-col gap-2.5 shadow-sm">
                <div className="flex justify-between items-center pb-1 border-b border-[#D6D6CF]/60">
                  <span className="text-[10px] font-black uppercase text-[#7A7A6F] tracking-widest">
                    Active Boundaries ({segments.filter(s => !s.isHidden).length})
                  </span>
                  
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setBulkError(null);
                        const nextShow = !showBulkPasteArea;
                        setShowBulkPasteArea(nextShow);
                        if (nextShow) {
                          setBulkText(getFormattedActiveBoundariesText(segments));
                        }
                      }}
                      className={`text-[9px] font-extrabold px-2 py-0.5 rounded-md border transition-all ${showBulkPasteArea ? 'bg-amber-100 border-amber-400 text-amber-900' : 'bg-white border-[#D6D6CF] text-[#5A5A40] hover:bg-slate-50'}`}
                      title="Copy formatted text rows, or paste bulk boundaries"
                    >
                      📋 Copy/Paste Text Lines
                    </button>
                    {segments.length > 0 && (
                      <button 
                        onClick={handleClearAll}
                        className="text-[10px] font-black text-rose-700 bg-white/85 border border-rose-200 hover:bg-rose-50 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                      >
                        Clear All
                      </button>
                    )}
                  </div>
                </div>

                {showBulkPasteArea && (
                  <div className="bg-white/95 border border-[#D6D6CF]/60 rounded-xl p-3 space-y-2 animate-in fade-in slide-in-from-top-1 duration-150">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-black uppercase text-[#5A5A40] tracking-wide">
                        Copy or Paste Raw Lines
                      </span>
                      {segments.length > 0 && (
                        <button
                          type="button"
                          onClick={handleCopyAllBoundaries}
                          className="text-[9px] font-extrabold text-[#5A5A40] hover:text-[#2C2C24] flex items-center gap-1 bg-[#FAF9F5] border border-[#D6D6CF] px-2 py-0.5 rounded-md transition-colors animate-pulse"
                        >
                          {bulkSuccess ? '✓ Copied!' : '📋 Copy All Formatted'}
                        </button>
                      )}
                    </div>
                    
                    <p className="text-[9px] text-[#7A7A6F] leading-tight">
                      Click the box to highlight all text. Copy to save, or replace to change lines. E.g:
                      <code className="text-[8px] font-semibold font-mono text-slate-800 bg-slate-100 px-1 py-0.5 rounded block mt-1">
                        N 72° 15&apos; 00&quot; E, 120.00 ft
                      </code>
                    </p>

                    <textarea
                      value={bulkText}
                      onChange={(e) => setBulkText(e.target.value)}
                      onFocus={(e) => e.target.select()}
                      onClick={(e) => (e.target as HTMLTextAreaElement).select()}
                      placeholder="Paste your lines here...&#10;e.g.&#10;N 72° 15' 00&quot; E, 120.00 ft&#10;S 17° 45' 00&quot; E, 85.00 ft"
                      className="w-full bg-[#FAF9F5]/80 border border-[#D6D6CF] rounded-lg p-2 font-mono text-[10px] text-zinc-900 h-28 focus:outline-none focus:ring-1 focus:ring-[#5A5A40]"
                    />

                    {bulkError && (
                      <p className="text-[9px] font-bold text-rose-700 leading-tight bg-rose-50 border border-rose-100 p-1.5 rounded-md">
                        ⚠️ {bulkError}
                      </p>
                    )}
                    {bulkSuccess && !bulkError && (
                      <p className="text-[9px] font-bold text-emerald-800 bg-emerald-50 border border-[#D6D6CF] p-1.5 rounded-md">
                        ✓ Success! Action completed.
                      </p>
                    )}

                    <div className="flex gap-1.5 justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setShowBulkPasteArea(false);
                          setConfirmBulkOverwrite(false);
                          setBulkError(null);
                        }}
                        className="px-2.5 py-1 text-[9px] font-bold text-[#5A5A40] hover:bg-slate-50 border border-[#D6D6CF] rounded-lg transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmBulkOverwrite(false);
                          handleImportPastedBoundariesText(false);
                        }}
                        className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[9px] font-bold uppercase transition-colors"
                      >
                        Append
                      </button>
                      {!confirmBulkOverwrite ? (
                        <button
                          type="button"
                          onClick={() => setConfirmBulkOverwrite(true)}
                          className="px-2.5 py-1 bg-[#5A5A40] hover:bg-[#4E4E37] text-white rounded-lg text-[9px] font-bold uppercase transition-colors"
                        >
                          Overwrite
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleImportPastedBoundariesText(true)}
                          className="px-2.5 py-1 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-[9px] font-bold uppercase transition-colors"
                          title="Replace all existing boundaries with pasted lines"
                        >
                          Confirm Replace
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Vertical column alignment for beautiful scrolling list on the sidebar */}
                <div className="flex flex-col gap-1.5 overflow-y-auto max-h-[360px] pr-0.5">
                  {segments.length === 0 ? (
                    <span className="text-[11px] text-[#7A7A6F] italic py-2 text-center">
                      Boundary list is empty. Click + Add Boundary Line below or click on the map.
                    </span>
                  ) : (() => {
                    const activeCourseMap = getActiveCourseNumberMap(segments);
                    return segments.map((seg) => {
                      const isExpanded = selectedSegmentId === seg.id;
                      const isMultiChecked = selectedSegmentIds.includes(seg.id);
                      const isHighlighted = isExpanded || isMultiChecked;
                      const activeCourseNumber = activeCourseMap.get(seg.id) ?? null;
                      const badgeText = seg.isHidden
                        ? 'Hidden'
                        : String(activeCourseNumber ?? '');
                      const courseTitle = seg.isHidden
                        ? 'Hidden Tie-Line / Course'
                        : `Course ${activeCourseNumber}`;

                      return (
                        <div 
                          key={seg.id}
                          onClick={() => {
                            if (isMultiSelectMode) {
                              handleToggleSegmentSelection(seg.id, true, false);
                              return;
                            }
                            const nextId = isExpanded ? null : seg.id;
                            activeInlineEditKeyRef.current = null;
                            setSelectedSegmentId(nextId);
                            if (nextId && !seg.isHidden && selectedSegmentIds.length <= 1) {
                              setSelectedSegmentIds([nextId]);
                              setDoctorMode('specific');
                            } else if (!nextId && selectedSegmentIds.length <= 1) {
                              setSelectedSegmentIds([]);
                              setDoctorMode('variants');
                            }
                          }}
                          className={`text-xs p-2.5 rounded-xl border flex flex-col gap-2 cursor-pointer transition-all ${
                            isHighlighted
                              ? 'bg-amber-50 border-amber-400 text-amber-900 shadow-sm'
                              : seg.isHidden
                                ? 'bg-slate-50 border-slate-200 opacity-60'
                                : 'bg-white border-[#D6D6CF] hover:bg-amber-50/20'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <div className="flex items-center gap-2">
                              {!seg.isHidden && activeCourseNumber !== null && (
                                <input
                                  type="checkbox"
                                  checked={isMultiChecked}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={() => handleToggleSegmentSelection(seg.id, true, false)}
                                  className="w-3.5 h-3.5 rounded border-[#D6D6CF] accent-amber-600 cursor-pointer shrink-0"
                                  title={`Include Course #${activeCourseNumber} in Plot Correction Doctor`}
                                  aria-label={`Select Course ${activeCourseNumber} for line correction`}
                                />
                              )}
                              <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded font-black ${seg.isHidden ? 'bg-slate-200 text-slate-600' : isMultiChecked ? 'bg-amber-200 text-amber-950' : 'bg-[#EBEBE3] text-[#5A5A40]'}`}>
                                {badgeText}
                              </span>
                              {!isExpanded ? (
                                <div className={`flex flex-col font-mono ${seg.isHidden ? 'opacity-50' : ''}`}>
                                  <span className={`font-black text-[11px] text-[#2C2C24] ${seg.isHidden ? 'line-through' : ''}`}>{seg.bearing}</span>
                                  <span className={`text-[#7A7A6F] text-[10px] font-bold ${seg.isHidden ? 'line-through' : ''}`}>{seg.distance} {seg.unit}</span>
                                </div>
                              ) : (
                                <span className="font-bold text-[10px] text-amber-800 uppercase tracking-wider">
                                  Editing {courseTitle}
                                </span>
                              )}
                            </div>
                            
                            <div className="flex items-center gap-1">
                              <button 
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleUpdateSegment(seg.id, { isHidden: !seg.isHidden });
                                }}
                                className={`p-1.5 hover:bg-amber-100 rounded-lg shrink-0 transition-colors ${seg.isHidden ? 'text-amber-700 bg-amber-100' : 'text-slate-400 hover:text-amber-800'}`}
                                title={seg.isHidden ? "Unhide course (restore to plot)" : "Hide course (remove from plot)"}
                              >
                                {seg.isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                              <button 
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const btn = e.currentTarget;
                                  navigator.clipboard.writeText(`${seg.bearing}, ${seg.distance} ${seg.unit}`);
                                  const origText = btn.title;
                                  btn.title = "Copied!";
                                  btn.classList.add('text-emerald-700', 'bg-emerald-50');
                                  setTimeout(() => {
                                    btn.title = origText;
                                    btn.classList.remove('text-emerald-700', 'bg-emerald-50');
                                  }, 1500);
                                }}
                                className="p-1.5 hover:text-amber-800 hover:bg-amber-100 rounded-lg shrink-0 text-slate-400 transition-colors"
                                title="Copy bearing/distance to clipboard"
                              >
                                <Clipboard className="w-3.5 h-3.5" />
                              </button>
                              
                              <button 
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteSegment(seg.id);
                                }}
                                className="p-1.5 hover:text-red-700 hover:bg-amber-100 rounded-lg shrink-0 text-slate-400 transition-colors"
                                title="Delete Course Line"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {isExpanded && (
                            <div 
                              className="space-y-2 mt-1 border-t border-amber-200/60 pt-2"
                              onClick={(e) => e.stopPropagation()} // Stop clicking inputs from toggling expansion state
                            >
                              {/* Bearing input */}
                              <div className="space-y-1">
                                <label className="text-[8px] text-[#7A7A6F] font-bold uppercase tracking-wide block">
                                  Bearing Direction String
                                </label>
                                <input 
                                  type="text"
                                  value={editingBoundaryDraft?.id === seg.id ? editingBoundaryDraft.bearing : seg.bearing}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    setEditingBoundaryDraft({
                                      id: seg.id,
                                      bearing: raw,
                                      distance:
                                        editingBoundaryDraft?.id === seg.id
                                          ? editingBoundaryDraft.distance
                                          : String(seg.distance)
                                    });
                                    if (/^[NS]\s*\d+.*\d+.*[EW]\.?$/i.test(raw.trim())) {
                                      handleUpdateSegment(
                                        seg.id,
                                        { bearing: raw.trim() },
                                        { inlineSessionKey: `inline-${seg.id}` }
                                      );
                                    }
                                  }}
                                  onBlur={() => {
                                    if (editingBoundaryDraft?.id !== seg.id) return;
                                    const trimmed = editingBoundaryDraft.bearing.trim();
                                    if (trimmed && trimmed !== seg.bearing) {
                                      handleUpdateSegment(
                                        seg.id,
                                        { bearing: trimmed },
                                        { inlineSessionKey: `inline-${seg.id}` }
                                      );
                                    }
                                    activeInlineEditKeyRef.current = null;
                                  }}
                                  placeholder='e.g., N 72° 15&#39; 00&quot; E'
                                  className="w-full bg-white border border-amber-300 rounded-lg p-1.5 font-mono font-bold text-amber-950 text-xs focus:ring-1 focus:ring-amber-500 focus:border-amber-500 outline-none"
                                />
                                <p className="text-[8px] text-[#7A7A6F] leading-tight">
                                  Format: N/S Degrees-Minutes-Seconds E/W (e.g., N 45-30-00 E)
                                </p>
                              </div>

                              {/* Distance & Unit Side-by-side */}
                              <div className="grid grid-cols-2 gap-1.5">
                                <div>
                                  <label className="text-[8px] text-[#7A7A6F] font-bold uppercase tracking-wide block">
                                    Distance
                                  </label>
                                  <input 
                                    type="text"
                                    inputMode="decimal"
                                    value={editingBoundaryDraft?.id === seg.id ? editingBoundaryDraft.distance : String(seg.distance)}
                                    onChange={(e) => {
                                      const raw = e.target.value;
                                      setEditingBoundaryDraft({
                                        id: seg.id,
                                        bearing:
                                          editingBoundaryDraft?.id === seg.id
                                            ? editingBoundaryDraft.bearing
                                            : seg.bearing,
                                        distance: raw
                                      });
                                      if (raw.trim() !== '' && !raw.endsWith('.')) {
                                        const val = parseFloat(raw);
                                        if (!isNaN(val) && val >= 0) {
                                          handleUpdateSegment(
                                            seg.id,
                                            { distance: val },
                                            { inlineSessionKey: `inline-${seg.id}` }
                                          );
                                        }
                                      }
                                    }}
                                    onBlur={() => {
                                      if (editingBoundaryDraft?.id !== seg.id) return;
                                      const val = parseFloat(editingBoundaryDraft.distance);
                                      if (!isNaN(val) && val >= 0) {
                                        handleUpdateSegment(
                                          seg.id,
                                          { distance: val },
                                          { inlineSessionKey: `inline-${seg.id}` }
                                        );
                                        setEditingBoundaryDraft(prev => prev ? { ...prev, distance: String(val) } : null);
                                      } else {
                                        setEditingBoundaryDraft(prev => prev ? { ...prev, distance: String(seg.distance) } : null);
                                      }
                                      activeInlineEditKeyRef.current = null;
                                    }}
                                    className="w-full bg-white border border-amber-300 rounded-lg p-1.5 font-mono font-bold text-amber-950 text-xs focus:ring-1 focus:ring-amber-500 focus:border-amber-500 outline-none"
                                  />
                                </div>

                                <div>
                                  <label className="text-[8px] text-[#7A7A6F] font-bold uppercase tracking-wide block">
                                    Unit
                                  </label>
                                  <select 
                                    value={seg.unit}
                                    onChange={(e) => handleUpdateSegment(seg.id, { unit: e.target.value as UnitType })}
                                    className="w-full bg-white border border-amber-300 rounded-lg p-1.5 font-bold text-amber-950 text-xs focus:ring-1 focus:ring-amber-500 focus:border-amber-500 outline-none cursor-pointer"
                                  >
                                    <option value="ft">ft</option>
                                    <option value="m">m</option>
                                  </select>
                                </div>
                              </div>

                              <div className="flex justify-end pt-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (editingBoundaryDraft?.id === seg.id) {
                                      const nextFields: Partial<SurveySegment> = {};
                                      const trimmedBearing = editingBoundaryDraft.bearing.trim();
                                      if (trimmedBearing && trimmedBearing !== seg.bearing) {
                                        nextFields.bearing = trimmedBearing;
                                      }
                                      const parsedDist = parseFloat(editingBoundaryDraft.distance);
                                      if (!isNaN(parsedDist) && parsedDist >= 0 && parsedDist !== seg.distance) {
                                        nextFields.distance = parsedDist;
                                      }
                                      if (Object.keys(nextFields).length > 0) {
                                        handleUpdateSegment(
                                          seg.id,
                                          nextFields,
                                          { inlineSessionKey: `inline-${seg.id}` }
                                        );
                                      }
                                    }
                                    activeInlineEditKeyRef.current = null;
                                    setSelectedSegmentId(null);
                                    if (!isMultiSelectMode && selectedSegmentIds.length <= 1) {
                                      setSelectedSegmentIds([]);
                                      setDoctorMode('variants');
                                    }
                                  }}
                                  className="px-2.5 py-1 bg-amber-700 hover:bg-amber-800 text-white font-bold text-[9px] uppercase tracking-wider rounded-md transition-all shadow-xs"
                                >
                                  Save & Close
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    });
                  })()}
                </div>

                {/* Moved Insert Course Line: Collapsed "+ Add Boundary Line" button at bottom; expands Bearing & Distance on click */}
                <div className="pt-1 border-t border-[#D6D6CF]/60">
                  {!showAddBoundaryForm ? (
                    <button
                      type="button"
                      onClick={() => setShowAddBoundaryForm(true)}
                      className="w-full py-2 bg-[#5A5A40] text-white rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-[#4E4E37] transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                      title="Add Boundary Line"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Boundary Line</span>
                    </button>
                  ) : (
                    <form onSubmit={handleAddSegment} className="bg-white border border-[#D6D6CF] rounded-xl p-3 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-black text-[#7A7A6F] uppercase tracking-widest">
                          Add Boundary Line
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowAddBoundaryForm(false)}
                          className="p-1 text-[#7A7A6F] hover:text-[#2C2C24] hover:bg-[#F5F5F0] rounded-md transition-colors cursor-pointer"
                          title="Close"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Compass Bearings: Traditional quadrants */}
                      <div className="space-y-1">
                        <label className="text-[9px] text-[#7A7A6F] font-bold uppercase tracking-wide block select-none cursor-default">Bearing Direction</label>
                        <div className="flex items-center gap-1.5 font-mono text-xs">
                          <select 
                            value={bearDirection1}
                            onChange={(e: any) => setBearDirection1(e.target.value)}
                            className="bg-[#F5F5F0] border border-[#D6D6CF] rounded-lg p-1.5 font-sans font-bold text-[#2C2C24]"
                          >
                            <option value="N">N</option>
                            <option value="S">S</option>
                          </select>

                          <input 
                            type="number"
                            value={bearDegrees}
                            onChange={e => setBearDegrees(e.target.value)}
                            placeholder="DD"
                            className="w-full bg-[#F5F5F0] border border-[#D6D6CF] rounded-lg p-1.5 text-center font-bold"
                          />
                          <span className="select-none cursor-default text-slate-500 font-extrabold px-0.5">°</span>

                          <input 
                            type="number"
                            value={bearMinutes}
                            onChange={e => setBearMinutes(e.target.value)}
                            placeholder="MM"
                            className="w-full bg-[#F5F5F0] border border-[#D6D6CF] rounded-lg p-1.5 text-center font-bold"
                          />
                          <span className="select-none cursor-default text-slate-500 font-extrabold px-0.5">'</span>

                          <input 
                            type="number"
                            value={bearSeconds}
                            onChange={e => setBearSeconds(e.target.value)}
                            placeholder="SS"
                            className="w-full bg-[#F5F5F0] border border-[#D6D6CF] rounded-lg p-1.5 text-center font-bold"
                          />
                          <span className="select-none cursor-default text-slate-500 font-extrabold px-0.5">"</span>

                          <select 
                            value={bearDirection2}
                            onChange={(e: any) => setBearDirection2(e.target.value)}
                            className="bg-[#F5F5F0] border border-[#D6D6CF] rounded-lg p-1.5 font-sans font-bold text-[#2C2C24]"
                          >
                            <option value="E">E</option>
                            <option value="W">W</option>
                          </select>
                        </div>
                      </div>

                      {/* Distance scale metrics */}
                      <div className="space-y-1">
                        <label className="text-[9px] text-[#7A7A6F] font-bold uppercase tracking-wide block select-none cursor-default">Length / Distance</label>
                        <div className="flex bg-[#F5F5F0] border border-[#D6D6CF] rounded-lg overflow-hidden">
                          <input 
                            type="number"
                            step="any"
                            value={distance}
                            onChange={e => setDistance(e.target.value)}
                            className="flex-1 bg-transparent px-2.5 py-1.5 text-xs font-bold text-[#2C2C24] outline-none"
                          />
                          <select 
                            value={segmentUnit}
                            onChange={(e: any) => setSegmentUnit(e.target.value)}
                            className="bg-[#EBEBE3] px-2 text-xs font-bold text-[#5A5A40] border-l border-[#D6D6CF]"
                          >
                            <option value="ft">ft</option>
                            <option value="m">m</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setShowAddBoundaryForm(false)}
                          className="px-3 py-2 text-xs font-bold text-[#7A7A6F] bg-[#F5F5F0] hover:bg-[#EBEBE3] border border-[#D6D6CF] rounded-xl transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="flex-1 py-2 bg-[#5A5A40] text-white rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-[#4E4E37] transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                          title="Add Boundary Line"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Add Boundary Line</span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>

              {/* AI Legal Description & Multimodal Document Parser */}
              <div className="bg-white border border-[#D6D6CF] rounded-2xl p-4 space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-black text-violet-700 uppercase tracking-widest flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI TCT & Deed Reader</span>
                  </span>
                  <div className="flex bg-[#F5F5F0] rounded-lg p-0.5 border border-[#D6D6CF] text-[10px] font-bold">
                    <button
                      onClick={() => {
                        setAiTab('upload');
                        setDeedError(null);
                        setDeedSuccess(null);
                      }}
                      className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer ${aiTab === 'upload' ? 'bg-violet-600 text-white shadow-xs' : 'text-[#7A7A6F] hover:text-[#4A4A3F]'}`}
                    >
                      Document Scan
                    </button>
                    <button
                      onClick={() => {
                        setAiTab('text');
                        setDeedError(null);
                        setDeedSuccess(null);
                      }}
                      className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer ${aiTab === 'text' ? 'bg-violet-600 text-white shadow-xs' : 'text-[#7A7A6F] hover:text-[#4A4A3F]'}`}
                    >
                      Paste Deed
                    </button>
                  </div>
                </div>

                {aiTab === 'upload' ? (
                  <div className="space-y-3">
                    <div 
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      className={`relative border-2 border-dashed rounded-xl p-4 flex flex-col items-center justify-center text-center transition-all cursor-pointer select-none ${isDraggingFile ? 'border-violet-600 bg-violet-50/50' : 'border-[#D6D6CF] hover:border-violet-400 hover:bg-[#FDFDFB]'}`}
                      onClick={() => document.getElementById('ai-file-picker')?.click()}
                    >
                      <input 
                        id="ai-file-picker"
                        type="file" 
                        onChange={handleFileChange}
                        accept="application/pdf,image/*"
                        multiple
                        className="hidden"
                        onClick={(e) => e.stopPropagation()}
                      />
                      <UploadCloud className={`w-8 h-8 mb-1.5 transition-colors ${isDraggingFile ? 'text-violet-600' : 'text-[#7A7A6F]'}`} />
                      <span className="text-[11px] font-bold text-[#2C2C24]">
                        {hasScannedQueue && scanFiles.length > 0
                          ? 'Upload New TCT (Replaces Previous Scan)'
                          : 'Drag, Drop, or Paste Screenshots / PDF Pages'}
                      </span>
                      <span className="text-[9px] text-[#7A7A6F] mt-0.5 leading-tight">
                        {hasScannedQueue && scanFiles.length > 0
                          ? 'Picking or dropping a new file clears old scanned pages automatically'
                          : 'Add multiple screenshots or pages, then click Auto-Extract Bounds when ready'}
                      </span>
                    </div>

                    {/* Queue / Files Attached list */}
                    {scanFiles.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-[#2C2C24] px-1">
                          <span>Uploaded Pages ({scanFiles.length})</span>
                          <div className="flex items-center gap-2">
                            <input
                              id="ai-add-page-picker"
                              type="file"
                              onChange={async (e) => {
                                const files = e.target.files;
                                if (files && files.length > 0) {
                                  await addIncomingFiles(files, { autoStartScan: false, replaceQueue: false });
                                }
                                e.target.value = '';
                              }}
                              accept="application/pdf,image/*"
                              multiple
                              className="hidden"
                            />
                            <button
                              type="button"
                              onClick={() => document.getElementById('ai-add-page-picker')?.click()}
                              className="text-violet-700 hover:text-violet-900 hover:underline transition-all text-[9px] font-bold cursor-pointer"
                              title="Append an extra page to this same TCT"
                            >
                              + Add Page
                            </button>
                            <button 
                              onClick={() => {
                                setScanFiles([]);
                                hasScannedQueueRef.current = false;
                                setHasScannedQueue(false);
                                setDeedSuccess(null);
                              }}
                              className="text-red-600 hover:text-red-700 hover:underline transition-all text-[9px] font-bold cursor-pointer"
                              title="Clear all pages from queue"
                            >
                              Clear All
                            </button>
                          </div>
                        </div>

                        <div className="max-h-28 overflow-y-auto space-y-1 bg-[#F5F5F0] border border-[#D6D6CF] rounded-xl p-2.5">
                          {scanFiles.map((f, index) => (
                            <div key={f.id} className="flex items-center justify-between gap-2 bg-white px-2 py-1.5 border border-[#D6D6CF]/60 rounded-lg text-[10px]">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-[9px] font-black px-1.5 py-0.5 bg-violet-100 text-violet-700 rounded text-center shrink-0">
                                  Page {index + 1}
                                </span>
                                <span className="text-[#2C2C24] font-medium truncate max-w-[150px]" title={f.name}>
                                  {f.name}
                                </span>
                              </div>
                              
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setScanFiles(prev => {
                                    const next = prev.filter(item => item.id !== f.id);
                                    if (next.length === 0) {
                                      hasScannedQueueRef.current = false;
                                      setHasScannedQueue(false);
                                    }
                                    return next;
                                  });
                                  setDeedSuccess(null);
                                }}
                                className="p-1 text-slate-400 hover:text-red-600 hover:bg-slate-50 rounded-md transition-all shrink-0"
                                title="Remove this page from queue"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>

                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-[#7A7A6F] block px-0.5">
                            Optional Target Lot / Plan Hint (helpful on multi-lot plans)
                          </label>
                          <input
                            type="text"
                            value={refineFocus}
                            onChange={(e) => setRefineFocus(e.target.value)}
                            placeholder="e.g. 'Lot 14, Block 2' or 'ignore tie line'"
                            className="w-full bg-[#FAF9F5] border border-[#D6D6CF] rounded-lg px-2.5 py-1.5 text-[10px] text-[#2C2C24] font-medium placeholder-[#9A9A8E] outline-none focus:border-violet-500"
                          />
                        </div>

                        <div className="flex gap-2">
                          <button
                            onClick={handleExtractTextFromQueuedDocuments}
                            disabled={isExtractingText || isParsingDeed || scanFiles.length === 0}
                            className="flex-1 py-1.5 bg-white border border-violet-600 text-violet-700 rounded-lg text-[10px] font-bold tracking-wide uppercase hover:bg-violet-50 disabled:opacity-40 transition-all flex items-center justify-center gap-1 cursor-pointer shadow-xs"
                          >
                            {isExtractingText ? "Extracting Notes..." : "Extract Raw Notes"}
                          </button>
                          <button
                            onClick={handleAnalyzeQueuedDocuments}
                            disabled={isExtractingText || isParsingDeed || scanFiles.length === 0}
                            className="flex-1 py-1.5 bg-violet-700 text-white rounded-lg text-[10px] font-bold tracking-wide uppercase hover:bg-violet-800 disabled:opacity-40 transition-all flex items-center justify-center gap-1 cursor-pointer shadow-xs"
                          >
                            {isParsingDeed ? "Verifying Closure..." : "Auto-Extract Bounds"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-[10px] text-[#7A7A6F] leading-tight">
                      Paste land deed notes containing angles, bearings, and meter boundaries.
                    </p>
                    <textarea 
                      value={deedDescription}
                      onChange={e => setDeedDescription(e.target.value)}
                      placeholder="e.g., 'Thence N 72-15-00 E, 120.0 feet to a pine post...'"
                      className="w-full h-18 bg-[#F5F5F0] border border-[#D6D6CF] rounded-xl p-2.5 text-xs outline-none text-[#2C2C24] font-sans resize-none"
                    />
                    <button
                      onClick={handleAIRunDeedParser}
                      disabled={isExtractingText || isParsingDeed}
                      className="w-full py-1.5 bg-violet-700 text-white rounded-lg text-[11px] font-bold tracking-wide uppercase hover:bg-violet-800 disabled:opacity-40 transition-all flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {isParsingDeed ? "Verifying Closure..." : "AI Auto-Extract Boundaries"}
                    </button>
                  </div>
                )}

                {(isParsingDeed || isExtractingText) && (
                  <div className="flex items-center gap-2 justify-center text-[10px] font-black text-violet-700 bg-violet-50 p-3 rounded-xl border border-violet-200">
                    <Loader className="w-3.5 h-3.5 animate-spin shrink-0 text-violet-700" />
                    <span className="animate-pulse">
                      {isExtractingText
                        ? "Extracting raw deed text verbatim..."
                        : "Reading document & double-checking closure math..."}
                    </span>
                  </div>
                )}

                {deedError && (
                  <div className="text-[10px] text-red-700 flex gap-1.5 leading-tight font-medium bg-red-50 p-2.5 rounded-xl border border-red-200">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-600" />
                    <span>{deedError}</span>
                  </div>
                )}

                {deedSuccess && (
                  <div className="text-[10px] text-emerald-800 flex gap-1.5 leading-tight font-medium bg-emerald-50 p-2.5 rounded-xl border border-emerald-200">
                    <CheckCircle className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                    <span>{deedSuccess}</span>
                  </div>
                )}

              </div>
            </>
          )}

        </div>

        {/* Spacious Interactive Plot Canvas on Right (Now full-height with zero distraction) */}
        <div id="right-workspace" className="flex-1 flex flex-col md:overflow-hidden min-w-0 min-h-[50vh] md:min-h-0 relative p-1 md:p-2">
          
          {/* Quick interactive parameters bar */}
          <div className="absolute top-4 right-4 md:top-6 md:right-16 z-20 flex gap-1 bg-white/90 backdrop-blur-md p-1 border border-[#D6D6CF] rounded-lg shadow-sm">
            <button 
              onClick={() => setShowBearings(!showBearings)}
              className={`px-2 py-0.5 text-[9px] font-bold rounded ${showBearings ? 'bg-[#5A5A40] text-white' : 'text-[#7A7A6F] hover:bg-slate-100'}`}
            >
              Line Labels: {showBearings ? 'On' : 'Off'}
            </button>
            <button 
              onClick={() => {
                const nextMode: Record<'none' | 'numbers' | 'full', 'none' | 'numbers' | 'full'> = {
                  'full': 'numbers',
                  'numbers': 'none',
                  'none': 'full'
                };
                setLabelMode(nextMode[labelMode]);
              }}
              className={`px-2 py-0.5 text-[9px] font-bold rounded ${labelMode !== 'none' ? 'bg-[#5A5A40] text-white' : 'text-[#7A7A6F] hover:bg-slate-100'}`}
            >
              Corners: {labelMode === 'full' ? 'Full' : labelMode === 'numbers' ? 'Numbers' : 'Off'}
            </button>
            <div className="relative flex">
              <button 
                onClick={() => { setShowColorsPanel(!showColorsPanel); setShowNotesPanel(false); }}
                className={`px-2 py-0.5 text-[9px] font-bold rounded ${showColorsPanel ? 'bg-[#5A5A40] text-white' : 'text-[#7A7A6F] hover:bg-slate-100'}`}
              >
                Colors
              </button>
              {showColorsPanel && (() => {
                const activeColorTargetSegmentIds = selectedSegmentIds.length > 0
                  ? selectedSegmentIds
                  : (selectedSegmentId ? [selectedSegmentId] : []);
                const selectedColorSeg = activeColorTargetSegmentIds.length > 0
                  ? segments.find(s => s.id === activeColorTargetSegmentIds[0])
                  : undefined;
                const selectedColorNote = selectedBoundaryId
                  ? exportBoundaries.find(b => b.id === selectedBoundaryId)
                  : undefined;
                const hasCustomSelectionColor = Boolean(
                  selectedColorNote?.color ||
                  (activeColorTargetSegmentIds.length > 0 && segments.some(s => activeColorTargetSegmentIds.includes(s.id) && (s.color || s.textColor)))
                );

                const effectiveLineInputColor = selectedColorSeg?.color || lineColor;
                const effectiveTextInputColor = selectedColorNote
                  ? (selectedColorNote.color || textColor)
                  : (selectedColorSeg?.textColor || textColor);

                const targetBadgeText = selectedColorNote
                  ? 'Selected Note'
                  : activeColorTargetSegmentIds.length === 1
                  ? '1 Selected Line'
                  : activeColorTargetSegmentIds.length > 1
                  ? `${activeColorTargetSegmentIds.length} Selected Lines`
                  : 'All Canvas';

                return (
                <div className="absolute top-full right-0 mt-2 w-64 bg-white border border-[#D6D6CF] shadow-xl rounded-xl p-4 z-50 flex flex-col gap-3">
                  <div className="flex items-center justify-between pb-2 border-b border-[#D6D6CF] gap-2">
                    <div>
                      <span className="text-[10px] font-black text-[#2C2C24] uppercase tracking-widest block">Canvas Colors</span>
                      <span className={`text-[9px] font-bold ${selectedColorNote || activeColorTargetSegmentIds.length > 0 ? 'text-amber-700' : 'text-[#7A7A6F]'}`}>
                        Target: {targetBadgeText}
                      </span>
                    </div>
                    {hasCustomSelectionColor && (
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedColorNote) {
                            setExportBoundaries(prev => prev.map(b => b.id === selectedColorNote.id ? { ...b, color: undefined } : b));
                          } else if (activeColorTargetSegmentIds.length > 0) {
                            setSegments(prev => prev.map(s => activeColorTargetSegmentIds.includes(s.id) ? { ...s, color: undefined, textColor: undefined } : s));
                          }
                        }}
                        className="text-[9px] font-bold text-[#5A5A40] bg-[#EBEBE3] hover:bg-[#D6D6CF] px-2 py-0.5 rounded cursor-pointer shrink-0"
                        title="Reset selected color to global default"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] font-bold text-[#2C2C24] uppercase tracking-widest">Lines</span>
                      <div className="relative h-8 rounded-lg overflow-hidden border border-[#D6D6CF]">
                        <input 
                          type="color" 
                          value={effectiveLineInputColor} 
                          onChange={e => {
                            const nextColor = e.target.value;
                            if (activeColorTargetSegmentIds.length > 0) {
                              setSegments(prev => prev.map(s => activeColorTargetSegmentIds.includes(s.id) ? { ...s, color: nextColor } : s));
                            } else {
                              setLineColor(nextColor);
                            }
                          }} 
                          className="absolute -inset-2 w-[150%] h-[150%] cursor-pointer"
                        />
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] font-bold text-[#2C2C24] uppercase tracking-widest">Text</span>
                      <div className="relative h-8 rounded-lg overflow-hidden border border-[#D6D6CF]">
                        <input 
                          type="color" 
                          value={effectiveTextInputColor} 
                          onChange={e => {
                            const nextColor = e.target.value;
                            if (selectedColorNote) {
                              setExportBoundaries(prev => prev.map(b => b.id === selectedColorNote.id ? { ...b, color: nextColor } : b));
                            } else if (activeColorTargetSegmentIds.length > 0) {
                              setSegments(prev => prev.map(s => activeColorTargetSegmentIds.includes(s.id) ? { ...s, textColor: nextColor } : s));
                            } else {
                              setTextColor(nextColor);
                            }
                          }} 
                          className="absolute -inset-2 w-[150%] h-[150%] cursor-pointer"
                        />
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] font-bold text-[#2C2C24] uppercase tracking-widest">Points</span>
                      <div className="relative h-8 rounded-lg overflow-hidden border border-[#D6D6CF]">
                        <input 
                          type="color" 
                          value={pointColor} 
                          onChange={e => setPointColor(e.target.value)} 
                          className="absolute -inset-2 w-[150%] h-[150%] cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>
                );
              })()}
            </div>
            <div className="relative flex">
              <button 
                onClick={() => { setShowNotesPanel(!showNotesPanel); setShowColorsPanel(false); }}
                className={`px-2 py-0.5 text-[9px] font-bold rounded ${showNotesPanel ? 'bg-[#5A5A40] text-white' : 'text-[#7A7A6F] hover:bg-slate-100'}`}
              >
                Notes ({exportBoundaries.length})
              </button>
              {showNotesPanel && (
                <div className="absolute top-full right-0 mt-2 w-72 bg-[#FAF9F5] border border-[#D6D6CF] shadow-2xl rounded-2xl p-4 z-50 flex flex-col gap-3 origin-top-right">
                  <div className="flex items-center justify-between pb-2 border-b border-[#D6D6CF]">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black text-[#2C2C24] uppercase tracking-widest">Line &amp; Boundary Notes</span>
                      <span className="bg-[#EBEBE3] text-[#5A5A40] text-[9px] font-bold px-1.5 py-0.5 rounded-md">{exportBoundaries.length}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {segments.some(s => s.boundDescription && s.boundDescription.trim().length > 0) && (
                        <button
                          onClick={() => {
                            const migrated = buildCanvasBoundaryNotes(segments);
                            if (migrated.length > 0) {
                              setExportBoundaries(prev => {
                                const existing = new Set(prev.map(n => n.text.trim().toLowerCase()));
                                const additions = migrated.filter(n => !existing.has(n.text.trim().toLowerCase()));
                                return additions.length > 0 ? [...prev, ...additions] : prev;
                              });
                              pushSegmentsState(segments.map(s => ({ ...s, boundDescription: undefined })));
                              showToast(`Moved ${migrated.length} bounded-by notes into Notes!`);
                            }
                          }}
                          className="text-[9px] uppercase font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 px-2 py-1 rounded transition-colors cursor-pointer"
                          title="Convert legacy line bounds into positioned Notes"
                        >
                          Sync Lines
                        </button>
                      )}
                      <button
                        onClick={() => setExportBoundaries(prev => [...prev, { id: crypto.randomUUID(), text: 'Pt. 1 - 2 by Lot ' }])}
                        className="text-[9px] uppercase font-bold text-[#5A5A40] bg-[#EBEBE3] hover:bg-[#D6D6CF] px-2 py-1 rounded transition-colors cursor-pointer"
                      >
                        + Add
                      </button>
                    </div>
                  </div>
                  
                  <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                    {exportBoundaries.length === 0 && (
                      <div className="text-[10px] text-[#ADADA6] italic py-8 text-center border-2 border-dashed border-[#EBEBE3] rounded-xl bg-white px-3">
                        No point/boundary notes yet.<br/>Scan a TCT or click + Add (e.g. Pt. 1 - 4 by Lot 6).
                      </div>
                    )}
                    {exportBoundaries.map((b, i) => (
                      <div
                        key={b.id}
                        onClick={() => handleSelectBoundary(b.id)}
                        className={`flex flex-col gap-2 relative group bg-white p-3 rounded-xl border shadow-sm transition-colors ${
                          selectedBoundaryId === b.id ? 'border-amber-500 ring-1 ring-amber-400/40' : 'border-[#D6D6CF] hover:border-[#5A5A40]'
                        }`}
                      >
                        <div className="flex gap-2">
                          <textarea 
                            value={b.text}
                            onChange={e => {
                              const nextVal = e.target.value;
                              setExportBoundaries(prev => prev.map((item, idx) => idx === i ? { ...item, text: nextVal } : item));
                            }}
                            className="w-full bg-transparent text-[11px] text-[#2C2C24] font-medium min-h-[44px] placeholder:text-[#ADADA6] resize-none focus:outline-none"
                            placeholder="Type note here..."
                          />
                          <button 
                            onClick={() => setExportBoundaries(prev => prev.filter(x => x.id !== b.id))}
                            className="shrink-0 w-6 h-6 text-[#ADADA6] hover:text-[#D32F2F] hover:bg-[#FAF9F5] rounded-md flex items-center justify-center self-start transition-all"
                            title="Remove note"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        
                        {/* Note Color row */}
                        <div className="flex items-center justify-between pt-2 border-t border-dashed border-[#EBEBE3]">
                          <span className="text-[8px] font-black text-[#7A7A6F] uppercase tracking-wider">Note Color</span>
                          <div className="flex items-center gap-1.5">
                            {/* Native Custom Color Picker Swatch */}
                            <div className="relative w-4 h-4 rounded-full border border-[#D6D6CF] cursor-pointer shadow-xs shrink-0" style={{ backgroundColor: b.color || '#2C2C24' }} title="Custom Color">
                              <input 
                                type="color" 
                                value={b.color || '#2C2C24'} 
                                onChange={e => {
                                  const nextColor = e.target.value;
                                  setExportBoundaries(prev => prev.map((item, idx) => idx === i ? { ...item, color: nextColor } : item));
                                }}
                                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full scale-[2]"
                              />
                            </div>
                            
                            {/* Preset color buttons */}
                            {['#2C2C24', '#D32F2F', '#1D4ED8', '#15803D', '#D97706'].map(presetColor => (
                              <button
                                key={presetColor}
                                onClick={() => {
                                  setExportBoundaries(prev => prev.map((item, idx) => idx === i ? { ...item, color: presetColor } : item));
                                }}
                                className={`w-3.5 h-3.5 rounded-full border transition-all ${
                                  (b.color || '#2C2C24') === presetColor ? 'border-[#5A5A40] scale-110 shadow-sm' : 'border-transparent hover:scale-105'
                                }`}
                                style={{ backgroundColor: presetColor }}
                                title={presetColor === '#2C2C24' ? 'Default Dark' : presetColor}
                              />
                            ))}
                          </div>
                        </div>

                        {/* Note Rotation row */}
                        <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed border-[#EBEBE3]">
                          <div className="flex items-center justify-between">
                            <span className="text-[8px] font-black text-[#7A7A6F] uppercase tracking-wider">Text Rotation</span>
                            <span className="text-[9px] font-mono font-bold text-[#5A5A40]">{b.rotation || 0}°</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <input 
                              type="range" 
                              min="-180" 
                              max="180" 
                              step="5"
                              value={b.rotation || 0} 
                              onChange={e => {
                                const nextRot = parseInt(e.target.value, 10);
                                setExportBoundaries(prev => prev.map((item, idx) => idx === i ? { ...item, rotation: nextRot } : item));
                              }}
                              className="flex-1 accent-[#5A5A40] h-1 bg-[#EBEBE3] rounded-lg appearance-none cursor-pointer"
                            />
                            <div className="flex gap-1 shrink-0">
                              {[0, 90, -90].map(angle => (
                                <button
                                  key={angle}
                                  onClick={() => {
                                    setExportBoundaries(prev => prev.map((item, idx) => idx === i ? { ...item, rotation: angle } : item));
                                  }}
                                  className={`px-1.5 py-0.5 text-[8px] font-bold rounded border transition-colors ${
                                    (b.rotation || 0) === angle 
                                      ? 'bg-[#5A5A40] text-white border-[#5A5A40]' 
                                      : 'bg-[#FAF9F5] text-[#7A7A6F] border-[#D6D6CF] hover:bg-slate-100'
                                  }`}
                                >
                                  {angle}°
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
          
          {/* Main Visual Render Frame */}
          <div className="flex-1 relative border border-[#D6D6CF] rounded-3xl overflow-hidden shadow-xs bg-white min-h-[500px]">
            {workspaceTab === 'canvas' ? (
              <PlotCanvas 
                lots={[singleLot]}
                activeLotId={singleLot.id}
                selectedSegmentId={selectedSegmentId}
                selectedSegmentIds={selectedSegmentIds}
                selectedBoundaryId={selectedBoundaryId}
                multiSelectEnabled={isMultiSelectMode}
                editorMode="select"
                labelMode={labelMode}
                showBearings={showBearings}
                gridSnapEnabled={gridSnapEnabled}
                lineColor={lineColor}
                textColor={textColor}
                pointColor={pointColor}
                plotBoundaries={exportBoundaries}
                onSelectSegment={(id) => {
                  setSelectedSegmentId(id);
                  if (id) {
                    setSelectedBoundaryId(null);
                    const seg = segments.find(s => s.id === id);
                    if (seg && !seg.isHidden && selectedSegmentIds.length <= 1) {
                      setSelectedSegmentIds([id]);
                      setDoctorMode('specific');
                    }
                  } else {
                    setSelectedSegmentIds([]);
                    setDoctorMode('variants');
                  }
                }}
                onToggleSegment={handleToggleSegmentSelection}
                onSelectBoundary={handleSelectBoundary}
                onAddSegmentFromPoints={handleAddSegmentFromPoints}
                onUpdateStartPoint={() => {}} // Point 1 is always anchored to Point 0 (Origin)!
                onUpdateBoundary={(id, text, updates) => {
                  setExportBoundaries(prev => prev.map(b => b.id === id ? { ...b, text, ...(updates || {}) } : b));
                }}
                onUpdateBoundaryPosition={(id, x, y) => {
                  setExportBoundaries(prev => prev.map(b => b.id === id ? { ...b, x, y } : b));
                }}
                onRemoveBoundary={(id) => {
                  setExportBoundaries(prev => prev.filter(b => b.id !== id));
                }}
              />
            ) : (
              <GoogleMapsOverlay
                lot={singleLot}
                startCoordinate={startCoordinate}
                onUpdateStartCoordinate={(coord, desc) => {
                  setStartCoordinate(coord);
                  if (desc) showToast(desc);
                }}
                mapSettings={mapSettings}
                onUpdateMapSettings={setMapSettings}
                tiePoint={activeTiePointSelection ? {
                  id: activeTiePointSelection.tiePoint.id,
                  name: activeTiePointSelection.tiePoint.name,
                  code: activeTiePointSelection.tiePoint.code,
                  lat: activeTiePointSelection.tiePoint.lat,
                  lng: activeTiePointSelection.tiePoint.lng,
                  cadastre: activeTiePointSelection.tiePoint.cadastre,
                  description: activeTiePointSelection.tiePoint.description,
                  municipality: activeTiePointSelection.municipality,
                  province: activeTiePointSelection.province
                } : null}
                currentTiePointSelection={activeTiePointSelection}
                onSelectTiePoint={handleSelectTiePoint}
                onClearTiePoint={handleClearTiePoint}
              />
            )}

            {/* Active AI Scanning Overlay */}
            {isParsingDeed && (
              <div className="absolute inset-0 bg-white/85 backdrop-blur-xs z-30 flex flex-col items-center justify-center p-6 text-center">
                <div className="w-14 h-14 rounded-2xl bg-violet-100 border border-violet-200 flex items-center justify-center text-violet-700 mb-3 shadow-xs">
                  <Sparkles className="w-7 h-7 text-violet-700 animate-pulse" />
                </div>
                <h3 className="text-base font-black text-[#2C2C24] uppercase tracking-wider mb-1">
                  Scanning Deed & Technical Description...
                </h3>
                <p className="text-xs text-[#7A7A6F] max-w-sm leading-relaxed mb-4">
                  AI is reading bearings, distances, and boundary courses from your uploaded document. The plot will appear automatically once parsed.
                </p>
                <div className="flex items-center gap-2 text-xs font-bold text-violet-800 bg-violet-50 px-3.5 py-2 rounded-xl border border-violet-200 shadow-2xs">
                  <Loader className="w-4 h-4 animate-spin text-violet-700" />
                  <span>Processing document page(s)...</span>
                </div>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Start New Blank Plot Confirmation Modal */}
      {showNewPlotConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2C24]/30 backdrop-blur-sm p-4">
          <div className="bg-[#FAF9F5] rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-[#D6D6CF]">
            <div className="p-4 md:p-5 border-b border-[#D6D6CF] flex justify-between items-center bg-white">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#5A5A40]" />
                <h2 className="text-sm font-black uppercase tracking-widest text-[#2C2C24]">Start New Blank Plot</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowNewPlotConfirmModal(false)}
                className="text-[#7A7A6F] hover:text-[#D32F2F] transition-colors rounded-full bg-[#EBEBE3] p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-[#4A4A3F] leading-relaxed">
                You currently have <span className="font-bold text-[#2C2C24]">{segments.length}</span> boundary {segments.length === 1 ? 'course' : 'courses'} on the canvas. Starting a new blank plot will clear the current workspace (you can save it first or use Undo afterward).
              </p>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#D6D6CF]">
                <button
                  type="button"
                  onClick={() => setShowNewPlotConfirmModal(false)}
                  className="px-3.5 py-2 bg-[#EBEBE3] hover:bg-[#D6D6CF] text-[#2C2C24] rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewPlotConfirmModal(false);
                    openSavePlotModal();
                  }}
                  className="px-3.5 py-2 bg-white hover:bg-[#EBEBE3] border border-[#D6D6CF] text-[#5A5A40] rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Current First</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleStartBlankPlot(false);
                    showToast("New plot started");
                  }}
                  className="px-4 py-2 bg-[#5A5A40] hover:bg-[#4E4E37] text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Plot</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Save Plot Custom Name Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2C24]/30 backdrop-blur-sm p-4">
          <div className="bg-[#FAF9F5] rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-[#D6D6CF]">
            <div className="p-4 md:p-5 border-b border-[#D6D6CF] flex justify-between items-center bg-white">
              <div className="flex items-center gap-2">
                <Save className="w-4 h-4 text-[#5A5A40]" />
                <h2 className="text-sm font-black uppercase tracking-widest text-[#2C2C24]">Save Lot Plot</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="text-[#7A7A6F] hover:text-[#D32F2F] transition-colors rounded-full bg-[#EBEBE3] p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveCurrentPlot(e, savePlotNameInput);
              }}
              className="p-5 space-y-4"
            >
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-[#7A7A6F] block mb-1.5">
                  Custom Lot Plot Name (Optional)
                </label>
                <input
                  type="text"
                  autoFocus
                  placeholder="Enter custom name (e.g. Lot 15B - Cruz Survey)"
                  value={savePlotNameInput}
                  onChange={(e) => setSavePlotNameInput(e.target.value)}
                  className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3.5 py-2.5 text-xs text-[#2C2C24] font-bold outline-none placeholder:text-[#ADADA6] focus:border-[#5A5A40] focus:ring-1 focus:ring-[#5A5A40]"
                />
                <p className="text-[11px] text-[#7A7A6F] mt-2 leading-relaxed">
                  Leave blank if you want to use the default name:{' '}
                  <span className="font-bold text-[#5A5A40]">{getDefaultPlotName()}</span>
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#D6D6CF]">
                <button
                  type="button"
                  onClick={() => setShowSaveModal(false)}
                  className="px-4 py-2 bg-[#EBEBE3] hover:bg-[#D6D6CF] text-[#2C2C24] rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#5A5A40] hover:bg-[#4E4E37] text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savePlotNameInput.trim() ? 'Save with Custom Name' : 'Save with Default Name'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Modal Overlay */}
      {showHistoryModal && (() => {
        const nowMs = Date.now();
        const activeSavedPlots = savedPlots.filter(p => !p.deletedAt);
        const trashedPlots = savedPlots
          .filter(p => Boolean(p.deletedAt) && !isPlotTrashExpired(p, nowMs))
          .sort((a, b) => new Date(b.deletedAt || 0).getTime() - new Date(a.deletedAt || 0).getTime());

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2C24]/30 backdrop-blur-sm p-4 md:p-8">
            <div className="bg-[#FAF9F5] rounded-3xl w-full max-w-[540px] max-h-[85vh] flex flex-col shadow-2xl overflow-hidden border border-[#D6D6CF]">
              <div className="p-4 md:p-5 border-b border-[#D6D6CF] flex justify-between items-center bg-white shrink-0">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-[#5A5A40]" />
                  <h2 className="text-sm font-black uppercase tracking-widest text-[#2C2C24]">Saved Plots & History</h2>
                </div>
                <button onClick={() => setShowHistoryModal(false)} className="text-[#7A7A6F] hover:text-[#D32F2F] transition-colors rounded-full bg-[#EBEBE3] p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>
              
              {/* Storage Mode Banner */}
              <div className="px-4 py-2 bg-[#FAF9F5] border-b border-[#D6D6CF] flex items-center justify-between text-xs font-bold">
                {authUser ? (
                  <div className="flex items-center gap-2 text-emerald-800">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                    <span className="truncate">Cloud Sync: <span className="font-extrabold">{authUser.email}</span></span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between w-full gap-2 text-[#7A7A6F]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span className="truncate text-[11px]">Local Browser Storage Mode</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      className="px-2 py-1 bg-white hover:bg-[#FAF9F5] border border-[#D6D6CF] text-[#2C2C24] text-[11px] font-black rounded-lg transition-all shadow-2xs flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <svg className="w-3 h-3 shrink-0" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                      </svg>
                      <span>Sign In</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Saved Plots vs 7-Day Trash Tabs */}
              <div className="flex border-b border-[#D6D6CF] bg-[#EBEBE3]/60 px-4 pt-2 gap-2 text-xs font-bold shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setHistoryModalTab('active');
                    setConfirmPermanentDeleteId(null);
                    setConfirmEmptyTrash(false);
                  }}
                  className={`pb-2 px-3 flex items-center gap-1.5 border-b-2 transition-all cursor-pointer ${
                    historyModalTab === 'active'
                      ? 'border-[#5A5A40] text-[#2C2C24] font-black'
                      : 'border-transparent text-[#7A7A6F] hover:text-[#2C2C24]'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Saved Plots ({activeSavedPlots.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHistoryModalTab('trash');
                    setEditingPlotId(null);
                  }}
                  className={`pb-2 px-3 flex items-center gap-1.5 border-b-2 transition-all cursor-pointer ${
                    historyModalTab === 'trash'
                      ? 'border-rose-700 text-rose-900 font-black'
                      : 'border-transparent text-[#7A7A6F] hover:text-[#2C2C24]'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Trash ({trashedPlots.length})</span>
                </button>
              </div>

              {historyModalTab === 'active' ? (
                <>
                  <div className="p-4 bg-white border-b border-[#D6D6CF]">
                    <form onSubmit={(e) => { e.preventDefault(); handleSaveCurrentPlot(e); }} className="flex gap-2">
                      <input 
                        type="text" 
                        placeholder={activePlotId ? "Save as new copy (enter name)..." : "Custom plot name (leave blank for default)..."} 
                        value={newPlotName}
                        onChange={e => setNewPlotName(e.target.value)}
                        className="flex-1 bg-[#F5F5F0] border border-[#D6D6CF] rounded-xl px-3 py-2 text-xs text-[#2C2C24] font-bold outline-none placeholder:text-[#ADADA6] focus:ring-1 focus:ring-[#5A5A40]"
                      />
                      <button 
                        type="submit"
                        disabled={segments.length === 0 && exportBoundaries.length === 0}
                        className="px-4 py-2 bg-[#5A5A40] disabled:bg-[#FAF9F5] disabled:text-[#ADADA6] text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-[#4E4E37] disabled:border disabled:border-[#D6D6CF] flex items-center gap-1.5 transition-all cursor-pointer"
                        title={activePlotId && !newPlotName.trim() ? "Update active saved plot" : "Save current plot state to history"}
                      >
                        <Save className="w-4 h-4" />
                        <span>{newPlotName.trim() ? 'Save Copy' : (activePlotId ? 'Update Plot' : 'Save Plot')}</span>
                      </button>
                    </form>
                  </div>

                  <div className="p-4 overflow-y-auto bg-[#F5F5F0] flex-1">
                    {activeSavedPlots.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                        <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-sm mb-3 text-[#ADADA6]">
                          <History className="w-6 h-6" />
                        </div>
                        <p className="text-xs text-[#7A7A6F] font-medium leading-relaxed">
                          No saved plots yet.<br/>Plot some boundaries and save them here<br/>to reload them later.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {activeSavedPlots.map((plot) => (
                          <div 
                            key={plot.id} 
                            onClick={() => { if (editingPlotId !== plot.id) { handleLoadPlot(plot); setShowHistoryModal(false); } }}
                            className={`group flex items-center justify-between gap-3 p-3 rounded-2xl border transition-all bg-white ${
                              editingPlotId === plot.id ? 'border-[#5A5A40] shadow-md ring-2 ring-amber-500/20' : 'border-[#D6D6CF] hover:border-[#5A5A40] hover:shadow-md cursor-pointer'
                            }`}
                          >
                            {editingPlotId === plot.id ? (
                              <div className="flex-1" onClick={e => e.stopPropagation()}>
                                <form onSubmit={(e) => handleSaveRename(plot.id, e)} className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    value={editingPlotName}
                                    onChange={e => setEditingPlotName(e.target.value)}
                                    autoFocus
                                    className="flex-1 bg-[#F5F5F0] border border-[#5A5A40] rounded-lg px-2.5 py-1.5 text-sm font-bold text-[#2C2C24] outline-none"
                                  />
                                  <button
                                    type="submit"
                                    className="px-3 py-1.5 bg-[#5A5A40] text-white rounded-lg text-xs font-black uppercase tracking-wider hover:bg-[#4E4E37] transition-all whitespace-nowrap"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={handleCancelRename}
                                    className="px-3 py-1.5 bg-[#EBEBE3] text-[#7A7A6F] rounded-lg text-xs font-black uppercase tracking-wider hover:bg-[#D6D6CF] transition-all whitespace-nowrap"
                                  >
                                    Cancel
                                  </button>
                                </form>
                              </div>
                            ) : (
                              <>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 mb-1">
                                    <span className="text-sm font-black text-[#2C2C24] truncate block group-hover:text-[#5A5A40]" title={plot.name}>
                                      {plot.name}
                                    </span>
                                    <span className="text-[9px] font-mono font-bold px-2 py-0.5 bg-[#EBEBE3] text-[#5A5A40] rounded-full shrink-0">
                                      {plot.segments.length} lines
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-3 text-[10px] text-[#7A7A6F] font-medium">
                                    <span>{plot.dateSaved}</span>
                                    {plot.statedArea && (
                                      <span className="flex items-center gap-1 before:content-['•'] before:text-[#D6D6CF]">
                                        {plot.statedArea} sq units
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0 bg-[#F5F5F0] rounded-lg p-1 opacity-80 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                                  <button 
                                    type="button"
                                    onClick={(e) => handleStartRename(plot.id, plot.name, e)}
                                    className="p-1.5 text-[#7A7A6F] hover:text-[#5A5A40] hover:bg-white rounded-md border border-transparent hover:border-[#D6D6CF] hover:shadow-xs transition-all cursor-pointer"
                                    title="Rename saved lot"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button 
                                    type="button"
                                    onClick={(e) => handleDeleteSavedPlot(plot.id, e)}
                                    className="p-1.5 text-[#7A7A6F] hover:text-[#D32F2F] hover:bg-rose-50 rounded-md border border-transparent hover:border-rose-200 hover:shadow-xs transition-all cursor-pointer"
                                    title="Move to Trash (auto-deletes after 7 days)"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex flex-col flex-1 min-h-0 bg-[#F5F5F0]">
                  <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-2 text-[11px] text-amber-900 shrink-0">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span className="font-medium">Plots in Trash automatically delete forever after 7 days.</span>
                    </div>
                    {trashedPlots.length > 0 && (
                      confirmEmptyTrash ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={handleEmptyTrash}
                            className="px-2 py-1 bg-rose-700 hover:bg-rose-800 text-white rounded-md text-[10px] font-black uppercase tracking-wider cursor-pointer"
                          >
                            Confirm Empty
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmEmptyTrash(false)}
                            className="px-2 py-1 bg-white border border-[#D6D6CF] text-[#2C2C24] rounded-md text-[10px] font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmEmptyTrash(true)}
                          className="px-2.5 py-1 bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 rounded-md text-[10px] font-black uppercase tracking-wider shrink-0 cursor-pointer"
                        >
                          Empty Trash
                        </button>
                      )
                    )}
                  </div>

                  <div className="p-4 overflow-y-auto flex-1">
                    {trashedPlots.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                        <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-sm mb-3 text-[#ADADA6]">
                          <Trash2 className="w-6 h-6" />
                        </div>
                        <p className="text-xs text-[#7A7A6F] font-medium leading-relaxed">
                          Trash is empty.<br/>Deleted plots stay here for 7 days before permanent removal.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {trashedPlots.map((plot) => (
                          <div
                            key={plot.id}
                            className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-[#D6D6CF] bg-white"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-sm font-black text-[#2C2C24] truncate block" title={plot.name}>
                                  {plot.name}
                                </span>
                                <span className="text-[9px] font-mono font-bold px-2 py-0.5 bg-amber-100 text-amber-900 rounded-full shrink-0">
                                  {getTrashTimeRemainingLabel(plot.deletedAt)}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 text-[10px] text-[#7A7A6F] font-medium">
                                <span>{plot.segments.length} lines</span>
                                <span className="before:content-['•'] before:mr-1.5 before:text-[#D6D6CF]">
                                  Saved: {plot.dateSaved}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => handleRestoreSavedPlot(plot.id, e)}
                                className="px-2.5 py-1.5 bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#D6D6CF] text-[#5A5A40] rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-all cursor-pointer"
                                title="Restore plot back to Saved Plots"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Restore</span>
                              </button>

                              {confirmPermanentDeleteId === plot.id ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={(e) => handlePermanentDeletePlot(plot.id, e)}
                                    className="px-2 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setConfirmPermanentDeleteId(null);
                                    }}
                                    className="px-2 py-1.5 bg-[#EBEBE3] text-[#2C2C24] rounded-lg text-[10px] font-bold cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmPermanentDeleteId(plot.id);
                                  }}
                                  className="p-1.5 text-[#7A7A6F] hover:text-rose-700 hover:bg-rose-50 rounded-lg border border-transparent hover:border-rose-200 transition-all cursor-pointer"
                                  title="Delete permanently right now"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Export Modal Overlay */}
      {showExportModal && (
        <ExportPlotModal
          isOpen={showExportModal}
          elderMode={false}
          onClose={() => setShowExportModal(false)}
          paperSize={exportPaperSize}
          onChangePaperSize={setExportPaperSize}
          paperOrientation={exportPaperOrientation}
          onChangePaperOrientation={setExportPaperOrientation}
          autoFit={exportAutoFit}
          onToggleAutoFit={handleToggleAutoFitExport}
          inchValue={exportInchValue}
          onChangeInchValue={setExportInchValue}
          inchUnit={exportInchUnit}
          onChangeInchUnit={handleChangeInchUnitExport}
          offsetXIn={exportOffsetXIn}
          onChangeOffsetXIn={setExportOffsetXIn}
          offsetYIn={exportOffsetYIn}
          onChangeOffsetYIn={setExportOffsetYIn}
          onResetCenter={handleFitAndCenterExport}
          metrics={computeActiveExportMetrics(false)}
          exportFileName={exportFileName}
          onChangeExportFileName={setExportFileName}
          exportTitle={exportTitle}
          onChangeExportTitle={setExportTitle}
          exportLotNo={exportLotNo}
          onChangeExportLotNo={setExportLotNo}
          exportArea={exportArea}
          onChangeExportArea={setExportArea}
          exportOwner={exportOwner}
          onChangeExportOwner={setExportOwner}
          previewUrl={exportPreviewUrl}
          onDownloadCSV={handleDownloadCSV}
          onDownloadMAP={handleDownloadMAP}
          onDownloadKML={handleDownloadKML}
          onDownloadPNG={() => handleDownloadPNG(false)}
          onDownloadPDF={() => handleDownloadPDF(false)}
        />
      )}

      {/* Shortcut Toast Feedback Banner */}
      {shortcutToast && (
        <div className="fixed bottom-10 right-6 z-50 bg-[#2C2C24] text-white px-4 py-2.5 rounded-xl shadow-xl border border-[#5A5A40] text-xs font-bold flex items-center gap-2 animate-bounce">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{shortcutToast}</span>
        </div>
      )}

      {/* Interactive 5-Step Guided Tutorial Modal */}
      <InteractiveTutorial 
        isOpen={showTutorial} 
        onClose={() => {
          setShowTutorial(false);
          markGuideCompleted();
        }}
        onStartBlankPlot={() => {
          markGuideCompleted();
          handleStartBlankPlot(false);
        }}
      />

      {/* Philippine / Geoplotter CSV Format & File Upload Modal */}
      <CsvFormatModal
        isOpen={showCsvFormatModal}
        onClose={() => setShowCsvFormatModal(false)}
        onImportSegments={handleImportCsvSegments}
        currentUnit={currentLotUnit}
      />

      {/* Simple micro footer */}
      <footer className="h-6 bg-[#5A5A40] text-[#D6D6CF] px-4 md:px-6 flex items-center justify-between text-[8px] md:text-[9px] font-black tracking-widest uppercase shrink-0">
        <span className="truncate mr-2">TerraPlot<span className="hidden md:inline"> Workspace • Point 1 Anchored (0, 0)</span></span>
        <span className="shrink-0">Units: <span className="hidden md:inline">{currentLotUnit === 'm' ? 'Metric' : 'Imperial'}</span><span className="md:hidden">{currentLotUnit}</span></span>
      </footer>
    </div>
  );
}
