import React, { useRef, useState, useEffect, useMemo } from 'react';
import { Lot, CalculatedVertex, SurveySegment, WorkspaceState } from '../types';
import { calculateVertices, computeLotStatistics, formatAzimuthToQuadrant } from '../utils/surveyMath';
import { 
  Compass, 
  ZoomIn, 
  ZoomOut, 
  Maximize, 
  Navigation,
  AlertCircle,
  GripHorizontal
} from 'lucide-react';

interface PlotCanvasProps {
  lots: Lot[];
  activeLotId: string;
  selectedSegmentId: string | null;
  selectedSegmentIds?: string[];
  selectedBoundaryId?: string | null;
  multiSelectEnabled?: boolean;
  editorMode: 'select' | 'draw' | 'measure';
  labelMode: 'none' | 'numbers' | 'full';
  showBearings: boolean;
  gridSnapEnabled: boolean;
  plotBoundaries?: { id: string, text: string, color?: string, rotation?: number, x?: number, y?: number }[];
  onSelectSegment: (id: string | null) => void;
  onToggleSegment?: (id: string, additive: boolean) => void;
  onSelectBoundary?: (id: string | null) => void;
  onAddSegmentFromPoints: (dx: number, dy: number) => void;
  onUpdateStartPoint: (x: number, y: number) => void;
  onUpdateBoundary?: (id: string, text: string, updates?: { color?: string; rotation?: number }) => void;
  onUpdateBoundaryPosition?: (id: string, x: number, y: number) => void;
  onRemoveBoundary?: (id: string) => void;
  onZoomChange?: (zoom: number) => void;
  lineColor?: string;
  textColor?: string;
  pointColor?: string;
  elderMode?: boolean;
}

