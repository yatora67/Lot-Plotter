import React, { useEffect, useState } from 'react';
import {
  Compass,
  Undo,
  FolderOpen,
  SlidersHorizontal,
  Edit2,
  Check,
  Loader,
  FileText,
  UploadCloud,
  Plus,
  Trash2,
  X,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Save,
  Printer,
  Image as ImageIcon,
  Sparkles,
  Tag,
  Eye,
  EyeOff,
  Globe
} from 'lucide-react';
import { Lot, LotStatistics, SurveySegment, UnitType } from '../types';
import { diagnoseSpecificSegmentsCorrections, DirectionFlipMode, getActiveCourseNumberMap, SpecificMeasurementOptions } from '../utils/surveyMath';
import { PlotCanvas } from './PlotCanvas';

interface BoundaryNote {
  id: string;
  text: string;
  color?: string;
  rotation?: number;
  x?: number;
  y?: number;
}

interface QueuedScanFile {
  id: string;
  name: string;
  type: string;
  base64Data: string;
}

interface ElderWorkspaceProps {
  elderStep: 1 | 2 | 3;
  onChangeStep: (step: 1 | 2 | 3) => void;
  onGoHome: () => void;
  onSwitchToStandardView: () => void;
  activePlotId: string | null;
  activePlotName: string;
  isEditingTopNavName: boolean;
  topNavNameInput: string;
  onChangeTopNavNameInput: (val: string) => void;
  onStartTopNavRename: () => void;
  onCommitTopNavRename: () => void;
  onCancelTopNavRename: () => void;
  autosaveStatus: 'idle' | 'saving' | 'saved' | 'error';
  canUndo: boolean;
  onUndo: () => void;
  onOpenHistory: () => void;
  onSavePlot: () => void;
  onRequestNewPlot: () => void;
  renderAuthWidget: (compact?: boolean) => React.ReactNode;
  renderBroadcastToast: () => React.ReactNode;

  // Step 1: AI Scan & Manual Entry
  aiTab: 'upload' | 'text';
  onChangeAiTab: (tab: 'upload' | 'text') => void;
  isDraggingFile: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  scanFiles: QueuedScanFile[];
  onClearScanFiles: () => void;
  onRemoveScanFile: (id: string) => void;
  onAnalyzeQueuedDocuments: () => void;
  deedDescription: string;
  onChangeDeedDescription: (val: string) => void;
  onRunDeedParser: () => void;
  isParsingDeed: boolean;
  isExtractingText: boolean;
  deedError: string | null;
  deedSuccess: string | null;

  bearDirection1: 'N' | 'S';
  onChangeBearDirection1: (val: 'N' | 'S') => void;
  bearDegrees: string;
  onChangeBearDegrees: (val: string) => void;
  bearMinutes: string;
  onChangeBearMinutes: (val: string) => void;
  bearSeconds: string;
  onChangeBearSeconds: (val: string) => void;
  bearDirection2: 'E' | 'W';
  onChangeBearDirection2: (val: 'E' | 'W') => void;
  distance: string;
  onChangeDistance: (val: string) => void;
  segmentUnit: UnitType;
  onChangeSegmentUnit: (val: UnitType) => void;
  boundDescription: string;
  onChangeBoundDescription: (val: string) => void;
  onAddSegment: (e: React.FormEvent) => void;
  segments: SurveySegment[];
  selectedSegmentId: string | null;
  selectedSegmentIds: string[];
  isMultiSelectMode: boolean;
  onSelectSegment: (id: string | null) => void;
  onToggleSegmentSelection: (id: string, additive: boolean) => void;
  onToggleMultiSelectMode: () => void;
  onSelectAllSegments: () => void;
  onClearSegmentSelection: () => void;
  onUpdateSegment: (id: string, fields: Partial<SurveySegment>) => void;
  onDeleteSegment: (id: string) => void;

  // Step 2: Check Lot & Labels
  statistics: LotStatistics;
  currentLotUnit: UnitType;
  onApplyCompassAdjustment: () => void;
  onApplySpecificLineCorrection: () => void;
  onFlipSelectedDirection: (mode: DirectionFlipMode) => void;
  onRotateSelectedDegrees: (deltaDeg: number) => void;
  onComplementSelectedAngle: () => void;
  onAdjustSelectedMeasurement: (opts: SpecificMeasurementOptions, label: string) => void;
  onApplySpecificLotResult: (nextLot: Lot, message: string) => void;
  showBearings: boolean;
  onToggleBearings: () => void;
  labelMode: 'none' | 'numbers' | 'full';
  onToggleCornerNumbers: () => void;
  exportBoundaries: BoundaryNote[];
  onAddBoundaryNote: (text: string) => void;
  onUpdateBoundaryNote: (id: string, text: string, updates?: { color?: string; rotation?: number }) => void;
  onUpdateBoundaryPosition: (id: string, x: number, y: number) => void;
  onRemoveBoundaryNote: (id: string) => void;

  // Step 3: Save & Print Details
  exportTitle: string;
  onChangeExportTitle: (val: string) => void;
  exportLotNo: string;
  onChangeExportLotNo: (val: string) => void;
  exportOwner: string;
  onChangeExportOwner: (val: string) => void;
  onDownloadPDF: () => void;
  onDownloadPNG: () => void;
  onDownloadKML: () => void;

  // Canvas Props
  singleLot: Lot;
  gridSnapEnabled: boolean;
  lineColor: string;
  textColor: string;
  pointColor: string;
  onAddSegmentFromPoints: (dx: number, dy: number) => void;
}

