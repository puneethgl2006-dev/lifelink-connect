import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Boxes,
  GitMerge,
  Radio,
  Search,
  Thermometer,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { DonorOrgan, Patient, RoutePath } from '../types/lifelink';
import { SPRING_APPLE } from '../utils/motionConfig';

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  patients: Patient[];
  organs: DonorOrgan[];
  onNavigate: (route: RoutePath) => void;
  onSelectOrganForMatch: (organId: string) => void;
  onToggleV2iCorridor: () => void;
  onToggleTempAnomaly: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  patients,
  organs,
  onNavigate,
  onSelectOrganForMatch,
  onToggleV2iCorridor,
  onToggleTempAnomaly,
}) => {
  const [query, setQuery] = useState('');

  const filteredPatients = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return patients.slice(0, 3);
    return patients.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.hospitalName.toLowerCase().includes(q) ||
        p.organRequired.toLowerCase().includes(q)
    );
  }, [patients, query]);

  const filteredOrgans = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return organs.slice(0, 3);
    return organs.filter(
      (o) =>
        o.code.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q) ||
        o.harvestHospital.toLowerCase().includes(q) ||
        o.bloodType.toLowerCase().includes(q)
    );
  }, [organs, query]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global Clinical Command Palette"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 backdrop-blur-md pt-20 p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: -8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_APPLE}
        className="command-surface w-full max-w-2xl rounded-2xl overflow-hidden shadow-2xl"
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-zinc-200/80 dark:border-white/[0.08]">
          <Search className="w-5 h-5 text-emerald-500 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search patients (Rajesh, P-2026-00001), donor organs (#309 Heart), or run V2I commands..."
            className="w-full bg-transparent text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Command Palette"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[420px] overflow-y-auto p-4 space-y-5">
          {/* Quick Mission Actions */}
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2 px-2">
              Instant Mission Control Actions
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onToggleV2iCorridor();
                  onNavigate('/logistics');
                  onClose();
                }}
                className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Radio className="w-4 h-4 text-emerald-500 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Toggle V2I Green Corridor
                    </div>
                    <div className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                      Preempt 4 Signals (-35% ETA)
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-emerald-500" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleTempAnomaly();
                  onNavigate('/logistics');
                  onClose();
                }}
                className="flex items-center justify-between p-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Thermometer className="w-4 h-4 text-amber-500 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Simulate ESP32 Temp Anomaly
                    </div>
                    <div className="text-[10px] font-mono text-amber-600 dark:text-amber-400">
                      Test DHT22 Cold-Chain Excursion
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-amber-500" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onNavigate('/patients/new');
                  onClose();
                }}
                className="flex items-center justify-between p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/70 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/60 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <UserPlus className="w-4 h-4 text-cyan-500 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Register New Recipient
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      4-Step Intake & 12-Locus HLA
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onNavigate('/matching');
                  onClose();
                }}
                className="flex items-center justify-between p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/70 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/60 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <GitMerge className="w-4 h-4 text-emerald-500 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Multi-Criteria Matching Engine
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      40% Urg + 35% HLA + 25% Dist
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              </button>
            </div>
          </div>

          {/* Matching Recipients */}
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2 px-2">
              Waitlist Recipients ({filteredPatients.length})
            </div>
            <div className="space-y-1">
              {filteredPatients.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onNavigate('/patients');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/80 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <Users className="w-4 h-4 text-emerald-500" />
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        {p.name} · <span className="font-mono text-emerald-500">{p.id}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {p.organRequired} · ABO {p.bloodType} · {p.hospitalName}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono text-slate-400">
                    Urgency {p.urgency}/5
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Donor Organs */}
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2 px-2">
              Donor Organs ({filteredOrgans.length})
            </div>
            <div className="space-y-1">
              {filteredOrgans.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    onSelectOrganForMatch(o.id);
                    onNavigate('/matching');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/80 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <Boxes className="w-4 h-4 text-cyan-500" />
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        {o.code} · <span className="font-mono text-cyan-500">ABO {o.bloodType}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {o.harvestHospital} · {o.preservationSolution} ({o.tempCelsius}°C)
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono text-emerald-500">
                    Inspect Match →
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
