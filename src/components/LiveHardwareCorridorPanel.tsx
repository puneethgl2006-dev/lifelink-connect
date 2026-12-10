import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Camera,
  Clock,
  Cpu,
  Navigation,
  Play,
  Radio,
  ShieldAlert,
  Volume2,
} from 'lucide-react';
import {
  HardwareCorridorStatus,
  HardwareJ1Signal,
  HardwareJ2Signal,
} from '../types/lifelink';
import { SPRING_APPLE } from '../utils/motionConfig';

interface LiveHardwareCorridorPanelProps {
  routeTitle?: string;
  routeDistanceKm?: number;
  liveEtaLabel?: string;
  onHardwareOnlineChange?: (online: boolean) => void;
}

const INITIAL_STATUS: HardwareCorridorStatus = {
  j1: {
    sig: 'RED',
    amb: 0,
    visual: false,
    siren_detected: false,
    siren_hz: 0,
    lora_tx: false,
    countdown: 0,
  },
  j2: {
    sig: 'RED',
    lora_rx: false,
    rssi: 0,
  },
  j1Online: false,
  j2Online: false,
  lastSeenJ1: 0,
  lastSeenJ2: 0,
  eventLog: [],
};

interface OnlineBeaconBadgeProps {
  testId: string;
  label: string;
  online: boolean;
}

