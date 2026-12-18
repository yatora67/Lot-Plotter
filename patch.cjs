const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');
code = code.replace(/let zoomScale = 10;[\s\S]*?zoomScale = pxDist \/ realDist;\n         }\n      }/, 
`let zoomScale = 10;
      const firstLine = clone.querySelector('.boundary-segment-line');
      if (firstLine) { 
         const x1 = parseFloat(firstLine.getAttribute('x1') || "0");
         const y1 = parseFloat(firstLine.getAttribute('y1') || "0");
         const x2 = parseFloat(firstLine.getAttribute('x2') || "0");
         const y2 = parseFloat(firstLine.getAttribute('y2') || "0");
         const pxDist = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
         const realDist = parseFloat(firstLine.getAttribute('data-real-distance') || "0");
         if (pxDist > 0 && realDist > 0) {
            zoomScale = pxDist / realDist;
         }
      }`);
fs.writeFileSync('src/App.tsx', code);
