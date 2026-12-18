const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const oldPanelRegex = /<div className="absolute top-full right-0 mt-2 w-72 bg-white border border-\[#D6D6CF\] shadow-xl rounded-xl p-3 z-50 flex flex-col gap-3">[\s\S]*?<\/div>\s*<\/div>\s*\)}/m;

const newPanel = `<div className="absolute top-full right-0 mt-2 w-72 bg-[#FAF9F5] border border-[#D6D6CF] shadow-2xl rounded-2xl p-4 z-50 flex flex-col gap-3 origin-top-right">
                  <div className="flex items-center justify-between pb-2 border-b border-[#D6D6CF]">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black text-[#2C2C24] uppercase tracking-widest">Bounded Notes</span>
                      <span className="bg-[#EBEBE3] text-[#5A5A40] text-[9px] font-bold px-1.5 py-0.5 rounded-md">{exportBoundaries.length}</span>
                    </div>
                    <button
                      onClick={() => setExportBoundaries(prev => [...prev, { id: crypto.randomUUID(), text: 'New Note' }])}
                      className="text-[9px] uppercase font-bold text-[#5A5A40] bg-[#EBEBE3] hover:bg-[#D6D6CF] px-2 py-1 rounded transition-colors"
                    >
                      + Add
                    </button>
                  </div>
                  
                  <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                    {exportBoundaries.length === 0 && (
                      <div className="text-[10px] text-[#ADADA6] italic py-8 text-center border-2 border-dashed border-[#EBEBE3] rounded-xl bg-white">
                        No notes added yet.<br/>Click + Add to create one.
                      </div>
                    )}
                    {exportBoundaries.map((b, i) => (
                      <div key={b.id} className="flex gap-2 relative group bg-white p-2 rounded-xl border border-[#D6D6CF] shadow-sm hover:border-[#5A5A40] transition-colors">
                        <textarea 
                          value={b.text}
                          onChange={e => {
                            const updated = [...exportBoundaries];
                            updated[i].text = e.target.value;
                            setExportBoundaries(updated);
                          }}
                          className="w-full bg-transparent text-[11px] text-[#2C2C24] font-medium min-h-[48px] placeholder:text-[#ADADA6] resize-none focus:outline-none"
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
                    ))}
                  </div>
                </div>
              )}`;

code = code.replace(oldPanelRegex, newPanel);
fs.writeFileSync('src/App.tsx', code);
