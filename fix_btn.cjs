const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const errorRegex = /<button \s*onClick=\{\(\) => \{ setShowNotesPanel\(!showNotesPanel\); setShowColorsPanel\(false\); \}\}\s*\{showNotesPanel && \(/;

const fixed = `<button 
                onClick={() => { setShowNotesPanel(!showNotesPanel); setShowColorsPanel(false); }}
                className={\`px-2 py-0.5 text-[9px] font-bold rounded \${showNotesPanel ? 'bg-[#5A5A40] text-white' : 'text-[#7A7A6F] hover:bg-slate-100'}\`}
              >
                Notes ({exportBoundaries.length})
              </button>
              {showNotesPanel && (`;

code = code.replace(errorRegex, fixed);

fs.writeFileSync('src/App.tsx', code);
