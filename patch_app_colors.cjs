const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// Rename states
code = code.replace(/exportLineColor/g, 'lineColor');
code = code.replace(/setExportLineColor/g, 'setLineColor');
code = code.replace(/exportTextColor/g, 'textColor');
code = code.replace(/setExportTextColor/g, 'setTextColor');
code = code.replace(/exportBgColor/g, 'pointColor');
code = code.replace(/setExportBgColor/g, 'setPointColor');

// Also pointColor was using "#ffffff" default (since it was bgColor).
// Change its initialization to #EBEBE3
code = code.replace(/const \[pointColor, setPointColor\] = useState\("#ffffff"\);/, 'const [pointColor, setPointColor] = useState("#EBEBE3");\n  const [showColorsPanel, setShowColorsPanel] = useState(false);');
code = code.replace(/const \[lineColor, setLineColor\] = useState\("#000000"\);/, 'const [lineColor, setLineColor] = useState("#5A5A40");');
code = code.replace(/const \[textColor, setTextColor\] = useState\("#000000"\);/, 'const [textColor, setTextColor] = useState("#2C2C24");');

// In PlotCanvas component render, add the color props
code = code.replace(
  /gridSnapEnabled=\{gridSnapEnabled\}/,
  'gridSnapEnabled={gridSnapEnabled}\n              lineColor={lineColor}\n              textColor={textColor}\n              pointColor={pointColor}'
);

// Add Colors button to the top-right tool bar
const notesBtnRegex = /<div className="relative flex">\s*<button \s*onClick=\{\(\) => setShowNotesPanel\(!showNotesPanel\)\}[\s\S]*?Notes \(\{exportBoundaries\.length\}\)\s*<\/button>/;

const newBtns = `<div className="relative flex">
              <button 
                onClick={() => { setShowColorsPanel(!showColorsPanel); setShowNotesPanel(false); }}
                className={\`px-2 py-0.5 text-[9px] font-bold rounded \${showColorsPanel ? 'bg-[#5A5A40] text-white' : 'text-[#7A7A6F] hover:bg-slate-100'}\`}
              >
                Colors
              </button>
              {showColorsPanel && (
                <div className="absolute top-full right-0 mt-2 w-64 bg-white border border-[#D6D6CF] shadow-xl rounded-xl p-4 z-50 flex flex-col gap-3">
                  <div className="flex items-center justify-between pb-2 border-b border-[#D6D6CF]">
                    <span className="text-[10px] font-black text-[#2C2C24] uppercase tracking-widest">Canvas Colors</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] font-bold text-[#2C2C24] uppercase tracking-widest">Lines</span>
                      <div className="relative h-8 rounded-lg overflow-hidden border border-[#D6D6CF]">
                        <input 
                          type="color" 
                          value={lineColor} 
                          onChange={e => setLineColor(e.target.value)} 
                          className="absolute -inset-2 w-[150%] h-[150%] cursor-pointer"
                        />
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] font-bold text-[#2C2C24] uppercase tracking-widest">Text</span>
                      <div className="relative h-8 rounded-lg overflow-hidden border border-[#D6D6CF]">
                        <input 
                          type="color" 
                          value={textColor} 
                          onChange={e => setTextColor(e.target.value)} 
                          className="absolute -inset-2 w-[150%] h-[150%] cursor-pointer"
                        />
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] font-bold text-[#2C2C24] uppercase tracking-widest">Points</span>
                      <div className="relative h-8 rounded-lg overflow-hidden border border-[#D6D6CF]">
                        <input 
                          type="color" 
                          value={pointColor} 
                          onChange={e => setPointColor(e.target.value)} 
                          className="absolute -inset-2 w-[150%] h-[150%] cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="relative flex">
              <button 
                onClick={() => { setShowNotesPanel(!showNotesPanel); setShowColorsPanel(false); }}`;

code = code.replace(notesBtnRegex, newBtns);

// Remove color inputs from export modal
const colorInputsRegex = /<div>\s*<label className="text-\[10px\] font-bold text-\[#7A7A6F\] uppercase tracking-wide block mb-2">Export Colors<\/label>[\s\S]*?<\/div>\s*<\/div>\s*<\/div>\s*<\/div>\s*<div className="p-4 md:p-5 flex flex-col bg-\[#EBEBE3\]/;

code = code.replace(colorInputsRegex, '</div>\n              </div>\n              <div className="p-4 md:p-5 flex flex-col bg-[#EBEBE3]');

fs.writeFileSync('src/App.tsx', code);
