import React, { useState, useEffect, useMemo, useRef } from 'react';
import ReactDOM from 'react-dom';
import { APIProvider, Map, useMap } from '@vis.gl/react-google-maps';
import { Lot, GoogleMapSettings, GeographicVertex } from '../types';
import { calculateGeographicVertices } from '../utils/surveyMath';
import { TiePointSelection } from './PhilippineTiePointSelector';
import { 
  MapPin, 
  Maximize2, 
  Globe
} from 'lucide-react';

interface GoogleMapsOverlayProps {
  lot: Lot;
  startCoordinate: { lat: number; lng: number };
  onUpdateStartCoordinate?: (coord: { lat: number; lng: number }, desc?: string) => void;
  mapSettings: GoogleMapSettings;
  onUpdateMapSettings?: (settings: GoogleMapSettings) => void;
  tiePoint?: {
    id: string;
    name: string;
    code: string;
    lat: number;
    lng: number;
    description?: string;
    cadastre?: string;
    municipality?: string;
    province?: string;
  } | null;
  currentTiePointSelection?: TiePointSelection | null;
  onSelectTiePoint?: (selection: TiePointSelection) => void;
  onClearTiePoint?: () => void;
}

// Inner Component: Renders Google Maps Native Polygon safely with persistent shape dragging
function LotPolygonOverlay({ 
  path, 
  settings, 
  color,
  onDragStart,
  onDrag,
  onDragEnd,
}: { 
  path: Array<{ lat: number; lng: number }>; 
  settings: GoogleMapSettings; 
  color: string;
  onDragStart?: () => void;
  onDrag?: (coord: { lat: number; lng: number }) => void;
  onDragEnd?: (coord: { lat: number; lng: number }) => void;
}) {
  const map = useMap();
  const polygonRef = useRef<any>(null);
  const isDraggingRef = useRef<boolean>(false);
  const pathRef = useRef(path);
  const onDragStartRef = useRef(onDragStart);
  const onDragRef = useRef(onDrag);
  const onDragEndRef = useRef(onDragEnd);

  useEffect(() => {
    pathRef.current = path;
  }, [path]);

  useEffect(() => {
    onDragStartRef.current = onDragStart;
    onDragRef.current = onDrag;
    onDragEndRef.current = onDragEnd;
  }, [onDragStart, onDrag, onDragEnd]);

  // 1. Create Polygon instance ONCE when map is ready, relying on native Google Maps Polygon dragging
  useEffect(() => {
    if (!map) return;
    if (typeof window === 'undefined' || !(window as any).google?.maps) return;

    try {
      const strokeColor = settings.strokeColor || color || '#EF4444';
      const fillColor = settings.fillColor || color || '#EF4444';
      const fillOpacity = Math.max(0.05, settings.fillOpacity ?? 0.35);

      const poly = new (window as any).google.maps.Polygon({
        paths: pathRef.current,
        strokeColor,
        strokeOpacity: 0.95,
        strokeWeight: settings.strokeWeight || 3,
        fillColor,
        fillOpacity,
        map,
        clickable: true,
        draggable: true,
        zIndex: 999,
        geodesic: true,
      });

      polygonRef.current = poly;

      const dragStartListener = poly.addListener('dragstart', () => {
        isDraggingRef.current = true;
        onDragStartRef.current?.();
      });

      const dragListener = poly.addListener('drag', () => {
        try {
          const polyPath = poly.getPath();
          if (polyPath && polyPath.getLength() > 0) {
            const firstVertex = polyPath.getAt(0);
            if (firstVertex) {
              onDragRef.current?.({ lat: firstVertex.lat(), lng: firstVertex.lng() });
            }
          }
        } catch (err) {
          console.warn("Polygon drag error:", err);
        }
      });

      const dragEndListener = poly.addListener('dragend', () => {
        try {
          isDraggingRef.current = false;
          const polyPath = poly.getPath();
          if (polyPath && polyPath.getLength() > 0) {
            const firstVertex = polyPath.getAt(0);
            if (firstVertex) {
              onDragEndRef.current?.({ lat: firstVertex.lat(), lng: firstVertex.lng() });
            }
          }
        } catch (err) {
          console.warn("Polygon dragend error:", err);
        }
      });

      return () => {
        try {
          (window as any).google.maps.event.removeListener(dragStartListener);
          (window as any).google.maps.event.removeListener(dragListener);
          (window as any).google.maps.event.removeListener(dragEndListener);
          poly.setMap(null);
          polygonRef.current = null;
        } catch {
          // ignore
        }
      };
    } catch (err) {
      console.warn("Could not render polygon overlay:", err);
    }
  }, [map]);

  // 2. Update paths when path changes without recreating polygon (skip while polygon itself is being dragged)
  useEffect(() => {
    if (!polygonRef.current || isDraggingRef.current) return;
    try {
      polygonRef.current.setPaths(path);
    } catch {
      // ignore
    }
  }, [path]);

  // 3. Update polygon styling options
  useEffect(() => {
    if (!polygonRef.current) return;
    try {
      const strokeColor = settings.strokeColor || color || '#EF4444';
      const fillColor = settings.fillColor || color || '#EF4444';
      const fillOpacity = Math.max(0.05, settings.fillOpacity ?? 0.35);

      polygonRef.current.setOptions({
        strokeColor,
        strokeOpacity: 0.95,
        strokeWeight: settings.strokeWeight || 3,
        fillColor,
        fillOpacity,
        clickable: true,
        draggable: true,
      });
    } catch {
      // ignore
    }
  }, [settings, color]);

  return null;
}

