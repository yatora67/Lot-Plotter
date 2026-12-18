const fs = require('fs');
let code = fs.readFileSync('src/components/PlotCanvas.tsx', 'utf8');

code = code.replace(
  /onRemoveBoundary\s*\}\) => \{/,
  'onRemoveBoundary,\n  lineColor = "#5A5A40",\n  textColor = "#2C2C24",\n  pointColor = "#EBEBE3"\n}) => {'
);

fs.writeFileSync('src/components/PlotCanvas.tsx', code);
