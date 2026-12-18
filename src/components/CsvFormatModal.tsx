import React, { useState, useRef } from 'react';
import { FileText, Download, Upload, X, Check, AlertCircle } from 'lucide-react';
import { SurveySegment, UnitType } from '../types';
import { parseBearingToAzimuth, formatAzimuthToQuadrant } from '../utils/surveyMath';

interface CsvFormatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSegments: (segments: SurveySegment[], overwrite: boolean) => void;
  currentUnit: UnitType;
}

export const CsvFormatModal: React.FC<CsvFormatModalProps> = ({
  isOpen,
  onClose,
  onImportSegments,
  currentUnit
}) => {
  const [parsedPreview, setParsedPreview] = useState<SurveySegment[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const sampleCsvContent = `Line,Bearing,Distance,Unit,Bounded By
1-2,N 45-00-00 E,45.0,m,Lot 2
2-3,S 45-00-00 E,30.0,m,Road Lot 1
3-4,S 12-30-00 W,25.0,m,Lot 5
4-5,S 78-15-00 W,32.5,m,Public Easement
5-1,N 22-10-00 W,28.0,m,Lot 3`;

  const handleDownloadSample = () => {
    const blob = new Blob([sampleCsvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'philippine_lot_survey_sample.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const parseCsvText = (text: string) => {
    try {
      setParseError(null);
      const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
      if (lines.length === 0) {
        setParseError('The file is empty.');
        return;
      }

      const results: SurveySegment[] = [];

      for (let i = 0; i < lines.length; i++) {
        const rawLine = lines[i].trim();
        // Skip header if it contains non-bearing text
        if (i === 0 && (rawLine.toLowerCase().includes('bearing') || rawLine.toLowerCase().includes('distance'))) {
          continue;
        }

        // Split by comma or semicolon or tab
        const cols = rawLine.split(/[,;\t]/).map(c => c.trim().replace(/^["']|["']$/g, ''));
        if (cols.length === 0 || !cols[0]) continue;

        // Try to identify bearing and distance
        let bearingStr = '';
        let distanceNum = 0;
        let unitVal: UnitType = currentUnit;
        let boundDesc = '';

        // Search cols for bearing regex
        const bearingRegex = /([NS])\.?\s*([^EW]+?)\s*([EW])\.?/i;
        
        let foundBearingIndex = -1;
        for (let c = 0; c < cols.length; c++) {
          if (bearingRegex.test(cols[c])) {
            foundBearingIndex = c;
            bearingStr = cols[c];
            break;
          }
        }

        if (foundBearingIndex >= 0) {
          // Distance is typically the next column
          if (cols[foundBearingIndex + 1]) {
            const num = parseFloat(cols[foundBearingIndex + 1]);
            if (!isNaN(num)) distanceNum = num;
          }
          // Unit may be the next
          if (cols[foundBearingIndex + 2]) {
            const u = cols[foundBearingIndex + 2].toLowerCase();
            if (u.includes('m')) unitVal = 'm';
            else if (u.includes('f')) unitVal = 'ft';
          }
          // Bound description
          if (cols[foundBearingIndex + 3]) {
            boundDesc = cols[foundBearingIndex + 3];
          }
        } else {
          // Fallback simple column order: [Corner, Bearing, Distance, Unit, Bound]
          if (cols.length >= 3) {
            bearingStr = cols[1];
            distanceNum = parseFloat(cols[2]) || 100;
            if (cols[3] && cols[3].toLowerCase().includes('m')) unitVal = 'm';
            if (cols[4]) boundDesc = cols[4];
          } else if (cols.length >= 2) {
            bearingStr = cols[0];
            distanceNum = parseFloat(cols[1]) || 100;
          }
        }

        if (bearingStr) {
          const azi = parseBearingToAzimuth(bearingStr);
          const normalizedBearing = formatAzimuthToQuadrant(azi, true);

          results.push({
            id: `csv-seg-${Math.random().toString(36).substr(2, 9)}`,
            type: 'line',
            bearing: normalizedBearing,
            bearingType: 'quadrant',
            distance: distanceNum > 0 ? distanceNum : 50,
            unit: unitVal,
            boundDescription: boundDesc || undefined
          });
        }
      }

      if (results.length === 0) {
        setParseError('Could not find valid boundary courses. Please check the CSV format.');
      } else {
        setParsedPreview(results);
      }
    } catch (err: any) {
      setParseError(err.message || 'Failed to parse CSV file.');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        parseCsvText(content);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImport = (overwrite: boolean) => {
    if (parsedPreview.length > 0) {
      onImportSegments(parsedPreview, overwrite);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-[#FAF9F5] border border-[#D6D6CF] rounded-2xl max-w-lg w-full p-5 shadow-2xl space-y-4 text-[#2C2C24]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#D6D6CF] pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#5A5A40] text-white flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-[#2C2C24] uppercase tracking-wide">
                CSV Boundary Import
              </h3>
              <p className="text-[10px] text-[#7A7A6F]">
                Standard Philippine Cadastral / Geoplotter CSV Format
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[#7A7A6F] hover:text-[#2C2C24] rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Format Explanation */}
        <div className="space-y-2 text-xs">
          <div className="bg-white border border-[#D6D6CF] rounded-xl p-3 space-y-2">
            <span className="text-[10px] font-black uppercase text-[#5A5A40] tracking-wider block">
              Required CSV Columns
            </span>
            <div className="font-mono text-[10px] bg-[#F5F5F0] p-2 rounded-lg border border-[#D6D6CF]/60 text-zinc-800">
              Line, Bearing, Distance, Unit, Bounded By
            </div>
            <p className="text-[10px] text-[#7A7A6F] leading-relaxed">
              Example bearing format: <code className="font-bold text-zinc-900">N 45-30-00 E</code>, <code className="font-bold text-zinc-900">S 12° 15&apos; W</code>, or <code className="font-bold text-zinc-900">N 45.5 E</code>.
            </p>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={handleDownloadSample}
              className="text-[11px] font-bold text-[#5A5A40] hover:text-[#2C2C24] flex items-center gap-1.5 transition-colors cursor-pointer underline"
            >
              <Download className="w-3.5 h-3.5" />
              Download Sample CSV Template
            </button>
          </div>
        </div>

        {/* Upload Trigger Dropzone */}
        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-[#D6D6CF] hover:border-[#5A5A40] bg-white rounded-xl p-5 text-center cursor-pointer transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.txt"
            onChange={handleFileUpload}
            className="hidden"
          />
          <Upload className="w-7 h-7 mx-auto text-[#7A7A6F] mb-1.5" />
          <span className="text-xs font-bold text-[#2C2C24] block">
            {fileName ? fileName : 'Click to select CSV or TXT file'}
          </span>
          <span className="text-[10px] text-[#7A7A6F]">
            Supports standard Cadastral and Geoplotter exports
          </span>
        </div>

        {/* Parse feedback */}
        {parseError && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 p-2.5 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{parseError}</span>
          </div>
        )}

        {parsedPreview.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 p-2 rounded-xl">
              <span className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600" />
                Successfully parsed {parsedPreview.length} boundary courses
              </span>
            </div>

            <div className="max-h-32 overflow-y-auto space-y-1 bg-white border border-[#D6D6CF] rounded-xl p-2 font-mono text-[10px]">
              {parsedPreview.map((seg, idx) => (
                <div key={idx} className="flex justify-between py-0.5 border-b border-zinc-100 last:border-none">
                  <span className="font-bold text-zinc-700">Course {idx + 1}:</span>
                  <span className="text-zinc-900 font-semibold">{seg.bearing}</span>
                  <span className="text-zinc-600">{seg.distance} {seg.unit}</span>
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleImport(false)}
                className="flex-1 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold uppercase transition-colors"
              >
                Append to Current Plot
              </button>
              <button
                type="button"
                onClick={() => handleImport(true)}
                className="flex-1 py-2 bg-[#5A5A40] hover:bg-[#4E4E37] text-white rounded-xl text-xs font-bold uppercase transition-colors"
              >
                Overwrite Plot
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