// Inner Component: Dynamically applies client-side feature visibility styles (Roads, Labels, POIs)
function MapStyleController({ 
  mapType, 
  showRoads, 
  showLabels, 
  showLandmarks 
}: { 
  mapType: 'satellite' | 'roadmap'; 
  showRoads: boolean; 
  showLabels: boolean; 
  showLandmarks: boolean; 
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;

    try {
      const styles: any[] = [];

      // 1. Place & City Labels toggle:
      // Targets ONLY administrative place labels (countries, provinces, cities, neighborhoods, landmarks, water)
      // Keeps road and street names intact so "Roads & Street Grid" keeps its street names!
      if (!showLabels) {
        styles.push(
          { featureType: 'administrative', elementType: 'labels', stylers: [{ visibility: 'off' }] },
          { featureType: 'administrative.country', elementType: 'labels', stylers: [{ visibility: 'off' }] },
          { featureType: 'administrative.province', elementType: 'labels', stylers: [{ visibility: 'off' }] },
          { featureType: 'administrative.locality', elementType: 'labels', stylers: [{ visibility: 'off' }] },
          { featureType: 'administrative.neighborhood', elementType: 'labels', stylers: [{ visibility: 'off' }] },
          { featureType: 'administrative.land_parcel', elementType: 'labels', stylers: [{ visibility: 'off' }] },
          { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
          { featureType: 'transit', elementType: 'labels', stylers: [{ visibility: 'off' }] },
          { featureType: 'water', elementType: 'labels', stylers: [{ visibility: 'off' }] }
        );
      }

      // 2. Roads & Street Grid toggle:
      // Controls the road geometry and street names together.
      if (!showRoads) {
        styles.push(
          { featureType: 'road', stylers: [{ visibility: 'off' }] },
          { featureType: 'road', elementType: 'geometry', stylers: [{ visibility: 'off' }] },
          { featureType: 'road', elementType: 'labels', stylers: [{ visibility: 'off' }] },
          { featureType: 'road.highway', stylers: [{ visibility: 'off' }] },
          { featureType: 'road.arterial', stylers: [{ visibility: 'off' }] },
          { featureType: 'road.local', stylers: [{ visibility: 'off' }] }
        );
      }

      // 3. Landmarks / POI toggle
      if (!showLandmarks) {
        styles.push(
          { featureType: 'poi', stylers: [{ visibility: 'off' }] }
        );
      }

      // In Google Maps API:
      // 'satellite' mode is raw satellite imagery with NO vector overlay at all (no roads, no labels).
      // 'hybrid' mode is satellite imagery + vector overlay (which can then have styles applied to hide/show roads or labels).
      // 'roadmap' mode is standard vector map tiles.
      let effectiveMapType = mapType as string;
      if (mapType === 'satellite') {
        if (!showRoads && !showLabels) {
          // If neither roads nor labels are wanted, use pure satellite
          effectiveMapType = 'satellite';
        } else {
          // If roads OR labels are desired over satellite imagery, use hybrid with the specific styles applied
          effectiveMapType = 'hybrid';
        }
      }

      map.setMapTypeId(effectiveMapType);
      map.setOptions({ styles });
    } catch (err) {
      console.warn("Could not apply map styles:", err);
    }
  }, [map, mapType, showRoads, showLabels, showLandmarks]);

  return null;
}

