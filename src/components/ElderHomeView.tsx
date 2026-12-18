import React from 'react';
import {
  Compass,
  UploadCloud,
  Plus,
  ArrowRight,
  FolderOpen,
  FileText,
  Printer,
  CheckCircle2,
  SlidersHorizontal,
  ShieldCheck,
  Clock
} from 'lucide-react';
import { SavedPlot } from '../types';

interface ElderHomeViewProps {
  hasActivePlot: boolean;
  activePlotName: string;
  savedPlots: SavedPlot[];
  homeFileInputRef: React.RefObject<HTMLInputElement | null>;
  onHomeFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onResumeWorkspace: () => void;
  onStartBlankPlot: () => void;
  onLoadSavedPlot: (plot: SavedPlot) => void;
  onOpenHistory: () => void;
  onSwitchToStandardView: () => void;
  renderAuthWidget: () => React.ReactNode;
  renderBroadcastToast: () => React.ReactNode;
}

export const ElderHomeView: React.FC<ElderHomeViewProps> = ({
  hasActivePlot,
  activePlotName,
  savedPlots,
  homeFileInputRef,
  onHomeFileSelect,
  onResumeWorkspace,
  onStartBlankPlot,
  onLoadSavedPlot,
  onOpenHistory,
  onSwitchToStandardView,
  renderAuthWidget,
  renderBroadcastToast
}) => {
  const activeSavedPlots = savedPlots.filter(p => !p.deletedAt);
  const recentPlots = activeSavedPlots.slice(0, 6);

  return (
    <div className="min-h-screen w-full bg-[#FAF9F5] text-[#1E201A] font-sans flex flex-col selection:bg-[#EBEBE3]">
      {renderBroadcastToast()}

      {/* Clean, spacious header */}
      <header className="sticky top-0 z-40 h-16 bg-[#FAF9F5]/95 backdrop-blur-sm border-b border-[#C8C8BE] px-4 md:px-8 flex items-center justify-between gap-6 shrink-0">
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-[#4A5336] text-white flex items-center justify-center shrink-0">
            <Compass className="w-5 h-5" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-[#1E201A] whitespace-nowrap">
            Lot Plotter
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onSwitchToStandardView}
            className="px-4 py-2 min-h-[44px] bg-white hover:bg-[#F1F0E9] border border-[#C8C8BE] text-[#1E201A] text-sm font-bold rounded-xl transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            title="Switch to full engineering layout with Google Maps and CAD tools"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#4A5336] shrink-0" />
            <span>Standard View</span>
          </button>

          {renderAuthWidget()}
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 md:px-8 py-8 md:py-12 space-y-10">
        {/* Welcome Hero */}
        <section className="space-y-3 text-center md:text-left">
          <h1 className="font-display text-3xl md:text-4xl font-extrabold tracking-tight text-[#1E201A] leading-tight text-balance">
            View, Draw &amp; Print Your Land Lot Easily
          </h1>
          <p className="text-base md:text-lg text-[#4A4E43] max-w-3xl leading-relaxed">
            Simple Guided Mode: follow three clear steps on an enlarged drawing sheet with zero complicated menus or technical codes.
          </p>
        </section>

        {/* Resume Banner if a plot is currently open */}
        {hasActivePlot && (
          <section className="bg-white border-2 border-[#4A5336] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
            <div className="space-y-1">
              <span className="text-sm font-bold text-[#4A5336] block">
                Your Current Drawing Is Ready
              </span>
              <h2 className="text-xl md:text-2xl font-black text-[#1E201A]">
                {activePlotName || 'Untitled Lot'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onResumeWorkspace}
              className="px-6 py-3.5 min-h-[52px] bg-[#4A5336] hover:bg-[#3E462D] text-white text-base font-black rounded-xl transition-colors flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
            >
              <span>Continue Working on This Lot</span>
              <ArrowRight className="w-5 h-5 shrink-0" />
            </button>
          </section>
        )}

        {/* Two Large Primary Action Cards */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Scan Paper Title */}
          <div className="bg-white border border-[#C8C8BE] rounded-2xl p-6 md:p-8 flex flex-col justify-between gap-6 shadow-2xs">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-xl bg-[#EBEBE3] border border-[#C8C8BE] flex items-center justify-center text-[#4A5336]">
                <UploadCloud className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-black text-[#1E201A]">
                1. Scan Paper Title or Photo
              </h2>
              <p className="text-base text-[#4A4E43] leading-relaxed">
                Pick a photo or PDF file of your land title from your computer or phone. The app will read the measurements and draw the lot for you.
              </p>
            </div>

            <div>
              <input
                type="file"
                ref={homeFileInputRef}
                onChange={onHomeFileSelect}
                accept="image/*,application/pdf"
                multiple
                className="hidden"
              />
              <button
                type="button"
                onClick={() => homeFileInputRef.current?.click()}
                className="w-full py-4 px-5 min-h-[54px] bg-[#4A5336] hover:bg-[#3E462D] text-white text-base font-black rounded-xl transition-colors flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap"
              >
                <UploadCloud className="w-5 h-5 shrink-0" />
                <span>Choose Title Photo or PDF</span>
              </button>
            </div>
          </div>

          {/* Card 2: Draw Step by Step */}
          <div className="bg-white border border-[#C8C8BE] rounded-2xl p-6 md:p-8 flex flex-col justify-between gap-6 shadow-2xs">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-xl bg-[#EBEBE3] border border-[#C8C8BE] flex items-center justify-center text-[#4A5336]">
                <Plus className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-black text-[#1E201A]">
                2. Start a New Blank Drawing
              </h2>
              <p className="text-base text-[#4A4E43] leading-relaxed">
                Type in your lot lines one side at a time using simple directions and lengths, then check the total size and print a clean sheet.
              </p>
            </div>

            <button
              type="button"
              onClick={onStartBlankPlot}
              className="w-full py-4 px-5 min-h-[54px] bg-[#EBEBE3] hover:bg-[#DCDCD3] border border-[#C8C8BE] text-[#1E201A] text-base font-black rounded-xl transition-colors flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap"
            >
              <span>Start Blank Lot Drawing</span>
              <ArrowRight className="w-5 h-5 shrink-0" />
            </button>
          </div>
        </section>

        {/* Saved Lots Directly Accessible on Home */}
        <section className="bg-white border border-[#C8C8BE] rounded-2xl p-6 md:p-8 space-y-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E2DA] pb-4">
            <div className="flex items-center gap-3">
              <FolderOpen className="w-6 h-6 text-[#4A5336] shrink-0" />
              <div>
                <h2 className="text-xl md:text-2xl font-black text-[#1E201A]">
                  My Saved Lots
                </h2>
                <p className="text-sm text-[#4A4E43]">
                  Tap any saved lot below to open and view it right away
                </p>
              </div>
            </div>

            {savedPlots.length > 0 && (
              <button
                type="button"
                onClick={onOpenHistory}
                className="px-4 py-2.5 min-h-[44px] bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#C8C8BE] text-[#1E201A] text-sm font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                See All &amp; Trash ({savedPlots.length})
              </button>
            )}
          </div>

          {recentPlots.length === 0 ? (
            <div className="py-8 text-center space-y-2 bg-[#FAF9F5] border border-[#E2E2DA] rounded-xl px-4">
              <p className="text-base font-bold text-[#1E201A]">
                You do not have any saved lots yet.
              </p>
              <p className="text-sm text-[#4A4E43]">
                Use one of the two big buttons above to scan a paper title or draw your first lot.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E2E2DA]">
              {recentPlots.map((plot) => (
                <div
                  key={plot.id}
                  className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <h3 className="text-lg font-black text-[#1E201A] truncate">
                      {plot.name || 'Untitled Lot'}
                    </h3>
                    <div className="flex flex-wrap items-center gap-3 text-sm text-[#4A4E43]">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-[#6B7062] shrink-0" />
                        <span>Saved {new Date(plot.updatedAt || plot.dateSaved).toLocaleDateString()}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums font-semibold">
                        {plot.segments?.length || 0} sides
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onLoadSavedPlot(plot)}
                    className="px-5 py-3 min-h-[46px] bg-[#EBEBE3] hover:bg-[#4A5336] hover:text-white border border-[#C8C8BE] text-[#1E201A] text-base font-bold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Open Lot</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Simple 3-Step Overview */}
        <section className="space-y-4">
          <h2 className="text-xl font-black text-[#1E201A]">
            How It Works in 3 Easy Steps
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white border border-[#C8C8BE] rounded-2xl p-5 space-y-2">
              <div className="flex items-center gap-2.5 text-[#4A5336] font-black text-base">
                <FileText className="w-5 h-5 shrink-0" />
                <span>Step 1: Add Lot</span>
              </div>
              <p className="text-base text-[#4A4E43] leading-relaxed">
                Upload a photo or PDF of your land title, or enter the sides one by one.
              </p>
            </div>

            <div className="bg-white border border-[#C8C8BE] rounded-2xl p-5 space-y-2">
              <div className="flex items-center gap-2.5 text-[#4A5336] font-black text-base">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>Step 2: Check Shape</span>
              </div>
              <p className="text-base text-[#4A4E43] leading-relaxed">
                See the total lot size, tap Auto-Close if needed, and add helpful labels like road names.
              </p>
            </div>

            <div className="bg-white border border-[#C8C8BE] rounded-2xl p-5 space-y-2">
              <div className="flex items-center gap-2.5 text-[#4A5336] font-black text-base">
                <Printer className="w-5 h-5 shrink-0" />
                <span>Step 3: Save &amp; Print</span>
              </div>
              <p className="text-base text-[#4A4E43] leading-relaxed">
                Your edits save automatically. Download a clean PDF sheet or picture anytime.
              </p>
            </div>
          </div>
        </section>

        {/* Calm Disclaimer */}
        <section className="bg-[#EBEBE3]/70 border border-[#C8C8BE] rounded-2xl p-5 flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-[#4A5336] shrink-0 mt-0.5" />
          <p className="text-sm text-[#4A4E43] leading-relaxed">
            <strong className="text-[#1E201A]">Helpful Note:</strong> This tool helps you view and estimate your lot boundaries clearly. For official legal boundaries or land disputes, please consult a licensed surveyor.
          </p>
        </section>
      </main>
    </div>
  );
};
