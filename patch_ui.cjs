const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// 1. Move the parameters bar outside of the overflow-hidden div.
// It is currently inside:
//           <div className="flex-1 relative border border-[#D6D6CF] rounded-3xl overflow-hidden shadow-xs bg-white">
//             <PlotCanvas ... />
//             {/* Quick interactive parameters bar inside canvas floor */}

const rightWorkspaceStart = `        <div id="right-workspace" className="flex-1 flex flex-col md:overflow-hidden min-w-0 min-h-[50vh] md:min-h-0 relative">
          
          {/* Main Visual Render Frame */}
          <div className="flex-1 relative border border-[#D6D6CF] rounded-3xl overflow-hidden shadow-xs bg-white">
            <PlotCanvas`;

const rightWorkspaceNew = `        <div id="right-workspace" className="flex-1 flex flex-col md:overflow-hidden min-w-0 min-h-[50vh] md:min-h-0 relative p-1 md:p-2">
          
          {/* Main Visual Render Frame */}
          <div className="flex-1 relative border border-[#D6D6CF] rounded-3xl overflow-hidden shadow-xs bg-white">
            <PlotCanvas`;

code = code.replace(rightWorkspaceStart, rightWorkspaceNew);

// We'll move the absolute bar to be a sibling of the PlotCanvas div.
const paramsBarStartRegex = /            \{\/\* Quick interactive parameters bar inside canvas floor \*\/\}[\s\S]*?\{\/\* Floating tool menu \*\/\}$/;

code = code.replace(/            \{\/\* Quick interactive parameters bar inside canvas floor \*\/\}[\s\S]*?\{\/\* Floating tool menu \*\/\}/, '{/* Floating tool menu */}');

// Insert it before the "Main Visual Render Frame"
code = code.replace(
  '{/* Main Visual Render Frame */}',
  `{/* Quick interactive parameters bar */}
          <div className="absolute top-4 right-4 md:top-6 md:right-18 z-20 flex gap-1 bg-white/90 backdrop-blur-md p-1 border border-[#D6D6CF] rounded-lg shadow-sm">
            <button 
              onClick={() => setShowBearings(!showBearings)}
              className={\`px-2 py-0.5 text-[9px] font-bold rounded \${showBearings ? 'bg-[#5A5A40] text-white' : 'text-[#7A7A6F] hover:bg-slate-100'}\`}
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
              className={\`px-2 py-0.5 text-[9px] font-bold rounded \${labelMode !== 'none' ? 'bg-[#5A5A40] text-white' : 'text-[#7A7A6F] hover:bg-slate-100'}\`}
            >
              Corners: {labelMode === 'full' ? 'Full' : labelMode === 'numbers' ? 'Numbers' : 'Off'}
            </button>
            <div className="relative flex">
              <button 
                onClick={() => setShowNotesPanel(!showNotesPanel)}
                className={\`px-2 py-0.5 text-[9px] font-bold rounded \${showNotesPanel ? 'bg-[#5A5A40] text-white' : 'text-[#7A7A6F] hover:bg-slate-100'}\`}
              >
                Notes ({exportBoundaries.length})
              </button>
              {showNotesPanel && (
                <div className="absolute top-full right-0 mt-2 w-72 bg-white border border-[#D6D6CF] shadow-xl rounded-xl p-3 z-50 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-[#7A7A6F] uppercase tracking-wide">Bounded Notes</span>
                    <button
                      onClick={() => setExportBoundaries(prev => [...prev, { id: crypto.randomUUID(), text: 'New Note' }])}
                      className="text-[9px] uppercase font-bold text-white bg-[#5A5A40] hover:bg-[#4A4A3F] px-1.5 py-0.5 rounded transition-colors"
                    >
                      + Add
                    </button>
                  </div>
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {exportBoundaries.length === 0 && (
                      <div className="text-[10px] text-[#ADADA6] italic py-4 text-center bg-slate-50 rounded-lg border border-dashed border-[#D6D6CF]">No text notes added.</div>
                    )}
                    {exportBoundaries.map((b, i) => (
                      <div key={b.id} className="flex gap-2 relative group">
                        <textarea 
                          value={b.text}
                          onChange={e => {
                            const updated = [...exportBoundaries];
                            updated[i].text = e.target.value;
                            setExportBoundaries(updated);
                          }}
                          className="w-full bg-white border border-[#D6D6CF] rounded-lg px-2 py-1.5 text-[10px] text-[#2C2C24] font-medium h-14 placeholder:text-[#ADADA6] resize-none focus:outline-none focus:border-[#5A5A40] focus:ring-1 focus:ring-[#5A5A40]"
                          placeholder="Note text..."
                        />
                        <button 
                          onClick={() => setExportBoundaries(prev => prev.filter(x => x.id !== b.id))}
                          className="shrink-0 w-6 h-6 text-red-500 hover:bg-red-50 rounded-md border border-transparent hover:border-red-100 flex items-center justify-center self-start transition-colors"
                          title="Remove note"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
          
          {/* Main Visual Render Frame */}`
);

fs.writeFileSync('src/App.tsx', code);