// Inner Component: Renders official Philippine Cadastral Geodetic Monument (BLLM/MBM/BBM) Marker
function TiePointMarkerOverlay({
  tiePoint,
  onClick,
}: {
  tiePoint: {
    name: string;
    code: string;
    lat: number;
    lng: number;
    cadastre?: string;
    description?: string;
  };
  onClick?: () => void;
}) {
  const map = useMap();
  const [container] = useState(() => document.createElement('div'));

  useEffect(() => {
    if (!map || typeof window === 'undefined' || !(window as any).google?.maps) return;

    class MonumentOverlay extends (window as any).google.maps.OverlayView {
      onAdd() {
        const panes = this.getPanes();
        if (panes?.overlayMouseTarget) {
          panes.overlayMouseTarget.appendChild(container);
        }
      }
      draw() {
        const projection = this.getProjection();
        if (!projection) return;
        const pt = projection.fromLatLngToDivPixel(
          new (window as any).google.maps.LatLng(tiePoint.lat, tiePoint.lng)
        );
        if (pt) {
          container.style.position = 'absolute';
          container.style.left = `${pt.x}px`;
          container.style.top = `${pt.y}px`;
          container.style.transform = 'translate(-50%, -100%)';
          container.style.zIndex = '120';
        }
      }
      onRemove() {
        if (container.parentElement) {
          container.parentElement.removeChild(container);
        }
      }
    }

    const overlay = new MonumentOverlay();
    overlay.setMap(map);

    return () => {
      try {
        overlay.setMap(null);
      } catch {
        // ignore
      }
    };
  }, [map, tiePoint.lat, tiePoint.lng]);

  return ReactDOM.createPortal(
    <div 
      onClick={onClick}
      className="flex flex-col items-center cursor-pointer select-none group"
      title={`${tiePoint.name} (${tiePoint.code}) - ${tiePoint.description || 'Cadastral Tie Point Monument'}`}
    >
      <div className="bg-amber-500 text-stone-950 px-2 py-0.5 rounded-md font-mono text-[10px] font-black shadow-lg border border-amber-300 flex items-center gap-1 whitespace-nowrap transform group-hover:scale-110 transition-transform">
        <span>⚓ {tiePoint.name}</span>
        {tiePoint.cadastre && (
          <span className="bg-stone-900/30 text-stone-950 px-1 py-0.2 rounded text-[8px] font-bold">
            {tiePoint.cadastre}
          </span>
        )}
      </div>
      <div className="w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-stone-900 shadow-md mt-0.5 animate-pulse" />
    </div>,
    container
  );
}

// Inner Component: Renders dashed geodetic tie-line connecting BLLM Monument to Point 1 (P.O.B.)
function TieLineOverlay({
  fromCoord,
  toCoord,
}: {
  fromCoord: { lat: number; lng: number };
  toCoord: { lat: number; lng: number };
}) {
  const map = useMap();
  const lineRef = useRef<any>(null);

  useEffect(() => {
    if (!map || typeof window === 'undefined' || !(window as any).google?.maps) return;

    const line = new (window as any).google.maps.Polyline({
      path: [fromCoord, toCoord],
      strokeColor: '#D97706',
      strokeOpacity: 0.9,
      strokeWeight: 2.5,
      map: null,
    });

    lineRef.current = line;

    return () => {
      try {
        line.setMap(null);
        lineRef.current = null;
      } catch {
        // ignore
      }
    };
  }, [map]);

  useEffect(() => {
    if (!map || !lineRef.current) return;
    const isSame = Math.abs(fromCoord.lat - toCoord.lat) < 0.000001 && Math.abs(fromCoord.lng - toCoord.lng) < 0.000001;
    if (isSame) {
      lineRef.current.setMap(null);
      return;
    }
    lineRef.current.setPath([fromCoord, toCoord]);
    if (!lineRef.current.getMap()) {
      lineRef.current.setMap(map);
    }
  }, [map, fromCoord.lat, fromCoord.lng, toCoord.lat, toCoord.lng]);

  return null;
}