export const PlotCanvas: React.FC<PlotCanvasProps> = ({
  lots,
  activeLotId,
  selectedSegmentId,
  selectedSegmentIds = [],
  selectedBoundaryId = null,
  multiSelectEnabled = false,
  editorMode,
  labelMode,
  showBearings,
  gridSnapEnabled,
  plotBoundaries,
  onSelectSegment,
  onToggleSegment,
  onSelectBoundary,
  onAddSegmentFromPoints,
  onUpdateStartPoint,
  onUpdateBoundary,
  onUpdateBoundaryPosition,
  onRemoveBoundary,
  onZoomChange,
  lineColor = "#5A5A40",
  textColor = "#2C2C24",
  pointColor = "#EBEBE3",
  elderMode = false
}) => {
  const activeLot = useMemo(() => lots.find(l => l.id === activeLotId) || lots[0], [lots, activeLotId]);
  const vertices = useMemo(() => calculateVertices(activeLot), [activeLot]);
  const stats = useMemo(() => computeLotStatistics(activeLot), [activeLot]);

  const containerRef = useRef<HTMLDivElement>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [isDraggingCanvas, setIsDraggingCanvas] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  
  // Hover and interaction states
  const [hoveredPoint, setHoveredPoint] = useState<CalculatedVertex | null>(null);
  const [hoveredSegmentIndex, setHoveredSegmentIndex] = useState<number | null>(null);
  const [mouseGridCoords, setMouseGridCoords] = useState({ x: 0, y: 0 });
  const [isDraggingStartPoint, setIsDraggingStartPoint] = useState(false);

  const [boundPositionsWorld, setBoundPositionsWorld] = useState<Record<string, {x: number, y: number}>>({});
  const [draggingText, setDraggingText] = useState<string | null>(null);
  const [dragStartText, setDragStartText] = useState({ x: 0, y: 0 });
  const [startObjPos, setStartObjPos] = useState({ x: 0, y: 0 });
  const hasDraggedTextRef = useRef(false);
  const hasDraggedCanvasRef = useRef(false);
  const [editingTextNode, setEditingTextNode] = useState<{
    id: string;
    type: 'desc' | 'bound';
    text: string;
    color?: string;
    rotation: number;
    originalText: string;
    originalColor?: string;
    originalRotation: number;
  } | null>(null);
  const [editorPanelPos, setEditorPanelPos] = useState({ x: 16, y: 16 });
  const [isDraggingEditorPanel, setIsDraggingEditorPanel] = useState(false);
  const editorPanelRef = useRef<HTMLDivElement>(null);
  const editorDragOffsetRef = useRef({ offsetX: 0, offsetY: 0 });

  useEffect(() => {
    if (!isDraggingEditorPanel) return;

    const handleWindowMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return;
      const containerRect = containerRef.current.getBoundingClientRect();
      const panelWidth = editorPanelRef.current?.offsetWidth || 320;
      const panelHeight = editorPanelRef.current?.offsetHeight || 280;
      const maxX = Math.max(8, containerRect.width - panelWidth - 8);
      const maxY = Math.max(8, containerRect.height - panelHeight - 8);
      const nextX = Math.min(maxX, Math.max(8, e.clientX - containerRect.left - editorDragOffsetRef.current.offsetX));
      const nextY = Math.min(maxY, Math.max(8, e.clientY - containerRect.top - editorDragOffsetRef.current.offsetY));
      setEditorPanelPos({ x: nextX, y: nextY });
    };

    const handleWindowMouseUp = () => {
      setIsDraggingEditorPanel(false);
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [isDraggingEditorPanel]);

  useEffect(() => {
    if (!editingTextNode || editingTextNode.type !== 'bound' || !plotBoundaries) return;
    const match = plotBoundaries.find(b => b.id === editingTextNode.id);
    if (!match) {
      setEditingTextNode(null);
      return;
    }
    const nextRot = match.rotation || 0;
    if (
      match.text !== editingTextNode.text ||
      match.color !== editingTextNode.color ||
      nextRot !== editingTextNode.rotation
    ) {
      setEditingTextNode(prev =>
        prev && prev.id === match.id
          ? { ...prev, text: match.text, color: match.color, rotation: nextRot }
          : prev
      );
    }
  }, [plotBoundaries, editingTextNode]);

  const applyLiveNoteUpdate = (updates: {
    text?: string;
    color?: string;
    rotation?: number;
    resetColor?: boolean;
  }) => {
    if (!editingTextNode) return;
    const nextText = updates.text !== undefined ? updates.text : editingTextNode.text;
    const nextColor = updates.resetColor
      ? undefined
      : updates.color !== undefined
        ? updates.color
        : editingTextNode.color;
    const nextRotation = updates.rotation !== undefined ? updates.rotation : editingTextNode.rotation;

    setEditingTextNode(prev =>
      prev
        ? {
            ...prev,
            text: nextText,
            color: nextColor,
            rotation: nextRotation
          }
        : null
    );

    if (editingTextNode.type === 'bound' && onUpdateBoundary) {
      onUpdateBoundary(editingTextNode.id, nextText, {
        color: nextColor,
        rotation: nextRotation
      });
    }
  };

  const handleCancelNoteEdit = () => {
    if (editingTextNode && editingTextNode.type === 'bound' && onUpdateBoundary) {
      onUpdateBoundary(editingTextNode.id, editingTextNode.originalText, {
        color: editingTextNode.originalColor,
        rotation: editingTextNode.originalRotation
      });
    }
    setEditingTextNode(null);
  };

  useEffect(() => {
    if (onZoomChange) {
      onZoomChange(zoom);
    }
  }, [zoom, onZoomChange]);

  // Auto-center lot on load or when vertices change
  useEffect(() => {
    centerLot();
  }, [activeLotId, lots.length, vertices]);

  const centerLot = () => {
    if (!containerRef.current) return;
    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    if (vertices.length === 0) return;
    const xs = vertices.map(v => v.x);
    const ys = vertices.map(v => v.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const lotWidth = maxX - minX || 20;
    const lotHeight = maxY - minY || 20;
    const centerX = minX + lotWidth / 2;
    const centerY = minY + lotHeight / 2;

    const padding = 0.65;
    const zoomX = (width * padding) / lotWidth;
    const zoomY = (height * padding) / lotHeight;
    const newZoom = Math.max(0.05, Math.min(20, Math.min(zoomX, zoomY)));

    setZoom(newZoom);
    setPan({
      x: width / 2 - centerX * newZoom,
      y: height / 2 + centerY * newZoom
    });
  };

  const getGridFromClient = (clientX: number, clientY: number): { x: number; y: number } => {
    if (!containerRef.current) return { x: 0, y: 0 };
    const rect = containerRef.current.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;

    const xMath = (localX - pan.x) / zoom;
    const yMath = (pan.y - localY) / zoom;

    if (gridSnapEnabled) {
      return {
        x: Math.round(xMath), // Snap to whole units
        y: Math.round(yMath)
      };
    }
    return { x: xMath, y: yMath };
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (!containerRef.current) return;
    const zoomFactor = 1.15;
    const rect = containerRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const currentX = (mouseX - pan.x) / zoom;
    const currentY = (pan.y - mouseY) / zoom;

    const nextZoom = e.deltaY < 0 ? zoom * zoomFactor : zoom / zoomFactor;
    const clampedZoom = Math.max(0.02, Math.min(100, nextZoom));

    setZoom(clampedZoom);
    setPan({
      x: mouseX - currentX * clampedZoom,
      y: mouseY + currentY * clampedZoom
    });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (editorMode === 'draw') {
      const coords = getGridFromClient(e.clientX, e.clientY);
      const lastVertex = vertices[vertices.length - 1];
      const dx = coords.x - lastVertex.x;
      const dy = coords.y - lastVertex.y;
      
      const length = Math.sqrt(dx * dx + dy * dy);
      if (length > 0.1) {
        onAddSegmentFromPoints(dx, dy);
      }
      return;
    }

    hasDraggedCanvasRef.current = false;
    setIsDraggingCanvas(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!containerRef.current) return;

    if (draggingText) {
      const dxScreen = e.clientX - dragStartText.x;
      const dyScreen = e.clientY - dragStartText.y;
      
      if (Math.abs(dxScreen) > 3 || Math.abs(dyScreen) > 3) {
        hasDraggedTextRef.current = true;
      }
      
      const dxWorld = dxScreen / zoom;
      const dyWorld = -dyScreen / zoom;

      setBoundPositionsWorld(prev => ({
        ...prev,
        [draggingText]: { x: startObjPos.x + dxWorld, y: startObjPos.y + dyWorld }
      }));
      return;
    }

    const gridCoords = getGridFromClient(e.clientX, e.clientY);
    setMouseGridCoords(gridCoords);

    if (isDraggingCanvas) {
      const nextX = e.clientX - dragStart.x;
      const nextY = e.clientY - dragStart.y;
      if (Math.abs(nextX - pan.x) > 3 || Math.abs(nextY - pan.y) > 3) {
        hasDraggedCanvasRef.current = true;
      }
      setPan({
        x: nextX,
        y: nextY
      });
      return;
    }

    // Identify closest vertex hover
    const rect = containerRef.current.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    let foundPoint: CalculatedVertex | null = null;
    const hoverCircleRadius = 12; // px
    const isClosingVertexDuplicate =
      vertices.length > 2 &&
      Math.hypot(
        vertices[vertices.length - 1].x - vertices[0].x,
        vertices[vertices.length - 1].y - vertices[0].y
      ) <= 0.5;
    for (let i = 0; i < vertices.length; i++) {
      // Exclude only a closing duplicate vertex that overlaps Point 1
      if (isClosingVertexDuplicate && i === vertices.length - 1) {
        continue;
      }
      const v = vertices[i];
      const scrX = pan.x + v.x * zoom;
      const scrY = pan.y - v.y * zoom;
      const dist = Math.sqrt((localX - scrX) ** 2 + (localY - scrY) ** 2);
      if (dist < hoverCircleRadius) {
        foundPoint = v;
        break;
      }
    }
    setHoveredPoint(foundPoint);

    // Closest line segment hover
    if (!foundPoint) {
      let foundSegIndex: number | null = null;
      const threshold = 10;
      for (let i = 0; i < vertices.length - 1; i++) {
        const v1 = vertices[i];
        const v2 = vertices[i + 1];
        
        const sx1 = pan.x + v1.x * zoom;
        const sy1 = pan.y - v1.y * zoom;
        const sx2 = pan.x + v2.x * zoom;
        const sy2 = pan.y - v2.y * zoom;

        const A = localX - sx1;
        const B = localY - sy1;
        const C = sx2 - sx1;
        const D = sy2 - sy1;

        const dot = A * C + B * D;
        const lenSq = C * C + D * D;
        let param = -1;
        if (lenSq !== 0) param = dot / lenSq;

        let xx, yy;
        if (param < 0) {
          xx = sx1;
          yy = sy1;
        } else if (param > 1) {
          xx = sx2;
          yy = sy2;
        } else {
          xx = sx1 + param * C;
          yy = sy1 + param * D;
        }

        const dist = Math.sqrt((localX - xx) ** 2 + (localY - yy) ** 2);
        if (dist < threshold) {
          foundSegIndex = i;
          break;
        }
      }
      setHoveredSegmentIndex(foundSegIndex);
    } else {
      setHoveredSegmentIndex(null);
    }
  };

  const handleMouseUp = (e?: React.MouseEvent, isMouseLeave: boolean = false) => {
    if (draggingText && hasDraggedTextRef.current && onUpdateBoundaryPosition) {
      const pos = boundPositionsWorld[draggingText];
      if (pos) {
        onUpdateBoundaryPosition(draggingText, pos.x, pos.y);
      }
    } else if (!isMouseLeave && isDraggingCanvas && !hasDraggedCanvasRef.current && !draggingText && !isDraggingStartPoint) {
      const targetEl = e?.target as Element | null;
      const clickedSegment = Boolean(targetEl?.closest?.('[data-canvas-segment]'));
      const clickedNote = Boolean(targetEl?.closest?.('[data-canvas-note]'));
      if (!clickedNote) {
        onSelectBoundary?.(null);
      }
      if (!clickedSegment && !clickedNote) {
        onSelectSegment(null);
      }
    }
    setIsDraggingCanvas(false);
    setIsDraggingStartPoint(false);
    setDraggingText(null);
  };

  const handleSegmentClick = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const clickedSeg = activeLot.segments[index];
    if (!clickedSeg) return;
    const isAdditive = Boolean(multiSelectEnabled || e.shiftKey || e.ctrlKey || e.metaKey);
    if (onToggleSegment) {
      onToggleSegment(clickedSeg.id, isAdditive);
    } else {
      onSelectSegment(clickedSeg.id);
    }
  };

  const toScreen = (x: number, y: number) => {
    return {
      x: pan.x + x * zoom,
      y: pan.y - y * zoom
    };
  };

  const lengthUnit = activeLot.segments.find(s => !s.isHidden)?.unit || activeLot.segments[0]?.unit || 'ft';
  const baseScale = lengthUnit === 'm' ? 10 : 30; // 10m or 30ft

  const xs = vertices.map(v => v.x);
  const ys = vertices.map(v => v.y);
  const minXWorld = vertices.length ? Math.min(...xs) : 0;
  const maxYWorld = vertices.length ? Math.max(...ys) : 0;

  // --- Label Outer Placement Logic ---
  let signedArea = 0;
  for (let i = 0; i < vertices.length - 1; i++) {
    const v1 = toScreen(vertices[i].x, vertices[i].y);
    const v2 = toScreen(vertices[i+1].x, vertices[i+1].y);
    signedArea += (v1.x * v2.y - v2.x * v1.y);
  }
  const isCW = signedArea > 0;

  const getLabelOffset = (i: number) => {
    if (vertices.length < 3) return { dx: 11, dy: -11, anchor: "start" };

    let prevIndex = i - 1;
    let nextIndex = i + 1;
    const closedDiffStr = Math.abs(vertices[0].x - vertices[vertices.length - 1].x) < 0.1 && Math.abs(vertices[0].y - vertices[vertices.length - 1].y) < 0.1;
    const isClosed = closedDiffStr || vertices.length > 2; // For boundary rendering visual
    
    if (i === 0) {
      prevIndex = isClosed ? vertices.length - 2 : 1;
    }
    if (i >= vertices.length - 1) {
      nextIndex = isClosed ? 1 : vertices.length - 2;
    }

    prevIndex = Math.max(0, Math.min(vertices.length - 1, prevIndex));
    nextIndex = Math.max(0, Math.min(vertices.length - 1, nextIndex));

    const curr = toScreen(vertices[i].x, vertices[i].y);
    const prev = toScreen(vertices[prevIndex].x, vertices[prevIndex].y);
    const next = toScreen(vertices[nextIndex].x, vertices[nextIndex].y);

    const inVec = { x: curr.x - prev.x, y: curr.y - prev.y };
    const outVec = { x: next.x - curr.x, y: next.y - curr.y };

    const lenIn = Math.hypot(inVec.x, inVec.y) || 1;
    const lenOut = Math.hypot(outVec.x, outVec.y) || 1;

    // Normal pointing OUTSIDE the polygon
    // SVG +Y is down. If CW, left of heading is outside. Left of (dx, dy) is (dy, -dx)
    // If CCW, right of heading is outside. Right of (dx, dy) is (-dy, dx)
    const n1 = isCW ? { x: inVec.y / lenIn, y: -inVec.x / lenIn } : { x: -inVec.y / lenIn, y: inVec.x / lenIn };
    const n2 = isCW ? { x: outVec.y / lenOut, y: -outVec.x / lenOut } : { x: -outVec.y / lenOut, y: outVec.x / lenOut };

    let nx = n1.x + n2.x;
    let ny = n1.y + n2.y;
    const nLen = Math.hypot(nx, ny);

    if (nLen < 0.05) {
      nx = n1.x; ny = n1.y;
    } else {
      nx /= nLen;
      ny /= nLen;
    }

    // Closer to the point, tight and precise
    const dist = 9;
    let finalDx = nx * dist;
    let finalDy = ny * dist;

    let anchor: "start" | "middle" | "end" = "middle";
    if (nx > 0.3) { 
      anchor = "start"; 
    } else if (nx < -0.3) { 
      anchor = "end"; 
    }

    if (ny > 0.3) {
      finalDy += 7; // below point
    } else if (ny < -0.3) {
      finalDy -= 1; // above point
    } else {
      finalDy += 3; // vertically aligned with sides
    }

    return { dx: finalDx, dy: finalDy, anchor, nx, ny };
  };

  return (
    <div className="relative w-full h-full bg-[#FFFFFF] border-0 rounded-2xl overflow-hidden flex flex-col group select-none" style={{ backgroundImage: 'radial-gradient(#D6D6CF 1.2px, transparent 1.2px)', backgroundSize: '24px 24px' }}>
      
      {/* North West Compact Plot Stats Badge (Replacing top-left div) */}
      <div 
        className="absolute top-4 left-4 z-10 bg-white/95 backdrop-blur-md border border-[#D6D6CF] rounded-xl px-3 py-1.5 shadow-sm flex items-center gap-3.5 select-none pointer-events-auto"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col">
          <span className="text-[8px] font-black uppercase tracking-wider text-[#7A7A6F] leading-none mb-0.5">
            Calculated Area
          </span>
          <span className="text-xs font-mono font-black text-[#2C2C24] leading-tight">
            {activeLot.segments.some(s => !s.isHidden)
              ? (lengthUnit === 'm'
                  ? `${stats.areaSqMeters.toLocaleString(undefined, { maximumFractionDigits: 1 })} sq.m.`
                  : `${stats.areaSqFeet.toLocaleString(undefined, { maximumFractionDigits: 1 })} sq.ft.`)
              : (lengthUnit === 'm' ? '0.0 sq.m.' : '0.0 sq.ft.')}
          </span>
        </div>
        <div className="w-[1px] h-5 bg-[#D6D6CF]" />
        <div className="flex flex-col">
          <span className="text-[8px] font-black uppercase tracking-wider text-[#7A7A6F] leading-none mb-0.5">
            Perimeter
          </span>
          <span className="text-xs font-mono font-black text-[#2C2C24] leading-tight">
            {activeLot.segments.some(s => !s.isHidden)
              ? `${stats.perimeter.toFixed(1)} ${lengthUnit}`
              : `0.0 ${lengthUnit}`}
          </span>
        </div>
        {selectedSegmentIds.length > 0 && (
          <>
            <div className="w-[1px] h-5 bg-[#D6D6CF]" />
            <div className="flex flex-col">
              <span className="text-[8px] font-black uppercase tracking-wider text-amber-700 leading-none mb-0.5">
                Selected Lines
              </span>
              <span className="text-xs font-mono font-black text-amber-800 leading-tight">
                {selectedSegmentIds.length} {selectedSegmentIds.length === 1 ? 'line' : 'lines'}
              </span>
            </div>
          </>
        )}
      </div>



      {/* Core Interactive SVG Rendering Stage */}
      <div 
        ref={containerRef}
        className="w-full flex-1 touch-none outline-none cursor-grab active:cursor-grabbing relative"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={(e) => handleMouseUp(e, false)}
        onMouseLeave={(e) => handleMouseUp(e, true)}
        tabIndex={0}
      >
        {editingTextNode && (
          <div
            ref={editorPanelRef}
            style={{ left: `${editorPanelPos.x}px`, top: `${editorPanelPos.y}px` }}
            className="absolute z-50 pointer-events-auto bg-white/95 backdrop-blur-md p-3.5 rounded-2xl shadow-2xl border border-[#C8C8BE] w-80 max-w-[calc(100%-16px)] space-y-3"
            onMouseDown={e => e.stopPropagation()}
            onWheel={e => e.stopPropagation()}
          >
            <div
              className="flex items-center justify-between pb-2 border-b border-[#EBEBE3] cursor-move select-none"
              onMouseDown={(e) => {
                e.stopPropagation();
                if (!editorPanelRef.current) return;
                const rect = editorPanelRef.current.getBoundingClientRect();
                editorDragOffsetRef.current = {
                  offsetX: e.clientX - rect.left,
                  offsetY: e.clientY - rect.top
                };
                setIsDraggingEditorPanel(true);
              }}
              title="Drag to move panel"
            >
              <div className="flex items-center gap-1.5">
                <GripHorizontal className="w-4 h-4 text-[#7A7A6F]" />
                <h3 className="text-xs font-black uppercase tracking-widest text-[#2C2C24]">Edit Note &amp; Style</h3>
              </div>
              <span className="text-[10px] font-semibold text-[#5A5A40]">Live • Drag</span>
            </div>

            <textarea
              className="w-full border border-[#D6D6CF] rounded-xl p-2.5 text-xs font-medium text-[#2C2C24] focus:outline-none focus:border-[#5A5A40] resize-none bg-[#FAF9F5]"
              rows={3}
              autoFocus
              value={editingTextNode.text}
              onChange={(e) => applyLiveNoteUpdate({ text: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  setEditingTextNode(null);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  handleCancelNoteEdit();
                }
              }}
            />

            {/* Note Color */}
            <div className="flex items-center justify-between pt-2 border-t border-dashed border-[#EBEBE3]">
              <span className="text-[10px] font-black text-[#7A7A6F] uppercase tracking-wider">Note Color</span>
              <div className="flex items-center gap-1.5">
                <div
                  className="relative w-5 h-5 rounded-full border border-[#D6D6CF] cursor-pointer shadow-xs shrink-0 overflow-hidden"
                  style={{ backgroundColor: editingTextNode.color || textColor || '#2C2C24' }}
                  title="Pick custom color"
                >
                  <input
                    type="color"
                    value={editingTextNode.color || textColor || '#2C2C24'}
                    onChange={(e) => applyLiveNoteUpdate({ color: e.target.value })}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full scale-[2]"
                  />
                </div>
                {['#2C2C24', '#D32F2F', '#1D4ED8', '#15803D', '#D97706'].map(presetColor => (
                  <button
                    key={presetColor}
                    type="button"
                    onClick={() => applyLiveNoteUpdate({ color: presetColor })}
                    className={`w-4 h-4 rounded-full border transition-all cursor-pointer ${
                      (editingTextNode.color || textColor || '#2C2C24') === presetColor
                        ? 'border-[#5A5A40] scale-110 shadow-sm ring-1 ring-[#5A5A40]/40'
                        : 'border-transparent hover:scale-105'
                    }`}
                    style={{ backgroundColor: presetColor }}
                    title={presetColor === '#2C2C24' ? 'Default Dark' : presetColor}
                  />
                ))}
                {editingTextNode.color && (
                  <button
                    type="button"
                    onClick={() => applyLiveNoteUpdate({ resetColor: true })}
                    className="text-[9px] font-bold text-[#7A7A6F] hover:text-[#2C2C24] px-1.5 py-0.5 rounded bg-[#F5F5F0] cursor-pointer"
                    title="Reset to global text color"
                  >
                    Default
                  </button>
                )}
              </div>
            </div>

            {/* Text Rotation */}
            <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed border-[#EBEBE3]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-[#7A7A6F] uppercase tracking-wider">Text Rotation</span>
                <span className="text-[10px] font-mono font-bold text-[#5A5A40]">{editingTextNode.rotation}°</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="-180"
                  max="180"
                  step="5"
                  value={editingTextNode.rotation}
                  onChange={(e) => applyLiveNoteUpdate({ rotation: parseInt(e.target.value, 10) })}
                  className="flex-1 accent-[#5A5A40] h-1 bg-[#EBEBE3] rounded-lg appearance-none cursor-pointer"
                />
                <div className="flex gap-1 shrink-0">
                  {[-90, 0, 90].map(angle => (
                    <button
                      key={angle}
                      type="button"
                      onClick={() => applyLiveNoteUpdate({ rotation: angle })}
                      className={`px-1.5 py-0.5 text-[9px] font-bold rounded border transition-colors cursor-pointer ${
                        editingTextNode.rotation === angle
                          ? 'bg-[#5A5A40] text-white border-[#5A5A40]'
                          : 'bg-[#FAF9F5] text-[#7A7A6F] border-[#D6D6CF] hover:bg-slate-100'
                      }`}
                    >
                      {angle}°
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#EBEBE3]">
              {editingTextNode.type === 'bound' && onRemoveBoundary && (
                <button 
                  type="button"
                  className="px-3 py-1.5 text-xs font-semibold text-red-500 hover:bg-red-50 hover:text-red-600 rounded-lg transition-colors mr-auto cursor-pointer"
                  onClick={() => {
                    onRemoveBoundary(editingTextNode.id);
                    setEditingTextNode(null);
                  }}
                >
                  Remove
                </button>
              )}
              <button 
                type="button"
                className="px-3 py-1.5 text-xs font-semibold text-[#7A7A6F] hover:bg-[#EBEBE3] hover:text-[#2C2C24] rounded-lg transition-colors cursor-pointer"
                onClick={handleCancelNoteEdit}
                title="Discard changes and revert"
              >
                Cancel
              </button>
              <button 
                type="button"
                className="px-4 py-1.5 text-xs font-bold text-white bg-[#5A5A40] hover:bg-[#4A4A3F] rounded-lg shadow-sm transition-colors cursor-pointer"
                onClick={() => setEditingTextNode(null)}
              >
                Done
              </button>
            </div>
          </div>
        )}
        <svg id="canvas-stage" className="w-full h-full pointer-events-none">
          {/* Reference Center Ground Axes */}
          <line 
            x1={0} 
            y1={pan.y} 
            x2="100%" 
            y2={pan.y} 
            stroke="#D6D6CF" 
            strokeWidth="1.2" 
            strokeDasharray="4,4" 
            opacity="0.7"
          />
          <line 
            x1={pan.x} 
            y1={0} 
            x2={pan.x} 
            y2="100%" 
            stroke="#D6D6CF" 
            strokeWidth="1.2" 
            strokeDasharray="4,4" 
            opacity="0.7"
          />
          <g id="plot-transform-group">

          {/* Render other lots in light bone color */}
          {lots.filter(l => l.id !== activeLotId).map(otherLot => {
            const otherV = calculateVertices(otherLot);
            if (otherV.length < 2) return null;
            let otherPath = `M ${pan.x + otherV[0].x * zoom} ${pan.y - otherV[0].y * zoom}`;
            for (let i = 1; i < otherV.length; i++) {
              otherPath += ` L ${pan.x + otherV[i].x * zoom} ${pan.y - otherV[i].y * zoom}`;
            }
            return (
              <g key={otherLot.id} opacity="0.3">
                <path 
                  d={otherPath} 
                  fill="none" 
                  stroke="#7A7A6F" 
                  strokeWidth="1.2" 
                  strokeDasharray="3,3" 
                />
                {(() => {
                  const xAvg = otherV.reduce((a, b) => a + b.x, 0) / otherV.length;
                  const yAvg = otherV.reduce((a, b) => a + b.y, 0) / otherV.length;
                  const scr = toScreen(xAvg, yAvg);
                  return (
                    <text 
                      x={scr.x} 
                      y={scr.y + 11} 
                      fill="#7A7A6F" 
                      fontSize="8.5" 
                      fontWeight="bold"
                      textAnchor="middle" 
                    >
                      {otherLot.name} (Other)
                    </text>
                  );
                })()}
              </g>
            );
          })}

          {/* Active Parcel Area Fill */}
          {(() => {
            if (vertices.length < 3) return null;
            return (
              <polygon
                points={vertices.map(v => `${pan.x + v.x * zoom},${pan.y - v.y * zoom}`).join(' ')}
                fill={textColor}
                fillOpacity="0.1"
                stroke="none"
              />
            );
          })()}

          {/* Active Lot Segment boundary vectors */}
          {(() => {
            return activeLot.segments.map((seg, i) => ({ seg, i }))
              .filter(({ seg }) => !seg.isHidden)
              .map(({ seg, i }, visibleIndex) => {
              const vStart = vertices[visibleIndex];
              const vEnd = vertices[visibleIndex + 1] || vertices[0];
              if (!vStart || !vEnd) return null;

              const startScr = toScreen(vStart.x, vStart.y);
              const endScr = toScreen(vEnd.x, vEnd.y);
              
              const isSelected = selectedSegmentId === seg.id || selectedSegmentIds.includes(seg.id);
              const isHovered = hoveredSegmentIndex === visibleIndex;

              const midX = (startScr.x + endScr.x) / 2;
              const midY = (startScr.y + endScr.y) / 2;

              const angleRad = Math.atan2(endScr.y - startScr.y, endScr.x - startScr.x);
              let angleDeg = angleRad * (180 / Math.PI);
              if (angleDeg > 90 || angleDeg < -90) angleDeg += 180;

              return (
                <g key={seg.id} data-canvas-segment="true" className="pointer-events-auto cursor-pointer">
                  {/* Thick cursor hover target */}
                  <line
                    x1={startScr.x}
                    y1={startScr.y}
                    x2={endScr.x}
                    y2={endScr.y}
                    stroke="transparent"
                    strokeWidth="14"
                    onClick={(e) => handleSegmentClick(i, e)}
                    onMouseEnter={() => setHoveredSegmentIndex(visibleIndex)}
                    onMouseLeave={() => setHoveredSegmentIndex(null)}
                  />

                  {/* Highlight halo for selected line(s) */}
                  {isSelected && (
                    <line
                      x1={startScr.x}
                      y1={startScr.y}
                      x2={endScr.x}
                      y2={endScr.y}
                      stroke="#F59E0B"
                      strokeOpacity="0.28"
                      strokeWidth="8"
                      strokeLinecap="round"
                      pointerEvents="none"
                    />
                  )}
                  
                  {/* Visual boundary segment */}
                  <line
                    className="boundary-segment-line"
                    data-real-distance={seg.distance}
                    data-unit={seg.unit}
                    x1={startScr.x}
                    y1={startScr.y}
                    x2={endScr.x}
                    y2={endScr.y}
                    stroke={seg.color || (isSelected ? '#D97706' : isHovered ? '#2C2C24' : lineColor)}
                    strokeWidth={isSelected ? '3' : isHovered ? '2.2' : '1.8'}
                    onClick={(e) => handleSegmentClick(i, e)}
                  />

                  {/* Arrowhead indicating plotting forward path */}
                  <path
                    className="forward-arrow-path"
                    d="M -3.5 -2.5 L 3.5 0 L -3.5 2.5 Z"
                    transform={`translate(${midX}, ${midY}) rotate(${(angleRad * 180 / Math.PI)})`}
                    fill={seg.color || (isSelected ? '#D97706' : isHovered ? '#2C2C24' : lineColor)}
                  />

                  {/* Text attributes along boundary lines */}
                  {(() => {
                    let labelRotation = angleDeg;
                    if (labelRotation > 90 || labelRotation < -90) {
                      labelRotation += 180;
                    }

                    // Compute absolute outward normal vector in screen space
                    const dx = endScr.x - startScr.x;
                    const dy = endScr.y - startScr.y;
                    const segmentLen = Math.hypot(dx, dy) || 1;
                    
                    // For CW: outside is LEFT, which is (dy, -dx)
                    // For CCW: outside is RIGHT, which is (-dy, dx)
                    const nx = isCW ? (dy / segmentLen) : (-dy / segmentLen);
                    const ny = isCW ? (-dx / segmentLen) : (dx / segmentLen);

                    // Translate center of label outside by 8 pixels along coordinates normal
                    const labelCenterX = midX + nx * 8;
                    const labelCenterY = midY + ny * 8;

                    return (
                      <g 
                        className="segment-text-group" 
                        style={{ opacity: showBearings ? 1 : 0 }}
                        transform={`translate(${labelCenterX}, ${labelCenterY}) rotate(${labelRotation})`}
                      >
                        <rect 
                          className="segment-text-bg"
                          x="-60" 
                          y="-5.5" 
                          width="120" 
                          height="11" 
                          fill="#FAFAF9" 
                          stroke="#D6D6CF"
                          strokeWidth="0.5"
                          rx="3" 
                        />
                        <text
                          x="0"
                          y="3"
                          fill={seg.textColor || textColor || '#4A4A3F'}
                          className="segment-text font-mono font-bold pointer-events-none select-none text-[10px]"
                          textAnchor="middle"
                          data-index={visibleIndex}
                        >
                          {seg.bearing} • {seg.distance}{seg.unit}
                        </text>
                      </g>
                    );
                  })()}
                </g>
              );
            });
          })()}

          {/* Unclosed Lot Broken Red Line */}
          {(() => {
            if (vertices.length < 3) return null;
            const firstVertex = vertices[0]; // Point 1 (P.O.B.)
            const lastVertex = vertices[vertices.length - 1];
            const closedDiffStr = Math.hypot(firstVertex.x - lastVertex.x, firstVertex.y - lastVertex.y);
            const isNotClosed = closedDiffStr > 0.1;

            if (isNotClosed) {
              const startScr = toScreen(lastVertex.x, lastVertex.y);
              const endScr = toScreen(firstVertex.x, firstVertex.y);
              return (
                <line
                  x1={startScr.x}
                  y1={startScr.y}
                  x2={endScr.x}
                  y2={endScr.y}
                  stroke="#ef4444"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                  pointerEvents="none"
                  className="unclosed-error-line"
                />
              );
            }
            return null;
          })()}

          {/* Corner Node Dots */}
          {(() => {
            const hasVisibleSegs = activeLot.segments.some(s => !s.isHidden);
            if (!hasVisibleSegs) return null;
            const isClosingVertexDuplicate =
              vertices.length > 2 &&
              Math.hypot(
                vertices[vertices.length - 1].x - vertices[0].x,
                vertices[vertices.length - 1].y - vertices[0].y
              ) <= 0.5;
            return vertices.map((v, i) => {
              // Avoid rendering the final closing node only when it closes onto Point 1 (P.O.B.)
              if (isClosingVertexDuplicate && i === vertices.length - 1) {
                return null;
              }

            const scr = toScreen(v.x, v.y);
            const isPOB = i === 0;
            const isHovered = hoveredPoint?.id === v.id;

            return (
              <g 
                key={v.id} 
                className="pointer-events-auto"
                onMouseEnter={() => setHoveredPoint(v)}
                onMouseLeave={() => setHoveredPoint(null)}
              >
                <circle
                  cx={scr.x}
                  cy={scr.y}
                  r={isPOB ? '7' : '4.5'}
                  fill={isPOB ? '#D32F2F' : pointColor}
                  stroke={isPOB ? '#FFFFFF' : isHovered ? '#2C2C24' : pointColor}
                  strokeWidth={isHovered ? '2.5' : '1.8'}
                  className={`cursor-pointer transition-all shadow-md ${isPOB ? 'start-point-marker' : ''}`}
                />

                {isPOB && (
                  <circle
                    cx={scr.x}
                    cy={scr.y}
                    r="11"
                    fill="none"
                    stroke="#D32F2F"
                    strokeWidth="1"
                    opacity="0.3"
                    className="animate-pulse pulse-indicator"
                  />
                )}

                {labelMode !== 'none' && (() => {
                  const offset = getLabelOffset(i);
                  const displayPtNum = i + 1;
                  const displayText = labelMode === 'full' 
                    ? (displayPtNum === 1 ? 'Point 1 (P.O.B.)' : `Point ${displayPtNum}`)
                    : displayPtNum.toString();

                  return (
                  <text
                    x={scr.x + offset.dx}
                    y={scr.y + offset.dy}
                    fill={textColor} className=" font-sans font-extrabold text-[10px]"
                    textAnchor={offset.anchor}
                  >
                    {displayText}
                  </text>
                  );
                })()}
              </g>
            );
            });
          })()}

          {/* Measured point details overlay on node hover */}
          {hoveredPoint && (
            <g transform={`translate(${toScreen(hoveredPoint.x, hoveredPoint.y).x + 14}, ${toScreen(hoveredPoint.x, hoveredPoint.y).y - 14})`} className="pointer-events-none">
              <rect
                width="145"
                height="56"
                fill="#FAFAF9"
                stroke="#D6D6CF"
                strokeWidth="1.2"
                rx="8"
              />
              <text x="12" y="17" fill={textColor} className="font-sans text-[10px] font-extrabold">
                {hoveredPoint.label || 'Point Marker'}
              </text>
              <text x="12" y="32" fill={textColor} className="font-mono text-[9px]">
                E: {hoveredPoint.x.toFixed(2)} {lengthUnit}
              </text>
              <text x="12" y="44" fill={textColor} className="font-mono text-[9px]">
                N: {hoveredPoint.y.toFixed(2)} {lengthUnit}
              </text>
            </g>
          )}

          {/* Export Text Overlays */}
          {plotBoundaries && (
            <g>
              {plotBoundaries.map((bound, index) => {
                const wPos =
                  boundPositionsWorld[bound.id] ||
                  (bound.x !== undefined && bound.y !== undefined
                    ? { x: bound.x, y: bound.y }
                    : { x: minXWorld - 20, y: maxYWorld + 10 - (index * 15) });
                const bScr = toScreen(wPos.x, wPos.y);
                const isNoteSelected = selectedBoundaryId === bound.id;
                return (
                  <g key={bound.id} data-canvas-note="true">
                    {isNoteSelected && (
                      <circle
                        cx={bScr.x - 8}
                        cy={bScr.y - 4}
                        r="3.5"
                        fill="#D97706"
                        pointerEvents="none"
                      />
                    )}
                    <text 
                      x={bScr.x} 
                      y={bScr.y} 
                      fill={bound.color || textColor}
                      data-color={bound.color || ''}
                      data-rotation={bound.rotation || 0}
                      transform={`rotate(${bound.rotation || 0}, ${bScr.x}, ${bScr.y})`}
                      className={`font-sans ${isNoteSelected ? 'font-bold underline decoration-amber-500/80' : 'font-medium'} text-[12px] cursor-move pointer-events-auto select-none`} 
                      textAnchor="start" 
                      opacity={isNoteSelected ? '1' : '0.85'}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        hasDraggedTextRef.current = false;
                        setDraggingText(bound.id);
                        setDragStartText({ x: e.clientX, y: e.clientY });
                        setStartObjPos({ x: wPos.x, y: wPos.y });
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (hasDraggedTextRef.current) return;
                        onSelectBoundary?.(bound.id);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        if (onUpdateBoundary) {
                          if (!editingTextNode && containerRef.current) {
                            const w = containerRef.current.clientWidth;
                            const preferLeft = bScr.x > w - 360;
                            setEditorPanelPos({
                              x: preferLeft ? 16 : Math.max(12, w - 336),
                              y: 16
                            });
                          }
                          setEditingTextNode({
                            id: bound.id,
                            type: 'bound',
                            text: bound.text,
                            color: bound.color,
                            rotation: bound.rotation || 0,
                            originalText: bound.text,
                            originalColor: bound.color,
                            originalRotation: bound.rotation || 0
                          });
                        }
                      }}
                    >
                      <title>Click to select note (use Canvas Colors to recolor) • Double-click to edit</title>
                      {bound.text.split('\n').map((line, idx) => (
                        <tspan key={idx} x={bScr.x} dy={idx === 0 ? 0 : 16}>{line}</tspan>
                      ))}
                    </text>
                  </g>
                );
              })}
            </g>
          )}
          </g>
        </svg>

        {/* Floating Toolbar moved to the very bottom right */}
        {elderMode ? (
          <div 
            className="absolute bottom-4 right-4 z-20 flex flex-wrap items-center gap-2 p-2 bg-white/95 backdrop-blur-md rounded-2xl border border-[#C8C8BE] shadow-lg pointer-events-auto"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button 
              type="button"
              onClick={() => setZoom(prev => Math.min(100, prev * 1.25))}
              className="px-3.5 py-2.5 min-h-[44px] bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#D6D6CF] rounded-xl text-[#1E201A] font-bold text-sm flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4 shrink-0" />
              <span>Zoom In</span>
            </button>
            <button 
              type="button"
              onClick={() => setZoom(prev => Math.max(0.01, prev / 1.25))}
              className="px-3.5 py-2.5 min-h-[44px] bg-[#FAF9F5] hover:bg-[#EBEBE3] border border-[#D6D6CF] rounded-xl text-[#1E201A] font-bold text-sm flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4 shrink-0" />
              <span>Zoom Out</span>
            </button>
            <button 
              type="button"
              onClick={centerLot}
              className="px-3.5 py-2.5 min-h-[44px] bg-[#4A5336] hover:bg-[#3E462D] text-white rounded-xl font-bold text-sm flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              title="Center Lot on Screen"
            >
              <Maximize className="w-4 h-4 shrink-0" />
              <span>Center Lot</span>
            </button>
          </div>
        ) : (
          <div 
            className="absolute bottom-4 right-4 z-20 flex items-center gap-1 p-1 bg-[#EBEBE3]/90 backdrop-blur-md rounded-xl border border-[#D6D6CF] shadow-md pointer-events-auto"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button 
              onClick={() => setZoom(prev => Math.min(100, prev * 1.2))}
              className="p-1.5 hover:bg-white rounded-lg text-[#5A5A40] transition-colors"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button 
              onClick={() => setZoom(prev => Math.max(0.01, prev / 1.2))}
              className="p-1.5 hover:bg-white rounded-lg text-[#5A5A40] transition-colors"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button 
              onClick={centerLot}
              className="p-1.5 hover:bg-white rounded-lg text-[#5A5A40] transition-colors"
              title="Recenter Camera on Plot"
            >
              <Maximize className="w-4 h-4" />
            </button>
            <div className="w-[1px] h-5 bg-[#D6D6CF] mx-1" />
            <div className="text-[10px] font-bold text-[#5A5A40] font-mono px-1.5 tabular-nums">
              {Math.round(zoom * 100)}%
            </div>
          </div>
        )}

      </div>

      {/* Internal warning strip if lot doesn't close */}
      {activeLot.segments.filter(s => !s.isHidden).length > 2 && stats.closureDistance > 0.05 && (
        <div className={`${elderMode ? 'p-3.5 text-sm' : 'p-2.5 text-xs'} bg-[#EDAE49]/15 border-t border-[#EDAE49]/40 flex items-center justify-between text-[#7F5A11] z-10`}>
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className={`${elderMode ? 'w-5 h-5' : 'w-4 h-4'} text-amber-700 shrink-0`} />
            {elderMode ? (
              <span>
                Lines have a small gap of <strong className="font-mono tabular-nums">{stats.closureDistance.toFixed(2)} {lengthUnit}</strong> at the end. You can tap <strong>Auto-Close Lot Lines</strong> in Step 2.
              </span>
            ) : (
              <span>Unclosed boundary. End point delta is <strong className="font-mono tabular-nums">{stats.closureDistance.toFixed(2)}{lengthUnit}</strong></span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
