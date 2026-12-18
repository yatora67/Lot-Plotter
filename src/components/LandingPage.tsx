import React, { useMemo, useState } from 'react';
import {
  Compass,
  UploadCloud,
  ArrowRight,
  SlidersHorizontal,
  FolderOpen,
  DraftingCompass,
  BookOpen,
  Clock
} from 'lucide-react';
import { SavedPlot, SurveySegment, UnitType } from '../types';

export interface LandingSampleLot {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  unit: UnitType;
  statedArea: number;
  segments: SurveySegment[];
}

interface LandingPageProps {
  hasActivePlot: boolean;
  activePlotName: string;
  savedPlots: SavedPlot[];
  sampleLots: LandingSampleLot[];
  homeFileInputRef: React.RefObject<HTMLInputElement | null>;
  onHomeFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onResumeWorkspace: () => void;
  onLaunchPrimary: () => void;
  onStartBlankPlot: () => void;
  onLoadSampleLot: (sample: LandingSampleLot) => void;
  onLoadSavedPlot: (plot: SavedPlot) => void;
  onOpenHistory: () => void;
  onOpenTutorial: () => void;
  onSwitchToElderView: () => void;
  renderAuthWidget: () => React.ReactNode;
  renderBroadcastToast: () => React.ReactNode;
  renderSharedOverlays: () => React.ReactNode;
}

const STEPS = [
  {
    num: '01',
    title: 'Set Point of Beginning (P.O.B.)',
    body: 'Point 1 anchors your origin (0,0). If a monument tie line is hidden or removed, Point 1 cleanly shifts to the first active boundary corner so numbering stays consistent.'
  },
  {
    num: '02',
    title: 'Enter Courses (Bearings & Distances)',
    body: 'Type quadrant bearings (e.g. N 72° 15\' 00" E) or azimuth angles with lengths in feet or meters, paste bulk lines, or click points directly on the canvas.'
  },
  {
    num: '03',
    title: 'Check Closure & Apply Bowditch Rule',
    body: 'Inspect the closing gap and precision ratio immediately. Use Auto-Adjust Closure (Bowditch) to balance misclosure proportionally across all active courses.'
  },
  {
    num: '04',
    title: 'Scan Title Deeds & Survey Plans',
    body: 'Upload photos or multi-page PDFs of TCTs or plotted survey plans to extract bearings, distances, and stated area into editable boundary lines.'
  },
  {
    num: '05',
    title: 'Export Scaled PDF, PNG, CSV & CAD DXF',
    body: 'Choose A4, Letter, or A3 paper sizes, standard survey scales, title blocks, and boundary tables, then download print-ready sheets or CAD files.'
  }
];

