const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// 1. Add color states
code = code.replace(
  'const [exportFileName, setExportFileName] = useState("");',
  `const [exportFileName, setExportFileName] = useState("");
  const [exportLineColor, setExportLineColor] = useState("#000000");
  const [exportTextColor, setExportTextColor] = useState("#000000");
  const [exportBgColor, setExportBgColor] = useState("#ffffff");
  const [exportPreviewUrl, setExportPreviewUrl] = useState<string | null>(null);`
);

// 2. Refactor handleDownloadPNG to generateExportDataURL
const startRefactor = `  const handleDownloadPNG = () => {
    const svg = document.getElementById('canvas-stage') as unknown as SVGSVGElement | null;`;
const newFunction = `  const generateExportDataURL = (): Promise<string> => {
    return new Promise((resolve, reject) => {
      const svg = document.getElementById('canvas-stage') as unknown as SVGSVGElement | null;`;

code = code.replace(startRefactor, newFunction);

// Fix return; to reject
code = code.replace(
  /if \(!svg \|\| !transformGroup\) return;/g,
  'if (!svg || !transformGroup) return reject(new Error("No SVG found"));'
);

code = code.replace(
  /if \(!ctx\) return;/g,
  'if (!ctx) return reject(new Error("No canvas ctx"));'
);

// Inject color variables in the generation
// Replace ctx.fillStyle = "white" with exportBgColor
code = code.replace(
  /ctx\.fillStyle = "white";/,
  'ctx.fillStyle = exportBgColor;'
);

// Replace el.setAttribute('stroke', '#000'); with exportLineColor
code = code.replace(
  /el\.setAttribute\('stroke', '#000'\);/g,
  'el.setAttribute(\'stroke\', exportLineColor);'
);

// Replace startObj.setAttribute('stroke', '#000');
code = code.replace(
  /startObj\.setAttribute\('stroke', '#000'\);/g,
  'startObj.setAttribute(\'stroke\', exportLineColor);'
);

// Replace el.setAttribute('fill', '#000'); with exportTextColor for text
code = code.replace(
  /el\.setAttribute\('fill', '#000'\);/g,
  'el.setAttribute(\'fill\', exportTextColor);'
);

// Draw header information: ctx.fillStyle = "black";
code = code.replace(
  /\/\/ 1\. Draw header information\s*ctx\.fillStyle = "black";/,
  '// 1. Draw header information\n      ctx.fillStyle = exportTextColor;'
);

code = code.replace(
  /ctx\.fillStyle = "black";\s*ctx\.beginPath\(\);\s*\/\/ Arrow head for North/,
  'ctx.fillStyle = exportTextColor;\n      ctx.beginPath();\n      // Arrow head for North'
);

code = code.replace(
  /\/\/ Draw compass \(N pointer\)\s*ctx\.lineWidth = 3;\s*ctx\.beginPath\(\);/,
  '// Draw compass (N pointer)\n      ctx.strokeStyle = exportLineColor;\n      ctx.lineWidth = 3;\n      ctx.beginPath();'
);

code = code.replace(
  /\/\/ 3\. Draw Legend at bottom\s*ctx\.font = "36px 'Times New Roman', serif"; \/\/ Larger text for boundaries\s*ctx\.fillStyle = "#000";/,
  '// 3. Draw Legend at bottom\n      ctx.font = "36px \'Times New Roman\', serif"; // Larger text for boundaries\n      ctx.fillStyle = exportTextColor;'
);

// Resolve promise instead of direct download
const oldEnd = `      const a = document.createElement("a");
      a.download = exportFileName ? \`\${exportFileName.endsWith('.png') ? exportFileName : exportFileName + '.png'}\` : (exportLotNo ? \`Lot_\${exportLotNo}.png\` : "lot-plot-A4.png");
      a.href = canvas.toDataURL("image/png");
      a.click();
      setShowExportModal(false);
    };
  };`;

const newEnd = `      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => reject(new Error("Failed to load SVG"));
  });
};

  const handleDownloadPNG = async () => {
    try {
      const dataUrl = await generateExportDataURL();
      const a = document.createElement("a");
      a.download = exportFileName ? \`\${exportFileName.endsWith('.png') ? exportFileName : exportFileName + '.png'}\` : (exportLotNo ? \`Lot_\${exportLotNo}.png\` : "lot-plot-A4.png");
      a.href = dataUrl;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setShowExportModal(false);
    } catch (err) {
      console.error(err);
    }
  };
  
  // UseEffect for preview
  useEffect(() => {
    if (showExportModal) {
      // Small delay to allow react to render, then generate preview
      const timer = setTimeout(() => {
        generateExportDataURL().then(setExportPreviewUrl).catch(console.error);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [showExportModal, exportTitle, exportLotNo, exportOwner, exportArea, exportLineColor, exportTextColor, exportBgColor]);`;

code = code.replace(oldEnd, newEnd);

fs.writeFileSync('src/App.tsx', code);
