const fs = require('fs');
let code = fs.readFileSync('src/components/PlotCanvas.tsx', 'utf8');

// 1. Add props
code = code.replace(
  'onRemoveBoundary?: (id: string) => void;\n}',
  'onRemoveBoundary?: (id: string) => void;\n  lineColor?: string;\n  textColor?: string;\n  pointColor?: string;\n}'
);

code = code.replace(
  'onRemoveBoundary\n}: PlotCanvasProps) => {',
  'onRemoveBoundary,\n  lineColor = "#5A5A40",\n  textColor = "#2C2C24",\n  pointColor = "#EBEBE3"\n}: PlotCanvasProps) => {'
);

// 2. Replace static colors with the variables.

// Lines: stroke={isSelected ? '#D97706' : isHovered ? '#2C2C24' : '#5A5A40'}
code = code.replace(
  /stroke=\{isSelected \? '#D97706' : isHovered \? '#2C2C24' : '#5A5A40'\}/g,
  "stroke={isSelected ? '#D97706' : isHovered ? '#2C2C24' : lineColor}"
);

// Forward arrows: fill={isSelected ? '#D97706' : isHovered ? '#2C2C24' : '#5A5A40'}
code = code.replace(
  /fill=\{isSelected \? '#D97706' : isHovered \? '#2C2C24' : '#5A5A40'\}/g,
  "fill={isSelected ? '#D97706' : isHovered ? '#2C2C24' : lineColor}"
);

// Points: fill={isStart ? '#D32F2F' : '#EBEBE3'}
code = code.replace(
  /fill=\{isStart \? '#D32F2F' : '#EBEBE3'\}/g,
  "fill={isStart ? '#D32F2F' : pointColor}"
);

// Points: stroke={isStart ? '#FFFFFF' : isHovered ? '#2C2C24' : '#5A5A40'}
code = code.replace(
  /stroke=\{isStart \? '#FFFFFF' : isHovered \? '#2C2C24' : '#5A5A40'\}/g,
  "stroke={isStart ? '#FFFFFF' : isHovered ? '#2C2C24' : lineColor}"
);

// Text: fill="#2C2C24" or "#5A5A40"
code = code.replace(
  /fill="#2C2C24"/g,
  "fill={textColor}"
);
code = code.replace(
  /fill="#5A5A40"/g,
  "fill={textColor}"
);
code = code.replace(
  /fill="\[#5A5A40\]"/g,
  "fill={textColor}"
);
code = code.replace(
  /className="fill-\[#5A5A40\]/g,
  'fill={textColor} className="'
);
code = code.replace(
  /className="fill-\[#2C2C24\]/g,
  'fill={textColor} className="'
);

fs.writeFileSync('src/components/PlotCanvas.tsx', code);
