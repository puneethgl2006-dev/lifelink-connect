/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useCallback } from 'react';
import {
  ActiveCase,
  DemoAccount,
  DonorOrgan,
  MatchCandidateResult,
  MissionStage,
  Patient,
  PriorityAlert,
  RoutePath,
  SecureMessage,
  SimulationScenarioMode,
  SmartContainerTelemetry,
  TrafficJunction,
} from './types/lifelink';
import {
  BENGALURU_HOSPITALS,
  CORRIDOR_WAYPOINTS,
  DEMO_ACCOUNTS,
  INITIAL_ACTIVE_CASES,
  INITIAL_IOT_TELEMETRY,
  INITIAL_ORGANS,
  INITIAL_PATIENTS,
  INITIAL_PRIORITY_ALERTS,
  INITIAL_SECURE_MESSAGES,
  INITIAL_TRAFFIC_JUNCTIONS,
  STORAGE_KEY,
} from './data/seedData';
import { Sidebar } from './components/Sidebar';
import { LoginModal } from './components/LoginModal';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { CaseInspectorDrawer } from './components/CaseInspectorDrawer';
import { DashboardView } from './components/DashboardView';
import { PatientsView } from './components/PatientsView';
import { InventoryMatchingView } from './components/InventoryMatchingView';
import { LogisticsView } from './components/LogisticsView';
import { SystemWorking3DView } from './components/SystemWorking3DView';
import { AlertsMessagesView } from './components/AlertsMessagesView';
import {
  computeCryoPhysicsStep,
  computeGreenCorridorEtaSeconds,
  encryptMessageWebCrypto,
  evaluateGeofencedJunctions,
  evaluateOrganViability,
  fetchOsrmStreetRoute,
  interpolateAlongPolyline,
} from './utils/clinicalMath';

interface PersistedAppState {
  currentAccount: DemoAccount;
  patients: Patient[];
  organs: DonorOrgan[];
  activeCases: ActiveCase[];
  junctions: TrafficJunction[];
  v2iActive: boolean;
  telemetry: SmartContainerTelemetry;
  alerts: PriorityAlert[];
  messages: SecureMessage[];
  successfulTransplantsCount: number;
}

function getDefaultAppState(): PersistedAppState {
  return {
    currentAccount: DEMO_ACCOUNTS[0],
    patients: INITIAL_PATIENTS,
    organs: INITIAL_ORGANS,
    activeCases: INITIAL_ACTIVE_CASES.map((c) => ({
      ...c,
      missionStage: c.status === 'In Transit' ? 'EN_ROUTE_CORRIDOR' : 'DISPATCHED',
      progressRatio: c.status === 'In Transit' ? 0.35 : 0.1,
    })),
    junctions: INITIAL_TRAFFIC_JUNCTIONS,
    v2iActive: false,
    telemetry: {
      ...INITIAL_IOT_TELEMETRY,
      ambientTempCelsius: 28.5,
      peltierPwmPercent: 78,
      connectionMode: 'PHYSICS_SIM',
      lastPacketSource: 'THERMAL-PHYSICS-LOOP',
      packetsReceivedCount: 12,
    },
    alerts: INITIAL_PRIORITY_ALERTS,
    messages: INITIAL_SECURE_MESSAGES,
    successfulTransplantsCount: 142,
  };
}

function sanitizeLoadedState(parsed: Partial<PersistedAppState> | null | undefined): PersistedAppState {
  const defaultState = getDefaultAppState();
  if (!parsed || typeof parsed !== 'object') return defaultState;

  const validTelemetry =
    parsed.telemetry &&
    typeof parsed.telemetry.tempCelsius === 'number' &&
    Array.isArray(parsed.telemetry.history)
      ? { ...defaultState.telemetry, ...parsed.telemetry }
      : defaultState.telemetry;

  return {
    currentAccount:
      parsed.currentAccount && parsed.currentAccount.email
        ? parsed.currentAccount
        : defaultState.currentAccount,
    patients:
      Array.isArray(parsed.patients) && parsed.patients.length > 0
        ? parsed.patients
        : defaultState.patients,
    organs:
      Array.isArray(parsed.organs) && parsed.organs.length > 0
        ? parsed.organs
        : defaultState.organs,
    activeCases:
      Array.isArray(parsed.activeCases) && parsed.activeCases.length > 0
        ? parsed.activeCases
        : defaultState.activeCases,
    junctions:
      Array.isArray(parsed.junctions) && parsed.junctions.length > 0
        ? parsed.junctions
        : defaultState.junctions,
    v2iActive:
      typeof parsed.v2iActive === 'boolean' ? parsed.v2iActive : defaultState.v2iActive,
    telemetry: validTelemetry,
    alerts:
      Array.isArray(parsed.alerts) && parsed.alerts.length > 0
        ? parsed.alerts
        : defaultState.alerts,
    messages:
      Array.isArray(parsed.messages) && parsed.messages.length > 0
        ? parsed.messages
        : defaultState.messages,
    successfulTransplantsCount:
      typeof parsed.successfulTransplantsCount === 'number'
        ? parsed.successfulTransplantsCount
        : defaultState.successfulTransplantsCount,
  };
}

function loadInitialState(): PersistedAppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return sanitizeLoadedState(JSON.parse(raw) as Partial<PersistedAppState>);
    }
  } catch {
    // Fallback to seed data
  }
  return getDefaultAppState();
}