// Inner Component: Native Google Maps Marker Badge for Corner Nodes (also draggable to move entire lot)
function CornerMarkerOverlay({
  vertex,
  isPOB,
  color,
  strokeColor,
  startCoordinate,
  onClick,
  onPlotDragStart,
  onPlotDrag,
  onPlotDragEnd,
}: {
  key?: React.Key;
  vertex: GeographicVertex;
  isPOB: boolean;
  color: string;
  strokeColor?: string;
  startCoordinate: { lat: number; lng: number };
  onClick: () => void;
  onPlotDragStart?: () => void;
  onPlotDrag?: (coord: { lat: number; lng: number }) => void;
  onPlotDragEnd?: (coord: { lat: number; lng: number }) => void;
}) {
  const map = useMap();
  const markerRef = useRef<any>(null);
  const isDraggingSelfRef = useRef<boolean>(false);
  const dragOriginRef = useRef<{ markerLat: number; markerLng: number; startLat: number; startLng: number } | null>(null);
  const vertexRef = useRef(vertex);
  const startCoordRef = useRef(startCoordinate);
  const onClickRef = useRef(onClick);
  const onPlotDragStartRef = useRef(onPlotDragStart);
  const onPlotDragRef = useRef(onPlotDrag);
  const onPlotDragEndRef = useRef(onPlotDragEnd);

  useEffect(() => {
    vertexRef.current = vertex;
  }, [vertex]);

  useEffect(() => {
    startCoordRef.current = startCoordinate;
  }, [startCoordinate]);

  useEffect(() => {
    onClickRef.current = onClick;
    onPlotDragStartRef.current = onPlotDragStart;
    onPlotDragRef.current = onPlotDrag;
    onPlotDragEndRef.current = onPlotDragEnd;
  }, [onClick, onPlotDragStart, onPlotDrag, onPlotDragEnd]);

  const buildIcon = () => {
    const google = (window as any).google;
    const pinColor = isPOB ? '#F59E0B' : (strokeColor || color || '#5A5A40');
    const badgeText = vertex.label;
    const textColor = isPOB ? '#000000' : '#ffffff';

    const svgIcon = `
      <svg xmlns="http://www.w3.org/2000/svg" width="110" height="42" viewBox="0 0 110 42">
        <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity="0.35"/>
        </filter>
        <g filter="url(#shadow)">
          <rect x="2" y="2" width="106" height="22" rx="11" fill="${pinColor}" stroke="#ffffff" stroke-width="1.5"/>
          <text x="55" y="16" font-family="system-ui, -apple-system, sans-serif" font-size="10" font-weight="900" fill="${textColor}" text-anchor="middle" pointer-events="none" user-select="none">${badgeText}</text>
          <circle cx="55" cy="33" r="5" fill="#ffffff" stroke="#2C2C24" stroke-width="2"/>
        </g>
      </svg>
    `;

    const iconUrl = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svgIcon);
    return {
      url: iconUrl,
      scaledSize: new google.maps.Size(110, 42),
      anchor: new google.maps.Point(55, 33),
    };
  };

  useEffect(() => {
    if (!map || typeof window === 'undefined' || !(window as any).google?.maps) return;
    const google = (window as any).google;

    const marker = new google.maps.Marker({
      position: { lat: vertexRef.current.lat, lng: vertexRef.current.lng },
      map,
      draggable: true,
      title: `${vertexRef.current.label} (Drag to move plot)`,
      zIndex: isPOB ? 1000 : 100,
      icon: buildIcon(),
    });

    markerRef.current = marker;

    const clickListener = marker.addListener('click', () => {
      onClickRef.current();
    });

    const dragStartListener = marker.addListener('dragstart', () => {
      isDraggingSelfRef.current = true;
      dragOriginRef.current = {
        markerLat: vertexRef.current.lat,
        markerLng: vertexRef.current.lng,
        startLat: startCoordRef.current.lat,
        startLng: startCoordRef.current.lng,
      };
      onPlotDragStartRef.current?.();
    });

    const dragListener = marker.addListener('drag', (e: any) => {
      if (!dragOriginRef.current || !e?.latLng) return;
      const dLat = e.latLng.lat() - dragOriginRef.current.markerLat;
      const dLng = e.latLng.lng() - dragOriginRef.current.markerLng;
      onPlotDragRef.current?.({
        lat: dragOriginRef.current.startLat + dLat,
        lng: dragOriginRef.current.startLng + dLng,
      });
    });

    const dragEndListener = marker.addListener('dragend', (e: any) => {
      isDraggingSelfRef.current = false;
      if (dragOriginRef.current && e?.latLng) {
        const dLat = e.latLng.lat() - dragOriginRef.current.markerLat;
        const dLng = e.latLng.lng() - dragOriginRef.current.markerLng;
        onPlotDragEndRef.current?.({
          lat: dragOriginRef.current.startLat + dLat,
          lng: dragOriginRef.current.startLng + dLng,
        });
      }
      dragOriginRef.current = null;
    });

    return () => {
      google.maps.event.removeListener(clickListener);
      google.maps.event.removeListener(dragStartListener);
      google.maps.event.removeListener(dragListener);
      google.maps.event.removeListener(dragEndListener);
      marker.setMap(null);
      markerRef.current = null;
    };
  }, [map]);

  useEffect(() => {
    if (!markerRef.current || isDraggingSelfRef.current) return;
    markerRef.current.setPosition({ lat: vertex.lat, lng: vertex.lng });
  }, [vertex.lat, vertex.lng]);

  useEffect(() => {
    if (!markerRef.current || typeof window === 'undefined' || !(window as any).google?.maps) return;
    markerRef.current.setIcon(buildIcon());
    markerRef.current.setZIndex(isPOB ? 1000 : 100);
    markerRef.current.setTitle(`${vertex.label} (Drag to move plot)`);
  }, [isPOB, color, strokeColor, vertex.label]);

  return null;
}



