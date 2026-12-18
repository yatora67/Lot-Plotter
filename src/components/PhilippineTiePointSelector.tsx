import React, { useState, useEffect } from 'react';
import { 
  PHILIPPINES_TIE_POINTS_DATABASE, 
  PhilippineProvince, 
  PhilippineMunicipality, 
  PhilippineTiePoint 
} from '../data/philippineTiePoints';
import { MapPin, Navigation, Compass, FileText, Check, ChevronDown, Info, X, Anchor, ChevronUp } from 'lucide-react';

export interface TiePointSelection {
  province: string;
  municipality: string;
  tiePoint: PhilippineTiePoint;
  tieLine?: {
    bearing: string;
    distance: number;
    unit: 'm' | 'ft';
  };
}

interface PhilippineTiePointSelectorProps {
  onSelectTiePoint: (selection: TiePointSelection) => void;
  onClearTiePoint?: () => void;
  currentSelection?: TiePointSelection | null;
  isCoordinateSet?: boolean;
  onOpenCsvModal?: () => void;
  className?: string;
}

export const PhilippineTiePointSelector: React.FC<PhilippineTiePointSelectorProps> = ({
  onSelectTiePoint,
  onClearTiePoint,
  currentSelection,
  isCoordinateSet = false,
  onOpenCsvModal,
  className = ''
}) => {
  const [selectedProvinceName, setSelectedProvinceName] = useState<string>(
    currentSelection?.province || ''
  );
  const [selectedMunicipalityName, setSelectedMunicipalityName] = useState<string>(
    currentSelection?.municipality || ''
  );
  const [selectedTiePointId, setSelectedTiePointId] = useState<string>(
    currentSelection?.tiePoint?.id || ''
  );
  const [quickSearch, setQuickSearch] = useState<string>('');
  
  // Collapse state: automatically open if coordinates are NOT available/set
  const [isExpanded, setIsExpanded] = useState<boolean>(!isCoordinateSet && !currentSelection);

  useEffect(() => {
    if (currentSelection) {
      setSelectedProvinceName(currentSelection.province || '');
      setSelectedMunicipalityName(currentSelection.municipality || '');
      setSelectedTiePointId(currentSelection.tiePoint?.id || '');
    }
  }, [currentSelection]);

  // Keep expanded if coordinates are not set
  useEffect(() => {
    if (!isCoordinateSet && !currentSelection) {
      setIsExpanded(true);
    }
  }, [isCoordinateSet, currentSelection]);

  // Tie-line optional configuration (bearing & distance from BLLM to Point 1)
  const [useTieLine, setUseTieLine] = useState<boolean>(false);
  const [tieBearing, setTieBearing] = useState<string>('S 45-00-00 E');
  const [tieDistance, setTieDistance] = useState<string>('150.0');
  const [tieUnit, setTieUnit] = useState<'m' | 'ft'>('m');

  // Quick search autocomplete for municipalities/cities/cadastres
  const handleQuickSearchMatch = (searchText: string) => {
    setQuickSearch(searchText);
    if (!searchText.trim() || searchText.length < 2) return;
    const lower = searchText.toLowerCase().trim();

    for (const prov of PHILIPPINES_TIE_POINTS_DATABASE) {
      for (const mun of prov.municipalities) {
        if (
          mun.name.toLowerCase().includes(lower) ||
          (mun.cadastre && mun.cadastre.toLowerCase().includes(lower))
        ) {
          setSelectedProvinceName(prov.name);
          setSelectedMunicipalityName(mun.name);
          if (mun.tiePoints.length > 0) {
            const firstTp = mun.tiePoints[0];
            setSelectedTiePointId(firstTp.id);
            onSelectTiePoint({
              province: prov.name,
              municipality: mun.name,
              tiePoint: firstTp
            });
          }
          return;
        }
      }
    }
  };

  const currentProvince: PhilippineProvince | undefined = PHILIPPINES_TIE_POINTS_DATABASE.find(
    (p) => p.name === selectedProvinceName
  );

  const availableMunicipalities: PhilippineMunicipality[] = currentProvince
    ? currentProvince.municipalities
    : [];

  const currentMunicipality: PhilippineMunicipality | undefined = availableMunicipalities.find(
    (m) => m.name === selectedMunicipalityName
  );

  const availableTiePoints: PhilippineTiePoint[] = currentMunicipality
    ? currentMunicipality.tiePoints
    : [];

  const activeTiePoint: PhilippineTiePoint | undefined = availableTiePoints.find(
    (tp) => tp.id === selectedTiePointId
  );

  const handleProvinceChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const prov = e.target.value;
    setSelectedProvinceName(prov);
    setSelectedMunicipalityName('');
    setSelectedTiePointId('');
    setQuickSearch('');
  };

  const handleMunicipalityChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const mun = e.target.value;
    setSelectedMunicipalityName(mun);
    setSelectedTiePointId('');
  };

  const handleTiePointChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const tpId = e.target.value;
    setSelectedTiePointId(tpId);
    
    const tp = availableTiePoints.find((item) => item.id === tpId);
    if (tp && selectedProvinceName && selectedMunicipalityName) {
      onSelectTiePoint({
        province: selectedProvinceName,
        municipality: selectedMunicipalityName,
        tiePoint: tp,
        tieLine: useTieLine ? {
          bearing: tieBearing,
          distance: parseFloat(tieDistance) || 0,
          unit: tieUnit
        } : undefined
      });
    }
  };

  const handleApplyTieLine = () => {
    if (activeTiePoint && selectedProvinceName && selectedMunicipalityName) {
      onSelectTiePoint({
        province: selectedProvinceName,
        municipality: selectedMunicipalityName,
        tiePoint: activeTiePoint,
        tieLine: useTieLine ? {
          bearing: tieBearing,
          distance: parseFloat(tieDistance) || 0,
          unit: tieUnit
        } : undefined
      });
    }
  };

  const handleClear = () => {
    setSelectedProvinceName('');
    setSelectedMunicipalityName('');
    setSelectedTiePointId('');
    setUseTieLine(false);
    onClearTiePoint?.();
  };

  return (
    <div className={`space-y-3 ${className}`}>
      {/* System Themed Tie Point Container matching #EBEBE3 / #5A5A40 / #D6D6CF */}
      <div className="bg-[#EBEBE3] border border-[#D6D6CF] rounded-2xl p-4 shadow-xs space-y-3 text-[#2C2C24]">
        <fieldset className="border border-[#D6D6CF] rounded-xl px-3 pt-2 pb-3.5 relative bg-white/50">
          <legend className="px-2 text-[10px] font-black text-[#5A5A40] uppercase tracking-wider select-none flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <Anchor className="w-3.5 h-3.5 text-amber-700" />
              <span>Tie Point (Philippine Cadastre)</span>
            </span>
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className="text-[9px] font-extrabold text-[#5A5A40] hover:text-[#2C2C24] bg-white border border-[#D6D6CF] px-2 py-0.5 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
            >
              {isExpanded ? (
                <>
                  <span>Minimize</span>
                  <ChevronUp className="w-3 h-3" />
                </>
              ) : (
                <>
                  <span>{currentSelection ? 'Change Monument' : 'Select Monument'}</span>
                  <ChevronDown className="w-3 h-3" />
                </>
              )}
            </button>
          </legend>

          {/* Collapsed Active State Banner if coordinates are set & Tie Point selected */}
          {!isExpanded && currentSelection && (
            <div className="mt-1 bg-white border border-[#D6D6CF] rounded-xl p-2.5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-amber-700 text-sm shrink-0">⚓</span>
                <div className="min-w-0 leading-tight">
                  <span className="font-bold text-xs text-[#2C2C24] block truncate">
                    {currentSelection.tiePoint.name}
                  </span>
                  <span className="text-[10px] text-[#7A7A6F] font-medium block truncate">
                    {currentSelection.municipality}, {currentSelection.province}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClear}
                className="text-[10px] font-bold text-rose-700 hover:text-rose-900 border border-rose-200 bg-rose-50 px-2 py-1 rounded-lg shrink-0 ml-2 transition-colors cursor-pointer"
              >
                Clear Anchor
              </button>
            </div>
          )}

          {/* Full Expanded Selector (Shows automatically when coordinates are not available) */}
          {isExpanded && (
            <div className="space-y-3 mt-1">
              {/* Search bar */}
              <div className="relative">
                <input
                  type="text"
                  value={quickSearch}
                  onChange={(e) => handleQuickSearchMatch(e.target.value)}
                  placeholder="Type city or municipality (e.g., Tagaytay, Baguio, Boracay, Siargao)..."
                  className="w-full bg-white border border-[#D6D6CF] rounded-xl px-3 py-1.5 text-xs text-[#2C2C24] placeholder:text-[#ADADA6] outline-none focus:border-[#5A5A40] focus:ring-1 focus:ring-[#5A5A40]"
                />
                {quickSearch && (
                  <button
                    type="button"
                    onClick={() => setQuickSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7A7A6F] hover:text-[#2C2C24] text-xs font-bold"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* 3 Sequential Dropdown Columns matching Geoplotter layout */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {/* 1. Province Dropdown */}
                <div className="flex flex-col">
                  <div className="relative">
                    <select
                      value={selectedProvinceName}
                      onChange={handleProvinceChange}
                      className="w-full bg-white text-[#2C2C24] font-bold text-xs rounded-xl border border-[#D6D6CF] px-2.5 py-1.5 pr-7 appearance-none outline-none focus:border-[#5A5A40] focus:ring-1 focus:ring-[#5A5A40] cursor-pointer shadow-2xs truncate"
                    >
                      <option value="">Select a province ({PHILIPPINES_TIE_POINTS_DATABASE.length})</option>
                      {PHILIPPINES_TIE_POINTS_DATABASE.map((prov) => (
                        <option key={prov.name} value={prov.name}>
                          {prov.name} {prov.region ? `(${prov.region})` : ''}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#7A7A6F] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <label className="text-[9px] font-bold text-[#5A5A40] uppercase tracking-wide mt-1 pl-0.5">
                    Province
                  </label>
                </div>

                {/* 2. Municipality Dropdown */}
                <div className="flex flex-col">
                  <div className="relative">
                    <select
                      value={selectedMunicipalityName}
                      onChange={handleMunicipalityChange}
                      disabled={!selectedProvinceName}
                      className="w-full bg-white text-[#2C2C24] font-bold text-xs rounded-xl border border-[#D6D6CF] px-2.5 py-1.5 pr-7 appearance-none outline-none focus:border-[#5A5A40] focus:ring-1 focus:ring-[#5A5A40] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-2xs truncate"
                    >
                      <option value="">
                        {selectedProvinceName ? 'Select a municip...' : 'Select a municip...'}
                      </option>
                      {availableMunicipalities.map((mun) => (
                        <option key={mun.name} value={mun.name}>
                          {mun.name} {mun.cadastre ? `(${mun.cadastre})` : ''}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#7A7A6F] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <label className="text-[9px] font-bold text-[#5A5A40] uppercase tracking-wide mt-1 pl-0.5">
                    Municipality
                  </label>
                </div>

                {/* 3. Tie Point Name Dropdown */}
                <div className="flex flex-col">
                  <div className="relative">
                    <select
                      value={selectedTiePointId}
                      onChange={handleTiePointChange}
                      disabled={!selectedMunicipalityName}
                      className={`w-full bg-white text-[#2C2C24] font-bold text-xs rounded-xl border border-[#D6D6CF] px-2.5 py-1.5 pr-7 appearance-none outline-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-2xs truncate ${
                        selectedTiePointId ? 'border-[#5A5A40] ring-1 ring-[#5A5A40]' : 'focus:border-[#5A5A40]'
                      }`}
                    >
                      <option value="">Select a tie point</option>
                      {availableTiePoints.map((tp) => (
                        <option key={tp.id} value={tp.id}>
                          {tp.name} ({tp.code})
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#7A7A6F] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <label className="text-[9px] font-bold text-[#5A5A40] uppercase tracking-wide mt-1 pl-0.5">
                    Name
                  </label>
                </div>
              </div>

              {/* Active Monument Details Banner */}
              {activeTiePoint && (
                <div className="pt-2 border-t border-[#D6D6CF]/60 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                      <span className="font-bold text-emerald-900 text-[11px]">
                        ⚓ {activeTiePoint.name} ({activeTiePoint.code})
                      </span>
                      {currentMunicipality?.cadastre && (
                        <span className="text-[9px] bg-[#EBEBE3] border border-[#D6D6CF] text-[#5A5A40] px-1.5 py-0.5 rounded font-mono font-bold">
                          {currentMunicipality.cadastre}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleClear}
                      className="text-[10px] text-rose-700 hover:text-rose-900 font-bold flex items-center gap-0.5 transition-colors cursor-pointer"
                      title="Clear Tie Point Anchor"
                    >
                      <X className="w-3 h-3" /> Reset
                    </button>
                  </div>

                  <div className="bg-white border border-[#D6D6CF] rounded-xl p-2 font-mono text-[10px] space-y-0.5 text-[#2C2C24]">
                    <div className="flex justify-between">
                      <span className="text-[#7A7A6F]">Coordinates (PRS92/WGS84):</span>
                      <span className="text-[#5A5A40] font-bold">
                        {activeTiePoint.lat.toFixed(6)}° N, {activeTiePoint.lng.toFixed(6)}° E
                      </span>
                    </div>
                    {activeTiePoint.description && (
                      <div className="text-[#7A7A6F] italic pt-0.5 text-[9px] font-sans">
                        Location: {activeTiePoint.description}
                      </div>
                    )}
                  </div>

                  {/* Optional Tie-Line to Point 1 Toggle */}
                  <div className="pt-1">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-1.5 text-[10px] font-bold text-[#5A5A40] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={useTieLine}
                          onChange={(e) => {
                            setUseTieLine(e.target.checked);
                            if (e.target.checked) {
                              handleApplyTieLine();
                            }
                          }}
                          className="rounded border-[#D6D6CF] text-[#5A5A40] focus:ring-0 cursor-pointer"
                        />
                        <span>Add Tie-Line to Point 1 (P.O.B.)</span>
                      </label>
                      {useTieLine && (
                        <span className="text-[9px] text-[#5A5A40] font-mono">BLLM → Pt. 1</span>
                      )}
                    </div>

                    {useTieLine && (
                      <div className="mt-2 bg-white border border-[#D6D6CF] rounded-xl p-2.5 space-y-2 animate-in fade-in duration-150">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[9px] text-[#7A7A6F] block mb-0.5 font-bold">
                              Bearing from Tie Point
                            </label>
                            <input
                              type="text"
                              value={tieBearing}
                              onChange={(e) => setTieBearing(e.target.value)}
                              placeholder="e.g. S 45-30-00 E"
                              className="w-full bg-[#F5F5F0] border border-[#D6D6CF] rounded-lg px-2 py-1 text-[11px] font-mono text-[#2C2C24] outline-none focus:border-[#5A5A40]"
                            />
                          </div>
                          <div>
                            <label className="text-[9px] text-[#7A7A6F] block mb-0.5 font-bold">
                              Distance & Unit
                            </label>
                            <div className="flex">
                              <input
                                type="number"
                                step="any"
                                value={tieDistance}
                                onChange={(e) => setTieDistance(e.target.value)}
                                placeholder="e.g. 520.5"
                                className="w-full bg-[#F5F5F0] border border-[#D6D6CF] rounded-l-lg px-2 py-1 text-[11px] font-mono text-[#2C2C24] outline-none focus:border-[#5A5A40]"
                              />
                              <select
                                value={tieUnit}
                                onChange={(e) => setTieUnit(e.target.value as 'm' | 'ft')}
                                className="bg-[#EBEBE3] border-y border-r border-[#D6D6CF] rounded-r-lg px-1.5 text-[10px] font-bold text-[#5A5A40] outline-none cursor-pointer"
                              >
                                <option value="m">m</option>
                                <option value="ft">ft</option>
                              </select>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleApplyTieLine}
                          className="w-full py-1.5 bg-[#5A5A40] hover:bg-[#4E4E37] text-white rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                        >
                          Update Point 1 via Tie-Line
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </fieldset>
      </div>

      {/* CSV formatted link matching system style */}
      <div className="pt-0.5 px-0.5">
        <button
          type="button"
          onClick={() => {
            if (onOpenCsvModal) {
              onOpenCsvModal();
            } else {
              document.getElementById('csv-file-hidden-input')?.click();
            }
          }}
          className="text-xs text-[#5A5A40] hover:text-[#2C2C24] font-bold transition-colors text-left flex items-center gap-1.5 cursor-pointer group"
        >
          <FileText className="w-3.5 h-3.5 text-[#7A7A6F] group-hover:text-[#2C2C24] transition-colors shrink-0" />
          <span className="underline underline-offset-2 decoration-[#D6D6CF] group-hover:decoration-[#2C2C24]">
            Upload a CSV formatted file (click to view format)
          </span>
        </button>
      </div>
    </div>
  );
};
