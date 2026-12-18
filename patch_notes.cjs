const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// 1. Add state for showNotesPanel
code = code.replace(
  'const [showExportModal, setShowExportModal] = useState(false);',
  'const [showExportModal, setShowExportModal] = useState(false);\n  const [showNotesPanel, setShowNotesPanel] = useState(false);'
);

// 2. Remove bounded notes from export modal
const modalNotesRegex = /<div className="flex items-center justify-between mb-2">[\s\S]*?<label className="text-\[10px\] font-bold text-\[#7A7A6F\] uppercase tracking-wide">Bounded Text Notes<\/label>[\s\S]*?<\/div>\s*<\/div>\s*<\/div>\s*<div className="p-4 md:p-5 border-t border-\[#D6D6CF\] bg-white flex justify-end shrink-0">/;

code = code.replace(
  /<div>\s*<div className="flex items-center justify-between mb-2">[\s\S]*?Bounded Text Notes[\s\S]*?<\/div>\s*<\/div>\s*<\/div>\s*<div className="p-4 md:p-5 border-t/,
  '</div>\n            </div>\n            <div className="p-4 md:p-5 border-t'
);

// 3. Add the Notes button and panel to the top right bar
const insertNotesBtnRegex = /Corners: \{labelMode === 'full' \? 'Full' : labelMode === 'numbers' \? 'Numbers' : 'Off'\}\n              <\/button>/;
const notesBtnCode = `Corners: {labelMode === 'full' ? 'Full' : labelMode === 'numbers' ? 'Numbers' : 'Off'}
              </button>
              <div className="relative flex">
                <button 
                  onClick={() => setShowNotesPanel(!showNotesPanel)}
                  className={\`px-2 py-0.5 text-[9px] font-bold rounded \${showNotesPanel ? 'bg-[#5A5A40] text-white' : 'text-[#7A7A6F] hover:bg-slate-100'}\`}
                >
                  Notes ({exportBoundaries.length})
                </button>
                {showNotesPanel && (
                  <div className="absolute top-full right-0 mt-2 w-64 bg-white border border-[#D6D6CF] shadow-xl rounded-xl p-3 z-50 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-[#7A7A6F] uppercase tracking-wide">Bounded Notes</span>
                      <button
                        onClick={() => setExportBoundaries(prev => [...prev, { id: crypto.randomUUID(), text: 'New Note' }])}
                        className="text-[9px] uppercase font-bold text-white bg-[#5A5A40] hover:bg-[#4A4A3F] px-1.5 py-0.5 rounded"
                      >
                        + Add
                      </button>
                    </div>
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {exportBoundaries.length === 0 && (
                        <div className="text-xs text-[#ADADA6] italic py-2 text-center bg-slate-50 rounded-lg border border-dashed border-[#D6D6CF]">No text notes added.</div>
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
                            className="w-full bg-white border border-[#D6D6CF] rounded-lg px-2 py-1 text-[11px] text-[#2C2C24] font-mono h-12 placeholder:text-[#ADADA6] resize-none focus:outline-none focus:border-[#5A5A40]"
                          />
                          <button 
                            onClick={() => setExportBoundaries(prev => prev.filter(x => x.id !== b.id))}
                            className="shrink-0 p-1 text-red-500 hover:bg-red-50 rounded border border-transparent hover:border-red-100 flex items-center justify-center self-start"
                            title="Remove note"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}`;

code = code.replace(insertNotesBtnRegex, notesBtnCode);

fs.writeFileSync('src/App.tsx', code);
