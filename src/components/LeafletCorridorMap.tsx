import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { BENGALURU_HOSPITALS, CORRIDOR_WAYPOINTS } from '../data/seedData';
import { HospitalHub, TrafficJunction } from '../types/lifelink';

interface LeafletCorridorMapProps {
  mode: 'mini' | 'hospital-picker' | 'mission-control';
  ambulancePosition?: [number, number];
  routeWaypoints?: [number, number][];
  blockedRouteWaypoints?: [number, number][];
  isRerouted?: boolean;
  originHospitalName?: string;
  destinationHospitalName?: string;
  junctions?: TrafficJunction[];
  v2iActive?: boolean;
  selectedHospitalName?: string;
  onSelectHospital?: (hospital: HospitalHub) => void;
  heightClass?: string;
}

export const LeafletCorridorMap: React.FC<LeafletCorridorMapProps> = ({
  mode,
  ambulancePosition = [12.905, 77.5965],
  routeWaypoints,
  blockedRouteWaypoints,
  isRerouted = false,
  originHospitalName,
  destinationHospitalName,
  junctions = [],
  v2iActive = false,
  selectedHospitalName,
  onSelectHospital,
  heightClass = 'h-72',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectHospitalRef = useRef(onSelectHospital);
  onSelectHospitalRef.current = onSelectHospital;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      mode === 'hospital-picker'
        ? [12.898, 77.615]
        : mode === 'mini'
        ? [12.906, 77.596]
        : [12.918, 77.594];
    const initialZoom = mode === 'mini' ? 13 : mode === 'hospital-picker' ? 11 : 13;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      zoomControl: mode !== 'mini',
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      className: 'clinical-map-tiles',
      attribution: '&copy; OpenStreetMap · OSRM & ASIP_143 GIS',
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layerGroup;

    setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, [mode]);

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = markersLayerRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    const activePolyline =
      routeWaypoints && routeWaypoints.length >= 2 ? routeWaypoints : CORRIDOR_WAYPOINTS;

    // 1. Draw OSRM / Corridor Polyline (and Congested Bottleneck Route if Silk Board Reroute is active)
    if (mode === 'mini' || mode === 'mission-control') {
      if (isRerouted && blockedRouteWaypoints && blockedRouteWaypoints.length >= 2) {
        L.polyline(blockedRouteWaypoints, {
          color: '#e11d48',
          weight: 3.5,
          opacity: 0.75,
          dashArray: '6, 8',
        }).addTo(layerGroup);

        const bottleneckCoord =
          blockedRouteWaypoints[Math.floor(blockedRouteWaypoints.length / 2)] || [12.9172, 77.6228];
        const bottleneckIcon = L.divIcon({
          className: 'custom-bottleneck-marker',
          html: `<div style="
            display:inline-flex;
            align-items:center;
            gap:4px;
            padding:2px 7px;
            border-radius:6px;
            background:#9f1239;
            border:1.5px solid #fda4af;
            color:#ffffff;
            font-family:'IBM Plex Mono',monospace;
            font-size:10px;
            font-weight:700;
            white-space:nowrap;
            box-shadow:0 3px 10px rgba(225,29,72,0.55);
          ">
            <span>⚠ SILK BOARD BOTTLENECK (BYPASSED)</span>
          </div>`,
          iconSize: [210, 22],
          iconAnchor: [105, 11],
        });
        L.marker(bottleneckCoord, { icon: bottleneckIcon }).addTo(layerGroup);
      }

      const corridorColor = isRerouted ? '#059669' : v2iActive ? '#059669' : '#2563eb';
      L.polyline(activePolyline, {
        color: corridorColor,
        weight: v2iActive || isRerouted ? 5 : 4,
        opacity: 0.94,
        dashArray: v2iActive || isRerouted ? undefined : '8, 6',
      }).addTo(layerGroup);
    }

    // 2. Render Bengaluru Hospital Markers
    const hospitalsToRender =
      mode === 'hospital-picker'
        ? BENGALURU_HOSPITALS.filter((h) => !h.isFallbackCenter)
        : mode === 'mini'
        ? BENGALURU_HOSPITALS.filter(
            (h) =>
              h.id === 'HOSP-APOLLO' ||
              h.id === 'HOSP-JAYADEVA' ||
              h.name === originHospitalName ||
              h.name === destinationHospitalName
          )
        : BENGALURU_HOSPITALS;

    hospitalsToRender.forEach((hospital) => {
      const isSelected =
        selectedHospitalName === hospital.name ||
        originHospitalName === hospital.name ||
        destinationHospitalName === hospital.name;
      const bg = hospital.isFallbackCenter
        ? '#f59e0b'
        : isSelected
        ? '#059669'
        : '#0f172a';
      const borderColor = hospital.isFallbackCenter
        ? '#fbbf24'
        : isSelected
        ? '#ffffff'
        : '#10b981';
      const textColor = hospital.isFallbackCenter ? '#090d16' : '#f8fafc';

      const icon = L.divIcon({
        className: 'custom-hospital-marker',
        html: `<div style="
          display:inline-flex;
          align-items:center;
          gap:4px;
          padding:3px 8px;
          border-radius:6px;
          background:${bg};
          border:1.5px solid ${borderColor};
          color:${textColor};
          font-family:'IBM Plex Mono',monospace;
          font-size:10px;
          font-weight:700;
          white-space:nowrap;
          box-shadow:0 4px 12px rgba(0,0,0,0.45);
          cursor:pointer;
        ">
          <span style="color:#34d399;">✚</span>
          <span>${hospital.shortName}</span>
        </div>`,
        iconSize: [112, 24],
        iconAnchor: [56, 12],
      });

      const marker = L.marker(hospital.coordinates, { icon }).addTo(layerGroup);
      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.4;">
          <div style="font-weight:700;color:#059669;">${hospital.name}</div>
          <div style="font-size:11px;">${hospital.zone}</div>
          <div style="font-family:monospace;font-size:10px;margin-top:4px;color:#64748b;">
            [${hospital.coordinates[0].toFixed(4)}, ${hospital.coordinates[1].toFixed(4)}] · ${hospital.traumaLevel}
          </div>
        </div>`
      );

      if (mode === 'hospital-picker') {
        marker.on('click', () => {
          if (onSelectHospitalRef.current) {
            onSelectHospitalRef.current(hospital);
          }
        });
      }
    });

    // 3. Render V2I Traffic Signal Junctions + 500m Preemption Geofence Ring
    if ((mode === 'mission-control' || mode === 'mini') && junctions.length > 0) {
      junctions.forEach((junc) => {
        const signalHex =
          junc.signalState === 'GREEN'
            ? '#10b981'
            : junc.signalState === 'AMBER'
            ? '#f59e0b'
            : '#f43f5e';

        if (mode === 'mission-control' && (junc.distanceToAmbulanceMeters ?? 9999) <= 500) {
          L.circle(junc.coordinates, {
            radius: 500,
            color: signalHex,
            weight: 1.5,
            fillColor: signalHex,
            fillOpacity: 0.12,
            dashArray: '4, 4',
          }).addTo(layerGroup);
        }

        if (mode === 'mini') {
          const dotIcon = L.divIcon({
            className: 'custom-junction-dot',
            html: `<div style="
              width:12px;
              height:12px;
              border-radius:999px;
              background:${signalHex};
              border:2px solid #090d16;
              box-shadow:0 0 8px ${signalHex};
            " title="${junc.name}: ${junc.signalState}"></div>`,
            iconSize: [12, 12],
            iconAnchor: [6, 6],
          });
          L.marker(junc.coordinates, { icon: dotIcon }).addTo(layerGroup);
          return;
        }

        const distTag =
          typeof junc.distanceToAmbulanceMeters === 'number'
            ? ` · ${junc.distanceToAmbulanceMeters}m`
            : '';

        const juncIcon = L.divIcon({
          className: 'custom-junction-marker',
          html: `<div style="
            display:inline-flex;
            align-items:center;
            gap:5px;
            padding:2px 7px;
            border-radius:6px;
            background:#090d16;
            border:1.5px solid ${signalHex};
            color:#f8fafc;
            font-family:'IBM Plex Mono',monospace;
            font-size:10px;
            font-weight:600;
            white-space:nowrap;
            box-shadow:0 2px 10px rgba(0,0,0,0.5);
          ">
            <span style="width:7px;height:7px;border-radius:999px;background:${signalHex};display:inline-block;"></span>
            <span>${junc.name}${distTag}</span>
          </div>`,
          iconSize: [148, 22],
          iconAnchor: [74, 11],
        });

        L.marker(junc.coordinates, { icon: juncIcon })
          .bindPopup(
            `<div style="font-size:12px;">
              <div style="font-weight:700;color:${signalHex};">${junc.name} (${junc.code})</div>
              <div style="font-size:11px;">State: <b>${junc.signalState}</b> ${
              junc.preempted ? '· V2I PREEMPTED' : '· Standard Cycle'
            }</div>
              <div style="font-size:10px;font-family:monospace;color:#64748b;">Distance to Unit 4: ${
                junc.distanceToAmbulanceMeters ?? '--'
              }m · Queue: ${junc.vehicleQueueCount} vehicles</div>
            </div>`
          )
          .addTo(layerGroup);
      });
    }

    // 4. Render Live Unit 4 Ambulance Marker + 500m V2I Transponder Radius
    if (mode === 'mini' || mode === 'mission-control') {
      if (mode === 'mission-control' && v2iActive) {
        L.circle(ambulancePosition, {
          radius: 500,
          color: '#059669',
          weight: 1.5,
          fillColor: '#10b981',
          fillOpacity: 0.08,
        }).addTo(layerGroup);
      }

      const ambIcon = L.divIcon({
        className: 'custom-ambulance-marker',
        html: `<div style="
          display:inline-flex;
          align-items:center;
          gap:5px;
          padding:4px 9px;
          border-radius:8px;
          background:#e11d48;
          border:2px solid #ffffff;
          color:#ffffff;
          font-family:'IBM Plex Mono',monospace;
          font-size:11px;
          font-weight:700;
          white-space:nowrap;
          box-shadow:0 4px 16px rgba(225,29,72,0.65);
        ">
          <span>🚑 UNIT 4</span>
        </div>`,
        iconSize: [86, 28],
        iconAnchor: [43, 14],
      });

      const ambMarker = L.marker(ambulancePosition, {
        icon: ambIcon,
        zIndexOffset: 1000,
      }).addTo(layerGroup);

      ambMarker.bindPopup(
        `<div style="font-size:12px;">
          <div style="font-weight:700;color:#059669;">Unit 4 · KA-05-MG-9143</div>
          <div style="font-size:11px;">500m C-V2X Preemption Transponder Active</div>
          <div style="font-size:10px;font-family:monospace;color:#64748b;">[${ambulancePosition[0].toFixed(
            4
          )}, ${ambulancePosition[1].toFixed(4)}]</div>
        </div>`
      );
    }
  }, [
    mode,
    junctions,
    v2iActive,
    selectedHospitalName,
    ambulancePosition,
    routeWaypoints,
    blockedRouteWaypoints,
    isRerouted,
    originHospitalName,
    destinationHospitalName,
  ]);

  return (
    <div
      className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800`}
    >
      <div
        ref={containerRef}
        data-testid={`leaflet-map-${mode}`}
        className="w-full h-full z-0"
      />
    </div>
  );
};
