import React, { useEffect, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  X,
  AlertTriangle,
  RotateCcw,
  Maximize2,
  Globe
} from 'lucide-react';
import { PaperOrientation, PaperScaleMetrics, PaperSize, UnitType } from '../types';

interface FreeNumberInputProps {
  value: number;
  onCommit: (num: number) => void;
  minAllowed?: number;
  allowZero?: boolean;
  allowNegative?: boolean;
  className?: string;
  placeholder?: string;
  ariaLabel?: string;
}

const FreeNumberInput: React.FC<FreeNumberInputProps> = ({
  value,
  onCommit,
  minAllowed,
  allowZero = false,
  allowNegative = false,
  className = '',
  placeholder,
  ariaLabel
}) => {
  const [draft, setDraft] = useState<string>(String(value));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(String(value));
    }
  }, [value, isFocused]);

  const isValidNum = (num: number) => {
    if (!Number.isFinite(num)) return false;
    if (!allowNegative && num < 0) return false;
    if (!allowZero && !allowNegative && num <= 0) return false;
    if (minAllowed !== undefined && num < minAllowed) return false;
    return true;
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={draft}
      onFocus={() => setIsFocused(true)}
      onChange={(e) => {
        const raw = e.target.value;
        const pattern = allowNegative ? /^-?\d*\.?\d*$/ : /^\d*\.?\d*$/;
        if (!pattern.test(raw)) return;
        setDraft(raw);
        const trimmed = raw.trim();
        if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') {
          return;
        }
        const parsed = Number(trimmed);
        if (isValidNum(parsed)) {
          onCommit(parsed);
        }
      }}
      onBlur={() => {
        setIsFocused(false);
        const trimmed = draft.trim();
        const parsed = Number(trimmed);
        if (trimmed !== '' && trimmed !== '-' && trimmed !== '.' && trimmed !== '-.' && isValidNum(parsed)) {
          onCommit(parsed);
          setDraft(String(parsed));
        } else {
          setDraft(String(value));
        }
      }}
      className={className}
    />
  );
};

interface ExportPlotModalProps {
  isOpen: boolean;
  elderMode?: boolean;
  onClose: () => void;

  // Paper & Scale state
  paperSize: PaperSize;
  onChangePaperSize: (size: PaperSize) => void;
  paperOrientation: PaperOrientation;
  onChangePaperOrientation: (orientation: PaperOrientation) => void;

  autoFit: boolean;
  onToggleAutoFit: (checked: boolean) => void;
  inchValue: number;
  onChangeInchValue: (val: number) => void;
  inchUnit: UnitType;
  onChangeInchUnit: (unit: UnitType) => void;
  offsetXIn: number;
  onChangeOffsetXIn: (val: number) => void;
  offsetYIn: number;
  onChangeOffsetYIn: (val: number) => void;
  onResetCenter: () => void;

  metrics: PaperScaleMetrics;

  // Title block metadata
  exportFileName: string;
  onChangeExportFileName: (v: string) => void;
  exportTitle: string;
  onChangeExportTitle: (v: string) => void;
  exportLotNo: string;
  onChangeExportLotNo: (v: string) => void;
  exportArea: string;
  onChangeExportArea: (v: string) => void;
  exportOwner: string;
  onChangeExportOwner: (v: string) => void;

  // Preview & Downloads
  previewUrl: string | null;
  onDownloadCSV: () => void;
  onDownloadMAP: () => void;
  onDownloadKML: () => void;
  onDownloadPNG: () => void;
  onDownloadPDF: () => void;
}