export default function App() {
  const [appState, setAppState] = useState<PersistedAppState>(loadInitialState);
  const [activeRoute, setActiveRoute] = useState<RoutePath>('/dashboard');
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);
  const [inspectedPatientId, setInspectedPatientId] = useState<string | null>(null);
  const [selectedMatchOrganId, setSelectedMatchOrganId] = useState<string>('ORG-309');
  const [selectedLogisticsCaseId, setSelectedLogisticsCaseId] = useState<string>('CASE-8821');
  const [theme, setTheme] = useState<'dark' | 'light'>('light');

  // OSRM Street Polyline & Physics Simulation State
  const [routeWaypoints, setRouteWaypoints] = useState<[number, number][]>(CORRIDOR_WAYPOINTS);
  const [blockedRouteWaypoints, setBlockedRouteWaypoints] = useState<[number, number][]>([]);
  const [isRerouted, setIsRerouted] = useState<boolean>(false);
  const [ischemicBufferMinutes, setIschemicBufferMinutes] = useState<number>(194);
  const [activeScenario, setActiveScenario] =
    useState<SimulationScenarioMode>('NOMINAL_VAC_CRUISE');
  const [routeDistanceKm, setRouteDistanceKm] = useState<number>(3.42);
  const [routingEngine, setRoutingEngine] = useState<'OSRM_LIVE' | 'BLR_ARTERIAL_GRAPH'>('OSRM_LIVE');
  const [routeProgressRatio, setRouteProgressRatio] = useState<number>(0.34);
  const [simulationSpeed, setSimulationSpeed] = useState<0 | 1 | 2 | 5>(1);
  const [baselineEtaSeconds, setBaselineEtaSeconds] = useState<number>(660); // 11m 00s

  // Hydrate from Full-Stack Express Backend (/api/state) on mount
  useEffect(() => {
    let mounted = true;
    fetch('/api/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((serverData) => {
        if (mounted && serverData) {
          setAppState(sanitizeLoadedState(serverData));
        }
      })
      .catch(() => {
        // Offline fallback uses localStorage
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Load real OSRM street geometry between Apollo Bannerghatta and Sri Jayadeva on startup
  useEffect(() => {
    let active = true;
    fetchOsrmStreetRoute([12.8926, 77.5995], [12.9177, 77.5933]).then((res) => {
      if (active) {
        setRouteWaypoints(res.waypoints);
        setRouteDistanceKm(res.distanceKm);
        setRoutingEngine(res.routingEngine);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Global keyboard shortcut Cmd+K / Ctrl+K for Command Palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setIsCommandPaletteOpen(false);
        setInspectedPatientId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Persist to localStorage and debounced Express server sync (/api/state/sync)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    } catch {
      // Ignore storage quota errors
    }

    const syncTimer = setTimeout(() => {
      fetch('/api/state/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(appState),
      }).catch(() => {
        // Ignore background sync network errors
      });
    }, 800);

    return () => clearTimeout(syncTimer);
  }, [appState]);

  const ambulancePosition = interpolateAlongPolyline(routeWaypoints, routeProgressRatio);

  // Real-time 1-second clinical & physics ticker:
  // 1. Advances ambulance along OSRM polyline at simulationSpeed
  // 2. Evaluates 500m geofence V2I signal preemption
  // 3. Steps Newton's Law of Cooling cryo-container physics
  // 4. Evaluates organ cold-ischemia countdown & automatic BMCRI Donation Box fallback
  useEffect(() => {
    const interval = setInterval(() => {
      const currentTick = Date.now();

      if (simulationSpeed > 0) {
        setRouteProgressRatio((prev) => {
          const next = prev + 0.015 * simulationSpeed;
          return next > 1 ? 0.05 : Number(next.toFixed(4));
        });
        setBaselineEtaSeconds((prev) =>
          prev > 60 ? Math.max(45, prev - simulationSpeed) : 660
        );
      }

      setAppState((prev) => {
        const currentTelemetry = prev.telemetry || INITIAL_IOT_TELEMETRY;
        const nextTelemetry = computeCryoPhysicsStep(currentTelemetry, currentTick);

        const newAlerts: PriorityAlert[] = [...prev.alerts];

        const nextOrgans = prev.organs.map((organ) => {
          const nextElapsed = organ.elapsedSeconds + 1;
          if (organ.status === 'Available') {
            const v = evaluateOrganViability(
              nextElapsed,
              organ.maxViabilityHours,
              organ.status
            );
            if (v.shouldRouteToDonationBox) {
              newAlerts.unshift({
                id: `ALT-DBX-${currentTick}`,
                title: `Donation Box Fallback Triggered: ${organ.code} (${organ.bloodType})`,
                description: `${organ.code} reached 00:00:00 cold ischemia limit. Automatically routed to Donation Box at Victoria Hospital / BMCRI (12.9636, 77.5742) for valve/tissue banking.`,
                priority: 'P1',
                category: 'VIABILITY',
                timestampIso: new Date(currentTick).toLocaleTimeString('en-IN'),
                caseId: organ.id,
                acknowledged: false,
              });
              return {
                ...organ,
                elapsedSeconds: nextElapsed,
                status: 'Donated (BMCRI)' as const,
                routedFallbackHospital: 'Victoria Hospital / BMCRI',
              };
            }
          }
          return {
            ...organ,
            elapsedSeconds: nextElapsed,
          };
        });

        const nextJunctions = evaluateGeofencedJunctions(
          ambulancePosition,
          prev.junctions,
          prev.v2iActive
        );

        return {
          ...prev,
          organs: nextOrgans,
          alerts: newAlerts,
          junctions: nextJunctions,
          telemetry: nextTelemetry,
        };
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [simulationSpeed, ambulancePosition]);

  const liveEtaSeconds = computeGreenCorridorEtaSeconds(baselineEtaSeconds, appState.v2iActive);

  // Handlers
  const handleToggleV2I = useCallback(() => {
    setAppState((prev) => {
      const nextActive = !prev.v2iActive;
      const nextJunctions: TrafficJunction[] = prev.junctions.map((j) => ({
        ...j,
        preempted: nextActive,
        signalState: nextActive ? 'GREEN' : j.id === 'JUNC-02' ? 'AMBER' : 'RED',
      }));

      const newAlert: PriorityAlert = {
        id: `ALT-V2I-${Date.now()}`,
        priority: 'P1',
        category: 'V2I_CORRIDOR',
        title: nextActive
          ? 'Automated Green Corridor (V2I) Activated — 4 Junctions Preempted'
          : 'V2I Green Corridor Deactivated — Standard Signal Cycle Restored',
        description: nextActive
          ? 'IIMB Junction, Jayadeva Underpass, Dairy Circle, and Lalbagh West flipped to GREEN. Unit 4 live ETA reduced by 35%.'
          : 'Traffic junctions returned to normal BTP signal timing.',
        timestampIso: new Date().toLocaleTimeString('en-IN'),
        acknowledged: false,
        caseId: 'CASE-8821',
      };

      return {
        ...prev,
        v2iActive: nextActive,
        junctions: nextJunctions,
        alerts: [newAlert, ...prev.alerts],
      };
    });
  }, []);

  const handleToggleSingleJunction = useCallback((junctionId: string) => {
    setAppState((prev) => ({
      ...prev,
      junctions: prev.junctions.map((j) =>
        j.id === junctionId
          ? {
              ...j,
              preempted: j.signalState !== 'GREEN',
              signalState: j.signalState === 'GREEN' ? 'RED' : 'GREEN',
            }
          : j
      ),
    }));
  }, []);

  const handleSimulateTempAnomaly = useCallback(() => {
    setAppState((prev) => {
      const currentTelemetry = prev.telemetry || INITIAL_IOT_TELEMETRY;
      const nextAnomaly = !currentTelemetry.anomalyActive;
      const nextTemp = nextAnomaly ? 9.6 : 4.2;
      const nextHumidity = nextAnomaly ? 89 : 96;
      const baseHistory = Array.isArray(currentTelemetry.history)
        ? currentTelemetry.history
        : INITIAL_IOT_TELEMETRY.history;
      const nextHistory = [
        ...baseHistory.slice(1),
        {
          timestampLabel: 'NOW',
          tempCelsius: nextTemp,
          humidityPercent: nextHumidity,
        },
      ];

      const newAlert: PriorityAlert = {
        id: `ALT-IOT-${Date.now()}`,
        priority: nextAnomaly ? 'P1' : 'P3',
        category: 'COLD_CHAIN',
        title: nextAnomaly
          ? 'CRITICAL: Smart Container Thermal Excursion (9.6°C > 8.0°C Limit)'
          : 'Smart Container Thermal Loop Stabilized (4.2°C Nominal)',
        description: nextAnomaly
          ? 'BIO-VAULT-ESP32-04 DHT22 sensor detected internal temperature spike to 9.6°C and lid vibration (1.45G). Backup Peltier cooling stage engaged.'
          : 'ESP32 + DHT22 telemetry nominal at 4.2°C, 96% RH, lid hermetically sealed.',
        timestampIso: new Date().toLocaleTimeString('en-IN'),
        acknowledged: false,
        caseId: 'CASE-8821',
      };

      return {
        ...prev,
        telemetry: {
          ...currentTelemetry,
          anomalyActive: nextAnomaly,
          tempCelsius: nextTemp,
          humidityPercent: nextHumidity,
          shockG: nextAnomaly ? 1.45 : 0.08,
          lidSealed: !nextAnomaly,
          lastPacketSource: nextAnomaly ? 'ANOMALY-INJECTION-TEST' : 'PELTIER-NOMINAL-RESET',
          history: nextHistory,
        },
        alerts: [newAlert, ...prev.alerts],
      };
    });
  }, []);

  const handleTriggerScenario = useCallback(
    (scenario: SimulationScenarioMode) => {
      setActiveScenario(scenario);

      if (scenario === 'NOMINAL_VAC_CRUISE') {
        setIsRerouted(false);
        setBlockedRouteWaypoints([]);
        setRouteWaypoints(CORRIDOR_WAYPOINTS);
        setRouteDistanceKm(3.42);
        setBaselineEtaSeconds(600);
        setIschemicBufferMinutes(198);

        setAppState((prev) => {
          const baseHistory = Array.isArray(prev.telemetry?.history)
            ? prev.telemetry.history
            : INITIAL_IOT_TELEMETRY.history;
          const newAlert: PriorityAlert = {
            id: `ALT-SIM-NOM-${Date.now()}`,
            priority: 'P3',
            category: 'V2I_CORRIDOR',
            title: 'Simulation Mode: Nominal VAC Cruise Active (4.2°C · Optimal V2I Corridor)',
            description:
              'Smart container core stabilized at 4.2°C (96% RH). 500m C-V2X geofence turning signals GREEN ahead of Unit 4.',
            timestampIso: new Date().toLocaleTimeString('en-IN'),
            acknowledged: false,
            caseId: selectedLogisticsCaseId,
          };
          return {
            ...prev,
            v2iActive: true,
            junctions: prev.junctions.map((j, idx) => ({
              ...j,
              preempted: idx < 2,
              signalState: idx < 2 ? 'GREEN' : idx === 2 ? 'AMBER' : 'RED',
            })),
            telemetry: {
              ...prev.telemetry,
              tempCelsius: 4.2,
              humidityPercent: 96,
              lidSealed: true,
              shockG: 0.08,
              anomalyActive: false,
              peltierPwmPercent: 78,
              lastPacketSource: 'SIM-NOMINAL-VAC-CRUISE',
              history: [
                ...baseHistory.slice(1),
                { timestampLabel: 'NOW', tempCelsius: 4.2, humidityPercent: 96 },
              ],
            },
            alerts: [newAlert, ...prev.alerts],
          };
        });
        return;
      }

      if (scenario === 'SILK_BOARD_REROUTE') {
        // Blocked Silk Board bottleneck path vs alternate BTM-Marenahalli Express Flyover polyline
        const congestedSilkBoardPath: [number, number][] = [
          [12.8926, 77.5995],
          [12.9012, 77.6085],
          [12.9165, 77.6224], // Silk Board Flyover Bottleneck
          [12.9175, 77.6102],
          [12.9177, 77.5933],
        ];
        const alternateBypassPolyline: [number, number][] = [
          [12.8926, 77.5995],
          [12.8988, 77.5912],
          [12.9064, 77.5885],
          [12.9132, 77.5898],
          [12.9177, 77.5933],
        ];

        setBlockedRouteWaypoints(congestedSilkBoardPath);
        setRouteWaypoints(alternateBypassPolyline);
        setIsRerouted(true);
        setRouteDistanceKm(3.85);
        setBaselineEtaSeconds(540);
        setIschemicBufferMinutes(214);

        setAppState((prev) => {
          const newAlert: PriorityAlert = {
            id: `ALT-SIM-REROUTE-${Date.now()}`,
            priority: 'P1',
            category: 'V2I_CORRIDOR',
            title: 'Silk Board Congestion Detected — Dynamic OSRM Alternate Corridor Activated',
            description:
              'Heavy arterial bottleneck detected at Silk Board Flyover. Unit 4 dynamically rerouted via BTM-Marenahalli Express Bypass (+16 min ischemic viability buffer preserved).',
            timestampIso: new Date().toLocaleTimeString('en-IN'),
            acknowledged: false,
            caseId: selectedLogisticsCaseId,
          };
          return {
            ...prev,
            v2iActive: true,
            alerts: [newAlert, ...prev.alerts],
          };
        });
        return;
      }

      if (scenario === 'THERMAL_EXCURSION') {
        setIschemicBufferMinutes(142);
        setAppState((prev) => {
          const baseHistory = Array.isArray(prev.telemetry?.history)
            ? prev.telemetry.history
            : INITIAL_IOT_TELEMETRY.history;
          const newAlert: PriorityAlert = {
            id: `ALT-SIM-THERM-${Date.now()}`,
            priority: 'P1',
            category: 'COLD_CHAIN',
            title: 'CRITICAL: Thermal Excursion Alert (9.4°C > 8.2°C Cold-Chain Threshold)',
            description:
              'ASIP_143 Cryo-Container core reached 9.4°C. Red thermal alert pulsing in Mission Control & 3D Digital Twin. Backup Peltier stage engaged at 100% PWM.',
            timestampIso: new Date().toLocaleTimeString('en-IN'),
            acknowledged: false,
            caseId: selectedLogisticsCaseId,
          };
          return {
            ...prev,
            telemetry: {
              ...prev.telemetry,
              tempCelsius: 9.4,
              humidityPercent: 88,
              shockG: 1.52,
              lidSealed: false,
              anomalyActive: true,
              peltierPwmPercent: 100,
              lastPacketSource: 'FAULT-INJECT-THERMAL-9.4C',
              history: [
                ...baseHistory.slice(1),
                { timestampLabel: 'ALERT', tempCelsius: 9.4, humidityPercent: 88 },
              ],
            },
            alerts: [newAlert, ...prev.alerts],
          };
        });
        return;
      }

      if (scenario === 'EMERGENCY_VAC_OVERRIDE') {
        setBaselineEtaSeconds(490);
        setIschemicBufferMinutes(220);
        setAppState((prev) => {
          const newAlert: PriorityAlert = {
            id: `ALT-SIM-VAC-${Date.now()}`,
            priority: 'P1',
            category: 'V2I_CORRIDOR',
            title: 'Emergency VAC Override Executed — All 4 Corridor Junctions Locked GREEN',
            description:
              'Manual Chief Surgeon VAC override forced immediate Green-Wave preemption across IIMB, Jayadeva Underpass, Dairy Circle, and Lalbagh West. Cross-traffic locked to RED.',
            timestampIso: new Date().toLocaleTimeString('en-IN'),
            acknowledged: false,
            caseId: selectedLogisticsCaseId,
          };
          return {
            ...prev,
            v2iActive: true,
            junctions: prev.junctions.map((j) => ({
              ...j,
              preempted: true,
              signalState: 'GREEN',
              vehicleQueueCount: 0,
              distanceToAmbulanceMeters: Math.min(j.distanceToAmbulanceMeters ?? 350, 420),
            })),
            alerts: [newAlert, ...prev.alerts],
          };
        });
      }
    },
    [selectedLogisticsCaseId]
  );

  const handleUpdateTelemetryPhysics = useCallback(
    (updates: Partial<SmartContainerTelemetry>) => {
      setAppState((prev) => ({
        ...prev,
        telemetry: {
          ...prev.telemetry,
          ...updates,
          packetsReceivedCount: (prev.telemetry.packetsReceivedCount || 12) + 1,
        },
      }));
    },
    []
  );

  const handleFireRestTelemetryPacket = useCallback(
    async (payload: {
      tempCelsius: number;
      humidityPercent: number;
      lidSealed: boolean;
      shockG: number;
      source: string;
    }) => {
      try {
        const res = await fetch('/api/telemetry/ingest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.telemetry) {
            setAppState((prev) => ({
              ...prev,
              telemetry: data.telemetry,
            }));
            return;
          }
        }
      } catch {
        // Fallback to local state update
      }

      setAppState((prev) => ({
        ...prev,
        telemetry: {
          ...prev.telemetry,
          tempCelsius: payload.tempCelsius,
          humidityPercent: payload.humidityPercent,
          lidSealed: payload.lidSealed,
          shockG: payload.shockG,
          anomalyActive: payload.tempCelsius > 8.0 || !payload.lidSealed,
          lastPacketSource: payload.source,
          packetsReceivedCount: (prev.telemetry.packetsReceivedCount || 12) + 1,
        },
      }));
    },
    []
  );

  const handleRecalculateCustomRoute = useCallback(
    async (originHospitalId: string, destHospitalId: string) => {
      const originHosp =
        BENGALURU_HOSPITALS.find((h) => h.id === originHospitalId) || BENGALURU_HOSPITALS[1];
      const destHosp =
        BENGALURU_HOSPITALS.find((h) => h.id === destHospitalId) || BENGALURU_HOSPITALS[0];

      const routeRes = await fetchOsrmStreetRoute(
        originHosp.coordinates,
        destHosp.coordinates
      );
      setRouteWaypoints(routeRes.waypoints);
      setRouteDistanceKm(routeRes.distanceKm);
      setRoutingEngine(routeRes.routingEngine);
      setBaselineEtaSeconds(routeRes.durationSeconds);
      setRouteProgressRatio(0.08);

      setAppState((prev) => ({
        ...prev,
        activeCases: prev.activeCases.map((c, idx) =>
          c.id === selectedLogisticsCaseId || idx === 0
            ? {
                ...c,
                sourceHospital: originHosp.name,
                destinationHospital: destHosp.name,
                originCoordinates: originHosp.coordinates,
                destinationCoordinates: destHosp.coordinates,
                routeWaypoints: routeRes.waypoints,
                distanceKm: routeRes.distanceKm,
                etaMinutes: Math.max(3, Math.round(routeRes.durationSeconds / 60)),
              }
            : c
        ),
      }));
    },
    [selectedLogisticsCaseId]
  );

  const handleAdvanceMissionStage = useCallback(
    (caseId: string, nextStage: MissionStage) => {
      setAppState((prev) => {
        const isCompleted = nextStage === 'TRANSPLANT_COMPLETED';
        const nextProgress =
          nextStage === 'DISPATCHED'
            ? 0.08
            : nextStage === 'EN_ROUTE_CORRIDOR'
              ? 0.45
              : nextStage === 'ARRIVED_AT_HOSPITAL'
                ? 0.96
                : 1.0;

        setRouteProgressRatio(nextProgress);

        return {
          ...prev,
          activeCases: prev.activeCases.map((c) =>
            c.id === caseId
              ? {
                  ...c,
                  missionStage: nextStage,
                  status: isCompleted ? 'Completed' : 'In Transit',
                  progressRatio: nextProgress,
                }
              : c
          ),
          successfulTransplantsCount: isCompleted
            ? prev.successfulTransplantsCount + 1
            : prev.successfulTransplantsCount,
        };
      });
    },
    []
  );

  const handleForceExpireDemoOrgan = useCallback(() => {
    setAppState((prev) => {
      const targetOrgan =
        prev.organs.find((o) => o.id === 'ORG-295' && o.status === 'Available') ||
        prev.organs.find((o) => o.status === 'Available');

      if (!targetOrgan) return prev;

      const newAlert: PriorityAlert = {
        id: `ALT-EXP-${Date.now()}`,
        priority: 'P1',
        category: 'VIABILITY',
        title: `Donation Box Fallback: ${targetOrgan.code} Routed to Victoria Hospital / BMCRI`,
        description: `${targetOrgan.code} (${targetOrgan.bloodType}) exceeded cold ischemia window. Automatically transferred to BMCRI Tissue & Donation Box.`,
        timestampIso: new Date().toLocaleTimeString('en-IN'),
        acknowledged: false,
        caseId: targetOrgan.id,
      };

      return {
        ...prev,
        organs: prev.organs.map((o) =>
          o.id === targetOrgan.id
            ? {
                ...o,
                elapsedSeconds: o.maxViabilityHours * 3600,
                status: 'Donated (BMCRI)' as const,
                routedFallbackHospital: 'Victoria Hospital / BMCRI',
              }
            : o
        ),
        alerts: [newAlert, ...prev.alerts],
      };
    });
  }, []);

  const handleRegisterPatient = useCallback((newPatient: Patient) => {
    fetch('/api/patients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newPatient),
    }).catch(() => {});

    setAppState((prev) => {
      const newAlert: PriorityAlert = {
        id: `ALT-REG-${Date.now()}`,
        priority: newPatient.urgency === 5 ? 'P1' : newPatient.urgency === 4 ? 'P2' : 'P3',
        category: 'MATCH',
        title: `New Recipient Enrolled: ${newPatient.name} (${newPatient.id})`,
        description: `Registered for ${newPatient.organRequired} (${newPatient.bloodType}, BMI ${newPatient.bmi}) at ${newPatient.hospitalName}. Added to Multi-Criteria Matching Engine.`,
        timestampIso: new Date().toLocaleTimeString('en-IN'),
        acknowledged: false,
        caseId: newPatient.id,
      };
      return {
        ...prev,
        patients: [newPatient, ...prev.patients],
        alerts: [newAlert, ...prev.alerts],
      };
    });
    setActiveRoute('/patients');
  }, []);

  const handleUpdatePatient = useCallback(
    (patientId: string, updates: Partial<Patient>) => {
      fetch(`/api/patients/${patientId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      }).catch(() => {});

      setAppState((prev) => ({
        ...prev,
        patients: prev.patients.map((p) =>
          p.id === patientId ? { ...p, ...updates, id: patientId } : p
        ),
      }));
    },
    []
  );

  const handleDeletePatient = useCallback((patientId: string) => {
    fetch(`/api/patients/${patientId}`, {
      method: 'DELETE',
    }).catch(() => {});

    setAppState((prev) => ({
      ...prev,
      patients: prev.patients.filter((p) => p.id !== patientId),
      activeCases: prev.activeCases.filter((c) => c.patientId !== patientId),
    }));
  }, []);

  const handleHarvestDonorOrgan = useCallback((newOrgan: DonorOrgan) => {
    fetch('/api/organs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newOrgan),
    }).catch(() => {});

    setAppState((prev) => {
      const newAlert: PriorityAlert = {
        id: `ALT-ORG-${Date.now()}`,
        priority: 'P1',
        category: 'VIABILITY',
        title: `New Donor Graft Harvested: ${newOrgan.code} (ABO ${newOrgan.bloodType})`,
        description: `Retrieved at ${newOrgan.harvestHospital} in ${newOrgan.preservationSolution} (${newOrgan.tempCelsius} °C). Ready for crossmatching.`,
        timestampIso: new Date().toLocaleTimeString('en-IN'),
        acknowledged: false,
        caseId: newOrgan.id,
      };
      return {
        ...prev,
        organs: [newOrgan, ...prev.organs],
        alerts: [newAlert, ...prev.alerts],
      };
    });
  }, []);

  const handleApproveAndDispatchMatch = useCallback(
    async (match: MatchCandidateResult) => {
      const { organ, patient, totalMatchScore } = match;
      const newCaseNumber = `#${Math.floor(8000 + Math.random() * 1900)}`;
      const newCaseId = `CASE-${Date.now()}`;

      // Compute real OSRM street route between organ harvest hospital and recipient hospital
      const routeRes = await fetchOsrmStreetRoute(
        organ.coordinates,
        patient.coordinates
      );
      setRouteWaypoints(routeRes.waypoints);
      setRouteDistanceKm(routeRes.distanceKm);
      setRoutingEngine(routeRes.routingEngine);
      setBaselineEtaSeconds(routeRes.durationSeconds);
      setRouteProgressRatio(0.1);
      setSelectedLogisticsCaseId(newCaseId);

      setAppState((prev) => {
        const updatedOrgans = prev.organs.map((o) =>
          o.id === organ.id
            ? { ...o, status: 'In Transit' as const, assignedPatientId: patient.id }
            : o
        );

        const newCase: ActiveCase = {
          id: newCaseId,
          caseNumber: newCaseNumber,
          patientId: patient.id,
          patientName: patient.name,
          organId: organ.id,
          organCode: organ.code,
          organType: organ.organType,
          bloodType: patient.bloodType,
          priority: patient.urgency === 5 ? 'P1' : patient.urgency === 4 ? 'P2' : 'P3',
          status: 'In Transit',
          missionStage: 'EN_ROUTE_CORRIDOR',
          progressRatio: 0.1,
          sourceHospital: organ.harvestHospital,
          destinationHospital: patient.hospitalName,
          originCoordinates: organ.coordinates,
          destinationCoordinates: patient.coordinates,
          routeWaypoints: routeRes.waypoints,
          distanceKm: routeRes.distanceKm,
          etaMinutes: Math.max(3, Math.round(routeRes.durationSeconds / 60)),
          matchScore: totalMatchScore,
          unitId: 'Unit 4 (KA-05-MG-9143)',
        };

        const filteredCases = prev.activeCases.filter(
          (c) => !(c.patientId === patient.id && c.organId === organ.id)
        );

        const newAlert: PriorityAlert = {
          id: `ALT-DSP-${Date.now()}`,
          priority: 'P1',
          category: 'V2I_CORRIDOR',
          title: `Transport Dispatched: ${organ.code} → ${patient.name} (${totalMatchScore}% Match)`,
          description: `Case ${newCaseNumber} approved by ${prev.currentAccount.name}. Unit 4 dispatched along ${routeRes.distanceKm} km OSRM corridor from ${organ.harvestHospital} to ${patient.hospitalName}.`,
          timestampIso: new Date().toLocaleTimeString('en-IN'),
          acknowledged: false,
          caseId: newCaseNumber,
        };

        return {
          ...prev,
          organs: updatedOrgans,
          activeCases: [newCase, ...filteredCases],
          alerts: [newAlert, ...prev.alerts],
          successfulTransplantsCount: prev.successfulTransplantsCount + 1,
        };
      });

      setActiveRoute('/logistics');
    },
    []
  );

  const handleAcknowledgeAlert = useCallback((alertId: string) => {
    setAppState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a)),
    }));
  }, []);

  const handleSendMessage = useCallback(
    async (recipientGroup: string, caseId: string, plaintext: string) => {
      const env = await encryptMessageWebCrypto(plaintext);
      const newMsg: SecureMessage = {
        id: `MSG-${Date.now()}`,
        caseId,
        senderName: appState.currentAccount.name,
        senderRole: appState.currentAccount.role,
        recipientGroup,
        plaintext,
        ciphertextPreview: env.ciphertextPreview,
        ciphertextBase64: env.ciphertextBase64,
        ivHex: env.ivHex,
        authTagHex: env.authTagHex,
        keyFingerprint: env.keyFingerprint,
        timestampIso: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        verified: true,
      };

      setAppState((prev) => ({
        ...prev,
        messages: [...prev.messages, newMsg],
      }));
    },
    [appState.currentAccount]
  );

  const handleResetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('lifelink_connect_asip143_state_v1');
    fetch('/api/reset', { method: 'POST' }).catch(() => {});
    setAppState(getDefaultAppState());
    setBaselineEtaSeconds(660);
    setRouteProgressRatio(0.34);
    setActiveRoute('/dashboard');
  }, []);

  const unreadAlertsCount = appState.alerts.filter((a) => !a.acknowledged).length;
  const inspectedPatient =
    appState.patients.find((p) => p.id === inspectedPatientId) || null;
  const inspectedOrgan = inspectedPatient
    ? appState.organs.find((o) => o.organType === inspectedPatient.organRequired) ||
      appState.organs[0]
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] dark:bg-[#090A0F] text-neutral-900 dark:text-neutral-100 transition-colors duration-200">
      {/* Top Bar Contract + Ebisawa Architectural Surgeon Ribbon */}
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        currentUser={appState.currentAccount}
        onOpenLoginModal={() => setIsLoginModalOpen(true)}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onResetDemoData={handleResetDemoData}
        unreadAlertsCount={unreadAlertsCount}
        v2iActive={appState.v2iActive}
        containerTempC={appState.telemetry?.tempCelsius ?? 4.2}
        isAnomaly={Boolean(
          appState.telemetry?.anomalyActive ||
            (appState.telemetry?.tempCelsius ?? 4.2) > 8.0 ||
            appState.telemetry?.lidSealed === false
        )}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      />

      {/* Full-Width 1440px Ebisawa Swiss-Grid Main Viewport */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-6 lg:px-10 py-8">
        {activeRoute === '/dashboard' && (
          <DashboardView
            activeCases={appState.activeCases}
            organs={appState.organs}
            junctions={appState.junctions}
            v2iActive={appState.v2iActive}
            ambulancePosition={ambulancePosition}
            liveEtaSeconds={liveEtaSeconds}
            successfulTransplantsCount={appState.successfulTransplantsCount}
            onNavigate={setActiveRoute}
            onToggleV2I={handleToggleV2I}
            onForceExpireOrgan={handleForceExpireDemoOrgan}
            onInspectCase={(patientId) => setInspectedPatientId(patientId)}
          />
        )}

        {(activeRoute === '/patients' || activeRoute === '/patients/new') && (
          <PatientsView
            patients={appState.patients}
            initialSubView={activeRoute === '/patients/new' ? 'new' : 'list'}
            onRegisterPatient={handleRegisterPatient}
            onNavigate={setActiveRoute}
            onInspectPatient={(patientId) => setInspectedPatientId(patientId)}
          />
        )}

        {(activeRoute === '/inventory' || activeRoute === '/matching') && (
          <InventoryMatchingView
            organs={appState.organs}
            patients={appState.patients}
            activeTab={activeRoute === '/inventory' ? 'inventory' : 'matching'}
            selectedOrganId={selectedMatchOrganId}
            onSelectOrganId={setSelectedMatchOrganId}
            onNavigate={setActiveRoute}
            onApproveAndDispatch={handleApproveAndDispatchMatch}
            onHarvestDonorOrgan={handleHarvestDonorOrgan}
            onInspectPatient={(patientId) => setInspectedPatientId(patientId)}
          />
        )}

        {activeRoute === '/logistics' && (
          <LogisticsView
            activeCases={appState.activeCases}
            selectedCaseId={selectedLogisticsCaseId}
            onSelectCaseId={(caseId) => {
              setSelectedLogisticsCaseId(caseId);
              const found = appState.activeCases.find((c) => c.id === caseId);
              if (found?.routeWaypoints && found.routeWaypoints.length >= 2) {
                setRouteWaypoints(found.routeWaypoints);
                setRouteDistanceKm(found.distanceKm || 3.4);
              }
            }}
            routeWaypoints={routeWaypoints}
            routeDistanceKm={routeDistanceKm}
            routingEngine={routingEngine}
            routeProgressRatio={routeProgressRatio}
            onScrubProgress={(ratio) => setRouteProgressRatio(ratio)}
            simulationSpeed={simulationSpeed}
            onChangeSimulationSpeed={setSimulationSpeed}
            onAdvanceMissionStage={handleAdvanceMissionStage}
            onRecalculateCustomRoute={handleRecalculateCustomRoute}
            junctions={appState.junctions}
            v2iActive={appState.v2iActive}
            ambulancePosition={ambulancePosition}
            baselineEtaSeconds={baselineEtaSeconds}
            liveEtaSeconds={liveEtaSeconds}
            telemetry={appState.telemetry}
            onToggleV2I={handleToggleV2I}
            onToggleJunction={handleToggleSingleJunction}
            onSimulateTempAnomaly={handleSimulateTempAnomaly}
            onUpdateTelemetryPhysics={handleUpdateTelemetryPhysics}
            onFireRestTelemetryPacket={handleFireRestTelemetryPacket}
            activeScenario={activeScenario}
            onTriggerScenario={handleTriggerScenario}
            isRerouted={isRerouted}
            blockedRouteWaypoints={blockedRouteWaypoints}
            ischemicBufferMinutes={ischemicBufferMinutes}
          />
        )}

        {activeRoute === '/system-3d' && (
          <SystemWorking3DView
            activeCases={appState.activeCases}
            selectedCaseId={selectedLogisticsCaseId}
            onSelectCaseId={(caseId) => {
              setSelectedLogisticsCaseId(caseId);
              const found = appState.activeCases.find((c) => c.id === caseId);
              if (found?.routeWaypoints && found.routeWaypoints.length >= 2) {
                setRouteWaypoints(found.routeWaypoints);
                setRouteDistanceKm(found.distanceKm || 3.4);
              }
            }}
            telemetry={appState.telemetry}
            junctions={appState.junctions}
            v2iActive={appState.v2iActive}
            liveEtaSeconds={liveEtaSeconds}
            baselineEtaSeconds={baselineEtaSeconds}
            routeDistanceKm={routeDistanceKm}
            activeScenario={activeScenario}
            onTriggerScenario={handleTriggerScenario}
          />
        )}

        {(activeRoute === '/alerts' || activeRoute === '/messages') && (
          <AlertsMessagesView
            alerts={appState.alerts}
            messages={appState.messages}
            currentUser={appState.currentAccount}
            activeTab={activeRoute === '/alerts' ? 'alerts' : 'messages'}
            onNavigate={setActiveRoute}
            onAcknowledgeAlert={handleAcknowledgeAlert}
            onSendMessage={handleSendMessage}
          />
        )}
      </main>

      {/* Clean Minimal Institutional Footer */}
      <footer className="border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#090A0F] mt-12">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-500 dark:text-neutral-400">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-neutral-900 dark:text-neutral-200">LifeLink Connect</span>
            <span aria-hidden="true">·</span>
            <span>ASIP_143 Full-Stack Organ Allocation & V2I Green Corridor System</span>
            <span aria-hidden="true">·</span>
            <span>Bengaluru South Zone</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveRoute('/patients')}
              className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Recipient Registry
            </button>
            <button
              type="button"
              onClick={() => setActiveRoute('/matching')}
              className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Multi-Criteria Crossmatch
            </button>
            <button
              type="button"
              onClick={() => setActiveRoute('/logistics')}
              className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              V2I Corridor & ESP32 Lab
            </button>
          </div>
        </div>
      </footer>

      {/* Operator Session Auth Switcher Modal */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        currentAccount={appState.currentAccount}
        onSelectAccount={(account) => {
          fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: account.email, password: account.password }),
          }).catch(() => {});
          setAppState((prev) => ({ ...prev, currentAccount: account }));
        }}
      />

      {/* Global Command Palette (Cmd+K) */}
      <CommandPaletteModal
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        patients={appState.patients}
        organs={appState.organs}
        onNavigate={setActiveRoute}
        onSelectOrganForMatch={(organId) => setSelectedMatchOrganId(organId)}
        onToggleV2iCorridor={handleToggleV2I}
        onToggleTempAnomaly={handleSimulateTempAnomaly}
      />

      {/* Slide-Over Case, Clinical Editor & 12-Locus HLA Inspector Drawer */}
      <CaseInspectorDrawer
        isOpen={Boolean(inspectedPatient)}
        onClose={() => setInspectedPatientId(null)}
        patient={inspectedPatient}
        organ={inspectedOrgan}
        onApproveAndDispatch={handleApproveAndDispatchMatch}
        onUpdatePatient={handleUpdatePatient}
        onDeletePatient={handleDeletePatient}
        onNavigate={setActiveRoute}
      />
    </div>
  );
}