export const ElderWorkspace: React.FC<ElderWorkspaceProps> = ({
  elderStep,
  onChangeStep,
  onGoHome,
  onSwitchToStandardView,
  activePlotId,
  activePlotName,
  isEditingTopNavName,
  topNavNameInput,
  onChangeTopNavNameInput,
  onStartTopNavRename,
  onCommitTopNavRename,
  onCancelTopNavRename,
  autosaveStatus,
  canUndo,
  onUndo,
  onOpenHistory,
  onSavePlot,
  onRequestNewPlot,
  renderAuthWidget,
  renderBroadcastToast,

  aiTab,
  onChangeAiTab,
  isDraggingFile,
  onDragOver,
  onDragLeave,
  onDrop,
  onFileChange,
  scanFiles,
  onClearScanFiles,
  onRemoveScanFile,
  onAnalyzeQueuedDocuments,
  deedDescription,
  onChangeDeedDescription,
  onRunDeedParser,
  isParsingDeed,
  isExtractingText,
  deedError,
  deedSuccess,

  bearDirection1,
  onChangeBearDirection1,
  bearDegrees,
  onChangeBearDegrees,
  bearMinutes,
  onChangeBearMinutes,
  bearSeconds,
  onChangeBearSeconds,
  bearDirection2,
  onChangeBearDirection2,
  distance,
  onChangeDistance,
  segmentUnit,
  onChangeSegmentUnit,
  boundDescription,
  onChangeBoundDescription,
  onAddSegment,
  segments,
  selectedSegmentId,
  selectedSegmentIds,
  isMultiSelectMode,
  onSelectSegment,
  onToggleSegmentSelection,
  onToggleMultiSelectMode,
  onSelectAllSegments,
  onClearSegmentSelection,
  onUpdateSegment,
  onDeleteSegment,

  statistics,
  currentLotUnit,
  onApplyCompassAdjustment,
  onApplySpecificLineCorrection,
  onFlipSelectedDirection,
  onRotateSelectedDegrees,
  onComplementSelectedAngle,
  onAdjustSelectedMeasurement,
  onApplySpecificLotResult,
  showBearings,
  onToggleBearings,
  labelMode,
  onToggleCornerNumbers,
  exportBoundaries,
  onAddBoundaryNote,
  onUpdateBoundaryNote,
  onUpdateBoundaryPosition,
  onRemoveBoundaryNote,

  exportTitle,
  onChangeExportTitle,
  exportLotNo,
  onChangeExportLotNo,
  exportOwner,
  onChangeExportOwner,
  onDownloadPDF,
  onDownloadPNG,
  onDownloadKML,

  singleLot,
  gridSnapEnabled,
  lineColor,
  textColor,
  pointColor,
  onAddSegmentFromPoints
}) => {
  const [newNoteText, setNewNoteText] = useState('');
  const [isExportingAction, setIsExportingAction] = useState<'pdf' | 'png' | 'kml' | null>(null);
  const [elderDegInput, setElderDegInput] = useState('5');
  const [elderDistInput, setElderDistInput] = useState('1');
  const [editingSideDraft, setEditingSideDraft] = useState<{
    id: string;
    bearing: string;
    distance: string;
  } | null>(null);

  useEffect(() => {
    if (!selectedSegmentId) {
      setEditingSideDraft(null);
      return;
    }
    const target = segments.find(s => s.id === selectedSegmentId);
    if (!target) {
      setEditingSideDraft(null);
      return;
    }
    setEditingSideDraft({
      id: target.id,
      bearing: target.bearing,
      distance: String(target.distance)
    });
  }, [selectedSegmentId]);

  const unitWord = currentLotUnit === 'm' ? 'meters' : 'feet';

  const handleAddNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newNoteText.trim();
    if (!cleaned) return;
    onAddBoundaryNote(cleaned);
    setNewNoteText('');
  };

  return (
    <div className="flex flex-col h-screen w-full bg-[#FAF9F5] text-[#1E201A] font-sans selection:bg-[#EBEBE3]">
      {renderBroadcastToast()}

      {/* Clean, Spacious Elder Top Header (Canvas Only — No Google Maps Switcher) */}
      <header className="min-h-[64px] py-2 flex flex-wrap items-center justify-between px-4 md:px-6 bg-[#EBEBE3] border-b border-[#C8C8BE] shrink-0 gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onGoHome}
            className="px-3.5 py-2 min-h-[44px] text-sm font-bold bg-white border border-[#C8C8BE] rounded-xl text-[#1E201A] hover:bg-[#F5F5F0] transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            title="Return to Home Screen"
          >
            <Compass className="w-4 h-4 text-[#4A5336] shrink-0" />
            <span>Home</span>
          </button>

          {/* Editable Active Lot Name */}
          {isEditingTopNavName ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onCommitTopNavRename();
              }}
              className="flex items-center gap-1.5 bg-white border-2 border-[#4A5336] rounded-xl px-3 py-1.5 min-h-[44px] shrink-0"
            >
              <input
                type="text"
                autoFocus
                value={topNavNameInput}
                onChange={(e) => onChangeTopNavNameInput(e.target.value)}
                onBlur={onCommitTopNavRename}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    onCancelTopNavRename();
                  }
                }}
                placeholder="Type lot name..."
                maxLength={200}
                className="w-[170px] sm:w-[220px] text-base font-bold text-[#1E201A] bg-transparent outline-none"
              />
              <button
                type="submit"
                onMouseDown={(e) => e.preventDefault()}
                className="px-2.5 py-1 bg-[#4A5336] text-white rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Save Name
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={onStartTopNavRename}
              className="flex items-center gap-2 px-3.5 py-2 min-h-[44px] bg-white hover:bg-[#F5F5F0] border border-[#C8C8BE] rounded-xl transition-colors cursor-pointer max-w-[260px] sm:max-w-[320px] shrink-0"
              title="Tap to change the name of this lot"
            >
              <FileText className="w-4 h-4 text-[#4A5336] shrink-0" />
              <span className="truncate text-base font-black text-[#1E201A]">
                {activePlotName || exportTitle.trim() || 'Untitled Lot'}
              </span>
              <Edit2 className="w-4 h-4 text-[#4A5336] shrink-0" />
            </button>
          )}

          {autosaveStatus === 'saving' && (
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#4A4E43] whitespace-nowrap shrink-0">
              <Loader className="w-4 h-4 animate-spin" />
              <span>Saving...</span>
            </span>
          )}
          {autosaveStatus === 'saved' && (
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-800 whitespace-nowrap shrink-0">
              <Check className="w-4 h-4" />
              <span>All Changes Saved</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="px-3.5 py-2 min-h-[44px] text-sm font-bold bg-white border border-[#C8C8BE] rounded-xl text-[#1E201A] hover:bg-[#F5F5F0] disabled:opacity-40 transition-colors flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            title="Undo your last change"
          >
            <Undo className="w-4 h-4 text-[#4A5336] shrink-0" />
            <span>Undo</span>
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            className="px-3.5 py-2 min-h-[44px] text-sm font-bold bg-white border border-[#C8C8BE] rounded-xl text-[#1E201A] hover:bg-[#F5F5F0] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            title="View your saved lots"
          >
            <FolderOpen className="w-4 h-4 text-[#4A5336] shrink-0" />
            <span>My Saved Lots</span>
          </button>

          <button
            type="button"
            onClick={onSwitchToStandardView}
            className="px-3.5 py-2 min-h-[44px] text-sm font-bold bg-white border border-[#C8C8BE] rounded-xl text-[#1E201A] hover:bg-[#F5F5F0] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            title="Temporarily switch to the full Standard View with Google Maps and advanced CAD tools"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#4A5336] shrink-0" />
            <span>Standard View</span>
          </button>

          <div className="pl-1 border-l border-[#C8C8BE] shrink-0">
            {renderAuthWidget(true)}
          </div>
        </div>
      </header>

      {/* Guided 2-Column Workspace (Left 3-Step Panel + Right Canvas Only) */}
      <div className="flex flex-col lg:flex-row flex-1 overflow-y-auto lg:overflow-hidden p-4 gap-4">
        {/* Left Guided 3-Step Panel */}
        <aside className="w-full lg:w-[440px] xl:w-[470px] flex flex-col bg-white border border-[#C8C8BE] rounded-2xl shadow-xs shrink-0 lg:h-full overflow-hidden">
          {/* 3-Step Tab Bar */}
          <div className="grid grid-cols-3 gap-1.5 p-2.5 bg-[#EBEBE3] border-b border-[#C8C8BE] shrink-0">
            {[
              { step: 1 as const, label: '1. Add Lot' },
              { step: 2 as const, label: '2. Check Lot' },
              { step: 3 as const, label: '3. Save & Print' }
            ].map((item) => {
              const isActive = elderStep === item.step;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => onChangeStep(item.step)}
                  className={`py-2.5 px-2 min-h-[44px] rounded-xl text-sm font-black transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#4A5336] text-white shadow-xs'
                      : 'bg-white text-[#1E201A] border border-[#C8C8BE] hover:bg-[#F5F5F0]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Step Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {/* STEP 1: ADD YOUR LOT */}
            {elderStep === 1 && (
              <div className="space-y-6">
                <div className="space-y-1">
                  <h2 className="text-xl font-black text-[#1E201A]">
                    Step 1: Add Your Lot Lines
                  </h2>
                  <p className="text-base text-[#4A4E43]">
                    Upload a photo or PDF of your land title, or enter each side below.
                  </p>
                </div>

                {/* Upload or Paste Title Description */}
                <div className="bg-[#FAF9F5] border border-[#C8C8BE] rounded-2xl p-4 space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-base font-black text-[#1E201A] flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-[#4A5336] shrink-0" />
                      <span>Read From Paper Land Title</span>
                    </span>
                    <div className="flex bg-[#EBEBE3] p-1 rounded-xl border border-[#C8C8BE]">
                      <button
                        type="button"
                        onClick={() => onChangeAiTab('upload')}
                        className={`px-3 py-1.5 rounded-lg text-sm font-bold cursor-pointer whitespace-nowrap ${
                          aiTab === 'upload' ? 'bg-[#4A5336] text-white' : 'text-[#1E201A]'
                        }`}
                      >
                        Photo / PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeAiTab('text')}
                        className={`px-3 py-1.5 rounded-lg text-sm font-bold cursor-pointer whitespace-nowrap ${
                          aiTab === 'text' ? 'bg-[#4A5336] text-white' : 'text-[#1E201A]'
                        }`}
                      >
                        Paste Text
                      </button>
                    </div>
                  </div>

                  {aiTab === 'upload' ? (
                    <div className="space-y-3">
                      <div
                        onDragOver={onDragOver}
                        onDragLeave={onDragLeave}
                        onDrop={onDrop}
                        onClick={() => document.getElementById('elder-ai-file-picker')?.click()}
                        className={`border-2 border-dashed rounded-xl p-5 min-h-[110px] flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
                          isDraggingFile
                            ? 'border-[#4A5336] bg-[#EBEBE3]'
                            : 'border-[#B6B6AB] bg-white hover:border-[#4A5336]'
                        }`}
                      >
                        <input
                          id="elder-ai-file-picker"
                          type="file"
                          onChange={onFileChange}
                          accept="application/pdf,image/*"
                          multiple
                          className="hidden"
                          onClick={(e) => e.stopPropagation()}
                        />
                        <UploadCloud className="w-8 h-8 text-[#4A5336] mb-2" />
                        <span className="text-base font-bold text-[#1E201A]">
                          Tap Here to Choose Photo or PDF
                        </span>
                        <span className="text-sm text-[#4A4E43] mt-1">
                          You can pick one or more pages
                        </span>
                      </div>

                      {scanFiles.length > 0 && (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold text-[#1E201A]">
                              Selected Pages ({scanFiles.length})
                            </span>
                            <button
                              type="button"
                              onClick={onClearScanFiles}
                              className="text-sm font-bold text-rose-700 hover:underline cursor-pointer"
                            >
                              Clear Pages
                            </button>
                          </div>

                          <div className="space-y-2">
                            {scanFiles.map((f, idx) => (
                              <div
                                key={f.id}
                                className="flex items-center justify-between gap-2 bg-white border border-[#C8C8BE] rounded-xl px-3 py-2.5"
                              >
                                <span className="text-sm font-bold text-[#1E201A] truncate">
                                  Page {idx + 1}: {f.name}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onRemoveScanFile(f.id)}
                                  className="px-2.5 py-1 text-sm font-bold text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer shrink-0"
                                >
                                  Remove
                                </button>
                              </div>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={onAnalyzeQueuedDocuments}
                            disabled={isExtractingText || isParsingDeed}
                            className="w-full py-3.5 px-4 min-h-[50px] bg-[#4A5336] hover:bg-[#3E462D] disabled:opacity-50 text-white rounded-xl text-base font-black transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {isParsingDeed ? 'Reading & Verifying Lot...' : 'Read Title & Draw Lot'}
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <label className="text-sm font-bold text-[#1E201A] block">
                        Paste the boundary text from your deed below:
                      </label>
                      <textarea
                        value={deedDescription}
                        onChange={(e) => onChangeDeedDescription(e.target.value)}
                        placeholder="Example: Thence N 72-15-00 E, 25.00 meters..."
                        className="w-full h-28 bg-white border border-[#C8C8BE] rounded-xl p-3 text-base text-[#1E201A] outline-none focus:border-[#4A5336]"
                      />
                      <button
                        type="button"
                        onClick={onRunDeedParser}
                        disabled={isExtractingText || isParsingDeed}
                        className="w-full py-3.5 px-4 min-h-[50px] bg-[#4A5336] hover:bg-[#3E462D] disabled:opacity-50 text-white rounded-xl text-base font-black transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {isParsingDeed ? 'Reading Description...' : 'Draw Lot From Text'}
                      </button>
                    </div>
                  )}

                  {deedError && (
                    <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-sm font-semibold text-rose-900 flex items-start gap-2">
                      <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
                      <span>{deedError}</span>
                    </div>
                  )}
                  {deedSuccess && (
                    <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-sm font-semibold text-emerald-900 flex items-start gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                      <span>{deedSuccess}</span>
                    </div>
                  )}
                </div>

                {/* Manual Boundary Line Entry */}
                <form
                  onSubmit={onAddSegment}
                  className="bg-[#FAF9F5] border border-[#C8C8BE] rounded-2xl p-4 space-y-4"
                >
                  <div>
                    <h3 className="text-base font-black text-[#1E201A]">
                      Or Type One Side at a Time
                    </h3>
                    <p className="text-sm text-[#4A4E43]">
                      Example: N 72° 15&apos; 00&quot; E · Length 25 meters
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-bold text-[#1E201A] block">
                      Direction &amp; Angle
                    </label>
                    <div className="grid grid-cols-5 gap-1.5">
                      <select
                        value={bearDirection1}
                        onChange={(e) => onChangeBearDirection1(e.target.value as 'N' | 'S')}
                        className="bg-white border border-[#C8C8BE] rounded-xl py-2.5 px-2 text-base font-bold text-[#1E201A]"
                        aria-label="North or South"
                      >
                        <option value="N">N</option>
                        <option value="S">S</option>
                      </select>
                      <input
                        type="number"
                        value={bearDegrees}
                        onChange={(e) => onChangeBearDegrees(e.target.value)}
                        placeholder="Deg"
                        className="bg-white border border-[#C8C8BE] rounded-xl py-2.5 px-1 text-center text-base font-bold text-[#1E201A] tabular-nums"
                        aria-label="Degrees"
                      />
                      <input
                        type="number"
                        value={bearMinutes}
                        onChange={(e) => onChangeBearMinutes(e.target.value)}
                        placeholder="Min"
                        className="bg-white border border-[#C8C8BE] rounded-xl py-2.5 px-1 text-center text-base font-bold text-[#1E201A] tabular-nums"
                        aria-label="Minutes"
                      />
                      <input
                        type="number"
                        value={bearSeconds}
                        onChange={(e) => onChangeBearSeconds(e.target.value)}
                        placeholder="Sec"
                        className="bg-white border border-[#C8C8BE] rounded-xl py-2.5 px-1 text-center text-base font-bold text-[#1E201A] tabular-nums"
                        aria-label="Seconds"
                      />
                      <select
                        value={bearDirection2}
                        onChange={(e) => onChangeBearDirection2(e.target.value as 'E' | 'W')}
                        className="bg-white border border-[#C8C8BE] rounded-xl py-2.5 px-2 text-base font-bold text-[#1E201A]"
                        aria-label="East or West"
                      >
                        <option value="E">E</option>
                        <option value="W">W</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-sm font-bold text-[#1E201A] block">
                        Side Length
                      </label>
                      <div className="flex bg-white border border-[#C8C8BE] rounded-xl overflow-hidden">
                        <input
                          type="number"
                          step="any"
                          value={distance}
                          onChange={(e) => onChangeDistance(e.target.value)}
                          placeholder="25.00"
                          className="w-full px-3 py-2.5 text-base font-bold text-[#1E201A] outline-none tabular-nums"
                        />
                        <select
                          value={segmentUnit}
                          onChange={(e) => onChangeSegmentUnit(e.target.value as UnitType)}
                          className="bg-[#EBEBE3] px-3 text-base font-bold text-[#1E201A] border-l border-[#C8C8BE]"
                        >
                          <option value="m">meters</option>
                          <option value="ft">feet</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-sm font-bold text-[#1E201A] block">
                        Next To / Line Note (Optional)
                      </label>
                      <input
                        type="text"
                        value={boundDescription}
                        onChange={(e) => onChangeBoundDescription(e.target.value)}
                        placeholder="e.g. Lot 6 or Main Road (adds to Notes)"
                        className="w-full bg-white border border-[#C8C8BE] rounded-xl px-3 py-2.5 text-base text-[#1E201A] outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 px-4 min-h-[48px] bg-[#EBEBE3] hover:bg-[#4A5336] hover:text-white border border-[#C8C8BE] text-[#1E201A] rounded-xl text-base font-black transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-5 h-5 shrink-0" />
                    <span>Add This Side to Lot</span>
                  </button>
                </form>

                {/* Added Sides List */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-black text-[#1E201A]">
                      Added Lot Sides ({segments.filter(s => !s.isHidden).length})
                    </h3>
                    {segments.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={onSelectAllSegments}
                          className="px-2.5 py-1 text-xs font-bold bg-[#EBEBE3] hover:bg-[#DCDCD3] text-[#1E201A] rounded-lg cursor-pointer"
                        >
                          Select All
                        </button>
                        {selectedSegmentIds.length > 0 && (
                          <button
                            type="button"
                            onClick={onClearSegmentSelection}
                            className="px-2.5 py-1 text-xs font-bold bg-amber-100 hover:bg-amber-200 text-amber-950 rounded-lg cursor-pointer"
                          >
                            Clear ({selectedSegmentIds.length})
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {segments.length === 0 ? (
                    <p className="text-sm text-[#4A4E43] bg-[#FAF9F5] border border-[#E2E2DA] rounded-xl p-4">
                      No sides added yet. Scan your land title above or add your first side manually.
                    </p>
                  ) : (() => {
                    const activeCourseMap = getActiveCourseNumberMap(segments);
                    return (
                    <div className="space-y-2.5">
                      {segments.map((seg) => {
                        const isEditing = selectedSegmentId === seg.id;
                        const isChecked = selectedSegmentIds.includes(seg.id);
                        const activeSideNum = activeCourseMap.get(seg.id) ?? null;
                        return (
                          <div
                            key={seg.id}
                            className={`border rounded-xl p-3.5 space-y-3 ${
                              isEditing || isChecked
                                ? 'bg-[#FAF9F5] border-2 border-[#4A5336]'
                                : seg.isHidden
                                  ? 'bg-slate-50 border-slate-200 opacity-70'
                                  : 'bg-white border-[#C8C8BE]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                {!seg.isHidden && activeSideNum !== null && (
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => onToggleSegmentSelection(seg.id, true)}
                                    className="w-5 h-5 rounded border-[#C8C8BE] accent-[#4A5336] cursor-pointer shrink-0"
                                    aria-label={`Select Side ${activeSideNum} for correction`}
                                  />
                                )}
                                <div className="min-w-0">
                                  <span className={`text-base font-black text-[#1E201A] block ${seg.isHidden ? 'line-through text-slate-600' : ''}`}>
                                    {seg.isHidden ? `Hidden Tie-Line: ${seg.bearing}` : `Side ${activeSideNum}: ${seg.bearing}`}
                                  </span>
                                  <span className={`text-sm font-semibold text-[#4A4E43] font-mono tabular-nums ${seg.isHidden ? 'line-through text-slate-500' : ''}`}>
                                    {seg.distance} {seg.unit === 'm' ? 'meters' : 'feet'}
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => onUpdateSegment(seg.id, { isHidden: !seg.isHidden })}
                                  className={`px-2.5 py-1.5 min-h-[38px] rounded-lg text-sm font-bold cursor-pointer ${
                                    seg.isHidden
                                      ? 'bg-amber-100 hover:bg-amber-200 text-amber-900'
                                      : 'bg-[#F5F5F0] hover:bg-[#EBEBE3] text-[#4A4E43]'
                                  }`}
                                  title={seg.isHidden ? 'Unhide this line' : 'Hide this line from plot'}
                                >
                                  {seg.isHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onSelectSegment(isEditing ? null : seg.id)}
                                  className="px-3 py-1.5 min-h-[38px] bg-[#EBEBE3] hover:bg-[#DCDCD3] text-[#1E201A] rounded-lg text-sm font-bold cursor-pointer whitespace-nowrap"
                                >
                                  {isEditing ? 'Close' : 'Edit'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteSegment(seg.id)}
                                  className="px-2.5 py-1.5 min-h-[38px] bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 rounded-lg text-sm font-bold cursor-pointer"
                                  title="Remove this side"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {isEditing && (
                              <div className="pt-2 border-t border-[#E2E2DA] space-y-3">
                                <div>
                                  <label className="text-sm font-bold text-[#1E201A] block mb-1">
                                    Direction (Bearing)
                                  </label>
                                  <input
                                    type="text"
                                    value={editingSideDraft?.id === seg.id ? editingSideDraft.bearing : seg.bearing}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditingSideDraft({
                                        id: seg.id,
                                        bearing: val,
                                        distance:
                                          editingSideDraft?.id === seg.id
                                            ? editingSideDraft.distance
                                            : String(seg.distance)
                                      });
                                    }}
                                    onBlur={() => {
                                      const trimmed = (
                                        editingSideDraft?.id === seg.id ? editingSideDraft.bearing : seg.bearing
                                      ).trim();
                                      if (trimmed && trimmed !== seg.bearing) {
                                        onUpdateSegment(seg.id, { bearing: trimmed });
                                      }
                                    }}
                                    className="w-full bg-white border border-[#C8C8BE] rounded-xl px-3 py-2 text-base font-mono font-bold text-[#1E201A]"
                                  />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <label className="text-sm font-bold text-[#1E201A] block mb-1">
                                      Length
                                    </label>
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={editingSideDraft?.id === seg.id ? editingSideDraft.distance : String(seg.distance)}
                                      onChange={(e) => {
                                        const raw = e.target.value;
                                        setEditingSideDraft({
                                          id: seg.id,
                                          bearing:
                                            editingSideDraft?.id === seg.id
                                              ? editingSideDraft.bearing
                                              : seg.bearing,
                                          distance: raw
                                        });
                                        if (raw.trim() !== '' && !raw.endsWith('.')) {
                                          const v = parseFloat(raw);
                                          if (!isNaN(v) && v >= 0) {
                                            onUpdateSegment(seg.id, { distance: v });
                                          }
                                        }
                                      }}
                                      onBlur={() => {
                                        if (editingSideDraft?.id !== seg.id) return;
                                        const v = parseFloat(editingSideDraft.distance);
                                        if (!isNaN(v) && v >= 0) {
                                          onUpdateSegment(seg.id, { distance: v });
                                          setEditingSideDraft(prev => prev ? { ...prev, distance: String(v) } : null);
                                        } else {
                                          setEditingSideDraft(prev => prev ? { ...prev, distance: String(seg.distance) } : null);
                                        }
                                      }}
                                      className="w-full bg-white border border-[#C8C8BE] rounded-xl px-3 py-2 text-base font-mono font-bold text-[#1E201A]"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-sm font-bold text-[#1E201A] block mb-1">
                                      Unit
                                    </label>
                                    <select
                                      value={seg.unit}
                                      onChange={(e) => onUpdateSegment(seg.id, { unit: e.target.value as UnitType })}
                                      className="w-full bg-white border border-[#C8C8BE] rounded-xl px-3 py-2 text-base font-bold text-[#1E201A]"
                                    >
                                      <option value="m">meters</option>
                                      <option value="ft">feet</option>
                                    </select>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* STEP 2: CHECK LOT & ADD LABELS */}
            {elderStep === 2 && (
              <div className="space-y-6">
                <div className="space-y-1">
                  <h2 className="text-xl font-black text-[#1E201A]">
                    Step 2: Check Your Lot &amp; Add Labels
                  </h2>
                  <p className="text-base text-[#4A4E43]">
                    Review the total lot size, close any small gap, and add helpful labels like road names.
                  </p>
                </div>

                {/* Plain Summary Metrics */}
                <div className="bg-[#FAF9F5] border border-[#C8C8BE] rounded-2xl p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2 border-b border-[#E2E2DA] pb-2.5">
                    <span className="text-base font-bold text-[#4A4E43]">Total Area</span>
                    <div className="text-right">
                      <span className="text-xl font-black text-[#1E201A] font-mono tabular-nums block">
                        {statistics.areaSqMeters.toLocaleString(undefined, { maximumFractionDigits: 1 })} sq. m
                      </span>
                      <span className="text-sm text-[#4A4E43] font-mono tabular-nums">
                        {statistics.areaHectares.toFixed(4)} ha · {statistics.areaAcres.toFixed(3)} acres
                      </span>
                    </div>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-b border-[#E2E2DA] pb-2.5">
                    <span className="text-base font-bold text-[#4A4E43]">Total Perimeter</span>
                    <span className="text-lg font-black text-[#1E201A] font-mono tabular-nums">
                      {statistics.perimeter.toFixed(1)} {unitWord}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-base font-bold text-[#4A4E43]">Boundary Sides</span>
                    <span className="text-lg font-black text-[#1E201A] font-mono tabular-nums">
                      {segments.filter(s => !s.isHidden).length} sides
                    </span>
                  </div>
                </div>

                {/* Friendly Shape Closure Status + Specific Side Corrector (Direction, Degrees & Measurements) */}
                {segments.length === 0 ? (
                  <div className="p-4 bg-[#FAF9F5] border border-[#C8C8BE] rounded-2xl text-base text-[#4A4E43]">
                    Add lot sides in Step 1 first so you can review and correct them here.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {segments.length < 3 ? (
                      <div className="p-4 bg-[#FAF9F5] border border-[#C8C8BE] rounded-2xl text-base text-[#4A4E43]">
                        Add at least 3 sides in Step 1 to check full lot closure. You can still adjust any selected side&apos;s direction, degrees, or length below.
                      </div>
                    ) : statistics.closureDistance <= 0.05 ? (
                      <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl flex items-start gap-3">
                        <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <span className="text-base font-black text-emerald-950 block">
                            Your Lot Shape Closes Cleanly
                          </span>
                          <p className="text-sm text-emerald-900">
                            The final boundary line meets right back at Corner 1.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 bg-amber-50 border border-amber-300 rounded-2xl space-y-3">
                        <div className="flex items-start gap-3">
                          <AlertCircle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <span className="text-base font-black text-amber-950 block">
                              Gap Between Corners ({statistics.closureDistance.toFixed(2)} {unitWord})
                            </span>
                            <p className="text-sm text-amber-900">
                              Select specific side(s) below to correct their direction, degrees, or measurements, or gently auto-close all sides.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Plain-Language Specific Side Selector & Corrector */}
                    {(() => {
                      const visibleSegments = segments.filter((s) => !s.isHidden);
                      const activeTargetIds = selectedSegmentIds.filter((id) =>
                        visibleSegments.some((s) => s.id === id)
                      );
                      const smartFixes =
                        activeTargetIds.length > 0 && statistics.closureDistance > 0.05
                          ? diagnoseSpecificSegmentsCorrections(singleLot, activeTargetIds)
                          : [];
                      const parsedDeg = parseFloat(elderDegInput);
                      const parsedDist = parseFloat(elderDistInput);

                      return (
                        <div className="bg-white border-2 border-amber-300 rounded-2xl p-4 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-base font-black text-[#1E201A]">
                              Specific Side Corrector
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={onToggleMultiSelectMode}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer border ${
                                  isMultiSelectMode
                                    ? 'bg-amber-600 text-white border-amber-700'
                                    : 'bg-[#FAF9F5] text-[#1E201A] border-[#C8C8BE]'
                                }`}
                              >
                                {isMultiSelectMode ? 'Multi-Tap Canvas: ON' : 'Multi-Tap Canvas'}
                              </button>
                              <button
                                type="button"
                                onClick={onSelectAllSegments}
                                className="px-2.5 py-1.5 bg-[#EBEBE3] hover:bg-[#DCDCD3] text-[#1E201A] rounded-lg text-xs font-bold cursor-pointer"
                              >
                                All
                              </button>
                              {activeTargetIds.length > 0 && (
                                <button
                                  type="button"
                                  onClick={onClearSegmentSelection}
                                  className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 rounded-lg text-xs font-bold cursor-pointer"
                                >
                                  Clear ({activeTargetIds.length})
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                            {visibleSegments.map((seg, visibleIdx) => {
                              const isChecked = activeTargetIds.includes(seg.id);
                              return (
                                <label
                                  key={seg.id}
                                  className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border cursor-pointer ${
                                    isChecked ? 'bg-amber-50 border-amber-400' : 'bg-[#FAF9F5] border-[#E2E2DA]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={() => onToggleSegmentSelection(seg.id, true)}
                                      className="w-5 h-5 accent-[#4A5336] cursor-pointer shrink-0"
                                    />
                                    <span className="text-sm font-bold text-[#1E201A] truncate">
                                      Side {visibleIdx + 1}: {seg.bearing}
                                    </span>
                                  </div>
                                  <span className="text-xs font-mono font-bold text-[#4A4E43] shrink-0">
                                    {seg.distance} {seg.unit}
                                  </span>
                                </label>
                              );
                            })}
                          </div>

                          {activeTargetIds.length === 0 ? (
                            <p className="text-sm text-[#4A4E43] bg-[#FAF9F5] border border-[#E2E2DA] rounded-xl p-3">
                              Check one or more sides above (or tap lines on the drawing) to correct only those selected sides.
                            </p>
                          ) : (
                            <div className="space-y-4 pt-1 border-t border-[#E2E2DA]">
                              {/* Smart Recommended Fixes */}
                              {smartFixes.length > 0 && (
                                <div className="space-y-2">
                                  <span className="text-sm font-black text-amber-950 block">
                                    Suggested Fixes (Selected Sides Only)
                                  </span>
                                  <div className="space-y-2">
                                    {smartFixes.map((fix) => (
                                      <button
                                        key={fix.id}
                                        type="button"
                                        onClick={() =>
                                          onApplySpecificLotResult(
                                            fix.lot,
                                            `${fix.title} applied to selected side(s) only — gap ${fix.beforeClosure.toFixed(2)} → ${fix.afterClosure.toFixed(2)} ${currentLotUnit}.`
                                          )
                                        }
                                        className="w-full text-left p-3 rounded-xl border border-amber-300 bg-amber-50/70 hover:bg-amber-100/80 transition-colors cursor-pointer flex items-center justify-between gap-2"
                                      >
                                        <div className="min-w-0">
                                          <span className="text-sm font-black text-[#1E201A] block">
                                            {fix.title}
                                          </span>
                                          <span className="text-xs text-[#4A4E43] block">
                                            Gap: {fix.beforeClosure.toFixed(2)} → <strong>{fix.afterClosure.toFixed(2)} {currentLotUnit}</strong>
                                          </span>
                                        </div>
                                        <span className="px-3 py-1.5 bg-[#4A5336] text-white rounded-lg text-xs font-black shrink-0">
                                          Apply
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Direct Direction Correction */}
                              <div className="space-y-2">
                                <span className="text-sm font-black text-[#1E201A] block">
                                  Adjust Direction (Selected Only)
                                </span>
                                <div className="grid grid-cols-3 gap-2">
                                  <button
                                    type="button"
                                    onClick={() => onFlipSelectedDirection('ns')}
                                    className="py-2.5 px-2 min-h-[42px] bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#C8C8BE] rounded-xl text-xs font-black text-[#1E201A] cursor-pointer"
                                  >
                                    Flip N ↔ S
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onFlipSelectedDirection('ew')}
                                    className="py-2.5 px-2 min-h-[42px] bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#C8C8BE] rounded-xl text-xs font-black text-[#1E201A] cursor-pointer"
                                  >
                                    Flip E ↔ W
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onFlipSelectedDirection('reverse')}
                                    className="py-2.5 px-2 min-h-[42px] bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#C8C8BE] rounded-xl text-xs font-black text-[#1E201A] cursor-pointer"
                                  >
                                    Reverse 180°
                                  </button>
                                </div>
                              </div>

                              {/* Direct Degrees Correction */}
                              <div className="space-y-2">
                                <span className="text-sm font-black text-[#1E201A] block">
                                  Adjust Degrees (Selected Only)
                                </span>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="number"
                                    step="any"
                                    value={elderDegInput}
                                    onChange={(e) => setElderDegInput(e.target.value)}
                                    className="w-24 bg-[#FAF9F5] border border-[#C8C8BE] rounded-xl px-3 py-2 text-base font-mono font-bold text-[#1E201A] text-center"
                                    aria-label="Degrees shift amount"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!isNaN(parsedDeg) && parsedDeg !== 0) onRotateSelectedDegrees(-Math.abs(parsedDeg));
                                    }}
                                    className="flex-1 py-2.5 min-h-[42px] bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#C8C8BE] rounded-xl text-xs font-black text-[#1E201A] cursor-pointer"
                                  >
                                    −{Math.abs(isNaN(parsedDeg) ? 0 : parsedDeg)}°
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!isNaN(parsedDeg) && parsedDeg !== 0) onRotateSelectedDegrees(Math.abs(parsedDeg));
                                    }}
                                    className="flex-1 py-2.5 min-h-[42px] bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#C8C8BE] rounded-xl text-xs font-black text-[#1E201A] cursor-pointer"
                                  >
                                    +{Math.abs(isNaN(parsedDeg) ? 0 : parsedDeg)}°
                                  </button>
                                  <button
                                    type="button"
                                    onClick={onComplementSelectedAngle}
                                    className="px-3 py-2.5 min-h-[42px] bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#C8C8BE] rounded-xl text-xs font-black text-[#1E201A] cursor-pointer"
                                    title="Swap angle with 90° minus angle"
                                  >
                                    90°−θ
                                  </button>
                                </div>
                              </div>

                              {/* Direct Measurements Correction */}
                              <div className="space-y-2">
                                <span className="text-sm font-black text-[#1E201A] block">
                                  Adjust Measurements (Selected Only)
                                </span>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="number"
                                    step="any"
                                    value={elderDistInput}
                                    onChange={(e) => setElderDistInput(e.target.value)}
                                    className="w-24 bg-[#FAF9F5] border border-[#C8C8BE] rounded-xl px-3 py-2 text-base font-mono font-bold text-[#1E201A] text-center"
                                    aria-label="Length adjustment amount"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!isNaN(parsedDist) && parsedDist !== 0) {
                                        onAdjustSelectedMeasurement({ distanceDelta: -Math.abs(parsedDist) }, `Shortened by ${Math.abs(parsedDist)} ${currentLotUnit}`);
                                      }
                                    }}
                                    className="flex-1 py-2.5 min-h-[42px] bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#C8C8BE] rounded-xl text-xs font-black text-[#1E201A] cursor-pointer"
                                  >
                                    −{Math.abs(isNaN(parsedDist) ? 0 : parsedDist)}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!isNaN(parsedDist) && parsedDist !== 0) {
                                        onAdjustSelectedMeasurement({ distanceDelta: Math.abs(parsedDist) }, `Extended by ${Math.abs(parsedDist)} ${currentLotUnit}`);
                                      }
                                    }}
                                    className="flex-1 py-2.5 min-h-[42px] bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#C8C8BE] rounded-xl text-xs font-black text-[#1E201A] cursor-pointer"
                                  >
                                    +{Math.abs(isNaN(parsedDist) ? 0 : parsedDist)}
                                  </button>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  <button
                                    type="button"
                                    onClick={() => onAdjustSelectedMeasurement({ unit: 'm', convertDistanceForUnit: true }, 'Converted to meters')}
                                    className="py-2 px-3 bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#C8C8BE] rounded-xl text-xs font-bold text-[#1E201A] cursor-pointer"
                                  >
                                    Convert to Meters
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onAdjustSelectedMeasurement({ unit: 'ft', convertDistanceForUnit: true }, 'Converted to feet')}
                                    className="py-2 px-3 bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#C8C8BE] rounded-xl text-xs font-bold text-[#1E201A] cursor-pointer"
                                  >
                                    Convert to Feet
                                  </button>
                                </div>
                              </div>

                              {statistics.closureDistance > 0.05 && visibleSegments.length >= 2 && (
                                <button
                                  type="button"
                                  onClick={onApplySpecificLineCorrection}
                                  className="w-full py-3 px-4 min-h-[46px] bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-base font-black transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  {activeTargetIds.length === 1
                                    ? 'Close Gap Using Selected Side Only'
                                    : `Close Gap Using Selected Sides Only (${activeTargetIds.length})`}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {statistics.closureDistance > 0.05 && segments.length >= 3 && (
                      <button
                        type="button"
                        onClick={onApplyCompassAdjustment}
                        className="w-full py-3.5 px-4 min-h-[48px] bg-[#4A5336] hover:bg-[#3E462D] text-white rounded-xl text-base font-black transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Auto-Close All Sides Gently
                      </button>
                    )}
                  </div>
                )}

                {/* Drawing Display Switches */}
                <div className="space-y-3">
                  <h3 className="text-base font-black text-[#1E201A]">
                    Drawing View Options
                  </h3>

                  <button
                    type="button"
                    onClick={onToggleBearings}
                    className="w-full p-4 min-h-[54px] bg-white hover:bg-[#FAF9F5] border border-[#C8C8BE] rounded-xl flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <span className="text-base font-bold text-[#1E201A]">
                      Show Line Measurements
                    </span>
                    <span
                      className={`px-3.5 py-1 rounded-lg text-sm font-black ${
                        showBearings ? 'bg-[#4A5336] text-white' : 'bg-[#EBEBE3] text-[#4A4E43]'
                      }`}
                    >
                      {showBearings ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleCornerNumbers}
                    className="w-full p-4 min-h-[54px] bg-white hover:bg-[#FAF9F5] border border-[#C8C8BE] rounded-xl flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <span className="text-base font-bold text-[#1E201A]">
                      Show Corner Numbers
                    </span>
                    <span
                      className={`px-3.5 py-1 rounded-lg text-sm font-black ${
                        labelMode !== 'none' ? 'bg-[#4A5336] text-white' : 'bg-[#EBEBE3] text-[#4A4E43]'
                      }`}
                    >
                      {labelMode !== 'none' ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>

                {/* Add Helpful Labels / Notes */}
                <div className="bg-[#FAF9F5] border border-[#C8C8BE] rounded-2xl p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Tag className="w-5 h-5 text-[#4A5336] shrink-0" />
                    <h3 className="text-base font-black text-[#1E201A]">
                      Labels &amp; Notes on Drawing
                    </h3>
                  </div>
                  <p className="text-sm text-[#4A4E43]">
                    Add road names or neighbor names, then drag them anywhere on the drawing sheet.
                  </p>

                  <form onSubmit={handleAddNoteSubmit} className="flex gap-2">
                    <input
                      type="text"
                      value={newNoteText}
                      onChange={(e) => setNewNoteText(e.target.value)}
                      placeholder="e.g. Barangay Road"
                      className="flex-1 bg-white border border-[#C8C8BE] rounded-xl px-3 py-2.5 text-base text-[#1E201A] outline-none focus:border-[#4A5336]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2.5 min-h-[46px] bg-[#4A5336] hover:bg-[#3E462D] text-white rounded-xl text-sm font-black cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Add Note
                    </button>
                  </form>

                  {exportBoundaries.length > 0 && (
                    <div className="space-y-2 pt-1">
                      {exportBoundaries.map((note) => (
                        <div
                          key={note.id}
                          className="flex items-center justify-between gap-2 bg-white border border-[#C8C8BE] rounded-xl px-3 py-2"
                        >
                          <span className="text-base font-semibold text-[#1E201A] truncate">
                            {note.text}
                          </span>
                          <button
                            type="button"
                            onClick={() => onRemoveBoundaryNote(note.id)}
                            className="px-2.5 py-1 text-sm font-bold text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer shrink-0"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STEP 3: SAVE & PRINT */}
            {elderStep === 3 && (
              <div className="space-y-6">
                <div className="space-y-1">
                  <h2 className="text-xl font-black text-[#1E201A]">
                    Step 3: Save &amp; Print Your Lot
                  </h2>
                  <p className="text-base text-[#4A4E43]">
                    Give your lot a clear name, save it to your account, or download a copy to print.
                  </p>
                </div>

                <div className="bg-[#FAF9F5] border border-[#C8C8BE] rounded-2xl p-4 space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-bold text-[#1E201A] block">
                      Lot Name / Title
                    </label>
                    <input
                      type="text"
                      value={exportTitle}
                      onChange={(e) => onChangeExportTitle(e.target.value)}
                      placeholder="e.g. Family Farm Lot"
                      className="w-full bg-white border border-[#C8C8BE] rounded-xl px-3.5 py-3 text-base font-bold text-[#1E201A] outline-none focus:border-[#4A5336]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-bold text-[#1E201A] block">
                      Owner Name
                    </label>
                    <input
                      type="text"
                      value={exportOwner}
                      onChange={(e) => onChangeExportOwner(e.target.value)}
                      placeholder="e.g. Juan Dela Cruz"
                      className="w-full bg-white border border-[#C8C8BE] rounded-xl px-3.5 py-3 text-base text-[#1E201A] outline-none focus:border-[#4A5336]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-bold text-[#1E201A] block">
                      Lot Number (Optional)
                    </label>
                    <input
                      type="text"
                      value={exportLotNo}
                      onChange={(e) => onChangeExportLotNo(e.target.value)}
                      placeholder="e.g. Lot 12-A"
                      className="w-full bg-white border border-[#C8C8BE] rounded-xl px-3.5 py-3 text-base text-[#1E201A] outline-none focus:border-[#4A5336]"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={onSavePlot}
                    className="w-full py-4 px-5 min-h-[54px] bg-[#4A5336] hover:bg-[#3E462D] text-white rounded-xl text-base font-black transition-colors flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap shadow-sm"
                  >
                    <Save className="w-5 h-5 shrink-0" />
                    <span>{activePlotId ? 'Save Changes to This Lot' : 'Save Lot to My Account'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isExportingAction !== null}
                    onClick={async () => {
                      setIsExportingAction('pdf');
                      try {
                        await onDownloadPDF();
                      } finally {
                        setIsExportingAction(null);
                      }
                    }}
                    className="w-full py-4 px-5 min-h-[54px] bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-50 text-white rounded-xl text-base font-black transition-colors flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap shadow-sm"
                  >
                    <Printer className="w-5 h-5 shrink-0" />
                    <span>{isExportingAction === 'pdf' ? 'Preparing PDF...' : 'Download Printable PDF'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isExportingAction !== null}
                    onClick={async () => {
                      setIsExportingAction('png');
                      try {
                        await onDownloadPNG();
                      } finally {
                        setIsExportingAction(null);
                      }
                    }}
                    className="w-full py-3.5 px-5 min-h-[50px] bg-white hover:bg-[#EBEBE3] border border-[#C8C8BE] text-[#1E201A] rounded-xl text-base font-bold transition-colors flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap"
                  >
                    <ImageIcon className="w-5 h-5 text-[#4A5336] shrink-0" />
                    <span>{isExportingAction === 'png' ? 'Preparing Picture...' : 'Download Picture (PNG)'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isExportingAction !== null}
                    onClick={async () => {
                      setIsExportingAction('kml');
                      try {
                        await onDownloadKML();
                      } finally {
                        setIsExportingAction(null);
                      }
                    }}
                    className="w-full py-3.5 px-5 min-h-[50px] bg-white hover:bg-[#EBEBE3] border border-[#C8C8BE] text-[#1E201A] rounded-xl text-base font-bold transition-colors flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap"
                  >
                    <Globe className="w-5 h-5 text-[#4A5336] shrink-0" />
                    <span>{isExportingAction === 'kml' ? 'Preparing KML...' : 'Save as KML (Google Earth)'}</span>
                  </button>
                </div>

                <div className="pt-2 border-t border-[#E2E2DA]">
                  <button
                    type="button"
                    onClick={onRequestNewPlot}
                    className="w-full py-3 px-4 min-h-[46px] bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#C8C8BE] text-[#1E201A] rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <X className="w-4 h-4 shrink-0" />
                    <span>Clear &amp; Start a Brand New Lot</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Persistent Step Navigation Footer */}
          <div className="p-3.5 bg-[#EBEBE3] border-t border-[#C8C8BE] flex items-center justify-between gap-2 shrink-0">
            {elderStep > 1 ? (
              <button
                type="button"
                onClick={() => onChangeStep((elderStep - 1) as 1 | 2 | 3)}
                className="px-4 py-2.5 min-h-[46px] bg-white hover:bg-[#F5F5F0] border border-[#C8C8BE] text-[#1E201A] rounded-xl text-sm font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Previous Step</span>
              </button>
            ) : (
              <div />
            )}

            {elderStep < 3 && (
              <button
                type="button"
                onClick={() => onChangeStep((elderStep + 1) as 1 | 2 | 3)}
                className="px-5 py-2.5 min-h-[46px] bg-[#4A5336] hover:bg-[#3E462D] text-white rounded-xl text-sm font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap ml-auto"
              >
                <span>{elderStep === 1 ? 'Next: Check Lot' : 'Next: Save & Print'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>
        </aside>

        {/* Right Full-Size Canvas Only */}
        <section className="flex-1 flex flex-col min-w-0 min-h-[500px] lg:min-h-0 relative">
          <div className="flex-1 relative border border-[#C8C8BE] rounded-2xl overflow-hidden shadow-xs bg-white">
            <PlotCanvas
              lots={[singleLot]}
              activeLotId={singleLot.id}
              selectedSegmentId={selectedSegmentId}
              selectedSegmentIds={selectedSegmentIds}
              multiSelectEnabled={isMultiSelectMode}
              editorMode="select"
              labelMode={labelMode}
              showBearings={showBearings}
              gridSnapEnabled={gridSnapEnabled}
              lineColor={lineColor}
              textColor={textColor}
              pointColor={pointColor}
              plotBoundaries={exportBoundaries}
              onSelectSegment={onSelectSegment}
              onToggleSegment={onToggleSegmentSelection}
              onAddSegmentFromPoints={onAddSegmentFromPoints}
              onUpdateStartPoint={() => {}}
              onUpdateBoundary={onUpdateBoundaryNote}
              onUpdateBoundaryPosition={onUpdateBoundaryPosition}
              onRemoveBoundary={onRemoveBoundaryNote}
              elderMode={true}
            />

            {isParsingDeed && (
              <div className="absolute inset-0 bg-white/90 backdrop-blur-xs z-30 flex flex-col items-center justify-center p-6 text-center">
                <Loader className="w-10 h-10 animate-spin text-[#4A5336] mb-3" />
                <h3 className="text-xl font-black text-[#1E201A] mb-1">
                  Reading Your Land Title...
                </h3>
                <p className="text-base text-[#4A4E43] max-w-md">
                  Please wait a few moments while we draw your lot lines automatically.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
