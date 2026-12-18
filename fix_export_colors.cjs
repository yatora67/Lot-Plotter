const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// Inside generateExportDataURL only
code = code.replace(
  /el\.setAttribute\('stroke', lineColor\);/g,
  "el.setAttribute('stroke', '#000');"
);
code = code.replace(
  /startObj\.setAttribute\('stroke', lineColor\);/g,
  "startObj.setAttribute('stroke', '#000');"
);
code = code.replace(
  /el\.setAttribute\('fill', textColor\);/g,
  "el.setAttribute('fill', '#000');"
);
code = code.replace(
  /ctx\.fillStyle = textColor;/g,
  'ctx.fillStyle = "#000";'
);
code = code.replace(
  /ctx\.strokeStyle = lineColor;/g,
  'ctx.strokeStyle = "#000";'
);

fs.writeFileSync('src/App.tsx', code);
