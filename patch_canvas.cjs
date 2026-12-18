const fs = require('fs');
let code = fs.readFileSync('src/components/PlotCanvas.tsx', 'utf8');

const tieLineCode = `          {/* Render Tie Line if present (Point 0 -> Point 1) */}
          {(() => {
            const hasTieLine = activeLot.segments.length > 0 && Boolean(activeLot.segments[0].isHidden);
            if (!hasTieLine || vertices.length < 2) return null;
            const v0 = vertices[0]; // Point 0 (Tie Point)
            const v1 = vertices[1]; // Point 1 (P.O.B.)
            const startScr = toScreen(v0.x, v0.y);
            const endScr = toScreen(v1.x, v1.y);
            const tieSeg = activeLot.segments[0];
            const isSelected = selectedSegmentId === tieSeg.id;
            const isHovered = hoveredSegmentIndex === 0;

            const midX = (startScr.x + endScr.x) / 2;
            const midY = (startScr.y + endScr.y) / 2;

            const angleRad = Math.atan2(endScr.y - startScr.y, endScr.x - startScr.x);
            let angleDeg = angleRad * (180 / Math.PI);
            if (angleDeg > 90 || angleDeg < -90) angleDeg += 180;

            return (
              <g key={tieSeg.id} className="pointer-events-auto cursor-pointer">
                <line
                  x1={startScr.x}
                  y1={startScr.y}
                  x2={endScr.x}
                  y2={endScr.y}
                  stroke="transparent"
                  strokeWidth="12"
                  onClick={(e) => handleSegmentClick(0, e)}
                  onMouseEnter={() => setHoveredSegmentIndex(0)}
                  onMouseLeave={() => setHoveredSegmentIndex(null)}
                />
                <line
                  className="boundary-segment-line tie-line-segment"
                  data-real-distance={tieSeg.distance}
                  data-unit={tieSeg.unit}
                  x1={startScr.x}
                  y1={startScr.y}
                  x2={endScr.x}
                  y2={endScr.y}
                  stroke={isSelected ? '#D97706' : isHovered ? '#2C2C24' : '#71716A'}
                  strokeWidth={isSelected ? '2.5' : isHovered ? '2.0' : '1.5'}
                  strokeDasharray="5 4"
                  onClick={(e) => handleSegmentClick(0, e)}
                />
                <g
                  className="segment-text-group"
                  style={{ opacity: showBearings ? 1 : 0 }}
                  transform={\`translate(\${midX}, \${midY}) rotate(\${angleDeg})\`}
                >
                  <rect
                    className="segment-text-bg"
                    x="-65"
                    y="-7"
                    width="130"
                    height="14"
                    fill="#FAF9F5"
                    stroke="#B0B0A8"
                    strokeWidth="0.5"
                    rx="3"
                  />
                  <text
                    x="0"
                    y="3"
                    className="segment-text font-mono fill-[#5A5A40] font-bold pointer-events-none select-none text-[9.5px]"
                    textAnchor="middle"
                  >
                    Tie Line • {tieSeg.bearing} • {tieSeg.distance}{tieSeg.unit}
                  </text>
                </g>
              </g>
            );
          })()}`;

code = code.replace(
  '{/* Render Tie Line if present (Point 0 -> Point 1) - Currently Hidden per user request */}',
  tieLineCode
);

code = code.replace(
  '            if (isTiePoint) return null; // Do not render the tie point\n\n            const scr = toScreen(v.x, v.y);',
  '            const scr = toScreen(v.x, v.y);'
);

fs.writeFileSync('src/components/PlotCanvas.tsx', code);
