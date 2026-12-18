const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');
code = code.replace(/      const firstLine = clone\.querySelector\('\.boundary-segment-line'\);\n      if \(firstLine\) \{ \n         const x1 = parseFloat\(firstLine\.getAttribute\('x1'\) \|\| "0"\);\n         const y1 = parseFloat\(firstLine\.getAttribute\('y1'\) \|\| "0"\);\n         const x2 = parseFloat\(firstLine\.getAttribute\('x2'\) \|\| "0"\);\n         const y2 = parseFloat\(firstLine\.getAttribute\('y2'\) \|\| "0"\);\n         const pxDist = Math\.sqrt\(Math\.pow\(x2 - x1, 2\) \+ Math\.pow\(y2 - y1, 2\)\);\n         const realDist = parseFloat\(firstLine\.getAttribute\('data-real-distance'\) \|\| "0"\);\n         if \(pxDist > 0 && realDist > 0\) \{\n            zoomScale = pxDist \/ realDist;\n         \}\n      \}/, 
`      const boundaryLines = clone.querySelectorAll('.boundary-segment-line');
      for (let i = 0; i < boundaryLines.length; i++) {
         const line = boundaryLines[i];
         const x1 = parseFloat(line.getAttribute('x1') || "0");
         const y1 = parseFloat(line.getAttribute('y1') || "0");
         const x2 = parseFloat(line.getAttribute('x2') || "0");
         const y2 = parseFloat(line.getAttribute('y2') || "0");
         const pxDist = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
         const realDist = parseFloat(line.getAttribute('data-real-distance') || "0");
         if (pxDist > 0 && realDist > 0) {
            zoomScale = pxDist / realDist;
            break;
         }
      }`);
fs.writeFileSync('src/App.tsx', code);
