import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  Radio,
  Search,
} from 'lucide-react';
import {
  ActiveCase,
  CaseStatus,
  DonorOrgan,
  PriorityLevel,
  RoutePath,
  TrafficJunction,
} from '../types/lifelink';
import { evaluateOrganViability } from '../utils/clinicalMath';
import { SPRING_APPLE, STAGGER_CONTAINER, STAGGER_ITEM } from '../utils/motionConfig';
import { LeafletCorridorMap } from './LeafletCorridorMap';

interface DashboardViewProps {
  activeCases: ActiveCase[];
  organs: DonorOrgan[];
  junctions: TrafficJunction[];
  v2iActive: boolean;
  ambulancePosition: [number, number];
  liveEtaSeconds: number;
  successfulTransplantsCount: number;
  onNavigate: (route: RoutePath) => void;
  onToggleV2I: () => void;
  onForceExpireOrgan: () => void;
  onInspectCase: (patientId: string) => void;
}

function formatEtaClock(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  activeCases,
  organs,
  junctions,
  v2iActive,
  ambulancePosition,
  liveEtaSeconds,
  successfulTransplantsCount,
  onNavigate,
  onToggleV2I,
  onForceExpireOrgan,
  onInspectCase,
}) => {
  const [statusFilter, setStatusFilter] = useState<'All' | CaseStatus>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityLevel>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'priority' | 'eta' | 'match'>('priority');

  const priorityRank: Record<PriorityLevel, number> = { P1: 1, P2: 2, P3: 3 };

  const filteredAndSortedCases = useMemo(() => {
    return activeCases
      .filter((c) => (statusFilter === 'All' ? true : c.status === statusFilter))
      .filter((c) => (priorityFilter === 'All' ? true : c.priority === priorityFilter))
      .filter((c) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          c.patientName.toLowerCase().includes(q) ||
          c.patientId.toLowerCase().includes(q) ||
          c.caseNumber.toLowerCase().includes(q) ||
          c.organCode.toLowerCase().includes(q) ||
          c.destinationHospital.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'priority') return priorityRank[a.priority] - priorityRank[b.priority];
        if (sortBy === 'eta') return a.etaMinutes - b.etaMinutes;
        return b.matchScore - a.matchScore;
      });
  }, [activeCases, statusFilter, priorityFilter, searchQuery, sortBy]);

  const organsInTransitCount = activeCases.filter((c) => c.status === 'In Transit').length;
  const criticalMatchesCount = activeCases.filter((c) => c.priority === 'P1').length;
  const donatedBmcriOrgans = organs.filter((o) => o.status === 'Donated (BMCRI)');

  const cycleSortMode = () => {
    setSortBy((prev) =>
      prev === 'priority' ? 'eta' : prev === 'eta' ? 'match' : 'priority'
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. CRITICAL P1 DISPATCH BANNER */}
      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={SPRING_APPLE}
        aria-label="Critical Priority Alert Banner"
        data-testid="priority-alert-banner"
        className="rounded-2xl border border-rose-500/35 bg-rose-500/8 dark:bg-rose-950/25 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs"
      >
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono font-semibold text-rose-600 dark:text-rose-400">
            <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
              <AlertTriangle className="w-3.5 h-3.5" />
              UNOS Status 1 Critical
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">98% Crossmatch Verified</span>
          </div>
          <h1 className="font-display text-lg sm:text-xl font-bold text-zinc-950 dark:text-white tracking-tight">
            Heart Match Found · Patient #8821 / P-2026-00001 (Priority 1)
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300">
            Donor #309 Heart (O+, Custodiol, 4.1 °C) · Apollo Bannerghatta → Sri Jayadeva Institute
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            transition={SPRING_APPLE}
            type="button"
            data-testid="review-case-btn"
            onClick={() => onInspectCase('P-2026-00001')}
            className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold shadow-xs whitespace-nowrap cursor-pointer"
          >
            Review Case
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            transition={SPRING_APPLE}
            type="button"
            onClick={() => onNavigate('/logistics')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-zinc-300 dark:border-white/[0.12] bg-white dark:bg-[#111114] hover:bg-zinc-50 dark:hover:bg-zinc-900 text-zinc-900 dark:text-zinc-100 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            Open Green Corridor
            <ArrowRight className="w-3.5 h-3.5" />
          </motion.button>
        </div>
      </motion.section>

      {/* 2. 4-KPI INSTRUMENTATION STRIP */}
      <section className="command-surface rounded-2xl overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-zinc-200/80 dark:divide-white/[0.08]">
          <button
            type="button"
            data-testid="kpi-active-cases"
            onClick={() => {
              setStatusFilter('All');
              setPriorityFilter('All');
            }}
            className="p-5 sm:p-6 text-left hover:bg-zinc-50 dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Active Cases
            </div>
            <div className="mt-2.5 flex items-baseline gap-2.5">
              <span className="text-3xl sm:text-4xl font-mono font-bold tabular-nums text-zinc-950 dark:text-white">
                {activeCases.length}
              </span>
              <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                ● Nominal
              </span>
            </div>
            <div className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              Bengaluru South Queue
            </div>
          </button>

          <button
            type="button"
            data-testid="kpi-organs-in-transit"
            onClick={() => {
              setStatusFilter('In Transit');
              setPriorityFilter('All');
            }}
            className="p-5 sm:p-6 text-left hover:bg-zinc-50 dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Organs in Transit
            </div>
            <div className="mt-2.5 flex items-baseline gap-2.5">
              <span className="text-3xl sm:text-4xl font-mono font-bold tabular-nums text-zinc-950 dark:text-white">
                {organsInTransitCount}
              </span>
              <span className="text-xs font-mono text-sky-600 dark:text-sky-400">
                Unit 4 Active
              </span>
            </div>
            <div className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              Bio-Vault · 4.2 °C Core
            </div>
          </button>

          <button
            type="button"
            data-testid="kpi-critical-matches"
            onClick={() => {
              setPriorityFilter('P1');
              setStatusFilter('All');
            }}
            className="p-5 sm:p-6 text-left hover:bg-zinc-50 dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Critical P1 Matches
            </div>
            <div className="mt-2.5 flex items-baseline gap-2.5">
              <span className="text-3xl sm:text-4xl font-mono font-bold tabular-nums text-rose-500">
                {criticalMatchesCount}
              </span>
              <span className="text-xs font-mono text-rose-500">
                Priority 1
              </span>
            </div>
            <div className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              UNOS Status 1 Lock
            </div>
          </button>

          <button
            type="button"
            data-testid="kpi-successful-transplants"
            onClick={() => onNavigate('/matching')}
            className="p-5 sm:p-6 text-left hover:bg-zinc-50 dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Transplants Completed
            </div>
            <div className="mt-2.5 flex items-baseline gap-2.5">
              <span className="text-3xl sm:text-4xl font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {successfulTransplantsCount}
              </span>
              <span className="text-xs font-mono text-zinc-500">96.4% Graft</span>
            </div>
            <div className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              Verified Outcomes
            </div>
          </button>
        </div>
      </section>

      {/* 3. ASYMMETRIC SPLIT WORKSPACE: QUEUE + LIVE CORRIDOR MINI-MAP */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 command-surface rounded-2xl overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-zinc-200/80 dark:border-white/[0.08] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-zinc-950 dark:text-white">
                  Active Organ Transport Queue
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Click any row to inspect 12-locus HLA typing and dispatch details
                </p>
              </div>

              <button
                type="button"
                data-testid="sort-cases-btn"
                onClick={cycleSortMode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200/90 dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-white/20 transition-colors whitespace-nowrap cursor-pointer"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-zinc-500" />
                <span>
                  {sortBy === 'priority' ? 'Priority' : sortBy === 'eta' ? 'ETA' : 'Match Score'}
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Filter by Status"
                  className="flex items-center gap-0.5 p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-white/[0.06] rounded-lg"
                >
                  {(['All', 'In Transit', 'Matching', 'Prep'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      data-testid={`status-filter-${status}`}
                      onClick={() => setStatusFilter(status)}
                      className={`relative px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        statusFilter === status
                          ? 'text-zinc-950 dark:text-white font-semibold'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                      }`}
                    >
                      {statusFilter === status && (
                        <motion.span
                          layoutId="dash-status-pill"
                          transition={SPRING_APPLE}
                          className="absolute inset-0 rounded-md bg-white dark:bg-zinc-800 shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{status}</span>
                    </button>
                  ))}
                </div>

                <div
                  role="group"
                  aria-label="Filter by Priority"
                  className="flex items-center gap-0.5 p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-white/[0.06] rounded-lg"
                >
                  {(['All', 'P1', 'P2', 'P3'] as const).map((prio) => (
                    <button
                      key={prio}
                      type="button"
                      data-testid={`priority-filter-${prio}`}
                      onClick={() => setPriorityFilter(prio)}
                      className={`relative px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        priorityFilter === prio
                          ? 'text-zinc-950 dark:text-white font-semibold'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                      }`}
                    >
                      {priorityFilter === prio && (
                        <motion.span
                          layoutId="dash-prio-pill"
                          transition={SPRING_APPLE}
                          className="absolute inset-0 rounded-md bg-white dark:bg-zinc-800 shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{prio}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative flex-1 min-w-[160px] max-w-[220px]">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter queue..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/[0.08] text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500/60"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200/80 dark:border-white/[0.08] text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 bg-zinc-50/60 dark:bg-zinc-900/35">
                  <th className="py-3 px-5">Case & Recipient</th>
                  <th className="py-3 px-4">Graft</th>
                  <th className="py-3 px-4">Corridor</th>
                  <th className="py-3 px-4">State</th>
                  <th className="py-3 px-5 text-right">Match · ETA</th>
                </tr>
              </thead>
              <motion.tbody
                variants={STAGGER_CONTAINER}
                initial="hidden"
                animate="show"
                className="divide-y divide-zinc-200/80 dark:divide-white/[0.06] text-xs"
              >
                {filteredAndSortedCases.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-6 text-center text-zinc-500">
                      No active cases match these filters.{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setStatusFilter('All');
                          setPriorityFilter('All');
                          setSearchQuery('');
                        }}
                        className="text-zinc-950 dark:text-white font-semibold underline ml-1 cursor-pointer"
                      >
                        Reset
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredAndSortedCases.map((c) => (
                    <motion.tr
                      key={c.id}
                      variants={STAGGER_ITEM}
                      data-testid={`inspect-case-${c.patientId}`}
                      onClick={() => onInspectCase(c.patientId)}
                      className="hover:bg-zinc-50 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-zinc-950 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                          {c.caseNumber} · {c.patientName}
                        </div>
                        <div className="font-mono text-[11px] text-zinc-500 mt-0.5">
                          {c.patientId}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-zinc-900 dark:text-zinc-200">
                          {c.organCode}
                        </div>
                        <div className="font-mono text-[11px] text-zinc-500 mt-0.5">
                          ABO {c.bloodType}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-zinc-800 dark:text-zinc-200 truncate max-w-[170px]">
                          {c.sourceHospital}
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate max-w-[170px]">
                          → {c.destinationHospital}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 font-mono">
                          <span
                            className={`font-semibold ${
                              c.priority === 'P1'
                                ? 'text-rose-500'
                                : c.priority === 'P2'
                                  ? 'text-amber-500'
                                  : 'text-sky-500'
                            }`}
                          >
                            {c.priority}
                          </span>
                          <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                          <span className="text-zinc-600 dark:text-zinc-300">{c.status}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums">
                        <div className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          {c.matchScore}%
                        </div>
                        <div className="text-[11px] text-zinc-500 mt-0.5">
                          {c.etaMinutes} min
                        </div>
                      </td>
                    </motion.tr>
                  ))
                )}
              </motion.tbody>
            </table>
          </div>
        </section>

        {/* Live Unit 4 Corridor Mini-Map */}
        <section className="lg:col-span-5 command-surface rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-4 border-b border-zinc-200/80 dark:border-white/[0.08] pb-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Unit 4 Telemetry
              </div>
              <h2 className="font-display text-base sm:text-lg font-bold text-zinc-950 dark:text-white mt-0.5">
                Apollo → Sri Jayadeva Corridor
              </h2>
            </div>

            <div className="text-right shrink-0">
              <div className="text-[11px] font-mono text-zinc-500">Live ETA</div>
              <div
                data-testid="mini-map-eta"
                className="text-2xl font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400"
              >
                {formatEtaClock(liveEtaSeconds)}
              </div>
            </div>
          </div>

          <LeafletCorridorMap
            mode="mini"
            ambulancePosition={ambulancePosition}
            junctions={junctions}
            v2iActive={v2iActive}
            heightClass="h-60"
          />

          <div className="grid grid-cols-3 divide-x divide-zinc-200/80 dark:divide-white/[0.08] border-y border-zinc-200/80 dark:border-white/[0.08] py-3 text-xs">
            <div className="pr-3">
              <div className="text-zinc-500">Payload</div>
              <div className="font-mono font-semibold text-zinc-950 dark:text-white mt-0.5">
                #309 Heart · O+
              </div>
            </div>
            <div className="px-3">
              <div className="text-zinc-500">V2I Link</div>
              <div
                className={`font-mono font-semibold mt-0.5 ${
                  v2iActive ? 'text-emerald-500' : 'text-amber-500'
                }`}
              >
                {v2iActive ? '● Preempted' : '▲ Standby'}
              </div>
            </div>
            <div className="pl-3">
              <div className="text-zinc-500">Cryo-Box</div>
              <div className="font-mono font-semibold tabular-nums text-zinc-950 dark:text-white mt-0.5">
                4.2 °C · 96%
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              data-testid="dashboard-toggle-v2i-btn"
              onClick={onToggleV2I}
              className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2 ${
                v2iActive
                  ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                  : 'bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              {v2iActive ? 'V2I Active (-35% ETA)' : 'Activate V2I Preemption'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/logistics')}
              className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-white/[0.08] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.04] transition-colors whitespace-nowrap cursor-pointer"
            >
              Corridor →
            </button>
          </div>
        </section>
      </div>

      {/* 4. COLD ISCHEMIA VIABILITY TRACKER */}
      <section className="command-surface rounded-2xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-zinc-200/80 dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-zinc-950 dark:text-white">
              Cold Ischemia Viability &amp; BMCRI Donation Box Fallback
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Unmatched grafts reaching 00:00:00 automatically route to Victoria Hospital / BMCRI
            </p>
          </div>

          <button
            type="button"
            data-testid="simulate-expiry-btn"
            onClick={onForceExpireOrgan}
            className="px-3.5 py-2 rounded-xl border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Test Expiry Fallback
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-zinc-200/80 dark:divide-white/[0.08]">
          {organs.map((organ) => {
            const v = evaluateOrganViability(
              organ.elapsedSeconds,
              organ.maxViabilityHours,
              organ.status
            );
            const isDonationBox = organ.status === 'Donated (BMCRI)';

            return (
              <div key={organ.id} className="p-5 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-zinc-950 dark:text-white">
                      {organ.code}
                    </span>
                    <span className="font-mono text-zinc-500">ABO {organ.bloodType}</span>
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                    {organ.harvestHospital} · {organ.tempCelsius} °C
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11px] text-zinc-500">Viability</span>
                    <span
                      className={`font-mono text-base font-bold tabular-nums ${
                        isDonationBox || v.isExpired
                          ? 'text-rose-500'
                          : v.percentRemaining < 25
                            ? 'text-amber-500'
                            : 'text-zinc-950 dark:text-white'
                      }`}
                    >
                      {v.formattedCountdown}
                    </span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden mt-2">
                    <div
                      className={`h-full transition-all duration-500 ${
                        isDonationBox || v.isExpired
                          ? 'bg-rose-500'
                          : v.percentRemaining < 25
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                      }`}
                      style={{ width: `${isDonationBox ? 100 : v.percentRemaining}%` }}
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-500 font-mono">
                    <span>Max {organ.maxViabilityHours}h</span>
                    <span
                      className={
                        isDonationBox
                          ? 'text-rose-500 font-semibold'
                          : organ.status === 'In Transit'
                            ? 'text-sky-500 font-semibold'
                            : 'text-emerald-600 dark:text-emerald-400'
                      }
                    >
                      {isDonationBox ? 'BMCRI Box' : organ.status}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div
          data-testid="donation-box-panel"
          className="px-5 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/40 border-t border-zinc-200/80 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <span className="text-zinc-600 dark:text-zinc-400">
            {donatedBmcriOrgans.length === 0
              ? 'BMCRI Fallback Standby: Zero biological graft waste protocol active.'
              : `${donatedBmcriOrgans[0].code} (${donatedBmcriOrgans[0].bloodType}) routed to Victoria Hospital / BMCRI Donation Box.`}
          </span>
          <span className="font-mono tabular-nums font-semibold text-zinc-950 dark:text-white">
            BMCRI Dock: {donatedBmcriOrgans.length} Graft(s)
          </span>
        </div>
      </section>
    </div>
  );
};
