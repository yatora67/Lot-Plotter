const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const regex = /<\/textarea>\s*<\/div>\s*<\/div>\s*<\/div>\s*<div className="p-4 md:p-5 flex flex-col bg-\[#EBEBE3\]/;

const replacement = `</textarea>
                </div>
              </div>
              <div className="p-4 md:p-5 flex flex-col bg-[#EBEBE3]`;

code = code.replace(regex, replacement);

fs.writeFileSync('src/App.tsx', code);
