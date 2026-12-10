import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Copy,
  Cpu,
  Download,
  Navigation,
  Pause,
  Play,
  Radio,
  Terminal,
  Thermometer,
  Usb,
  Zap,
} from 'lucide-react';
import {
  ActiveCase,
  IoTTelemetryPoint,
  MissionStage,
  SimulationScenarioMode,
  SmartContainerTelemetry,
  TrafficJunction,
} from '../types/lifelink';
import { BENGALURU_HOSPITALS } from '../data/seedData';
import { generateEsp32ArduinoFirmware } from '../utils/clinicalMath';
import { SPRING_APPLE } from '../utils/motionConfig';
import { LeafletCorridorMap } from './LeafletCorridorMap';
import { LiveHardwareCorridorPanel } from './LiveHardwareCorridorPanel';

interface LogisticsViewProps {
  activeCases: ActiveCase[];
  selectedCaseId: string;
  onSelectCaseId: (caseId: string) => void;
  routeWaypoints: [number, number][];
  routeDistanceKm: number;
  routingEngine: 'OSRM_LIVE' | 'BLR_ARTERIAL_GRAPH';
  routeProgressRatio: number;
  onScrubProgress: (ratio: number) => void;
  simulationSpeed: 0 | 1 | 2 | 5;
  onChangeSimulationSpeed: (speed: 0 | 1 | 2 | 5) => void;
  onAdvanceMissionStage: (caseId: string, nextStage: MissionStage) => void;
  onRecalculateCustomRoute: (originHospitalId: string, destHospitalId: string) => void;
  junctions: TrafficJunction[];
  v2iActive: boolean;
  ambulancePosition: [number, number];
  baselineEtaSeconds: number;
  liveEtaSeconds: number;
  telemetry: SmartContainerTelemetry;
  onToggleV2I: () => void;
  onToggleJunction: (junctionId: string) => void;
  onSimulateTempAnomaly: () => void;
  onUpdateTelemetryPhysics: (updates: Partial<SmartContainerTelemetry>) => void;
  onFireRestTelemetryPacket: (payload: {
    tempCelsius: number;
    humidityPercent: number;
    lidSealed: boolean;
    shockG: number;
    source: string;
  }) => Promise<void>;
  activeScenario: SimulationScenarioMode;
  onTriggerScenario: (scenario: SimulationScenarioMode) => void;
  isRerouted?: boolean;
  blockedRouteWaypoints?: [number, number][];
  ischemicBufferMinutes?: number;
  onHardwareOnlineChange?: (online: boolean) => void;
}

const MISSION_STAGES: { id: MissionStage; label: string }[] = [
  { id: 'DISPATCHED', label: '01. Dispatched' },
  { id: 'EN_ROUTE_CORRIDOR', label: '02. En Route' },
  { id: 'ARRIVED_AT_HOSPITAL', label: '03. Arrived' },
  { id: 'IN_SURGERY_OR', label: '04. In OR' },
  { id: 'TRANSPLANT_COMPLETED', label: '05. Complete' },
];

