import React, { useState } from 'react';
import {
  Play,
  Pause,
  CheckCircle2,
  Cpu,
  Usb,
  Terminal,
  Download,
  Copy,
  Check,
  Navigation,
  Zap,
  AlertTriangle,
  Radio,
  Route,
  Thermometer,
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
import { LeafletCorridorMap } from './LeafletCorridorMap';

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
}

const MISSION_STAGES: { id: MissionStage; label: string }[] = [
  { id: 'DISPATCHED', label: '01. Dispatched' },
  { id: 'EN_ROUTE_CORRIDOR', label: '02. En Route Corridor' },
  { id: 'ARRIVED_AT_HOSPITAL', label: '03. Arrived at Hospital' },
  { id: 'IN_SURGERY_OR', label: '04. In Surgery OR' },
  { id: 'TRANSPLANT_COMPLETED', label: '05. Transplant Complete' },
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
  activeScenario,
  onTriggerScenario,
  isRerouted = false,
  blockedRouteWaypoints,
  ischemicBufferMinutes = 194,
}) => {
  const [hardwareTab, setHardwareTab] = useState<'PHYSICS' | 'WEBHOOK' | 'WEBSERIAL'>('PHYSICS');
  const [originHospId, setOriginHospId] = useState<string>('HOSP-APOLLO');
  const [destHospId, setDestHospId] = useState<string>('HOSP-JAYADEVA');

  // Webhook Tester Controls
  const [webhookTemp, setWebhookTemp] = useState<number>(4.2);
  const [webhookHumidity, setWebhookHumidity] = useState<number>(96);
  const [webhookLidSealed, setWebhookLidSealed] = useState<boolean>(true);
  const [webhookStatusMsg, setWebhookStatusMsg] = useState<string>('');
  const [copiedCurl, setCopiedCurl] = useState<boolean>(false);
  const [showArduinoCode, setShowArduinoCode] = useState<boolean>(false);

  // WebSerial USB State
  const [usbStatus, setUsbStatus] = useState<string>(
    'Standby — Plug an ESP32/Arduino via USB and click Connect (115200 baud)'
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

  const curlCommand = `curl -X POST "${liveEndpointUrl}" -H "Content-Type: application/json" -d '{"tempCelsius":${webhookTemp},"humidityPercent":${webhookHumidity},"lidSealed":${webhookLidSealed},"shockG":0.08,"source":"COLLEGE-VIVA-TERMINAL"}'`;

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
        'WebSerial requires Chrome or Edge on Desktop. Use Mode 01 (Physics) or Mode 02 (REST Webhook) in this browser.'
      );
      return;
    }

    try {
      setUsbStatus('Requesting USB COM/ttyUSB port permission...');
      const port = await nav.serial.requestPort();
      await port.open({ baudRate: 115200 });
      setUsbConnected(true);
      setUsbStatus('Connected to ESP32 over USB Serial (115200 baud) — Streaming JSON packets...');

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
        `USB Serial port not selected or closed (${err instanceof Error ? err.message : 'Cancelled'}).`
      );
    }
  };

  const selectableHospitals = BENGALURU_HOSPITALS.filter((h) => !h.isFallbackCenter);

  return (
    <div className="space-y-8">
      {/* Top Section Header & Primary Hardware/V2I Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-neutral-500 dark:text-neutral-400">
            <span>04. Transport Logistics & V2I Green Corridor VAC Mission Control</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
              ● {routingEngine === 'OSRM_LIVE' ? 'OSRM Street Routing Active' : 'BLR Arterial Graph Active'} ({routeDistanceKm} km)
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-neutral-950 dark:text-white mt-1">
            {currentCase
              ? `${currentCase.sourceHospital} → ${currentCase.destinationHospital} (${currentCase.organCode})`
              : 'Bengaluru South Corridor: Apollo Bannerghatta → Sri Jayadeva Institute'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            data-testid="activate-v2i-btn"
            onClick={onToggleV2I}
            className={`px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              v2iActive
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200'
            }`}
          >
            {v2iActive
              ? 'Automated Green Corridor (V2I) Active (-35% ETA)'
              : 'Activate Automated Green Corridor (V2I)'}
          </button>

          <button
            type="button"
            data-testid="simulate-temp-anomaly-btn"
            onClick={onSimulateTempAnomaly}
            className={`px-4 py-2.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
              isAnomaly
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-white dark:bg-neutral-900 border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800'
            }`}
          >
            {isAnomaly ? 'Restore Nominal 4.2 °C Loop' : 'Simulate Temp Anomaly'}
          </button>
        </div>
      </div>

      {/* Live Demo Scenario & Fault-Injection Bar ("Simulation Mode") */}
      <section
        data-testid="logistics-simulation-mode-bar"
        className="bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              ● Simulation Mode · Live Evaluator Scenario &amp; Fault-Injection Bar
            </span>
            <span className="text-xs text-neutral-500">
              Click any test state to dynamically inject telemetry, corridor rerouting, and V2I preemption alerts
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono">
            <span className="text-neutral-500">
              Ischemic Viability Buffer:{' '}
              <strong
                data-testid="ischemic-buffer-readout"
                className={
                  isRerouted
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : isAnomaly
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-neutral-900 dark:text-white'
                }
              >
                {ischemicBufferMinutes} min remaining
              </strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Scenario 1: Nominal VAC Cruise */}
          <button
            type="button"
            data-testid="scenario-nominal-vac"
            onClick={() => onTriggerScenario('NOMINAL_VAC_CRUISE')}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
              activeScenario === 'NOMINAL_VAC_CRUISE'
                ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white shadow-xs'
                : 'bg-neutral-50 dark:bg-neutral-900/60 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 hover:border-neutral-400'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-semibold">
              <span>Nominal VAC Cruise</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            </div>
            <div
              className={`text-[11px] font-mono mt-1 ${
                activeScenario === 'NOMINAL_VAC_CRUISE'
                  ? 'text-neutral-300 dark:text-neutral-600'
                  : 'text-neutral-500'
              }`}
            >
              4.2°C · V2I signals turning green ahead · Optimal ETA
            </div>
          </button>

          {/* Scenario 2: Silk Board Congestion Reroute */}
          <button
            type="button"
            data-testid="scenario-silk-board-reroute"
            onClick={() => onTriggerScenario('SILK_BOARD_REROUTE')}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
              activeScenario === 'SILK_BOARD_REROUTE'
                ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                : 'bg-neutral-50 dark:bg-neutral-900/60 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 hover:border-amber-500'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-semibold">
              <span>Silk Board Congestion Reroute</span>
              <Route className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            </div>
            <div
              className={`text-[11px] font-mono mt-1 ${
                activeScenario === 'SILK_BOARD_REROUTE'
                  ? 'text-amber-100'
                  : 'text-neutral-500'
              }`}
            >
              Bypass bottleneck · Alternate polyline · Recalc ischemic buffer
            </div>
          </button>

          {/* Scenario 3: Thermal Excursion Alert (>8.2°C) */}
          <button
            type="button"
            data-testid="scenario-thermal-excursion"
            onClick={() => onTriggerScenario('THERMAL_EXCURSION')}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
              activeScenario === 'THERMAL_EXCURSION'
                ? 'bg-rose-600 text-white border-rose-600 shadow-xs animate-pulse'
                : 'bg-neutral-50 dark:bg-neutral-900/60 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 hover:border-rose-500'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-semibold">
              <span>Thermal Excursion Alert (&gt;8.2°C)</span>
              <Thermometer className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            </div>
            <div
              className={`text-[11px] font-mono mt-1 ${
                activeScenario === 'THERMAL_EXCURSION'
                  ? 'text-rose-100'
                  : 'text-neutral-500'
              }`}
            >
              Cold-chain warning badge · Pulses red in 2D &amp; 3D views
            </div>
          </button>

          {/* Scenario 4: Emergency VAC Override */}
          <button
            type="button"
            data-testid="scenario-emergency-vac-override"
            onClick={() => onTriggerScenario('EMERGENCY_VAC_OVERRIDE')}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
              activeScenario === 'EMERGENCY_VAC_OVERRIDE'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                : 'bg-neutral-50 dark:bg-neutral-900/60 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 hover:border-emerald-500'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-semibold">
              <span>Emergency VAC Override</span>
              <Radio className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            </div>
            <div
              className={`text-[11px] font-mono mt-1 ${
                activeScenario === 'EMERGENCY_VAC_OVERRIDE'
                  ? 'text-emerald-100'
                  : 'text-neutral-500'
              }`}
            >
              Forces immediate green-wave preemption across all junctions
            </div>
          </button>
        </div>

        {/* Dynamic Status Callout when Thermal Excursion or Silk Board Reroute is active */}
        {isAnomaly && (
          <div
            data-testid="logistics-cold-chain-warning-badge"
            className="p-3.5 rounded-xl bg-rose-600 text-white flex flex-wrap items-center justify-between gap-3 text-xs font-mono animate-pulse"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                <strong>COLD-CHAIN WARNING BADGE:</strong> Cryo-container internal core at{' '}
                {telemetry.tempCelsius.toFixed(1)} °C (&gt;8.2 °C threshold). Red container alert pulsing in Logistics &amp; 3D Twin.
              </span>
            </div>
            <button
              type="button"
              onClick={() => onTriggerScenario('NOMINAL_VAC_CRUISE')}
              className="px-2.5 py-1 rounded bg-white text-rose-700 font-semibold cursor-pointer"
            >
              Reset to 4.2 °C
            </button>
          </div>
        )}

        {isRerouted && (
          <div
            data-testid="logistics-reroute-banner"
            className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs font-mono"
          >
            <div className="flex items-center gap-2">
              <Route className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                <strong>SILK BOARD CONGESTION REROUTE ACTIVE:</strong> Primary arterial bottleneck bypassed via BTM-Marenahalli Express Flyover. Ischemic buffer recalculated ({ischemicBufferMinutes} min safe margin).
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Interactive Mission Lifecycle & OSRM Hospital Corridor Selector Strip */}
      <section className="bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-neutral-200 dark:border-neutral-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-neutral-500">Active Mission:</span>
            {activeCases.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectCaseId(c.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-colors cursor-pointer ${
                  c.id === currentCase?.id
                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 font-semibold'
                    : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                {c.caseNumber} · {c.organCode} ({c.patientName})
              </button>
            ))}
          </div>

          {/* Custom OSRM Hospital-to-Hospital Route Calculator */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-neutral-500 font-medium">OSRM Route:</span>
            <select
              aria-label="Origin Hospital"
              value={originHospId}
              onChange={(e) => setOriginHospId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-900 dark:text-white"
            >
              {selectableHospitals.map((h) => (
                <option key={h.id} value={h.id}>
                  From: {h.shortName}
                </option>
              ))}
            </select>
            <span className="text-neutral-400">→</span>
            <select
              aria-label="Destination Hospital"
              value={destHospId}
              onChange={(e) => setDestHospId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-900 dark:text-white"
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:text-neutral-950 text-xs font-semibold cursor-pointer"
            >
              <Navigation className="w-3 h-3" />
              Compute OSRM Corridor
            </button>
          </div>
        </div>

        {/* 5-Stage Mission Lifecycle Execution Pipeline */}
        <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800">
          {MISSION_STAGES.map((stage, idx) => {
            const isCompleted = idx < currentStageIdx;
            const isCurrent = idx === currentStageIdx;
            return (
              <button
                key={stage.id}
                type="button"
                data-testid={`mission-stage-${stage.id}`}
                onClick={() => currentCase && onAdvanceMissionStage(currentCase.id, stage.id)}
                className={`p-4 text-left transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                    : isCompleted
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300'
                      : 'hover:bg-neutral-50 dark:hover:bg-neutral-900/50 text-neutral-500'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono font-semibold">
                  <span>{stage.label}</span>
                  {isCompleted && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                </div>
                <div
                  className={`text-[11px] mt-0.5 ${
                    isCurrent ? 'text-neutral-300 dark:text-neutral-600' : 'opacity-75'
                  }`}
                >
                  {isCurrent ? '● Active Stage' : isCompleted ? 'Verified' : 'Click to Advance'}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Asymmetric Split Console: Interactive Leaflet Map (7 Cols) + V2I 4-Junction Matrix (5 Cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-7 bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
            <div>
              <div className="text-xs font-mono text-neutral-500">
                {currentCase?.unitId || 'UNIT 4 (KA-05-MG-9143)'} · PAYLOAD: {currentCase?.organCode || '#309 HEART'} ({currentCase?.bloodType || 'O+'})
              </div>
              <div className="text-sm font-semibold text-neutral-950 dark:text-white mt-0.5 font-mono tabular-nums">
                Live GPS: [{ambulancePosition[0].toFixed(4)}, {ambulancePosition[1].toFixed(4)}] · Progress{' '}
                {Math.round(routeProgressRatio * 100)}% of {routeDistanceKm} km
              </div>
            </div>

            <div className="flex items-center gap-6">
              <div className="text-right">
                <div className="text-xs text-neutral-500">Baseline ETA</div>
                <div
                  className={`text-sm font-mono tabular-nums ${
                    v2iActive ? 'line-through text-neutral-400' : 'text-neutral-700 dark:text-neutral-300 font-semibold'
                  }`}
                >
                  {formatEtaClock(baselineEtaSeconds)}
                </div>
              </div>

              <div className="text-right">
                <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                  {v2iActive ? 'V2I Preempted (-35%)' : 'Current Live ETA'}
                </div>
                <div
                  data-testid="logistics-live-eta"
                  className="text-2xl font-mono font-bold tabular-nums text-neutral-950 dark:text-white"
                >
                  {formatEtaClock(liveEtaSeconds)}
                </div>
              </div>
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
            heightClass="h-96"
          />

          {/* Interactive Corridor Scrubber & Speed Multiplier Controls */}
          <div className="space-y-3 pt-2 border-t border-neutral-200 dark:border-neutral-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-neutral-500">Ambulance Velocity:</span>
                {([0, 1, 2, 5] as const).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    data-testid={`sim-speed-${spd}`}
                    onClick={() => onChangeSimulationSpeed(spd)}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                      simulationSpeed === spd
                        ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                        : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {spd === 0 ? (
                      <>
                        <Pause className="w-3 h-3" /> Hold
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" /> {spd}x ({spd * 54} km/h)
                      </>
                    )}
                  </button>
                ))}
              </div>

              <span className="text-xs font-mono text-neutral-500">
                Drag slider to scrub ambulance position along OSRM route
              </span>
            </div>

            <div className="space-y-1.5">
              <input
                type="range"
                aria-label="Scrub Ambulance Route Progress"
                min={0}
                max={100}
                value={Math.round(routeProgressRatio * 100)}
                onChange={(e) => onScrubProgress(Number(e.target.value) / 100)}
                className="w-full accent-emerald-600 cursor-pointer"
              />
              <div className="flex items-center justify-between text-xs font-mono text-neutral-500">
                <span>Origin: {currentCase?.sourceHospital || 'Apollo Bannerghatta'}</span>
                <span>500m C-V2X Preemption Geofence Active</span>
                <span>Target: {currentCase?.destinationHospital || 'Sri Jayadeva Institute'}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Automated Vehicular Access Control (VAC) / V2I 4-Junction Signal Preemption Panel */}
        <section className="lg:col-span-5 bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
          <div className="p-6 border-b border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
              <span>Automated Vehicular Access Control (VAC)</span>
              <span className="font-mono font-semibold text-neutral-900 dark:text-white">
                {v2iActive ? '● 500m Geofence + Green Wave (-35% ETA)' : '▲ Standard BTP Cycle'}
              </span>
            </div>
            <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white mt-1">
              V2I Signal Preemption — 4 Corridor Junctions
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Live Haversine distance from Unit 4 to each BTP signal controller. Junctions within 500m auto-preempt.
            </p>
          </div>

          <div className="divide-y divide-neutral-200 dark:divide-neutral-800" data-testid="v2i-junctions-list">
            {junctions.map((j) => {
              const isGreen = j.signalState === 'GREEN';
              const isAmber = j.signalState === 'AMBER';
              const distMeters = j.distanceToAmbulanceMeters ?? 850;
              const inGeofence = distMeters <= 500;

              return (
                <div
                  key={j.id}
                  data-testid={`junction-card-${j.id}`}
                  className="p-5 flex items-center justify-between gap-4 hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-neutral-950 dark:text-white">
                        {j.name}
                      </span>
                      <span className="text-xs font-mono text-neutral-500">· {j.code}</span>
                      {inGeofence && (
                        <span className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                          · ≤500m GEOFENCE
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-neutral-500">
                      {j.corridorSegment}
                    </div>
                    <div className="text-xs font-mono text-neutral-600 dark:text-neutral-400">
                      Distance: <strong>{distMeters}m</strong> · Queue: {isGreen ? '0 (Cleared)' : `${j.vehicleQueueCount} vehicles`} · Saved: +{j.normalDelaySec}s
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0 font-mono text-xs">
                    <span
                      data-testid={`junction-state-${j.id}`}
                      className={`font-semibold ${
                        isGreen
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : isAmber
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isGreen ? '● SIGNAL: GREEN' : isAmber ? '▲ SIGNAL: AMBER' : '✖ SIGNAL: RED'}
                    </span>

                    <button
                      type="button"
                      onClick={() => onToggleJunction(j.id)}
                      className="text-[11px] text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white underline cursor-pointer"
                    >
                      {isGreen ? 'Reset to Red' : 'Force Green Preempt'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-5 bg-neutral-50 dark:bg-neutral-900/50 border-t border-neutral-200 dark:border-neutral-800">
            <button
              type="button"
              onClick={onToggleV2I}
              className="w-full py-2.5 px-4 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-950 text-xs font-semibold transition-colors cursor-pointer"
            >
              {v2iActive
                ? 'Deactivate V2I Corridor (Restore Standard Signals)'
                : 'Activate Automated Green Corridor (V2I) — Flip All 4 Signals GREEN'}
            </button>
          </div>
        </section>
      </div>

      {/* Smart Container IoT Telemetry & 3-Mode College Viva Hardware Suite (ESP32 + DHT22) */}
      <section
        data-testid="smart-container-iot-panel"
        className={`bg-white dark:bg-[#11131A] border rounded-xl overflow-hidden transition-colors ${
          isAnomaly
            ? 'border-rose-600 ring-2 ring-rose-500/40'
            : 'border-neutral-200 dark:border-neutral-800'
        }`}
      >
        <div className="p-6 border-b border-neutral-200 dark:border-neutral-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-neutral-500">
              <span>{telemetry.containerId}</span>
              <span aria-hidden="true">·</span>
              <span>{telemetry.mcuModel}</span>
              <span aria-hidden="true">·</span>
              <span>Source: {telemetry.lastPacketSource || 'THERMAL-PHYSICS-LOOP'}</span>
              <span aria-hidden="true">·</span>
              <span>Packets: #{telemetry.packetsReceivedCount || 12}</span>
            </div>
            <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white mt-0.5">
              ASIP_143 Cryo-Container Telemetry & 3-Mode College Viva Hardware Bridge
            </h2>
          </div>

          {/* 3-Mode Hardware Switcher */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-900 rounded-lg">
            <button
              type="button"
              data-testid="hw-mode-physics"
              onClick={() => setHardwareTab('PHYSICS')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                hardwareTab === 'PHYSICS'
                  ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs font-semibold'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              01. Thermal Physics Lab
            </button>
            <button
              type="button"
              data-testid="hw-mode-webhook"
              onClick={() => setHardwareTab('WEBHOOK')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                hardwareTab === 'WEBHOOK'
                  ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs font-semibold'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              02. ESP32 REST Webhook & .ino Code
            </button>
            <button
              type="button"
              data-testid="hw-mode-webserial"
              onClick={() => setHardwareTab('WEBSERIAL')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                hardwareTab === 'WEBSERIAL'
                  ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs font-semibold'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              <Usb className="w-3.5 h-3.5" />
              03. USB WebSerial (115200)
            </button>
          </div>
        </div>

        {/* 4-Column Live Telemetry Readout */}
        <div className="grid grid-cols-1 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-neutral-200 dark:divide-neutral-800">
          {/* Metric 1: Internal Temperature + Sparkline */}
          <div className="p-6 space-y-3">
            <div className="flex items-center justify-between text-xs text-neutral-500">
              <span>Internal Core Temp</span>
              <span className="font-mono">Target {telemetry.targetTempCelsius} °C</span>
            </div>

            <div className="flex items-baseline gap-2">
              <span
                data-testid="iot-temp-value"
                className={`text-3xl font-mono font-semibold tabular-nums ${
                  isAnomaly
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-neutral-950 dark:text-white'
                }`}
              >
                {telemetry.tempCelsius.toFixed(1)}
              </span>
              <span className="text-xs font-mono text-neutral-500">°C</span>
            </div>

            <div className="pt-1">
              <svg className="w-full h-14 overflow-visible" viewBox="0 0 280 68">
                <line
                  x1="0"
                  y1="28"
                  x2="280"
                  y2="28"
                  stroke="rgba(239,68,68,0.35)"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <polyline
                  fill="none"
                  stroke={isAnomaly ? '#e11d48' : '#059669'}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={sparklinePoints}
                />
              </svg>
              <div className="flex justify-between text-[10px] font-mono text-neutral-400 mt-1">
                <span>-50s stream</span>
                <span>Max 8.0 °C</span>
                <span>Live</span>
              </div>
            </div>
          </div>

          {/* Metric 2: Relative Humidity */}
          <div className="p-6 flex flex-col justify-between space-y-4">
            <div>
              <div className="text-xs text-neutral-500">Chamber Humidity (DHT22)</div>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-3xl font-mono font-semibold tabular-nums text-neutral-950 dark:text-white">
                  {telemetry.humidityPercent}
                </span>
                <span className="text-xs font-mono text-neutral-500">% RH</span>
              </div>
            </div>
            <div>
              <div className="w-full h-1.5 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                <div
                  className="h-full bg-sky-600 transition-all duration-300"
                  style={{ width: `${telemetry.humidityPercent}%` }}
                />
              </div>
              <p className="text-xs text-neutral-500 mt-2">
                Sterile Custodiol vapor equilibrium maintained (92–98% RH).
              </p>
            </div>
          </div>

          {/* Metric 3: LiFePO4 Battery & Peltier Duty */}
          <div className="p-6 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs text-neutral-500">
                <span>Cryo-Battery Reserve</span>
                <span className="font-mono">Peltier PWM: {telemetry.peltierPwmPercent ?? 78}%</span>
              </div>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-3xl font-mono font-semibold tabular-nums text-neutral-950 dark:text-white">
                  {telemetry.batteryPercent}
                </span>
                <span className="text-xs font-mono text-neutral-500">%</span>
              </div>
            </div>
            <div>
              <div className="w-full h-1.5 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-600"
                  style={{ width: `${telemetry.batteryPercent}%` }}
                />
              </div>
              <p className="text-xs text-neutral-500 mt-2">
                Dual LiFePO4 pack · Ambient Outside: {telemetry.ambientTempCelsius ?? 28.5} °C
              </p>
            </div>
          </div>

          {/* Metric 4: Accelerometer & Lid Seal */}
          <div className="p-6 flex flex-col justify-between space-y-4">
            <div>
              <div className="text-xs text-neutral-500">Vibration & Hermetic Lid</div>
              <div className="mt-3 flex items-baseline gap-2">
                <span
                  data-testid="iot-lid-status"
                  className={`text-2xl font-mono font-semibold ${
                    telemetry.lidSealed
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {telemetry.lidSealed ? 'SEALED' : 'BREACH ALERT'}
                </span>
              </div>
              <div className="text-xs font-mono text-neutral-500 mt-1">
                Shock: {telemetry.shockG.toFixed(2)} G
              </div>
            </div>
            <p className="text-xs text-neutral-500">
              Optical hall-effect lid lock & 3-axis accelerometer tamper log verified.
            </p>
          </div>
        </div>

        {/* Interactive Hardware Demonstration Sub-Panel */}
        <div className="p-6 bg-neutral-50 dark:bg-neutral-900/50 border-t border-neutral-200 dark:border-neutral-800">
          {hardwareTab === 'PHYSICS' && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-center">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-900 dark:text-white">
                  Hermetic Lid Hall-Sensor
                </label>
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
                  className={`w-full py-2 px-3 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                    telemetry.lidSealed
                      ? 'bg-white dark:bg-neutral-900 border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white'
                      : 'bg-rose-600 border-rose-600 text-white'
                  }`}
                >
                  {telemetry.lidSealed ? 'Unseal Lid (Simulate Breach)' : 'Seal Cryo-Container Lid'}
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-neutral-900 dark:text-white">
                    Peltier Cooling Power (PWM)
                  </span>
                  <span className="font-mono">{telemetry.peltierPwmPercent ?? 78}%</span>
                </div>
                <input
                  type="range"
                  aria-label="Peltier Cooling Power PWM"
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
                  className="w-full accent-emerald-600 cursor-pointer"
                />
                <div className="text-[11px] text-neutral-500">
                  0% disables active cooling; 100% engages max cryo-pull
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-neutral-900 dark:text-white">
                    Ambient Outside Temp
                  </span>
                  <span className="font-mono">{telemetry.ambientTempCelsius ?? 28.5} °C</span>
                </div>
                <input
                  type="range"
                  aria-label="Ambient Outside Temperature"
                  min={18}
                  max={42}
                  step={0.5}
                  value={telemetry.ambientTempCelsius ?? 28.5}
                  onChange={(e) =>
                    onUpdateTelemetryPhysics({
                      ambientTempCelsius: Number(e.target.value),
                      lastPacketSource: 'AMBIENT-ENV-SENSOR',
                    })
                  }
                  className="w-full accent-amber-500 cursor-pointer"
                />
                <div className="text-[11px] text-neutral-500">
                  Newton&apos;s Law of Cooling: dT/dt scales with (T_amb - T_core)
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-900 dark:text-white">
                  3-Axis Accelerometer Impulse
                </label>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTelemetryPhysics({
                      shockG: 1.85,
                      lastPacketSource: 'ADXL345-SHOCK-SPIKE',
                    })
                  }
                  className="w-full py-2 px-3 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-mono font-semibold text-neutral-900 dark:text-white transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                  Inject 1.85G Road Bump
                </button>
              </div>
            </div>
          )}

          {hardwareTab === 'WEBHOOK' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
                <div className="lg:col-span-7 space-y-2">
                  <div className="text-xs font-semibold text-neutral-900 dark:text-white">
                    Live Express Hardware Webhook: <code className="font-mono text-emerald-700 dark:text-emerald-400">POST /api/telemetry/ingest</code>
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">
                    During your college evaluation, push real sensor readings from your ESP32 over Wi-Fi, from a terminal window using the command below, or click <strong>Send Live REST Packet</strong> to execute an actual HTTP POST to the backend server.
                  </p>
                  <div className="flex items-center gap-2 bg-neutral-900 text-neutral-100 p-3 rounded-lg font-mono text-[11px] overflow-x-auto">
                    <code className="flex-1 whitespace-nowrap">{curlCommand}</code>
                    <button
                      type="button"
                      onClick={handleCopyCurl}
                      className="px-2.5 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-white shrink-0 cursor-pointer inline-flex items-center gap-1"
                    >
                      {copiedCurl ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      {copiedCurl ? 'Copied' : 'Copy cURL'}
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5 grid grid-cols-3 gap-2.5 items-end">
                  <div>
                    <label className="block text-[11px] font-mono text-neutral-500 mb-1">
                      Temp (°C)
                    </label>
                    <input
                      type="number"
                      step={0.1}
                      value={webhookTemp}
                      onChange={(e) => setWebhookTemp(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 font-mono text-xs text-neutral-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-neutral-500 mb-1">
                      Humidity (%)
                    </label>
                    <input
                      type="number"
                      value={webhookHumidity}
                      onChange={(e) => setWebhookHumidity(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 font-mono text-xs text-neutral-900 dark:text-white"
                    />
                  </div>
                  <button
                    type="button"
                    data-testid="fire-rest-packet-btn"
                    onClick={async () => {
                      setWebhookStatusMsg('POSTing to /api/telemetry/ingest...');
                      await onFireRestTelemetryPacket({
                        tempCelsius: webhookTemp,
                        humidityPercent: webhookHumidity,
                        lidSealed: webhookLidSealed,
                        shockG: 0.08,
                        source: 'HTTP-REST-INGEST',
                      });
                      setWebhookStatusMsg(
                        `200 OK — Server ingested ${webhookTemp.toFixed(1)} °C / ${webhookHumidity}% RH`
                      );
                    }}
                    className="py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Send Live REST Packet
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-neutral-200 dark:border-neutral-800 text-xs">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowArduinoCode((prev) => !prev)}
                    className="font-semibold text-neutral-900 dark:text-white underline cursor-pointer"
                  >
                    {showArduinoCode
                      ? 'Hide ESP32 + DHT22 Arduino Firmware (.ino)'
                      : 'Inspect ESP32 + DHT22 Arduino Firmware (.ino)'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadArduinoSketch}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download .ino Sketch
                  </button>
                </div>
                {webhookStatusMsg && (
                  <span className="font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                    ● {webhookStatusMsg}
                  </span>
                )}
              </div>

              {showArduinoCode && (
                <pre className="p-4 rounded-xl bg-neutral-950 text-emerald-300 font-mono text-[11px] overflow-x-auto max-h-64">
                  {generateEsp32ArduinoFirmware(liveEndpointUrl)}
                </pre>
              )}
            </div>
          )}

          {hardwareTab === 'WEBSERIAL' && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-neutral-900 dark:text-white">
                  Direct USB WebSerial Hardware Bridge (Zero Wi-Fi Required for Classroom Viva)
                </div>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  Connect your ESP32 or Arduino over a standard USB cable at <code>115200 baud</code>. Any JSON line printed via <code>Serial.println(...)</code> updates the cryo-chamber telemetry live.
                </p>
                <div className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                  Status: {usbStatus}
                </div>
              </div>

              <button
                type="button"
                onClick={handleConnectWebSerial}
                className={`px-4 py-2.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer inline-flex items-center gap-2 ${
                  usbConnected
                    ? 'bg-emerald-600 text-white'
                    : 'bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-950'
                }`}
              >
                <Usb className="w-4 h-4" />
                {usbConnected ? 'ESP32 USB Connected (115200)' : 'Connect ESP32 via USB Serial'}
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
