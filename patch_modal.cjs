const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const regexModal = /\{\/\* Export Modal Overly \*\/\}[\s\S]*?\{showExportModal && \([\s\S]*?className="fixed inset-0 z-50 flex items-center justify-center bg-\[#2C2C24\]\/30 backdrop-blur-sm p-4"[\s\S]*?<div className="bg-\[#FAF9F5\] rounded-3xl w-full max-w-\[400px\] max-h-\[90vh\] flex flex-col shadow-2xl overflow-hidden border border-\[#D6D6CF\]">[\s\S]*?<div className="p-4 md:p-5 border-b border-\[#D6D6CF\] flex justify-between items-center bg-white shrink-0">[\s\S]*?<h2 className="text-sm font-black uppercase tracking-widest text-\[#2C2C24\]">Customize Export Plot<\/h2>[\s\S]*?<button onClick=\{\(\) => setShowExportModal\(false\)\} className="text-\[#7A7A6F\] hover:text-\[#D32F2F\] transition-colors rounded-full bg-\[#EBEBE3\] p-1">[\s\S]*?<X className="w-4 h-4" \/>[\s\S]*?<\/button>[\s\S]*?<\/div>[\s\S]*?<div className="p-4 md:p-5 flex flex-col gap-4 overflow-y-auto">[\s\S]*?<div>[\s\S]*?<label className="text-\[10px\] font-bold text-\[#7A7A6F\] uppercase tracking-wide block mb-1">File Name<\/label>[\s\S]*?<input[\s\S]*?value=\{exportFileName\}[\s\S]*?onChange=\{e => setExportFileName\(e\.target\.value\)\}[\s\S]*?className="w-full bg-white border border-\[#D6D6CF\] rounded-lg px-3 py-2 text-xs text-\[#2C2C24\] font-medium placeholder:text-\[#ADADA6\] focus:outline-none focus:border-\[#5A5A40\]"[\s\S]*?placeholder="e\.g\. Relocation_Survey_Lot_1"[\s\S]*?\/>[\s\S]*?<\/div>[\s\S]*?<div>[\s\S]*?<label className="text-\[10px\] font-bold text-\[#7A7A6F\] uppercase tracking-wide block mb-1">Title<\/label>[\s\S]*?<input[\s\S]*?value=\{exportTitle\}[\s\S]*?onChange=\{e => setExportTitle\(e\.target\.value\)\}[\s\S]*?className="w-full bg-white border border-\[#D6D6CF\] rounded-lg px-3 py-2 text-xs text-\[#2C2C24\] font-medium placeholder:text-\[#ADADA6\] focus:outline-none focus:border-\[#5A5A40\]"[\s\S]*?placeholder="e\.g\. Relocation Survey"[\s\S]*?\/>[\s\S]*?<\/div>[\s\S]*?<div className="flex flex-col md:flex-row gap-4">[\s\S]*?<div className="flex-1">[\s\S]*?<label className="text-\[10px\] font-bold text-\[#7A7A6F\] uppercase tracking-wide block mb-1">Lot No\.<\/label>[\s\S]*?<input[\s\S]*?value=\{exportLotNo\}[\s\S]*?onChange=\{e => setExportLotNo\(e\.target\.value\)\}[\s\S]*?className="w-full bg-white border border-\[#D6D6CF\] rounded-lg px-3 py-2 text-xs text-\[#2C2C24\] font-medium placeholder:text-\[#ADADA6\] focus:outline-none focus:border-\[#5A5A40\]"[\s\S]*?placeholder="e\.g\. 3652-B-1"[\s\S]*?\/>[\s\S]*?<\/div>[\s\S]*?<div className="flex-1">[\s\S]*?<label className="text-\[10px\] font-bold text-\[#7A7A6F\] uppercase tracking-wide block mb-1">Override Area<\/label>[\s\S]*?<input[\s\S]*?value=\{exportArea\}[\s\S]*?onChange=\{e => setExportArea\(e\.target\.value\)\}[\s\S]*?className="w-full bg-white border border-\[#D6D6CF\] rounded-lg px-3 py-2 text-xs text-\[#2C2C24\] font-medium placeholder:text-\[#ADADA6\] focus:outline-none focus:border-\[#5A5A40\]"[\s\S]*?placeholder="e\.g\. 35,850\.00 sqm"[\s\S]*?\/>[\s\S]*?<\/div>[\s\S]*?<\/div>[\s\S]*?<div>[\s\S]*?<label className="text-\[10px\] font-bold text-\[#7A7A6F\] uppercase tracking-wide block mb-1">Owner<\/label>[\s\S]*?<textarea[\s\S]*?value=\{exportOwner\}[\s\S]*?onChange=\{e => setExportOwner\(e\.target\.value\)\}[\s\S]*?className="w-full bg-white border border-\[#D6D6CF\] rounded-lg px-3 py-2 text-xs text-\[#2C2C24\] font-medium placeholder:text-\[#ADADA6\] focus:outline-none focus:border-\[#5A5A40\] min-h-\[60px\]"[\s\S]*?placeholder="e\.g\. John Doe,&#10;married to Jane Doe"[\s\S]*?rows=\{2\}[\s\S]*?\/>[\s\S]*?<\/div>[\s\S]*?<\/div>[\s\S]*?<div className="p-4 bg-\[#EBEBE3\] border-t border-\[#D6D6CF\] flex justify-end gap-2">[\s\S]*?<button[\s\S]*?onClick=\{\(\) => setShowExportModal\(false\)\}[\s\S]*?className="px-4 py-2 border border-\[#D6D6CF\] bg-white hover:bg-\[#FAF9F5\] rounded-xl text-xs font-bold text-\[#5A5A40\] transition-colors mr-auto"[\s\S]*?>[\s\S]*?Cancel[\s\S]*?<\/button>[\s\S]*?<button[\s\S]*?onClick=\{handleDownloadCSV\}[\s\S]*?className="px-4 py-2 border border-\[#D6D6CF\] bg-white hover:bg-\[#FAF9F5\] rounded-xl text-xs font-bold text-\[#5A5A40\] transition-colors flex items-center gap-1\.5 shadow-sm"[\s\S]*?title="Export boundaries as CSV"[\s\S]*?>[\s\S]*?<FileSpreadsheet className="w-4 h-4" \/>[\s\S]*?CSV[\s\S]*?<\/button>[\s\S]*?<button[\s\S]*?onClick=\{handleDownloadMap\}[\s\S]*?className="px-4 py-2 border border-\[#D6D6CF\] bg-white hover:bg-\[#FAF9F5\] rounded-xl text-xs font-bold text-\[#5A5A40\] transition-colors flex items-center gap-1\.5 shadow-sm"[\s\S]*?title="Export raw \.map file"[\s\S]*?>[\s\S]*?<FileJson className="w-4 h-4" \/>[\s\S]*?MAP[\s\S]*?<\/button>[\s\S]*?<button[\s\S]*?onClick=\{handleDownloadPNG\}[\s\S]*?className="px-6 py-2 bg-\[#5A5A40\] hover:bg-\[#4A4A3F\] text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-2 shadow-sm"[\s\S]*?>[\s\S]*?<Download className="w-4 h-4" \/>[\s\S]*?Export PNG[\s\S]*?<\/button>[\s\S]*?<\/div>[\s\S]*?<\/div>[\s\S]*?<\/div>[\s\S]*?\)}/;