// Inner Component: Always flies/pans map camera when searching new coordinates or GPS
function MapCameraController({ 
  startCoordinate, 
  geoVertices,
  isDragging,
  isDraggingRef,
}: { 
  startCoordinate: { lat: number; lng: number }; 
  geoVertices: GeographicVertex[]; 
  isDragging: boolean;
  isDraggingRef: React.MutableRefObject<boolean>;
}) {
  const map = useMap();
  const prevCoordRef = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (!map) return;
    if (typeof window === 'undefined' || !(window as any).google?.maps) return;

    const isDifferent = !prevCoordRef.current || 
      Math.abs(prevCoordRef.current.lat - startCoordinate.lat) > 0.000001 ||
      Math.abs(prevCoordRef.current.lng - startCoordinate.lng) > 0.000001;

    if (isDifferent) {
      prevCoordRef.current = { ...startCoordinate };

      // Whenever user searches, clicks GPS, or enters manual coordinates, fly the MAP camera!
      if (!isDragging && !isDraggingRef.current) {
        try {
          if (geoVertices.length >= 2) {
            let north = -90, south = 90, east = -180, west = 180;
            const allCoords = [...geoVertices.map(v => ({ lat: v.lat, lng: v.lng })), startCoordinate];
            allCoords.forEach(c => {
              if (c.lat > north) north = c.lat;
              if (c.lat < south) south = c.lat;
              if (c.lng > east) east = c.lng;
              if (c.lng < west) west = c.lng;
            });

            map.fitBounds({ north, south, east, west }, { top: 15, right: 15, bottom: 15, left: 15 });
            setTimeout(() => {
              try {
                const z = map.getZoom();
                if (z && z < 20) {
                  map.setZoom(Math.min(21, z + 2));
                }
              } catch {
                // ignore
              }
            }, 100);
          } else {
            map.panTo(startCoordinate);
            map.setZoom(20);
          }
        } catch (err) {
          console.warn("Could not pan camera to location:", err);
        }
      }
    }
  }, [map, startCoordinate.lat, startCoordinate.lng, geoVertices.length, isDragging]);

  return null;
}