function formatEtaClock(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

export const LogisticsView: React.FC<LogisticsViewProps> = ({
  activeCases,
  selectedCaseId,
  onSelectCaseId,
  routeWaypoints,
  routeDistanceKm,
  routingEngine,
  routeProgressRatio,
  onScrubProgress,
  simulationSpeed,
  onChangeSimulationSpeed,
  onAdvanceMissionStage,
  onRecalculateCustomRoute,
  junctions,
  v2iActive,
  ambulancePosition,
  baselineEtaSeconds,
  liveEtaSeconds,
  telemetry,
  onToggleV2I,
  onToggleJunction,
  onSimulateTempAnomaly,
  onUpdateTelemetryPhysics,
  onFireRestTelemetryPacket,
  isRerouted = false,
  blockedRouteWaypoints,
  onHardwareOnlineChange,
}) => {
  const [secondaryTab, setSecondaryTab] = useState<'ROUTING' | 'CRYO'>('ROUTING');
  const [hardwareTab, setHardwareTab] = useState<'PHYSICS' | 'WEBHOOK' | 'WEBSERIAL'>('PHYSICS');
  const [originHospId, setOriginHospId] = useState<string>('HOSP-APOLLO');
  const [destHospId, setDestHospId] = useState<string>('HOSP-JAYADEVA');

  const [webhookTemp, setWebhookTemp] = useState<number>(4.2);
  const [webhookHumidity, setWebhookHumidity] = useState<number>(96);
  const [webhookStatusMsg, setWebhookStatusMsg] = useState<string>('');
  const [copiedCurl, setCopiedCurl] = useState<boolean>(false);

  const [usbStatus, setUsbStatus] = useState<string>(
    'Standby — Plug an ESP32/Arduino via USB (115200 baud)'
  );
  const [usbConnected, setUsbConnected] = useState<boolean>(false);

  const currentCase =
    activeCases.find((c) => c.id === selectedCaseId) || activeCases[0];
  const currentStage: MissionStage = currentCase?.missionStage || 'EN_ROUTE_CORRIDOR';
  const currentStageIdx = MISSION_STAGES.findIndex((s) => s.id === currentStage);

  const sparklinePoints = (Array.isArray(telemetry.history) ? telemetry.history : [])
    .map((pt: IoTTelemetryPoint, idx: number) => {
      const len = Math.max(1, (telemetry.history?.length || 1) - 1);
      const x = (idx / len) * 280;
      const clamped = Math.max(0, Math.min(14, pt.tempCelsius));
      const y = 64 - (clamped / 14) * 54;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const isAnomaly =
    telemetry.anomalyActive || telemetry.tempCelsius > 8.0 || !telemetry.lidSealed;

  const liveEndpointUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/telemetry/ingest`
      : 'http://localhost:3000/api/telemetry/ingest';

  const curlCommand = `curl -X POST "${liveEndpointUrl}" -H "Content-Type: application/json" -d '{"tempCelsius":${webhookTemp},"humidityPercent":${webhookHumidity},"lidSealed":true,"shockG":0.08,"source":"ESP32-LIVE"}'`;

  const handleCopyCurl = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(curlCommand);
      setCopiedCurl(true);
      setTimeout(() => setCopiedCurl(false), 2000);
    }
  };

  const handleDownloadArduinoSketch = () => {
    const code = generateEsp32ArduinoFirmware(liveEndpointUrl);
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'asip143_esp32_dht22_firmware.ino');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleConnectWebSerial = async () => {
    const nav = navigator as unknown as {
      serial?: {
        requestPort: () => Promise<{
          open: (opts: { baudRate: number }) => Promise<void>;
          readable?: ReadableStream<Uint8Array>;
        }>;
      };
    };

    if (!nav.serial) {
      setUsbStatus(
        'WebSerial requires Chrome or Edge on Desktop. Use Physics or REST Webhook here.'
      );
      return;
    }

    try {
      setUsbStatus('Requesting USB COM/ttyUSB port permission...');
      const port = await nav.serial.requestPort();
      await port.open({ baudRate: 115200 });
      setUsbConnected(true);
      setUsbStatus('Connected to ESP32 over USB Serial (115200 baud)');

      if (port.readable) {
        const reader = port.readable.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value) {
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';
            for (const line of lines) {
              const trimmed = line.trim();
              if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
                try {
                  const parsed = JSON.parse(trimmed);
                  await onFireRestTelemetryPacket({
                    tempCelsius: Number(parsed.tempCelsius ?? parsed.temp ?? 4.2),
                    humidityPercent: Number(parsed.humidityPercent ?? parsed.humidity ?? 96),
                    lidSealed: parsed.lidSealed !== false,
                    shockG: Number(parsed.shockG ?? 0.08),
                    source: 'USB-WEBSERIAL-ESP32',
                  });
                } catch {
                  // Ignore partial serial line
                }
              }
            }
          }
        }
      }
    } catch (err) {
      setUsbConnected(false);
      setUsbStatus(
        `USB Serial closed (${err instanceof Error ? err.message : 'Cancelled'}).`
      );
    }
  };

  const selectableHospitals = BENGALURU_HOSPITALS.filter((h) => !h.isFallbackCenter);
  const routeTitle = currentCase
    ? `${currentCase.sourceHospital} → ${currentCase.destinationHospital} · ${currentCase.organCode}`
    : 'Apollo Bannerghatta → Sri Jayadeva Institute · #309 Heart';

  return (
    <div className="space-y-6">
      {/* FLAGSHIP HARDWARE DECK: Top Hero Banner + 2-Col Hardware Cards + Bottom Event Feed */}
      <LiveHardwareCorridorPanel
        routeTitle={routeTitle}
        routeDistanceKm={routeDistanceKm}
        liveEtaLabel={formatEtaClock(liveEtaSeconds)}
        onHardwareOnlineChange={onHardwareOnlineChange}
      />

      {/* SECONDARY CORRIDOR CONSOLE: Clean Segmented Tabs (Street Routing & V2I | Cryo-Vault) */}
      <section className="command-surface rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200/80 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3 bg-zinc-50/60 dark:bg-zinc-900/35">
          <div
            role="tablist"
            aria-label="Corridor Secondary Modules"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/[0.08]"
          >
            {(
              [
                { id: 'ROUTING', label: 'Street Routing & V2I', icon: Navigation },
                { id: 'CRYO', label: 'Cryo-Vault Telemetry', icon: Thermometer },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = secondaryTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSecondaryTab(tab.id)}
                  className={`relative px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-zinc-950 dark:text-white font-semibold'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="corridor-subtab-pill"
                      transition={SPRING_APPLE}
                      className="absolute inset-0 rounded-lg bg-white dark:bg-zinc-800 shadow-xs border border-zinc-200/70 dark:border-white/[0.08]"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <Icon className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{tab.label}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {secondaryTab === 'ROUTING' ? (
              <button
                type="button"
                data-testid="activate-v2i-btn"
                onClick={onToggleV2I}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  v2iActive
                    ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                    : 'bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                {v2iActive ? 'V2I Corridor Active (-35% ETA)' : 'Preempt 4 Corridor Signals'}
              </button>
            ) : (
              <button
                type="button"
                data-testid="simulate-temp-anomaly-btn"
                onClick={onSimulateTempAnomaly}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  isAnomaly
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                }`}
              >
                {isAnomaly ? 'Restore Nominal 4.2 °C' : 'Test Thermal Excursion'}
              </button>
            )}
          </div>
        </div>

        {secondaryTab === 'ROUTING' ? (
          <div className="p-5 sm:p-6 space-y-6">
            {/* Case Selector & OSRM Route Calculator */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-zinc-200/80 dark:border-white/[0.08]">
              <div className="flex flex-wrap items-center gap-2">
                {activeCases.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCaseId(c.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-colors cursor-pointer ${
                      c.id === currentCase?.id
                        ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-semibold'
                        : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                    }`}
                  >
                    {c.caseNumber} · {c.organCode}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  aria-label="Origin Hospital"
                  value={originHospId}
                  onChange={(e) => setOriginHospId(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/[0.08] text-xs text-zinc-900 dark:text-white"
                >
                  {selectableHospitals.map((h) => (
                    <option key={h.id} value={h.id}>
                      From: {h.shortName}
                    </option>
                  ))}
                </select>
                <span className="text-zinc-400">→</span>
                <select
                  aria-label="Destination Hospital"
                  value={destHospId}
                  onChange={(e) => setDestHospId(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/[0.08] text-xs text-zinc-900 dark:text-white"
                >
                  {selectableHospitals.map((h) => (
                    <option key={h.id} value={h.id}>
                      To: {h.shortName}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  data-testid="calculate-osrm-route-btn"
                  onClick={() => onRecalculateCustomRoute(originHospId, destHospId)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-950 text-xs font-semibold cursor-pointer"
                >
                  <Navigation className="w-3 h-3" />
                  Route
                </button>
              </div>
            </div>

            {/* Map + 4-Junction Matrix */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                    GPS [{ambulancePosition[0].toFixed(4)}, {ambulancePosition[1].toFixed(4)}] ·{' '}
                    {Math.round(routeProgressRatio * 100)}% of {routeDistanceKm} km ({routingEngine})
                  </div>
                  <div className="flex items-center gap-4 font-mono tabular-nums">
                    <span className={v2iActive ? 'line-through text-zinc-400' : 'text-zinc-600 dark:text-zinc-300'}>
                      Base {formatEtaClock(baselineEtaSeconds)}
                    </span>
                    <span
                      data-testid="logistics-live-eta"
                      className="text-base font-bold text-emerald-600 dark:text-emerald-400"
                    >
                      ETA {formatEtaClock(liveEtaSeconds)}
                    </span>
                  </div>
                </div>

                <LeafletCorridorMap
                  mode="mission-control"
                  ambulancePosition={ambulancePosition}
                  routeWaypoints={routeWaypoints}
                  blockedRouteWaypoints={blockedRouteWaypoints}
                  isRerouted={isRerouted}
                  originHospitalName={currentCase?.sourceHospital}
                  destinationHospitalName={currentCase?.destinationHospital}
                  junctions={junctions}
                  v2iActive={v2iActive}
                  heightClass="h-80 sm:h-96"
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-1.5">
                    {([0, 1, 2, 5] as const).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        data-testid={`sim-speed-${spd}`}
                        onClick={() => onChangeSimulationSpeed(spd)}
                        className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                          simulationSpeed === spd
                            ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                            : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {spd === 0 ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        {spd === 0 ? 'Hold' : `${spd}x`}
                      </button>
                    ))}
                  </div>
                  <input
                    type="range"
                    aria-label="Scrub Ambulance Route Progress"
                    min={0}
                    max={100}
                    value={Math.round(routeProgressRatio * 100)}
                    onChange={(e) => onScrubProgress(Number(e.target.value) / 100)}
                    className="flex-1 min-w-[160px] accent-emerald-500 cursor-pointer"
                  />
                </div>
              </div>

              <div className="lg:col-span-5 space-y-3" data-testid="v2i-junctions-list">
                <div className="text-xs font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  4 Corridor Junctions · 500m Geofence
                </div>
                <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.08] rounded-xl border border-zinc-200/80 dark:border-white/[0.08] overflow-hidden">
                  {junctions.map((j) => {
                    const isGreen = j.signalState === 'GREEN';
                    const isAmber = j.signalState === 'AMBER';
                    const distMeters = j.distanceToAmbulanceMeters ?? 850;
                    return (
                      <div
                        key={j.id}
                        data-testid={`junction-card-${j.id}`}
                        className="p-4 flex items-center justify-between gap-3 bg-zinc-50/50 dark:bg-zinc-900/40"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-950 dark:text-white">
                            <span className="truncate">{j.name}</span>
                            <span className="font-mono text-zinc-400">{j.code}</span>
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400 mt-0.5">
                            {distMeters}m · {isGreen ? 'Queue Cleared' : `${j.vehicleQueueCount} vehicles`}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0 font-mono text-xs">
                          <span
                            data-testid={`junction-state-${j.id}`}
                            className={`font-semibold ${
                              isGreen
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : isAmber
                                  ? 'text-amber-500 dark:text-amber-400'
                                  : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            ● {j.signalState}
                          </span>
                          <button
                            type="button"
                            onClick={() => onToggleJunction(j.id)}
                            className="text-[11px] text-zinc-500 hover:text-zinc-950 dark:hover:text-white underline cursor-pointer"
                          >
                            {isGreen ? 'Reset' : 'Preempt'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Compact Mission Stage Stepper */}
                <div className="pt-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2">
                    Mission Stage
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {MISSION_STAGES.map((stage, idx) => {
                      const isCurrent = idx === currentStageIdx;
                      const isDone = idx < currentStageIdx;
                      return (
                        <button
                          key={stage.id}
                          type="button"
                          data-testid={`mission-stage-${stage.id}`}
                          onClick={() =>
                            currentCase && onAdvanceMissionStage(currentCase.id, stage.id)
                          }
                          className={`px-2 py-2 rounded-lg text-[10px] font-mono font-semibold text-center transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-emerald-500 text-zinc-950'
                              : isDone
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-500'
                          }`}
                        >
                          {stage.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div data-testid="smart-container-iot-panel" className="divide-y divide-zinc-200/80 dark:divide-white/[0.08]">
            {/* 4-Metric Cryo Readout */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 dark:divide-white/[0.08]">
              <div className="p-5 space-y-2">
                <div className="flex justify-between text-xs text-zinc-500">
                  <span>Core Temp</span>
                  <span className="font-mono">Target {telemetry.targetTempCelsius} °C</span>
                </div>
                <div
                  data-testid="iot-temp-value"
                  className={`text-3xl font-mono font-bold tabular-nums ${
                    isAnomaly ? 'text-rose-500' : 'text-zinc-950 dark:text-white'
                  }`}
                >
                  {telemetry.tempCelsius.toFixed(1)} °C
                </div>
                <svg className="w-full h-12 overflow-visible" viewBox="0 0 280 68">
                  <polyline
                    fill="none"
                    stroke={isAnomaly ? '#ef4444' : '#10b981'}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={sparklinePoints}
                  />
                </svg>
              </div>

              <div className="p-5 space-y-3">
                <div className="text-xs text-zinc-500">Chamber Humidity (DHT22)</div>
                <div className="text-3xl font-mono font-bold tabular-nums text-zinc-950 dark:text-white">
                  {telemetry.humidityPercent}% RH
                </div>
                <div className="w-full h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-sky-500"
                    style={{ width: `${telemetry.humidityPercent}%` }}
                  />
                </div>
              </div>

              <div className="p-5 space-y-3">
                <div className="flex justify-between text-xs text-zinc-500">
                  <span>Cryo-Battery</span>
                  <span className="font-mono">PWM {telemetry.peltierPwmPercent ?? 78}%</span>
                </div>
                <div className="text-3xl font-mono font-bold tabular-nums text-zinc-950 dark:text-white">
                  {telemetry.batteryPercent}%
                </div>
                <div className="w-full h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500"
                    style={{ width: `${telemetry.batteryPercent}%` }}
                  />
                </div>
              </div>

              <div className="p-5 space-y-2">
                <div className="text-xs text-zinc-500">Hermetic Lid & Shock</div>
                <div
                  data-testid="iot-lid-status"
                  className={`text-2xl font-mono font-bold ${
                    telemetry.lidSealed ? 'text-emerald-500' : 'text-rose-500'
                  }`}
                >
                  {telemetry.lidSealed ? 'SEALED' : 'BREACH'}
                </div>
                <div className="text-xs font-mono tabular-nums text-zinc-500">
                  Shock: {telemetry.shockG.toFixed(2)} G · {telemetry.lastPacketSource}
                </div>
              </div>
            </div>

            {/* Hardware Bridge Mode Controls */}
            <div className="p-5 bg-zinc-50/60 dark:bg-zinc-900/35 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'PHYSICS' as const, label: 'Thermal Physics', icon: Cpu },
                  { id: 'WEBHOOK' as const, label: 'REST Webhook & .ino', icon: Terminal },
                  { id: 'WEBSERIAL' as const, label: 'USB WebSerial', icon: Usb },
                ].map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setHardwareTab(m.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                        hardwareTab === m.id
                          ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-semibold'
                          : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {hardwareTab === 'PHYSICS' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center text-xs">
                  <button
                    type="button"
                    data-testid="toggle-lid-seal-btn"
                    onClick={() =>
                      onUpdateTelemetryPhysics({
                        lidSealed: !telemetry.lidSealed,
                        anomalyActive: telemetry.lidSealed,
                        lastPacketSource: 'HALL-SENSOR-OVERRIDE',
                      })
                    }
                    className={`py-2.5 px-3 rounded-lg font-mono font-semibold border cursor-pointer ${
                      telemetry.lidSealed
                        ? 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-white'
                        : 'bg-rose-600 border-rose-600 text-white'
                    }`}
                  >
                    {telemetry.lidSealed ? 'Simulate Lid Breach' : 'Seal Container Lid'}
                  </button>

                  <div className="space-y-1">
                    <div className="flex justify-between font-mono">
                      <span>Peltier PWM</span>
                      <span>{telemetry.peltierPwmPercent ?? 78}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={telemetry.peltierPwmPercent ?? 78}
                      onChange={(e) =>
                        onUpdateTelemetryPhysics({
                          peltierPwmPercent: Number(e.target.value),
                          peltierActive: Number(e.target.value) > 0,
                          lastPacketSource: 'PELTIER-PWM-CTRL',
                        })
                      }
                      className="w-full accent-emerald-500 cursor-pointer"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTelemetryPhysics({
                        shockG: 1.85,
                        lastPacketSource: 'ADXL345-SHOCK-SPIKE',
                      })
                    }
                    className="py-2.5 px-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/[0.08] font-mono font-semibold text-zinc-900 dark:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                    Inject 1.85G Impulse
                  </button>
                </div>
              )}

              {hardwareTab === 'WEBHOOK' && (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center gap-2 bg-zinc-950 text-zinc-100 p-3 rounded-xl font-mono text-[11px] overflow-x-auto border border-white/[0.08]">
                    <code className="flex-1 whitespace-nowrap">{curlCommand}</code>
                    <button
                      type="button"
                      onClick={handleCopyCurl}
                      className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-white shrink-0 cursor-pointer inline-flex items-center gap-1"
                    >
                      {copiedCurl ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      {copiedCurl ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      type="number"
                      step={0.1}
                      value={webhookTemp}
                      onChange={(e) => setWebhookTemp(Number(e.target.value))}
                      aria-label="Webhook Temperature"
                      className="w-24 px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/[0.08] font-mono"
                    />
                    <input
                      type="number"
                      value={webhookHumidity}
                      onChange={(e) => setWebhookHumidity(Number(e.target.value))}
                      aria-label="Webhook Humidity"
                      className="w-24 px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/[0.08] font-mono"
                    />
                    <button
                      type="button"
                      data-testid="fire-rest-packet-btn"
                      onClick={async () => {
                        await onFireRestTelemetryPacket({
                          tempCelsius: webhookTemp,
                          humidityPercent: webhookHumidity,
                          lidSealed: true,
                          shockG: 0.08,
                          source: 'HTTP-REST-INGEST',
                        });
                        setWebhookStatusMsg(`Ingested ${webhookTemp.toFixed(1)} °C`);
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 font-semibold cursor-pointer"
                    >
                      Send Test Packet
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadArduinoSketch}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download .ino
                    </button>
                    {webhookStatusMsg && (
                      <span className="font-mono text-emerald-500">{webhookStatusMsg}</span>
                    )}
                  </div>
                </div>
              )}

              {hardwareTab === 'WEBSERIAL' && (
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="font-mono text-zinc-500 dark:text-zinc-400">{usbStatus}</span>
                  <button
                    type="button"
                    onClick={handleConnectWebSerial}
                    className={`px-4 py-2 rounded-lg font-semibold inline-flex items-center gap-2 cursor-pointer ${
                      usbConnected
                        ? 'bg-emerald-500 text-zinc-950'
                        : 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    }`}
                  >
                    <Usb className="w-4 h-4" />
                    {usbConnected ? 'USB Connected (115200)' : 'Connect USB Serial'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