const newModal = `{/* Export Modal Overly */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2C24]/30 backdrop-blur-sm p-4 md:p-8">
          <div className="bg-[#FAF9F5] rounded-3xl w-full max-w-[800px] max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-[#D6D6CF]">
            <div className="p-4 md:p-5 border-b border-[#D6D6CF] flex justify-between items-center bg-white shrink-0">
              <h2 className="text-sm font-black uppercase tracking-widest text-[#2C2C24]">Customize Export Plot</h2>
              <button onClick={() => setShowExportModal(false)} className="text-[#7A7A6F] hover:text-[#D32F2F] transition-colors rounded-full bg-[#EBEBE3] p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-col md:flex-row flex-1 overflow-hidden min-h-0">
              <div className="p-4 md:p-5 flex flex-col gap-4 overflow-y-auto md:w-1/2 border-b md:border-b-0 md:border-r border-[#D6D6CF] shrink-0">
                <div>
                  <label className="text-[10px] font-bold text-[#7A7A6F] uppercase tracking-wide block mb-1">File Name</label>
                  <input 
                    value={exportFileName}
                    onChange={e => setExportFileName(e.target.value)}
                    className="w-full bg-white border border-[#D6D6CF] rounded-lg px-3 py-2 text-xs text-[#2C2C24] font-medium placeholder:text-[#ADADA6] focus:outline-none focus:border-[#5A5A40]"
                    placeholder="e.g. Relocation_Survey_Lot_1"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-[#7A7A6F] uppercase tracking-wide block mb-1">Title</label>
                  <input 
                    value={exportTitle}
                    onChange={e => setExportTitle(e.target.value)}
                    className="w-full bg-white border border-[#D6D6CF] rounded-lg px-3 py-2 text-xs text-[#2C2C24] font-medium placeholder:text-[#ADADA6] focus:outline-none focus:border-[#5A5A40]"
                    placeholder="e.g. Relocation Survey"
                  />
                </div>
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="flex-1">
                    <label className="text-[10px] font-bold text-[#7A7A6F] uppercase tracking-wide block mb-1">Lot No.</label>
                    <input 
                      value={exportLotNo}
                      onChange={e => setExportLotNo(e.target.value)}
                      className="w-full bg-white border border-[#D6D6CF] rounded-lg px-3 py-2 text-xs text-[#2C2C24] font-medium placeholder:text-[#ADADA6] focus:outline-none focus:border-[#5A5A40]"
                      placeholder="e.g. 3652-B-1"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="text-[10px] font-bold text-[#7A7A6F] uppercase tracking-wide block mb-1">Override Area</label>
                    <input 
                      value={exportArea}
                      onChange={e => setExportArea(e.target.value)}
                      className="w-full bg-white border border-[#D6D6CF] rounded-lg px-3 py-2 text-xs text-[#2C2C24] font-medium placeholder:text-[#ADADA6] focus:outline-none focus:border-[#5A5A40]"
                      placeholder="e.g. 35,850.00 sqm"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-[#7A7A6F] uppercase tracking-wide block mb-1">Owner</label>
                  <textarea 
                    value={exportOwner}
                    onChange={e => setExportOwner(e.target.value)}
                    className="w-full bg-white border border-[#D6D6CF] rounded-lg px-3 py-2 text-xs text-[#2C2C24] font-medium placeholder:text-[#ADADA6] focus:outline-none focus:border-[#5A5A40] min-h-[60px]"
                    placeholder="e.g. John Doe,&#10;married to Jane Doe"
                    rows={2}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-[#7A7A6F] uppercase tracking-wide block mb-2">Export Colors</label>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] font-bold text-[#2C2C24] uppercase tracking-widest">Lines</span>
                      <div className="relative h-8 rounded-lg overflow-hidden border border-[#D6D6CF]">
                        <input 
                          type="color" 
                          value={exportLineColor} 
                          onChange={e => setExportLineColor(e.target.value)} 
                          className="absolute -inset-2 w-[150%] h-[150%] cursor-pointer"
                        />
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] font-bold text-[#2C2C24] uppercase tracking-widest">Text</span>
                      <div className="relative h-8 rounded-lg overflow-hidden border border-[#D6D6CF]">
                        <input 
                          type="color" 
                          value={exportTextColor} 
                          onChange={e => setExportTextColor(e.target.value)} 
                          className="absolute -inset-2 w-[150%] h-[150%] cursor-pointer"
                        />
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] font-bold text-[#2C2C24] uppercase tracking-widest">Background</span>
                      <div className="relative h-8 rounded-lg overflow-hidden border border-[#D6D6CF]">
                        <input 
                          type="color" 
                          value={exportBgColor} 
                          onChange={e => setExportBgColor(e.target.value)} 
                          className="absolute -inset-2 w-[150%] h-[150%] cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="p-4 md:p-5 flex flex-col bg-[#EBEBE3] items-center justify-center overflow-y-auto md:w-1/2 relative min-h-[200px]">
                <label className="text-[10px] font-bold text-[#7A7A6F] uppercase tracking-wide absolute top-4 left-4 z-10">Preview</label>
                {exportPreviewUrl ? (
                  <img src={exportPreviewUrl} alt="Preview" className="max-w-full h-auto max-h-full object-contain border border-[#D6D6CF] shadow-md bg-white mt-6" />
                ) : (
                  <div className="flex flex-col items-center justify-center text-[#ADADA6]">
                    <div className="w-8 h-8 border-2 border-t-transparent border-[#ADADA6] rounded-full animate-spin mb-2"></div>
                    <span className="text-[9px] font-bold uppercase tracking-widest">Generating</span>
                  </div>
                )}
              </div>
            </div>
            <div className="p-4 bg-white border-t border-[#D6D6CF] flex justify-end gap-2 shrink-0">
              <button 
                onClick={() => setShowExportModal(false)}
                className="px-4 py-2 border border-[#D6D6CF] bg-[#FAF9F5] hover:bg-[#EBEBE3] rounded-xl text-xs font-bold text-[#5A5A40] transition-colors mr-auto"
              >
                Cancel
              </button>
              <button 
                onClick={handleDownloadCSV}
                className="px-4 py-2 border border-[#D6D6CF] bg-[#FAF9F5] hover:bg-[#EBEBE3] rounded-xl text-xs font-bold text-[#5A5A40] transition-colors flex items-center gap-1.5 shadow-sm hidden md:flex"
                title="Export boundaries as CSV"
              >
                <FileSpreadsheet className="w-4 h-4" />
                CSV
              </button>
              <button 
                onClick={handleDownloadMap}
                className="px-4 py-2 border border-[#D6D6CF] bg-[#FAF9F5] hover:bg-[#EBEBE3] rounded-xl text-xs font-bold text-[#5A5A40] transition-colors flex items-center gap-1.5 shadow-sm hidden md:flex"
                title="Export raw .map file"
              >
                <FileJson className="w-4 h-4" />
                MAP
              </button>
              <button 
                onClick={handleDownloadPNG}
                className="px-6 py-2 bg-[#5A5A40] hover:bg-[#4A4A3F] text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 shadow-sm w-full md:w-auto"
              >
                <Download className="w-4 h-4" />
                Download PNG
              </button>
            </div>
          </div>
        </div>
      )}`;

if (!regexModal.test(code)) {
  console.log("Could not find modal section");
} else {
  code = code.replace(regexModal, newModal);
  fs.writeFileSync('src/App.tsx', code);
  console.log("Modal patched successfully");
}