export const LandingPage: React.FC<LandingPageProps> = ({
  hasActivePlot,
  activePlotName,
  savedPlots,
  sampleLots,
  homeFileInputRef,
  onHomeFileSelect,
  onResumeWorkspace,
  onLaunchPrimary,
  onStartBlankPlot,
  onLoadSampleLot,
  onLoadSavedPlot,
  onOpenHistory,
  onOpenTutorial,
  onSwitchToElderView,
  renderAuthWidget,
  renderBroadcastToast,
  renderSharedOverlays
}) => {
  const [isDropActive, setIsDropActive] = useState(false);

  const activeSavedPlots = useMemo(
    () => savedPlots.filter((p) => !p.deletedAt),
    [savedPlots]
  );
  const recentPlots = activeSavedPlots.slice(0, 3);

  const handleDropOnScanCard = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDropActive(false);

    const droppedFiles = e.dataTransfer?.files;
    if (!droppedFiles || droppedFiles.length === 0 || !homeFileInputRef.current) {
      return;
    }

    try {
      const dt = new DataTransfer();
      for (let i = 0; i < droppedFiles.length; i++) {
        dt.items.add(droppedFiles[i]);
      }
      homeFileInputRef.current.files = dt.files;
      const syntheticEvent = {
        target: homeFileInputRef.current,
        currentTarget: homeFileInputRef.current
      } as React.ChangeEvent<HTMLInputElement>;
      onHomeFileSelect(syntheticEvent);
    } catch {
      homeFileInputRef.current.click();
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#FAF9F5] text-[#1E201A] font-sans flex flex-col selection:bg-[#E7E7DE]">
      {renderBroadcastToast()}
      {renderSharedOverlays()}

      {/* Hidden file input shared by scan actions */}
      <input
        type="file"
        ref={homeFileInputRef}
        onChange={onHomeFileSelect}
        accept="image/*,application/pdf"
        multiple
        className="hidden"
      />

      {/* Clean Sticky Header */}
      <header className="sticky top-0 z-40 h-16 bg-[#FAF9F5]/95 backdrop-blur-sm border-b border-[#D8D8CF] px-6 lg:px-10 flex items-center justify-between gap-6 shrink-0">
        <a
          href="#overview"
          className="flex items-center gap-2.5 text-[#1E201A] shrink-0 whitespace-nowrap"
        >
          <span className="w-8 h-8 rounded-lg bg-[#4A5336] text-white flex items-center justify-center shrink-0">
            <Compass className="w-4 h-4" />
          </span>
          <span className="font-display text-base font-bold tracking-tight whitespace-nowrap">
            Lot Plotter
          </span>
        </a>

        <nav
          aria-label="Primary sections"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#4E5247]"
        >
          <a
            href="#workflows"
            className="hover:text-[#1E201A] underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
          >
            Workflows
          </a>
          <a
            href="#guide"
            className="hover:text-[#1E201A] underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </a>
          <a
            href="#disclaimer"
            className="hover:text-[#1E201A] underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
          >
            Notice
          </a>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onSwitchToElderView}
            className="px-3 py-1.5 bg-white hover:bg-[#F1F0E9] border border-[#D4D4CA] text-[#35382F] text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            title="Switch to Simple Guided Mode (larger text, step-by-step)"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#4A5336] shrink-0" />
            <span className="hidden sm:inline">Simple View</span>
          </button>

          {renderAuthWidget()}

          {hasActivePlot ? (
            <button
              type="button"
              onClick={onResumeWorkspace}
              className="px-4 py-2 bg-[#4A5336] hover:bg-[#3B432B] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 max-w-[210px]"
              title="Return to your active plot"
            >
              <span className="truncate">
                Resume{activePlotName ? `: ${activePlotName}` : ''}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onLaunchPrimary}
              className="px-4 py-2 bg-[#4A5336] hover:bg-[#3B432B] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Launch Workspace</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-6 py-12 md:py-16 space-y-14">
        {/* Clean, Focused Centered Hero */}
        <section id="overview" className="text-center space-y-4 max-w-3xl mx-auto">
          <h1 className="font-display text-[clamp(2rem,4vw,3.15rem)] font-extrabold tracking-tight text-[#1E201A] leading-[1.1] text-balance">
            Lot Plotting, Closure Analysis &amp; Deed Extraction
          </h1>
          <p className="text-base md:text-lg text-[#4E5247] leading-relaxed">
            Draw metes-and-bounds parcels manually or upload scanned title deeds and survey plans to inspect closure and print scaled CAD sheets.
          </p>
        </section>

        {/* Two Clean Side-by-Side Quick Start Workflows */}
        <section id="workflows" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#D8D8CF] pb-3">
            <h2 className="font-display text-xl font-bold text-[#1E201A]">
              Quick Start
            </h2>
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#4A5336]">
              <button
                type="button"
                onClick={onOpenHistory}
                className="inline-flex items-center gap-1.5 hover:underline cursor-pointer whitespace-nowrap"
              >
                <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Saved Lots
                  {activeSavedPlots.length > 0 && (
                    <span className="font-mono tabular-nums ml-1">
                      ({activeSavedPlots.length})
                    </span>
                  )}
                </span>
              </button>
              <button
                type="button"
                onClick={onOpenTutorial}
                className="inline-flex items-center gap-1.5 hover:underline cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>User Manual</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            {/* Workflow 1: Manual Interactive Plotter */}
            <div className="bg-white border border-[#D4D4CA] rounded-xl p-6 md:p-7 flex flex-col justify-between gap-6">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5 text-[#4A5336]">
                  <DraftingCompass className="w-5 h-5 shrink-0" />
                  <h3 className="font-display text-lg font-bold text-[#1E201A]">
                    Interactive Plotter Workspace
                  </h3>
                </div>
                <p className="text-sm text-[#4E5247] leading-relaxed">
                  Enter quadrant bearings (<code className="font-mono text-xs bg-[#F2F1EA] px-1.5 py-0.5 rounded">N 72° 15&apos; 00&quot; E</code>) and distances course by course on an interactive SVG drafting canvas.
                </p>
              </div>

              <button
                type="button"
                onClick={onStartBlankPlot}
                className="w-full py-3 px-4 bg-[#EAE9E0] hover:bg-[#4A5336] hover:text-white text-[#1E201A] text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span>Start Blank Workspace</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>

            {/* Workflow 2: Title Deed & Survey Plan Scan (supports click or drag-and-drop) */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDropActive(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDropActive(false);
              }}
              onDrop={handleDropOnScanCard}
              className={`border rounded-xl p-6 md:p-7 flex flex-col justify-between gap-6 transition-colors ${
                isDropActive
                  ? 'bg-[#F1F0E7] border-[#4A5336]'
                  : 'bg-white border-[#D4D4CA]'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5 text-[#4A5336]">
                  <UploadCloud className="w-5 h-5 shrink-0" />
                  <h3 className="font-display text-lg font-bold text-[#1E201A]">
                    Title Deed &amp; Survey Plan Scan
                  </h3>
                </div>
                <p className="text-sm text-[#4E5247] leading-relaxed">
                  Click below or drag and drop photos or PDFs of TCTs and survey plans to extract courses, tie lines, and closure adjustments automatically.
                </p>
              </div>

              <button
                type="button"
                onClick={() => homeFileInputRef.current?.click()}
                className="w-full py-3 px-4 bg-[#4A5336] hover:bg-[#3B432B] text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <UploadCloud className="w-4 h-4 shrink-0" />
                <span>Upload Title or Survey Plan</span>
              </button>
            </div>
          </div>

          {/* Compact Recent Saved Lots or Quick Sample Bar */}
          {recentPlots.length > 0 ? (
            <div className="bg-white border border-[#D4D4CA] rounded-xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#4E5247] shrink-0">
                <FolderOpen className="w-4 h-4 text-[#4A5336] shrink-0" />
                <span>Recent Saved Lots</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                {recentPlots.map((plot) => (
                  <button
                    key={plot.id}
                    type="button"
                    onClick={() => onLoadSavedPlot(plot)}
                    className="px-3 py-1.5 bg-[#FAF9F5] hover:bg-[#EAE9E0] border border-[#D4D4CA] rounded-lg text-xs font-medium text-[#1E201A] transition-colors inline-flex items-center gap-2 cursor-pointer max-w-[230px]"
                  >
                    <Clock className="w-3 h-3 text-[#4A5336] shrink-0" />
                    <span className="truncate">{plot.name || 'Untitled Lot'}</span>
                    <span className="font-mono tabular-nums text-[#575B4F] shrink-0">
                      ({plot.segments?.length || 0})
                    </span>
                  </button>
                ))}
              </div>
              {activeSavedPlots.length > 3 && (
                <button
                  type="button"
                  onClick={onOpenHistory}
                  className="text-xs font-semibold text-[#4A5336] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  View all
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white border border-[#D4D4CA] rounded-xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[#4E5247] shrink-0">
                Try a sample parcel:
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                {sampleLots.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => onLoadSampleLot(sample)}
                    className="px-3 py-1.5 bg-[#FAF9F5] hover:bg-[#EAE9E0] border border-[#D4D4CA] rounded-lg text-xs font-medium text-[#1E201A] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <span>{sample.title}</span>
                    <span className="font-mono tabular-nums text-[#575B4F]">
                      ({sample.segments.length} sides)
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Clean Numbered How-It-Works Section */}
        <section id="guide" className="space-y-6 border-t border-[#D8D8CF] pt-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-[#1E201A]">
              How to Use Lot Plotter
            </h2>
            <p className="text-xs text-[#575B4F]">
              Five steps from boundary entry or scan to print-ready sheets
            </p>
          </div>

          <div className="divide-y divide-[#D8D8CF] border-y border-[#D8D8CF] bg-white rounded-xl px-6">
            {STEPS.map((step) => (
              <div
                key={step.num}
                className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6 items-baseline"
              >
                <span className="sm:col-span-1 font-mono tabular-nums text-sm font-bold text-[#4A5336]">
                  {step.num}
                </span>
                <h3 className="sm:col-span-4 font-display text-sm font-bold text-[#1E201A]">
                  {step.title}
                </h3>
                <p className="sm:col-span-7 text-sm text-[#4E5247] leading-relaxed">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Calm Surveying Notice */}
        <section id="disclaimer" className="bg-[#F0EFE8] border border-[#D8D8CF] rounded-xl p-5 space-y-1.5">
          <h2 className="font-display text-sm font-bold text-[#1E201A]">
            Legal &amp; Professional Surveying Notice
          </h2>
          <p className="text-xs text-[#4E5247] leading-relaxed">
            Lot Plotter is a drafting and traverse calculation utility for planning and visualization. It does not perform official land surveying services or replace certified plans prepared by a Licensed Professional Land Surveyor (PLS). Consult a licensed surveyor or land registration authority for official boundary determinations.
          </p>
        </section>
      </main>

      {/* Simple Footer */}
      <footer className="mt-auto border-t border-[#D8D8CF] bg-[#EAE9E0] py-6 px-6 lg:px-10">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#575B4F]">
          <div className="flex items-center gap-2 font-display font-bold text-[#1E201A]">
            <Compass className="w-4 h-4 text-[#4A5336] shrink-0" />
            <span>Lot Plotter</span>
          </div>
          <p>Land Boundary Traversal &amp; Metes-and-Bounds Plotting Engine</p>
          <div className="flex items-center gap-4 font-semibold text-[#4A5336]">
            <button
              type="button"
              onClick={onStartBlankPlot}
              className="hover:underline cursor-pointer whitespace-nowrap"
            >
              New Plot
            </button>
            <button
              type="button"
              onClick={onOpenTutorial}
              className="hover:underline cursor-pointer whitespace-nowrap"
            >
              User Manual
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