const OnlineBeaconBadge: React.FC<OnlineBeaconBadgeProps> = ({
  testId,
  label,
  online,
}) => {
  return (
    <motion.span
      layout
      transition={SPRING_APPLE}
      data-testid={testId}
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold tabular-nums ${
        online
          ? 'bg-emerald-500/10 dark:bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300 shadow-[0_0_20px_-6px_rgba(16,185,129,0.5)]'
          : 'bg-zinc-100/90 dark:bg-zinc-900/90 border-zinc-200 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400'
      }`}
    >
      <span className="relative flex h-2.5 w-2.5 items-center justify-center">
        {online && (
          <>
            <motion.span
              aria-hidden="true"
              animate={{ scale: [1, 2.4], opacity: [0.75, 0] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
              className="absolute inline-flex h-full w-full rounded-full bg-emerald-400"
            />
            <motion.span
              aria-hidden="true"
              animate={{ scale: [1, 1.8], opacity: [0.5, 0] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut', delay: 0.45 }}
              className="absolute inline-flex h-full w-full rounded-full bg-emerald-500"
            />
          </>
        )}
        <span
          className={`relative inline-flex rounded-full h-2 w-2 ${
            online
              ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.9)]'
              : 'bg-zinc-400 dark:bg-zinc-600'
          }`}
        />
      </span>
      <span>
        {label}: {online ? 'ONLINE' : 'STANDBY'}
      </span>
    </motion.span>
  );
};

interface TrafficSignalLampProps {
  signal: HardwareJ1Signal | HardwareJ2Signal;
  includeYellow?: boolean;
}

const TrafficSignalLamp: React.FC<TrafficSignalLampProps> = ({
  signal,
  includeYellow = true,
}) => {
  const lamps: {
    key: 'RED' | 'YELLOW' | 'GREEN';
    active: boolean;
    activeClass: string;
    idleClass: string;
    glowColor: string;
  }[] = [
    {
      key: 'RED',
      active: signal === 'RED',
      activeClass:
        'bg-gradient-to-br from-rose-400 via-rose-500 to-rose-600 border-rose-200/80 shadow-[0_0_22px_rgba(239,68,68,0.95),0_0_6px_rgba(255,255,255,0.45)_inset]',
      idleClass: 'bg-rose-950/60 border-rose-900/40',
      glowColor: 'rgba(239,68,68,0.32)',
    },
    ...(includeYellow
      ? [
          {
            key: 'YELLOW' as const,
            active: signal === 'YELLOW',
            activeClass:
              'bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 border-amber-100/90 shadow-[0_0_22px_rgba(251,191,36,0.95),0_0_6px_rgba(255,255,255,0.45)_inset]',
            idleClass: 'bg-amber-950/60 border-amber-900/40',
            glowColor: 'rgba(251,191,36,0.3)',
          },
        ]
      : []),
    {
      key: 'GREEN',
      active: signal === 'GREEN',
      activeClass:
        'bg-gradient-to-br from-emerald-300 via-emerald-400 to-emerald-500 border-emerald-100/90 shadow-[0_0_24px_rgba(16,185,129,0.95),0_0_6px_rgba(255,255,255,0.5)_inset]',
      idleClass: 'bg-emerald-950/60 border-emerald-900/40',
      glowColor: 'rgba(16,185,129,0.35)',
    },
  ];

  return (
    <div
      className="relative inline-flex flex-col items-center gap-2.5 p-3 rounded-2xl bg-gradient-to-b from-zinc-800 via-zinc-900 to-zinc-950 border border-zinc-700/80 ring-1 ring-white/10 shadow-[0_16px_32px_-10px_rgba(0,0,0,0.75)] shrink-0"
      aria-label={`Traffic signal showing ${signal}`}
    >
      <div className="w-5 h-0.5 rounded-full bg-zinc-600/70" />
      {lamps.map((lamp) => (
        <div
          key={lamp.key}
          className="relative flex items-center justify-center p-1 rounded-full bg-black/80 ring-1 ring-white/5 shadow-inner"
        >
          {lamp.active && (
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1.4 }}
              transition={SPRING_APPLE}
              className="absolute inset-0 rounded-full blur-md pointer-events-none"
              style={{ backgroundColor: lamp.glowColor }}
            />
          )}
          <motion.div
            animate={{
              scale: lamp.active ? 1 : 0.9,
              opacity: lamp.active ? 1 : 0.32,
            }}
            transition={SPRING_APPLE}
            className={`relative w-7 h-7 rounded-full border ${
              lamp.active ? lamp.activeClass : lamp.idleClass
            }`}
            title={lamp.key}
          />
        </div>
      ))}
    </div>
  );
};

export const LiveHardwareCorridorPanel: React.FC<LiveHardwareCorridorPanelProps> = ({
  routeTitle = 'Apollo Bannerghatta → Sri Jayadeva Institute · #309 Heart',
  routeDistanceKm = 3.42,
  liveEtaLabel,
  onHardwareOnlineChange,
}) => {
  const [status, setStatus] = useState<HardwareCorridorStatus>(INITIAL_STATUS);
  const [maxCountdownSeen, setMaxCountdownSeen] = useState<number>(8);
  const [simulating, setSimulating] = useState<boolean>(false);
  const [simSecondsLeft, setSimSecondsLeft] = useState<number>(0);
  const simTimersRef = useRef<number[]>([]);

  const fetchHardwareStatus = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const res = await fetch('/api/hardware/status', { signal });
        if (!res.ok) return;
        const data = (await res.json()) as HardwareCorridorStatus;
        setStatus(data);
        onHardwareOnlineChange?.(Boolean(data.j1Online || data.j2Online));
        if (data.j1?.countdown > 0) {
          setMaxCountdownSeen((prev) => Math.max(prev, data.j1.countdown, 8));
        } else {
          setMaxCountdownSeen(8);
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          // Keep last known hardware state during transient network hiccups
        }
      }
    },
    [onHardwareOnlineChange]
  );

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const poll = async () => {
      if (!isMounted) return;
      await fetchHardwareStatus(controller.signal);
    };

    poll();
    const intervalId = window.setInterval(poll, 500);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
      controller.abort();
    };
  }, [fetchHardwareStatus]);

  useEffect(() => {
    return () => {
      simTimersRef.current.forEach((id) => window.clearTimeout(id));
      simTimersRef.current = [];
    };
  }, []);

  const postJ1 = async (payload: {
    sig: HardwareJ1Signal;
    amb: 0 | 1;
    visual: boolean;
    siren_detected: boolean;
    siren_hz: number;
    lora_tx: boolean;
    countdown: number;
  }) => {
    await fetch('/api/hardware/j1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  };

  const postJ2 = async (payload: {
    sig: HardwareJ2Signal;
    lora_rx: boolean;
    rssi: number;
  }) => {
    await fetch('/api/hardware/j2', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  };

  const handleSimulateAmbulance = async () => {
    if (simulating) return;

    simTimersRef.current.forEach((id) => window.clearTimeout(id));
    simTimersRef.current = [];

    setSimulating(true);
    setSimSecondsLeft(8);
    setMaxCountdownSeen(8);

    if (status.j1.amb === 1) {
      await postJ1({
        sig: 'RED',
        amb: 0,
        visual: false,
        siren_detected: false,
        siren_hz: 0,
        lora_tx: false,
        countdown: 0,
      });
    }

    await Promise.all([
      postJ1({
        sig: 'YELLOW',
        amb: 1,
        visual: true,
        siren_detected: true,
        siren_hz: 1152,
        lora_tx: true,
        countdown: 8,
      }),
      postJ2({
        sig: 'GREEN',
        lora_rx: true,
        rssi: -48,
      }),
    ]);
    await fetchHardwareStatus();

    const scheduleStep = (delayMs: number, fn: () => Promise<void>) => {
      const id = window.setTimeout(() => {
        void fn();
      }, delayMs);
      simTimersRef.current.push(id);
    };

    scheduleStep(800, async () => {
      await postJ1({
        sig: 'GREEN',
        amb: 1,
        visual: true,
        siren_detected: true,
        siren_hz: 1152,
        lora_tx: true,
        countdown: 7,
      });
      setSimSecondsLeft(7);
      await fetchHardwareStatus();
    });

    const sirenSequence = [1148, 1156, 1151, 1144, 1153, 1149];
    const rssiSequence = [-48, -47, -49, -48, -50, -48];

    for (let sec = 2; sec <= 7; sec += 1) {
      const remaining = 8 - sec;
      const sirenHz = sirenSequence[sec - 2] ?? 1152;
      const rssi = rssiSequence[sec - 2] ?? -48;
      scheduleStep(sec * 1000, async () => {
        await Promise.all([
          postJ1({
            sig: 'GREEN',
            amb: 1,
            visual: true,
            siren_detected: true,
            siren_hz: sirenHz,
            lora_tx: true,
            countdown: remaining,
          }),
          postJ2({
            sig: 'GREEN',
            lora_rx: true,
            rssi,
          }),
        ]);
        setSimSecondsLeft(remaining);
        await fetchHardwareStatus();
      });
    }

    scheduleStep(8000, async () => {
      await Promise.all([
        postJ1({
          sig: 'RED',
          amb: 0,
          visual: false,
          siren_detected: false,
          siren_hz: 0,
          lora_tx: false,
          countdown: 0,
        }),
        postJ2({
          sig: 'RED',
          lora_rx: false,
          rssi: 0,
        }),
      ]);
      setSimSecondsLeft(0);
      setSimulating(false);
      await fetchHardwareStatus();
    });
  };

  const { j1, j2, j1Online, j2Online, eventLog } = status;
  const j2MirroredFromTx = !j2Online && j1.lora_tx;
  const effectiveJ2Sig: HardwareJ2Signal = j2MirroredFromTx ? 'GREEN' : j2.sig;
  const isCorridorActive = j1.countdown > 0 || j1.amb === 1;
  const countdownProgress =
    j1.countdown > 0
      ? Math.max(0, Math.min(100, (j1.countdown / Math.max(1, maxCountdownSeen)) * 100))
      : 0;

  return (
    <div data-testid="live-hardware-corridor-panel" className="space-y-5">
      {/* 1. TOP HERO BANNER */}
      <section
        className={`command-surface rounded-2xl overflow-hidden transition-shadow duration-300 ${
          isCorridorActive
            ? 'ring-1 ring-emerald-500/45 shadow-[0_0_45px_-12px_rgba(16,185,129,0.4)]'
            : ''
        }`}
      >
        <div className="p-5 sm:p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                <Navigation className="w-3.5 h-3.5" />
                V2I GREEN CORRIDOR
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{routeDistanceKm} km Corridor</span>
              {liveEtaLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums text-zinc-700 dark:text-zinc-200 font-semibold">
                    ETA {liveEtaLabel}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>500ms Sync</span>
            </div>

            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-zinc-950 dark:text-white truncate">
              {routeTitle}
            </h1>
          </div>

          {/* Pulsing Hardware Status Pills + Prominent 8s Demo Action */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <OnlineBeaconBadge
              testId="hw-j1-status-badge"
              label="J1 Pi 4"
              online={j1Online}
            />
            <OnlineBeaconBadge
              testId="hw-j2-status-badge"
              label="J2 LoRa RX"
              online={j2Online}
            />

            <motion.button
              whileHover={simulating ? undefined : { scale: 1.02 }}
              whileTap={simulating ? undefined : { scale: 0.98 }}
              transition={SPRING_APPLE}
              type="button"
              data-testid="simulate-ambulance-8s-btn"
              onClick={handleSimulateAmbulance}
              disabled={simulating}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer shadow-sm ${
                simulating
                  ? 'bg-emerald-600 text-white cursor-wait shadow-[0_0_24px_-4px_rgba(16,185,129,0.75)]'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold shadow-[0_0_24px_-6px_rgba(16,185,129,0.65)]'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span className="font-mono tabular-nums">
                {simulating
                  ? `Simulating Ambulance (${simSecondsLeft}s)...`
                  : 'Simulate Ambulance — 8s'}
              </span>
            </motion.button>
          </div>
        </div>

        {/* Glowing Emergency Preemption Banner + Progress Beam */}
        <AnimatePresence initial={false}>
          {isCorridorActive && (
            <motion.div
              key="green-corridor-emergency-banner"
              data-testid="hw-green-corridor-banner"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={SPRING_APPLE}
              className="overflow-hidden border-t border-emerald-500/30 bg-gradient-to-r from-emerald-500/15 via-emerald-500/8 to-sky-500/10 dark:from-emerald-500/18 dark:via-emerald-950/45 dark:to-sky-950/30"
            >
              <div className="px-5 sm:px-6 py-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs">
                    <span className="relative flex h-2.5 w-2.5 shrink-0">
                      <motion.span
                        animate={{ scale: [1, 2.2], opacity: [0.85, 0] }}
                        transition={{ duration: 1.2, repeat: Infinity, ease: 'easeOut' }}
                        className="absolute inline-flex h-full w-full rounded-full bg-emerald-400"
                      />
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                    </span>
                    <ShieldAlert className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="font-semibold text-emerald-950 dark:text-emerald-100">
                      EMERGENCY GREEN CORRIDOR PREEMPTION ACTIVE
                    </span>
                    <span className="hidden sm:inline font-mono text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                      {j1.visual ? 'YOLOv8 Class 0' : ''}
                      {j1.visual && j1.siren_detected ? ' + ' : ''}
                      {j1.siren_detected ? `${j1.siren_hz} Hz Siren` : ''}
                      {j1.lora_tx ? ' · 433 MHz LoRa TX' : ''}
                    </span>
                  </div>

                  <div className="font-mono tabular-nums text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    Window: {j1.countdown.toFixed(1)}s remaining
                  </div>
                </div>

                <div className="relative w-full h-1.5 rounded-full bg-emerald-950/15 dark:bg-black/50 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${countdownProgress}%` }}
                    transition={SPRING_APPLE}
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.85)]"
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* 2. SPLIT 2-COLUMN HARDWARE DECK */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Junction 1 Card (Raspberry Pi 4 Edge AI) */}
        <section
          data-testid="hw-j1-card"
          className={`command-surface rounded-2xl p-5 sm:p-6 space-y-5 transition-colors duration-300 ${
            j1.amb === 1
              ? 'border-emerald-500/50 dark:border-emerald-500/45 shadow-[0_0_32px_-12px_rgba(16,185,129,0.45)]'
              : ''
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <Cpu className="w-3.5 h-3.5 text-emerald-500" />
                <span>Junction 1 · Raspberry Pi 4 Edge AI</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  data-testid="hw-j1-signal-label"
                  className={`text-2xl font-mono font-bold tracking-tight tabular-nums ${
                    j1.sig === 'GREEN'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : j1.sig === 'YELLOW'
                        ? 'text-amber-500 dark:text-amber-400'
                        : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  SIGNAL: {j1.sig}
                </span>
                {j1.amb === 1 && (
                  <motion.span
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={SPRING_APPLE}
                    className="px-2 py-0.5 rounded-md bg-emerald-500 text-zinc-950 text-[10px] font-mono font-bold uppercase tracking-wider"
                  >
                    AMB DETECTED
                  </motion.span>
                )}
              </div>
              <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                POST /api/hardware/j1 · LoRa TX:{' '}
                <strong className="text-zinc-900 dark:text-zinc-100">
                  {j1.lora_tx ? 'ACTIVE' : 'IDLE'}
                </strong>
              </p>
            </div>

            <TrafficSignalLamp signal={j1.sig} includeYellow />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <motion.div
              layout
              transition={SPRING_APPLE}
              data-testid="hw-j1-vision-badge"
              className={`p-3.5 rounded-xl border text-xs transition-colors ${
                j1.visual
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-800 dark:text-emerald-200'
                  : 'bg-zinc-50 dark:bg-zinc-900/60 border-zinc-200/80 dark:border-white/[0.06] text-zinc-600 dark:text-zinc-400'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 shrink-0" />
                  YOLOv8 Vision
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider">
                  {j1.visual ? 'DETECTED' : 'CLEAR'}
                </span>
              </div>
              <div className="text-[11px] font-mono opacity-80 mt-1">
                Class 0: Ambulance
              </div>
            </motion.div>

            <motion.div
              layout
              transition={SPRING_APPLE}
              data-testid="hw-j1-siren-badge"
              className={`p-3.5 rounded-xl border text-xs transition-colors ${
                j1.siren_detected
                  ? 'bg-amber-500/12 border-amber-500/40 text-amber-900 dark:text-amber-200'
                  : 'bg-zinc-50 dark:bg-zinc-900/60 border-zinc-200/80 dark:border-white/[0.06] text-zinc-600 dark:text-zinc-400'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 shrink-0" />
                  INMP441 Siren FFT
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider">
                  {j1.siren_detected ? 'LOCKED' : 'SCAN'}
                </span>
              </div>
              <div className="text-[11px] font-mono opacity-95 mt-1 tabular-nums">
                {j1.siren_hz} Hz <span className="opacity-70">(650–1500 Hz)</span>
              </div>
            </motion.div>
          </div>

          {/* Green Corridor Countdown */}
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-200">
                <Clock className="w-3.5 h-3.5 text-emerald-500" />
                Green Corridor Countdown
              </span>
              <span
                data-testid="hw-j1-countdown"
                className={`font-mono font-bold tabular-nums ${
                  j1.countdown > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {j1.countdown > 0 ? `${j1.countdown.toFixed(1)}s` : 'INACTIVE (0.0s)'}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-zinc-200/80 dark:bg-zinc-800 overflow-hidden">
              <motion.div
                initial={false}
                animate={{ width: `${countdownProgress}%` }}
                transition={SPRING_APPLE}
                className={`h-full rounded-full ${
                  j1.countdown > 0
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400 shadow-[0_0_10px_rgba(16,185,129,0.65)]'
                    : 'bg-zinc-300 dark:bg-zinc-700'
                }`}
              />
            </div>
          </div>
        </section>

        {/* Junction 2 Card (433 MHz LoRa Downstream) */}
        <section
          data-testid="hw-j2-card"
          className={`command-surface rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 transition-colors duration-300 ${
            effectiveJ2Sig === 'GREEN'
              ? 'border-emerald-500/50 dark:border-emerald-500/45 shadow-[0_0_32px_-12px_rgba(16,185,129,0.45)]'
              : ''
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <Radio className="w-3.5 h-3.5 text-sky-500" />
                <span>Junction 2 · 433 MHz LoRa RX ESP32</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  data-testid="hw-j2-signal-label"
                  className={`text-2xl font-mono font-bold tracking-tight tabular-nums ${
                    effectiveJ2Sig === 'GREEN'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  SIGNAL: {effectiveJ2Sig}
                </span>
              </div>
              {j2MirroredFromTx && (
                <motion.span
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={SPRING_APPLE}
                  data-testid="hw-j2-lora-tx-mirrored"
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 text-amber-800 dark:text-amber-200 text-[11px] font-mono font-semibold"
                >
                  LoRa TX Sent (J2 Offline Mirror)
                </motion.span>
              )}
              <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                POST /api/hardware/j2 · SX1278 433 MHz Downstream
              </p>
            </div>

            <TrafficSignalLamp signal={effectiveJ2Sig} includeYellow={false} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-white/[0.06]">
              <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                LoRa RSSI
              </div>
              <div
                data-testid="hw-j2-rssi"
                className="text-2xl font-mono font-bold tabular-nums text-zinc-950 dark:text-white mt-1"
              >
                {j2.lora_rx || j2.rssi !== 0 ? `${j2.rssi} dBm` : '-- dBm'}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-white/[0.06] flex flex-col justify-between">
              <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                Packet Status
              </div>
              <div
                data-testid="hw-j2-packet-status"
                className={`text-sm font-mono font-semibold mt-1 ${
                  j2.lora_rx
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : j2MirroredFromTx
                      ? 'text-amber-600 dark:text-amber-300'
                      : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {j2.lora_rx
                  ? '● RX CONFIRMED'
                  : j2MirroredFromTx
                    ? '▲ LORA TX SENT'
                    : '○ STANDBY'}
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-white/[0.06] flex items-center justify-between text-xs font-mono">
            <span className="text-zinc-500 dark:text-zinc-400">Corridor Link Sync</span>
            <span className="text-zinc-800 dark:text-zinc-200 font-semibold">
              {j2Online
                ? 'Direct ESP32 Telemetry'
                : j2MirroredFromTx
                  ? 'J1 TX Mirrored'
                  : 'Listening on 433 MHz'}
            </span>
          </div>
        </section>
      </div>

      {/* 3. BOTTOM LIVE FEED: PREEMPTION EVENT LOG */}
      <section
        data-testid="hw-event-log"
        className="command-surface rounded-2xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2 bg-zinc-50/70 dark:bg-zinc-900/40">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-950 dark:text-white">
            <Activity className="w-4 h-4 text-emerald-500" />
            <span>Preemption Event Log</span>
            <span className="text-zinc-400 font-normal">· Live AMB 0 → 1 Trigger Feed</span>
          </div>
          <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
            {eventLog.length}/20 events
          </span>
        </div>

        <div className="p-4 max-h-60 overflow-y-auto space-y-2">
          {eventLog.length === 0 ? (
            <div className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400 font-mono">
              No preemption events recorded yet. Trigger Raspberry Pi 4 or click{' '}
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                Simulate Ambulance — 8s
              </span>
              .
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {eventLog.map((evt) => (
                <motion.div
                  layout
                  key={evt.id}
                  initial={{ opacity: 0, y: -10, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={SPRING_APPLE}
                  className="px-4 py-2.5 rounded-xl bg-zinc-50/80 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 font-mono text-[11px] font-semibold">
                      AMB 0 → 1
                    </span>
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      {evt.triggerSource}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0">
                    <span>Sig: {evt.sig}</span>
                    <span aria-hidden="true">·</span>
                    <span>Window: {evt.countdown}s</span>
                    <span aria-hidden="true">·</span>
                    <span>{evt.timestamp}</span>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>
      </section>
    </div>
  );
};