export function GoogleMapsOverlay({
  lot,
  startCoordinate,
  onUpdateStartCoordinate,
  mapSettings,
  onUpdateMapSettings,
  tiePoint,
  currentTiePointSelection,
  onSelectTiePoint,
  onClearTiePoint,
}: GoogleMapsOverlayProps) {
  const apiKey = (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY || '';
  const [selectedVertex, setSelectedVertex] = useState<GeographicVertex | null>(null);
  const [isDraggingLot, setIsDraggingLot] = useState<boolean>(false);
  const isDraggingLotRef = useRef<boolean>(false);

  // Compute Geographic Vertices (WGS84 Lat/Lng)
  const geoVertices = useMemo(() => {
    return calculateGeographicVertices(lot, startCoordinate);
  }, [lot, startCoordinate]);

  // Path array for Polygon rendering
  const polygonPath = useMemo(() => {
    return geoVertices.map(v => ({ lat: v.lat, lng: v.lng }));
  }, [geoVertices]);

  // Center Lat/Lng calculated from vertices bounding box
  const centerCoord = useMemo(() => {
    if (geoVertices.length === 0) return startCoordinate;
    const latSum = geoVertices.reduce((acc, v) => acc + v.lat, 0);
    const lngSum = geoVertices.reduce((acc, v) => acc + v.lng, 0);
    return {
      lat: latSum / geoVertices.length,
      lng: lngSum / geoVertices.length
    };
  }, [geoVertices, startCoordinate]);

  return (
    <div className="relative w-full h-full min-h-[500px] flex flex-col bg-[#FAF9F5] text-[#2C2C24] overflow-hidden font-sans">
      {/* Main Google Maps Viewport */}
      <div className="flex-1 h-full w-full relative min-h-[500px]">
        {apiKey ? (
          <APIProvider apiKey={apiKey}>
            <Map
              defaultCenter={centerCoord}
              defaultZoom={20}
              maxZoom={22}
              minZoom={1}
              mapTypeId={mapSettings.mapType}
              internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
              className="w-full h-full"
              gestureHandling="greedy"
              disableDefaultUI={false}
            >

              {/* Dynamic Map Layers Controller for Roads, Labels, & POIs */}
              <MapStyleController
                mapType={mapSettings.mapType}
                showRoads={mapSettings.showRoads}
                showLabels={mapSettings.showLabels}
                showLandmarks={mapSettings.showLandmarks}
              />

              {/* Automatic Camera Motion Controller - Always pans map when searching */}
              <MapCameraController
                startCoordinate={startCoordinate}
                geoVertices={geoVertices}
                isDragging={isDraggingLot}
                isDraggingRef={isDraggingLotRef}
              />

              {/* Philippine Cadastral Geodetic Control Monument & Tie-Line */}
              {tiePoint && (
                <>
                  <TiePointMarkerOverlay 
                    tiePoint={tiePoint}
                    onClick={() => {
                      setSelectedVertex({
                        id: tiePoint.id,
                        lat: tiePoint.lat,
                        lng: tiePoint.lng,
                        segmentIndex: -1,
                        label: `Tie Point: ${tiePoint.name} (${tiePoint.code})`
                      });
                    }}
                  />
                  <TieLineOverlay
                    fromCoord={{ lat: tiePoint.lat, lng: tiePoint.lng }}
                    toCoord={startCoordinate}
                  />
                </>
              )}

              {/* Native Polygon Overlay with Drag Support for ENTIRE Lot Plot */}
              <LotPolygonOverlay
                path={polygonPath}
                settings={mapSettings}
                color={lot.color || '#EF4444'}
                onDragStart={() => {
                  isDraggingLotRef.current = true;
                  setIsDraggingLot(true);
                }}
                onDrag={(newCoord) => {
                  onUpdateStartCoordinate?.(newCoord);
                }}
                onDragEnd={(newCoord) => {
                  onUpdateStartCoordinate?.(
                    newCoord,
                    `Plot moved to (${newCoord.lat.toFixed(6)}°, ${newCoord.lng.toFixed(6)}°)`
                  );
                  setTimeout(() => {
                    isDraggingLotRef.current = false;
                    setIsDraggingLot(false);
                  }, 350);
                }}
              />

              {/* Custom Corner Node Overlays */}
              {mapSettings.showCornerMarkers && geoVertices.map((v, i) => {
                const isPOB = i === 0;
                return (
                  <CornerMarkerOverlay
                    key={v.id}
                    vertex={v}
                    isPOB={isPOB}
                    color={lot.color || '#EF4444'}
                    strokeColor={mapSettings.strokeColor}
                    startCoordinate={startCoordinate}
                    onClick={() => setSelectedVertex(v)}
                    onPlotDragStart={() => {
                      isDraggingLotRef.current = true;
                      setIsDraggingLot(true);
                    }}
                    onPlotDrag={(newCoord) => {
                      onUpdateStartCoordinate?.(newCoord);
                    }}
                    onPlotDragEnd={(newCoord) => {
                      onUpdateStartCoordinate?.(
                        newCoord,
                        `Plot moved to (${newCoord.lat.toFixed(6)}°, ${newCoord.lng.toFixed(6)}°)`
                      );
                      setTimeout(() => {
                        isDraggingLotRef.current = false;
                        setIsDraggingLot(false);
                      }, 350);
                    }}
                  />
                );
              })}
            </Map>
          </APIProvider>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-[#EBEBE3] text-[#5A5A40] text-center">
            <Globe className="w-12 h-12 text-[#7A7A6F] mb-3" />
            <h3 className="text-lg font-bold text-[#2C2C24]">Google Maps API Key Required</h3>
            <p className="text-xs text-[#7A7A6F] max-w-md mt-1 font-medium">
              Please ensure your VITE_GOOGLE_MAPS_API_KEY environment variable is configured to view satellite imagery.
            </p>
          </div>
        )}



        {/* Selected Vertex Modal / Callout Card */}
        {selectedVertex && (
          <div className="absolute bottom-6 right-6 bg-[#FAF9F5]/95 border border-[#D6D6CF] p-3.5 rounded-2xl shadow-xl z-30 max-w-xs space-y-2 backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-[#D6D6CF] pb-2">
              <span className="font-bold text-xs text-[#5A5A40] flex items-center gap-1.5 uppercase tracking-wider">
                <MapPin className="w-3.5 h-3.5 text-amber-600" /> {selectedVertex.label}
              </span>
              <button
                onClick={() => setSelectedVertex(null)}
                className="text-[#7A7A6F] hover:text-[#2C2C24] text-xs p-1 rounded-md"
              >
                ✕
              </button>
            </div>
            <div className="text-xs space-y-1 font-mono text-[#2C2C24]">
              <div>Latitude: <span className="font-bold text-[#5A5A40]">{selectedVertex.lat.toFixed(7)}°</span></div>
              <div>Longitude: <span className="font-bold text-[#5A5A40]">{selectedVertex.lng.toFixed(7)}°</span></div>
            </div>
          </div>
        )}

        {/* Sticky Quota Warning Banner per Google Maps skill requirements */}
        <div id="gmp-quota-banner" className="hidden absolute top-0 left-0 right-0 bg-amber-500/95 border-b border-amber-600 text-slate-950 px-4 py-2 text-xs text-center z-40 font-bold shadow-md">
          Google Maps Platform quota reached. If you are the app owner, visit{' '}
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-black hover:text-amber-900"
          >
            maps developer site
          </a>{' '}
          for instructions to update your account.
        </div>
      </div>
    </div>
  );
}
