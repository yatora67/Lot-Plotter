const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const exportTieLine = `      // Render Tie Line if present (Point 0 -> Point 1)
      if (hasTieLine && verts.length >= 2) {
        const v0 = verts[0];
        const v1 = verts[1];
        const x1 = v0.x;
        const y1 = -v0.y;
        const x2 = v1.x;
        const y2 = -v1.y;
        const dash = (8 / scale).toFixed(3);
        svgContent += \`<line x1="\${x1}" y1="\${y1}" x2="\${x2}" y2="\${y2}" stroke="#000000" stroke-width="\${strokeW}" stroke-dasharray="\${dash},\${dash}" />\`;
      }`;

code = code.replace(
  '      // Render visible boundary segments (filtering out hidden tie line)',
  exportTieLine + '\n\n      // Render visible boundary segments (filtering out hidden tie line)'
);

fs.writeFileSync('src/App.tsx', code);