export const ExportPlotModal: React.FC<ExportPlotModalProps> = ({
  isOpen,
  elderMode = false,
  onClose,
  paperSize,
  onChangePaperSize,
  paperOrientation,
  onChangePaperOrientation,
  autoFit,
  onToggleAutoFit,
  inchValue,
  onChangeInchValue,
  inchUnit,
  onChangeInchUnit,
  offsetXIn,
  onChangeOffsetXIn,
  offsetYIn,
  onChangeOffsetYIn,
  onResetCenter,
  metrics,
  exportFileName,
  onChangeExportFileName,
  exportTitle,
  onChangeExportTitle,
  exportLotNo,
  onChangeExportLotNo,
  exportArea,
  onChangeExportArea,
  exportOwner,
  onChangeExportOwner,
  previewUrl,
  onDownloadCSV,
  onDownloadMAP,
  onDownloadKML,
  onDownloadPNG,
  onDownloadPDF
}) => {
  if (!isOpen) return null;

  const unitShort = inchUnit === 'ft' ? 'ft' : 'm';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2C24]/40 backdrop-blur-sm p-2 md:p-6">
      <div className="bg-[#FAF9F5] rounded-3xl w-full max-w-[1000px] max-h-[93vh] flex flex-col shadow-2xl overflow-hidden border border-[#D6D6CF]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#D6D6CF] flex justify-between items-center bg-white shrink-0">
          <div className="flex items-center gap-2.5">
            <Download className="w-4 h-4 text-[#5A5A40]" />
            <div>
              <h2 className={`${elderMode ? 'text-base' : 'text-sm'} font-black uppercase tracking-wider text-[#2C2C24]`}>
                Export &amp; Print Plot
              </h2>
              <p className="text-[11px] text-[#7A7A6F] font-medium">
                1 in = {metrics.activeUnitsPerInch.toLocaleString(undefined, { maximumFractionDigits: 1 })} {unitShort} • {paperSize} {paperOrientation}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#7A7A6F] hover:text-[#D32F2F] transition-colors rounded-full bg-[#EBEBE3] p-1.5 cursor-pointer"
            title="Close Export Dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-col md:flex-row flex-1 overflow-hidden min-h-0">
          {/* Left Panel */}
          <div className="p-4 md:p-5 overflow-y-auto md:w-[48%] space-y-3.5 border-b md:border-b-0 md:border-r border-[#D6D6CF] bg-[#F5F5F0]">
            {/* 1. Title Block & File Name */}
            <div className="bg-white p-3.5 rounded-2xl border border-[#D6D6CF] space-y-2.5 shadow-xs">
              <span className="text-[10px] font-black text-[#5A5A40] uppercase tracking-widest block">
                1. Title Block &amp; File Name
              </span>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10px] font-bold text-[#7A7A6F] uppercase tracking-wide block mb-1">
                    Plot Title
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Lot Subdivision Plan"
                    value={exportTitle}
                    onChange={(e) => onChangeExportTitle(e.target.value)}
                    className="w-full bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl px-2.5 py-1.5 text-xs text-[#2C2C24] font-semibold focus:border-[#5A5A40] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-[#7A7A6F] uppercase tracking-wide block mb-1">
                    File Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Lot_12_Plan"
                    value={exportFileName}
                    onChange={(e) => onChangeExportFileName(e.target.value)}
                    className="w-full bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl px-2.5 py-1.5 text-xs text-[#2C2C24] font-semibold focus:border-[#5A5A40] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10px] font-bold text-[#7A7A6F] uppercase tracking-wide block mb-1">
                    Lot No.
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 3652-B-1"
                    value={exportLotNo}
                    onChange={(e) => onChangeExportLotNo(e.target.value)}
                    className="w-full bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl px-2.5 py-1.5 text-xs text-[#2C2C24] font-semibold focus:border-[#5A5A40] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-[#7A7A6F] uppercase tracking-wide block mb-1">
                    Area Override
                  </label>
                  <input
                    type="text"
                    placeholder="Auto if empty"
                    value={exportArea}
                    onChange={(e) => onChangeExportArea(e.target.value)}
                    className="w-full bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl px-2.5 py-1.5 text-xs text-[#2C2C24] font-semibold focus:border-[#5A5A40] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-[#7A7A6F] uppercase tracking-wide block mb-1">
                  Owner Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Juan Dela Cruz"
                  value={exportOwner}
                  onChange={(e) => onChangeExportOwner(e.target.value)}
                  className="w-full bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl px-2.5 py-1.5 text-xs text-[#2C2C24] font-semibold focus:border-[#5A5A40] outline-none"
                />
              </div>
            </div>

            {/* 2. Paper Setup */}
            <div className="bg-white p-3.5 rounded-2xl border border-[#D6D6CF] space-y-2.5 shadow-xs">
              <span className="text-[10px] font-black text-[#5A5A40] uppercase tracking-widest block">
                2. Paper Setup
              </span>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10px] font-bold text-[#7A7A6F] uppercase tracking-wide block mb-1">
                    Paper Size
                  </label>
                  <select
                    value={paperSize}
                    onChange={(e) => onChangePaperSize(e.target.value as PaperSize)}
                    className="w-full bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl px-2.5 py-2 text-xs text-[#2C2C24] font-bold focus:border-[#5A5A40] outline-none cursor-pointer"
                  >
                    <option value="A4">A4 (210×297mm)</option>
                    <option value="Letter">Letter (8.5×11&quot;)</option>
                    <option value="Legal">Legal (8.5×14&quot;)</option>
                    <option value="A3">A3 (297×420mm)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#7A7A6F] uppercase tracking-wide block mb-1">
                    Orientation
                  </label>
                  <select
                    value={paperOrientation}
                    onChange={(e) => onChangePaperOrientation(e.target.value as PaperOrientation)}
                    className="w-full bg-[#FAF9F5] border border-[#D6D6CF] rounded-xl px-2.5 py-2 text-xs text-[#2C2C24] font-bold focus:border-[#5A5A40] outline-none cursor-pointer"
                  >
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Landscape</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 3. Scaling and Placement */}
            <div className="bg-white p-3.5 rounded-2xl border border-[#D6D6CF] space-y-2.5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black text-[#5A5A40] uppercase tracking-widest">
                  3. Scaling and Placement
                </span>
                <label className="flex items-center gap-1.5 text-xs font-bold text-[#2C2C24] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoFit}
                    onChange={(e) => onToggleAutoFit(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-[#D6D6CF] accent-[#5A5A40] cursor-pointer"
                  />
                  <span>Auto Fit</span>
                </label>
              </div>

              {autoFit ? (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-[1fr_auto] items-center gap-3">
                    <label className="text-xs font-semibold text-[#2C2C24]">
                      Scale (Auto Fit)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <span className="w-20 bg-[#F5F5F0] border border-[#D6D6CF] rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-right text-[#2C2C24]">
                        {metrics.minScalePromptValue}
                      </span>
                      <select
                        value={inchUnit}
                        onChange={(e) => onChangeInchUnit(e.target.value as UnitType)}
                        className="bg-[#FAF9F5] border border-[#D6D6CF] rounded-lg px-2 py-1.5 text-xs font-bold text-[#2C2C24] outline-none cursor-pointer"
                      >
                        <option value="m">m/in</option>
                        <option value="ft">ft/in</option>
                      </select>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#7A7A6F]">
                    Centered on lot plot. Uncheck Auto Fit to edit scale or placement.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-[1fr_auto] items-center gap-3">
                    <label className="text-xs font-semibold text-[#2C2C24]">
                      Scale <span className="text-[11px] text-[#7A7A6F] font-normal">(min {metrics.minScalePromptValue})</span>
                    </label>
                    <div className="flex items-center gap-1.5">
                      <FreeNumberInput
                        ariaLabel="Map Scale value"
                        value={inchValue}
                        allowZero={false}
                        onCommit={onChangeInchValue}
                        placeholder={String(metrics.minScalePromptValue)}
                        className={`w-20 bg-[#FAF9F5] border rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-right outline-none ${
                          inchValue < metrics.minScalePromptValue
                            ? 'border-amber-500 text-amber-900 bg-amber-50/40'
                            : 'border-[#D6D6CF] text-[#2C2C24] focus:border-[#5A5A40]'
                        }`}
                      />
                      <select
                        value={inchUnit}
                        onChange={(e) => onChangeInchUnit(e.target.value as UnitType)}
                        className="bg-[#FAF9F5] border border-[#D6D6CF] rounded-lg px-2 py-1.5 text-xs font-bold text-[#2C2C24] outline-none cursor-pointer"
                      >
                        <option value="m">m/in</option>
                        <option value="ft">ft/in</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-[1fr_auto] items-center gap-3">
                    <label className="text-xs font-semibold text-[#2C2C24]">
                      Horizontal adjustment (in)
                    </label>
                    <div className="inline-flex items-center rounded-lg border border-[#D6D6CF] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => onChangeOffsetXIn(Number((offsetXIn - 0.25).toFixed(2)))}
                        className="px-2.5 py-1.5 bg-[#F5F5F0] hover:bg-[#EBEBE3] border-r border-[#D6D6CF] text-xs font-bold text-[#2C2C24] cursor-pointer"
                        title="Decrease (-0.25 in / Left)"
                      >
                        −
                      </button>
                      <FreeNumberInput
                        ariaLabel="Horizontal adjustment in inches"
                        value={offsetXIn}
                        allowZero={true}
                        allowNegative={true}
                        onCommit={onChangeOffsetXIn}
                        placeholder="0"
                        className="w-[74px] bg-white px-2 py-1.5 text-xs font-mono font-bold text-center text-[#2C2C24] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => onChangeOffsetXIn(Number((offsetXIn + 0.25).toFixed(2)))}
                        className="px-2.5 py-1.5 bg-[#F5F5F0] hover:bg-[#EBEBE3] border-l border-[#D6D6CF] text-xs font-bold text-[#2C2C24] cursor-pointer"
                        title="Increase (+0.25 in / Right)"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-[1fr_auto] items-center gap-3">
                    <label className="text-xs font-semibold text-[#2C2C24]">
                      Vertical adjustment (in)
                    </label>
                    <div className="inline-flex items-center rounded-lg border border-[#D6D6CF] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => onChangeOffsetYIn(Number((offsetYIn - 0.25).toFixed(2)))}
                        className="px-2.5 py-1.5 bg-[#F5F5F0] hover:bg-[#EBEBE3] border-r border-[#D6D6CF] text-xs font-bold text-[#2C2C24] cursor-pointer"
                        title="Decrease (-0.25 in / Down)"
                      >
                        −
                      </button>
                      <FreeNumberInput
                        ariaLabel="Vertical adjustment in inches"
                        value={offsetYIn}
                        allowZero={true}
                        allowNegative={true}
                        onCommit={onChangeOffsetYIn}
                        placeholder="0"
                        className="w-[74px] bg-white px-2 py-1.5 text-xs font-mono font-bold text-center text-[#2C2C24] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => onChangeOffsetYIn(Number((offsetYIn + 0.25).toFixed(2)))}
                        className="px-2.5 py-1.5 bg-[#F5F5F0] hover:bg-[#EBEBE3] border-l border-[#D6D6CF] text-xs font-bold text-[#2C2C24] cursor-pointer"
                        title="Increase (+0.25 in / Up)"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {(!metrics.fitsPaper || offsetXIn !== 0 || offsetYIn !== 0) && (
                    <div className="pt-1 flex items-center justify-between gap-2">
                      {!metrics.fitsPaper ? (
                        <span className="text-[11px] font-semibold text-amber-800 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>Plot extends outside paper bounds</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#7A7A6F]">Offset applied</span>
                      )}
                      <button
                        type="button"
                        onClick={onResetCenter}
                        className="px-2.5 py-1 bg-[#FAF9F5] border border-[#D6D6CF] hover:bg-[#EBEBE3] rounded-lg text-[10px] font-bold text-[#5A5A40] flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Fit &amp; Center</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Panel: Paper Sheet Preview */}
          <div className="p-4 md:p-5 flex flex-col bg-[#EBEBE3] items-center justify-center overflow-y-auto md:w-[52%] relative min-h-[260px]">
            <div className="w-full flex items-center justify-between mb-2">
              <span className="text-[10px] font-black text-[#5A5A40] uppercase tracking-widest flex items-center gap-1.5">
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Preview ({paperSize} {paperOrientation})</span>
              </span>
            </div>
            <div className="flex-1 w-full flex items-center justify-center min-h-0">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Scaled Export Sheet Preview"
                  className="max-w-full max-h-[60vh] object-contain border border-[#C8C8BE] shadow-lg bg-white"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-[#7A7A6F] py-12">
                  <div className="w-8 h-8 border-2 border-t-transparent border-[#5A5A40] rounded-full animate-spin mb-2" />
                  <span className="text-[10px] font-bold uppercase tracking-widest">Generating Preview</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-[#D6D6CF] flex flex-wrap items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-[#D6D6CF] bg-[#FAF9F5] hover:bg-[#EBEBE3] rounded-xl text-xs font-bold text-[#5A5A40] transition-colors mr-auto cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onDownloadCSV}
            className="px-3.5 py-2 border border-[#D6D6CF] bg-[#FAF9F5] hover:bg-[#EBEBE3] rounded-xl text-xs font-bold text-[#5A5A40] transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Export boundaries as CSV"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={onDownloadMAP}
            className="px-3.5 py-2 border border-[#D6D6CF] bg-[#FAF9F5] hover:bg-[#EBEBE3] rounded-xl text-xs font-bold text-[#5A5A40] transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Export boundaries as MAP"
          >
            <FileText className="w-4 h-4" />
            <span>MAP</span>
          </button>
          <button
            type="button"
            onClick={onDownloadKML}
            className="px-3.5 py-2 border border-[#D6D6CF] bg-[#FAF9F5] hover:bg-[#EBEBE3] rounded-xl text-xs font-bold text-[#5A5A40] transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Save as Google Earth KML file (.kml)"
          >
            <Globe className="w-4 h-4" />
            <span>KML</span>
          </button>
          <button
            type="button"
            onClick={onDownloadPNG}
            className="px-4 py-2 bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#D6D6CF] text-[#5A5A40] rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Download scaled PNG image"
          >
            <Download className="w-4 h-4" />
            <span>PNG</span>
          </button>
          <button
            type="button"
            onClick={onDownloadPDF}
            className="px-5 py-2 bg-[#5A5A40] hover:bg-[#494933] text-white rounded-xl text-xs font-black transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
            title="Download exact-scale printable PDF"
          >
            <Download className="w-4 h-4" />
            <span>Download PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
};
