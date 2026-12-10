import React, { useState, useMemo } from 'react';
import {
  ArrowUpDown,
  Search,
  ArrowRight,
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

const TRANSPORTER_HERO_IMG = '/src/assets/images/hero_smart_organ_transporter_1794403695898.jpg';
const CORRIDOR_HERO_IMG = '/src/assets/images/corridor_v2i_ambulance_1794403697553.jpg';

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
        if (sortBy === 'priority') {
          return priorityRank[a.priority] - priorityRank[b.priority];
        }
        if (sortBy === 'eta') {
          return a.etaMinutes - b.etaMinutes;
        }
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
    <div className="space-y-8">
      {/* 1. TOP PRIORITY ALERT BANNER (Prompt Requirement) */}
      <section
        aria-label="Critical Priority Alert Banner"
        data-testid="priority-alert-banner"
        className="bg-rose-50/90 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/70 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-rose-700 dark:text-rose-400">
            <span>✖ UNOS Status 1 Critical</span>
            <span aria-hidden="true">·</span>
            <span>Immediate Surgical Allocation</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">98% Crossmatch Verified</span>
          </div>
          <h1 className="font-display text-lg sm:text-xl font-bold text-neutral-950 dark:text-white tracking-tight">
            Action Required: Heart Match Found • Patient #8821 / P-2026-00001 (Priority 1)
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-300">
            Donor #309 Heart (O+, Custodiol, 4.1 °C) at Apollo Bannerghatta → Rajesh Kumar at Sri Jayadeva Institute (2.87 km corridor)
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            data-testid="review-case-btn"
            onClick={() => onInspectCase('P-2026-00001')}
            className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Review Case
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/logistics')}
            className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-900 dark:text-neutral-100 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Green Corridor
          </button>
        </div>
      </section>

      {/* 2. EBISAWA SWISS-GRID 4-KPI INSTRUMENTATION STRIP + HARDWARE TELEMETRY SHOWCASE */}
      <section className="bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
        {/* Top Row: 4 Interactive KPI Cells with Exposed 1px Hairline Dividers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800">
          <button
            type="button"
            data-testid="kpi-active-cases"
            onClick={() => {
              setStatusFilter('All');
              setPriorityFilter('All');
            }}
            className="p-6 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors cursor-pointer"
          >
            <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              01. Active Cases
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-4xl font-mono font-semibold tabular-nums text-neutral-950 dark:text-white">
                {activeCases.length}
              </span>
              <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                ● Nominal
              </span>
            </div>
            <div className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
              Bengaluru South Zone · Show all cases
            </div>
          </button>

          <button
            type="button"
            data-testid="kpi-organs-in-transit"
            onClick={() => {
              setStatusFilter('In Transit');
              setPriorityFilter('All');
            }}
            className="p-6 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors cursor-pointer"
          >
            <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              02. Organs in Transit
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-4xl font-mono font-semibold tabular-nums text-neutral-950 dark:text-white">
                {organsInTransitCount}
              </span>
              <span className="text-xs font-mono text-sky-700 dark:text-sky-400">
                Unit 4 Active
              </span>
            </div>
            <div className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
              ESP32 Bio-Vault · 4.2 °C Core Temp
            </div>
          </button>

          <button
            type="button"
            data-testid="kpi-critical-matches"
            onClick={() => {
              setPriorityFilter('P1');
              setStatusFilter('All');
            }}
            className="p-6 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors cursor-pointer"
          >
            <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              03. Critical Matches
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-4xl font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                {criticalMatchesCount}
              </span>
              <span className="text-xs font-mono text-rose-600 dark:text-rose-400">
                ✖ Priority 1
              </span>
            </div>
            <div className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
              UNOS Status 1 · 98% Crossmatch Lock
            </div>
          </button>

          <button
            type="button"
            data-testid="kpi-successful-transplants"
            onClick={() => onNavigate('/matching')}
            className="p-6 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors cursor-pointer"
          >
            <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              04. Successful Transplants
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-4xl font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {successfulTransplantsCount}
              </span>
              <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
                96.4% 1-Yr Graft
              </span>
            </div>
            <div className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
              Verified Outcomes · Open Crossmatch
            </div>
          </button>
        </div>

        {/* Bottom Architectural Visual Strip: Hardware & Corridor Telemetry Proof */}
        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-neutral-200 dark:divide-neutral-800 border-t border-neutral-200 dark:border-neutral-800">
          <div className="relative h-48 overflow-hidden bg-neutral-900 group">
            <img
              src={TRANSPORTER_HERO_IMG}
              alt="ESP32 Cryo-Preservation Organ Bio-Vault Hardware"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-90 group-hover:scale-[1.02] transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-5 flex flex-col justify-end text-white">
              <div className="flex items-center gap-2 text-xs font-mono text-neutral-300">
                <span>BIO-VAULT-ESP32-04</span>
                <span aria-hidden="true">·</span>
                <span>Custodiol HTK Perfusion</span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-400">● 4.2 °C / 96% RH</span>
              </div>
              <div className="mt-1 flex items-center justify-between gap-4">
                <h2 className="font-display text-base font-semibold">
                  Smart Organ Perfusion & Cold-Chain Telemetry Module
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('/inventory')}
                  className="text-xs font-medium text-white hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Inspect Vaults <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="relative h-48 overflow-hidden bg-neutral-900 group">
            <img
              src={CORRIDOR_HERO_IMG}
              alt="ASIP_143 V2I Green Corridor Emergency Ambulance"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-90 group-hover:scale-[1.02] transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-5 flex flex-col justify-end text-white">
              <div className="flex items-center gap-2 text-xs font-mono text-neutral-300">
                <span>UNIT 4 (KA-05-MG-9143)</span>
                <span aria-hidden="true">·</span>
                <span>4 BTP Signal Junctions</span>
                <span aria-hidden="true">·</span>
                <span className={v2iActive ? 'text-emerald-400' : 'text-amber-300'}>
                  {v2iActive ? '● V2I Preemption Active (-35% ETA)' : '▲ V2I Preemption Standby'}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between gap-4">
                <h2 className="font-display text-base font-semibold">
                  Automated Vehicular Access Control (VAC) Green Wave
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('/logistics')}
                  className="text-xs font-medium text-white hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Mission Console <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. ASYMMETRIC SPLIT WORKSPACE: ACTIVE CASES QUEUE (7 COLS) + LIVE LEAFLET CORRIDOR (5 COLS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Active Cases Table */}
        <section className="lg:col-span-7 bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
          <div className="p-6 border-b border-neutral-200 dark:border-neutral-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                  01. Active Organ Transport & Allocation Queue
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Select any recipient row to inspect 12-locus HLA alleles and cold-chain dossier
                </p>
              </div>

              <button
                type="button"
                data-testid="sort-cases-btn"
                onClick={cycleSortMode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-neutral-500" />
                <span>
                  Sort: {sortBy === 'priority' ? 'Priority (P1→P3)' : sortBy === 'eta' ? 'Shortest ETA' : 'Match Score'}
                </span>
              </button>
            </div>

            {/* Apple-Style Segmented Filter Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Filter by Status"
                  className="flex items-center gap-0.5 p-1 bg-neutral-100 dark:bg-neutral-900 rounded-lg"
                >
                  {(['All', 'In Transit', 'Matching', 'Prep'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      data-testid={`status-filter-${status}`}
                      onClick={() => setStatusFilter(status)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        statusFilter === status
                          ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                          : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>

                <div
                  role="group"
                  aria-label="Filter by Priority"
                  className="flex items-center gap-0.5 p-1 bg-neutral-100 dark:bg-neutral-900 rounded-lg"
                >
                  {(['All', 'P1', 'P2', 'P3'] as const).map((prio) => (
                    <button
                      key={prio}
                      type="button"
                      data-testid={`priority-filter-${prio}`}
                      onClick={() => setPriorityFilter(prio)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        priorityFilter === prio
                          ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                          : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                      }`}
                    >
                      {prio}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative flex-1 min-w-[160px] max-w-[220px]">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter recipients..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-400"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-neutral-800 text-xs font-medium text-neutral-500 dark:text-neutral-400 bg-neutral-50/60 dark:bg-neutral-900/40">
                  <th className="py-3 px-6">Case & Recipient</th>
                  <th className="py-3 px-4">Graft · ABO</th>
                  <th className="py-3 px-4">Corridor Route</th>
                  <th className="py-3 px-4">Priority & State</th>
                  <th className="py-3 px-6 text-right">Match · ETA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 text-xs">
                {filteredAndSortedCases.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-6 text-center text-neutral-500">
                      No active transport cases match the current filter criteria.{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setStatusFilter('All');
                          setPriorityFilter('All');
                          setSearchQuery('');
                        }}
                        className="text-neutral-900 dark:text-white font-semibold underline ml-1 cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredAndSortedCases.map((c) => (
                    <tr
                      key={c.id}
                      data-testid={`inspect-case-${c.patientId}`}
                      onClick={() => onInspectCase(c.patientId)}
                      className="hover:bg-neutral-50 dark:hover:bg-neutral-900/60 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-6">
                        <div className="font-semibold text-neutral-950 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                          {c.caseNumber} · {c.patientName}
                        </div>
                        <div className="font-mono text-[11px] text-neutral-500 mt-0.5">
                          {c.patientId}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-neutral-900 dark:text-neutral-200">
                          {c.organCode}
                        </div>
                        <div className="font-mono text-[11px] text-neutral-500 mt-0.5">
                          ABO {c.bloodType}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-neutral-800 dark:text-neutral-200 truncate max-w-[185px]">
                          {c.sourceHospital}
                        </div>
                        <div className="text-[11px] text-neutral-500 truncate max-w-[185px]">
                          → {c.destinationHospital}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        {/* Clean Unboxed Metadata with Semantic Glyphs (frontend-design §1.A) */}
                        <div className="flex items-center gap-1.5 font-mono">
                          <span
                            className={`font-semibold ${
                              c.priority === 'P1'
                                ? 'text-rose-600 dark:text-rose-400'
                                : c.priority === 'P2'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-sky-600 dark:text-sky-400'
                            }`}
                          >
                            {c.priority === 'P1' ? '✖ P1' : c.priority === 'P2' ? '▲ P2' : '● P3'}
                          </span>
                          <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">·</span>
                          <span className="text-neutral-700 dark:text-neutral-300">
                            {c.status}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono tabular-nums">
                        <div className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          {c.matchScore}%
                        </div>
                        <div className="text-[11px] text-neutral-500 mt-0.5">
                          {c.etaMinutes} min
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Live Unit 4 Corridor Mini-Map */}
        <section className="lg:col-span-5 bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
            <div>
              <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                02. Live Corridor Telemetry · Unit 4
              </div>
              <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white mt-0.5">
                Bannerghatta → Jayanagar → Jayadeva
              </h2>
            </div>

            <div className="text-right shrink-0">
              <div className="text-xs text-neutral-500 dark:text-neutral-400">Live ETA</div>
              <div
                data-testid="mini-map-eta"
                className="text-2xl font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400"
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

          {/* Unboxed Swiss-Grid Telemetry Readout */}
          <div className="grid grid-cols-3 divide-x divide-neutral-200 dark:divide-neutral-800 border-y border-neutral-200 dark:border-neutral-800 py-3 text-xs">
            <div className="pr-3">
              <div className="text-neutral-500 dark:text-neutral-400">Payload</div>
              <div className="font-mono font-semibold text-neutral-900 dark:text-white mt-0.5">
                #309 Heart · O+
              </div>
            </div>
            <div className="px-3">
              <div className="text-neutral-500 dark:text-neutral-400">V2I Corridor</div>
              <div
                className={`font-mono font-semibold mt-0.5 ${
                  v2iActive
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {v2iActive ? '● Preempted' : '▲ Standby'}
              </div>
            </div>
            <div className="pl-3">
              <div className="text-neutral-500 dark:text-neutral-400">Bio-Vault</div>
              <div className="font-mono font-semibold text-neutral-900 dark:text-white mt-0.5">
                4.2 °C · 96% RH
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              data-testid="dashboard-toggle-v2i-btn"
              onClick={onToggleV2I}
              className={`flex-1 py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                v2iActive
                  ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white border border-neutral-300 dark:border-neutral-700'
                  : 'bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200'
              }`}
            >
              {v2iActive
                ? 'V2I Green Wave Active (-35% ETA)'
                : 'Activate V2I Green Corridor (-35% ETA)'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/logistics')}
              className="px-3.5 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Full Map →
            </button>
          </div>
        </section>
      </div>

      {/* 4. COLD ISCHEMIA VIABILITY COUNTDOWN MATRIX & AUTOMATIC DONATION BOX FALLBACK */}
      <section className="bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
              03. Real-Time Cold Ischemia Viability Tracker & BMCRI Donation Box Fallback
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Unmatched grafts reaching 00:00:00 viability automatically route to the Donation Box at Victoria Hospital / BMCRI (12.9636, 77.5742)
            </p>
          </div>

          <button
            type="button"
            data-testid="simulate-expiry-btn"
            onClick={onForceExpireOrgan}
            className="px-3.5 py-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 hover:bg-amber-100/80 text-amber-800 dark:text-amber-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Simulate Viability Expiry → Donation Box
          </button>
        </div>

        {/* 5-Column Exposed Hairline Swiss Grid for Donor Organs */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-neutral-200 dark:divide-neutral-800">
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
                    <span className="font-semibold text-neutral-950 dark:text-white">
                      {organ.code}
                    </span>
                    <span className="font-mono text-neutral-500">ABO {organ.bloodType}</span>
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
                    {organ.harvestHospital} · {organ.preservationSolution} ({organ.tempCelsius} °C)
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11px] text-neutral-500">Remaining</span>
                    <span
                      className={`font-mono text-lg font-semibold tabular-nums ${
                        isDonationBox || v.isExpired
                          ? 'text-rose-600 dark:text-rose-400'
                          : v.percentRemaining < 25
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-neutral-950 dark:text-white'
                      }`}
                    >
                      {v.formattedCountdown}
                    </span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden mt-2">
                    <div
                      className={`h-full transition-all duration-500 ${
                        isDonationBox || v.isExpired
                          ? 'bg-rose-500'
                          : v.percentRemaining < 25
                            ? 'bg-amber-500'
                            : 'bg-emerald-600 dark:bg-emerald-500'
                      }`}
                      style={{ width: `${isDonationBox ? 100 : v.percentRemaining}%` }}
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-neutral-500 font-mono">
                    <span>Max {organ.maxViabilityHours}h</span>
                    <span
                      className={
                        isDonationBox
                          ? 'text-rose-600 dark:text-rose-400 font-semibold'
                          : organ.status === 'In Transit'
                            ? 'text-sky-600 dark:text-sky-400 font-semibold'
                            : 'text-emerald-700 dark:text-emerald-400'
                      }
                    >
                      {isDonationBox ? '✖ BMCRI Box' : `● ${organ.status}`}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Donation Box Status Footer */}
        <div
          data-testid="donation-box-panel"
          className="px-6 py-4 bg-neutral-50 dark:bg-neutral-900/50 border-t border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
        >
          <div className="space-y-0.5">
            <div className="font-semibold text-neutral-900 dark:text-white">
              Automated Fallback Protocol · Donation Box (Victoria Hospital / BMCRI)
            </div>
            <div className="text-neutral-500 dark:text-neutral-400">
              {donatedBmcriOrgans.length === 0
                ? 'Standby: Any unmatched organ reaching 00:00:00 cold ischemia is automatically transferred to Victoria Hospital / BMCRI so zero biological grafts are wasted.'
                : `${donatedBmcriOrgans[0].code} (${donatedBmcriOrgans[0].bloodType}) automatically routed to Victoria Hospital / BMCRI Tissue & Valve Donation Box.`}
            </div>
          </div>
          <div className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-white shrink-0">
            BMCRI Dock: {donatedBmcriOrgans.length} Routed Graft(s)
          </div>
        </div>
      </section>
    </div>
  );
};
