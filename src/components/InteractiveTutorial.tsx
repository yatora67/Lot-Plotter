import React, { useState } from 'react';
import { 
  MapPin, 
  Compass, 
  RotateCcw, 
  Sparkles, 
  Download, 
  ChevronRight, 
  ChevronLeft, 
  CheckCircle2, 
  X, 
  Lightbulb, 
  DraftingCompass,
  FileSpreadsheet,
  Layers,
  ArrowRight
} from 'lucide-react';

interface InteractiveTutorialProps {
  isOpen: boolean;
  onClose: () => void;
  onStartBlankPlot?: () => void;
  onLoadSampleLot?: () => void;
}

export const InteractiveTutorial: React.FC<InteractiveTutorialProps> = ({
  isOpen,
  onClose,
  onStartBlankPlot,
  onLoadSampleLot
}) => {
  const [currentStep, setCurrentStep] = useState(0);

  if (!isOpen) return null;

  const steps = [
    {
      id: 1,
      title: 'Point 1 Anchor & P.O.B. (Point of Beginning)',
      badge: 'Step 1 of 5 • Coordinate System',
      icon: MapPin,
      iconBg: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      description: 'In land survey plotting, the boundary loop begins at Point 1 (coordinates 0,0). Every line added appends a new vertex in sequential order.',
      keyPoints: [
        'Point 1 (P.O.B.) sits directly at the origin (0, 0).',
        'True "Deletion-like" Hiding: Hiding a line completely omits it from vertex math without altering point numbers (1, 2, 3...).',
        'If Line 1 is hidden, Point 1 seamlessly becomes the starting vertex of the remaining active boundary lines.'
      ],
      tip: 'You can toggle the eye icon next to any boundary segment in the sidebar list to hide or reveal lines without corrupting your point numbering sequence.',
      visual: (
        <div className="bg-[#FAF9F5] border border-[#D6D6CF] rounded-2xl p-4 flex flex-col items-center justify-center min-h-[160px] text-center relative overflow-hidden">
          <div className="flex items-center gap-6">
            <div className="flex flex-col items-center gap-1.5">
              <div className="w-10 h-10 rounded-full bg-[#5A5A40] text-white font-black text-xs flex items-center justify-center shadow-xs">
                Pt 1
              </div>
              <span className="text-[10px] font-mono text-[#5A5A40] font-bold">(0.0, 0.0)</span>
            </div>
            <div className="flex-1 h-0.5 w-24 bg-[#5A5A40] relative flex items-center justify-center">
              <span className="absolute -top-4 text-[9px] font-bold text-[#7A7A6F] bg-white px-1.5 py-0.5 rounded border border-[#D6D6CF]">
                Line 1: N 72° E, 120 ft
              </span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <div className="w-10 h-10 rounded-full bg-white border-2 border-[#5A5A40] text-[#2C2C24] font-black text-xs flex items-center justify-center shadow-xs">
                Pt 2
              </div>
              <span className="text-[10px] font-mono text-[#7A7A6F] font-bold">(114.3, 36.6)</span>
            </div>
          </div>
          <p className="text-[10px] text-[#7A7A6F] mt-3 font-medium">Point 1 serves as your anchored reference point (P.O.B.)</p>
        </div>
      )
    },
    {
      id: 2,
      title: 'Entering Courses (Bearings & Distances)',
      badge: 'Step 2 of 5 • Boundary Drafting',
      icon: Compass,
      iconBg: 'bg-blue-100 text-blue-800 border-blue-300',
      description: 'Enter boundary lines using quadrant bearings (N 72° 15\' 00" E), azimuths, or distances in Feet or Meters.',
      keyPoints: [
        'Quadrant notation: Select N/S, degrees, minutes, seconds, and E/W direction.',
        'Distances & Units: Support for survey Feet (ft) and Meters (m).',
        'Batch Text Import: Copy and paste entire metes & bounds paragraph text to parse all courses at once!'
      ],
      tip: 'You can also click directly anywhere on the interactive canvas to draw new course vectors or edit existing distances.',
      visual: (
        <div className="bg-[#FAF9F5] border border-[#D6D6CF] rounded-2xl p-4 flex flex-col gap-2 min-h-[160px] justify-center">
          <div className="flex items-center justify-between bg-white p-2 rounded-xl border border-[#D6D6CF] text-xs font-mono font-bold text-[#2C2C24]">
            <span className="text-[#5A5A40]">N 72° 15&apos; 00&quot; E</span>
            <span>120.00 ft</span>
            <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-sans uppercase">Active</span>
          </div>
          <div className="flex items-center justify-between bg-white p-2 rounded-xl border border-[#D6D6CF] text-xs font-mono font-bold text-[#2C2C24]">
            <span className="text-[#5A5A40]">S 17° 45&apos; 00&quot; E</span>
            <span>85.00 ft</span>
            <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-sans uppercase">Active</span>
          </div>
          <p className="text-[10px] text-[#7A7A6F] text-center mt-1 font-medium">Add courses sequentially to enclose your land parcel</p>
        </div>
      )
    },
    {
      id: 3,
      title: 'Closure Analysis & Bowditch Compass Rule',
      badge: 'Step 3 of 5 • Error Balancing',
      icon: RotateCcw,
      iconBg: 'bg-amber-100 text-amber-800 border-amber-300',
      description: 'Real deeds and field surveys often have tiny rounding misclosures. The Bowditch Compass Rule balances these gaps proportionally.',
      keyPoints: [
        'Closure Gap & Precision: Shows exact gap distance (e.g., 0.12 ft) and accuracy ratio (1 : 18,500).',
        'Bowditch Auto-Balancing: One click adjusts latitudes and departures proportional to line lengths.',
        'Perfect Loop Closure: Eliminates misclosure gap while preserving parcel shape and area integrity.'
      ],
      tip: 'The Bowditch Rule is the standard compass adjustment method taught in land surveying practice.',
      visual: (
        <div className="bg-[#FAF9F5] border border-[#D6D6CF] rounded-2xl p-4 flex flex-col items-center justify-center min-h-[160px] text-center space-y-2">
          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 bg-amber-100 border border-amber-300 rounded-xl text-amber-900 text-xs font-black">
              Gap: 0.18 ft (1:12,400)
            </div>
            <ArrowRight className="w-4 h-4 text-[#5A5A40]" />
            <div className="px-3 py-1.5 bg-emerald-100 border border-emerald-300 rounded-xl text-emerald-900 text-xs font-black flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Closed (Bowditch)</span>
            </div>
          </div>
          <p className="text-[10px] text-[#7A7A6F] font-medium max-w-xs">
            Automatically balances misclosures with zero distortion to original boundary lines
          </p>
        </div>
      )
    },
    {
      id: 4,
      title: 'AI Deed OCR Scanner & Legal Description Parser',
      badge: 'Step 4 of 5 • Automated Parsing',
      icon: Sparkles,
      iconBg: 'bg-violet-100 text-violet-800 border-violet-300',
      description: 'Have a scanned paper deed or photo of a property title? The AI OCR extracts courses directly into structured boundary lines.',
      keyPoints: [
        'Upload Deed Pages: Supports PDF documents, JPG, and PNG title page photos.',
        'OCR Line Extraction: Automatically recognizes bearings, distances, and curve data.',
        'Plot Doctor Variants: Generates alternative interpretations if deed text is ambiguous or handwritten.'
      ],
      tip: 'You can fine-tune deed focus (e.g., "Assume Philippines TCT Metric", "Focus on bearings") before running the scanner.',
      visual: (
        <div className="bg-[#FAF9F5] border border-[#D6D6CF] rounded-2xl p-4 flex flex-col items-center justify-center min-h-[160px] text-center space-y-2">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-white border border-[#D6D6CF] rounded-xl text-xs font-mono text-[#7A7A6F] shadow-2xs">
              📄 Deed PDF / Title
            </div>
            <Sparkles className="w-5 h-5 text-violet-600 animate-pulse" />
            <div className="p-3 bg-white border border-[#D6D6CF] rounded-xl text-xs font-bold text-[#2C2C24] shadow-2xs">
              4 Calculated Courses
            </div>
          </div>
          <p className="text-[10px] text-[#7A7A6F] font-medium">Extracts legal technical descriptions in seconds</p>
        </div>
      )
    },
    {
      id: 5,
      title: 'Scaled Engineering Plot Sheets & DXF CAD Export',
      badge: 'Step 5 of 5 • Professional Export',
      icon: Download,
      iconBg: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      description: 'Generate high-resolution printable PDF plot sheets with exact engineering scales (1" = 30 ft, 1:1,000) or export CAD DXF files.',
      keyPoints: [
        'Print-Ready PDFs: Configurable paper sizes (A4, Letter, A3), title block details, and compass direction.',
        'Realistic Engineering Scales: Choose Auto-Fit or specific ratio scales like 1 inch = 30 feet.',
        'CAD DXF & CSV: Export boundary coordinates for AutoCAD, Civil3D, and spreadsheet analysis.'
      ],
      tip: 'The export modal lets you customize line colors, boundary labels, lot owner names, and survey notes.',
      visual: (
        <div className="bg-[#FAF9F5] border border-[#D6D6CF] rounded-2xl p-4 flex flex-col items-center justify-center min-h-[160px] text-center space-y-3">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="px-3 py-1 bg-[#D32F2F] text-white text-[10px] font-bold rounded-lg shadow-2xs">
              Printable PDF
            </span>
            <span className="px-3 py-1 bg-[#5A5A40] text-white text-[10px] font-bold rounded-lg shadow-2xs">
              CAD DXF File
            </span>
            <span className="px-3 py-1 bg-white border border-[#D6D6CF] text-[#2C2C24] text-[10px] font-bold rounded-lg shadow-2xs">
              CSV Boundary Table
            </span>
          </div>
          <p className="text-[10px] text-[#7A7A6F] font-medium">Ready for land survey submissions and client presentations</p>
        </div>
      )
    }
  ];

  const currentStepData = steps[currentStep];
  const StepIcon = currentStepData.icon;

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  return (
    <div className="fixed inset-0 bg-[#2C2C24]/60 backdrop-blur-xs flex items-center justify-center p-4 md:p-6 z-50">
      <div className="bg-white rounded-3xl border border-[#D6D6CF] max-w-2xl w-full shadow-2xl flex flex-col overflow-hidden max-h-[92vh] transition-all">
        
        {/* Modal Header */}
        <div className="p-4 md:p-6 border-b border-[#D6D6CF] bg-[#FAF9F5] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-2xl border ${currentStepData.iconBg} shadow-2xs`}>
              <StepIcon className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-[#7A7A6F] block">
                {currentStepData.badge}
              </span>
              <h2 className="text-base md:text-lg font-black text-[#2C2C24] leading-snug">
                {currentStepData.title}
              </h2>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white border border-[#D6D6CF] flex items-center justify-center text-[#7A7A6F] hover:text-[#2C2C24] hover:bg-[#EBEBE3] transition-all cursor-pointer shrink-0"
            title="Close Tutorial"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Progress Bar */}
        <div className="w-full bg-[#EBEBE3] h-1.5 flex shrink-0">
          {steps.map((s, idx) => (
            <button
              key={s.id}
              onClick={() => setCurrentStep(idx)}
              className={`h-full flex-1 transition-all cursor-pointer ${
                idx <= currentStep ? 'bg-[#5A5A40]' : 'bg-[#D6D6CF]/50'
              }`}
              title={`Go to step ${s.id}`}
            />
          ))}
        </div>

        {/* Step Content Area */}
        <div className="p-4 md:p-6 space-y-5 overflow-y-auto flex-1 text-xs text-[#2C2C24]">
          
          {/* Main Description */}
          <p className="text-xs md:text-sm text-[#4A4A3F] font-medium leading-relaxed">
            {currentStepData.description}
          </p>

          {/* Interactive Visual Element */}
          {currentStepData.visual}

          {/* Key Bullet Points */}
          <div className="bg-[#FAF9F5] border border-[#D6D6CF] rounded-2xl p-4 space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-[#7A7A6F] block mb-1">
              Key Features & Usage
            </span>
            {currentStepData.keyPoints.map((point, i) => (
              <div key={i} className="flex items-start gap-2 text-xs text-[#2C2C24]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#5A5A40] shrink-0 mt-0.5" />
                <span className="leading-snug">{point}</span>
              </div>
            ))}
          </div>

          {/* Pro Tip Callout */}
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex items-start gap-3">
            <Lightbulb className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold text-amber-900 uppercase tracking-wider block">Pro Tip</span>
              <p className="text-xs text-amber-800 leading-relaxed font-medium">
                {currentStepData.tip}
              </p>
            </div>
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="p-4 md:p-5 bg-[#FAF9F5] border-t border-[#D6D6CF] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrev}
              disabled={currentStep === 0}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider border flex items-center gap-1.5 transition-all ${
                currentStep === 0 
                  ? 'border-transparent text-[#ADADA6] cursor-not-allowed' 
                  : 'border-[#D6D6CF] bg-white text-[#5A5A40] hover:bg-[#EBEBE3] cursor-pointer'
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>
            <span className="text-[11px] font-mono font-bold text-[#7A7A6F]">
              {currentStep + 1} / {steps.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {currentStep < steps.length - 1 ? (
              <button
                onClick={handleNext}
                className="px-5 py-2 bg-[#5A5A40] hover:bg-[#4E4E37] text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <span>Next Step</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={onClose}
                className="px-6 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Start Plotting</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
