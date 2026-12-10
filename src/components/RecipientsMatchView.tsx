import React from 'react';
import { motion } from 'framer-motion';
import { Boxes, GitMerge, Users } from 'lucide-react';
import {
  DonorOrgan,
  MatchCandidateResult,
  Patient,
  RoutePath,
} from '../types/lifelink';
import { SPRING_APPLE } from '../utils/motionConfig';
import { PatientsView } from './PatientsView';
import { InventoryMatchingView } from './InventoryMatchingView';

interface RecipientsMatchViewProps {
  activeRoute: RoutePath;
  patients: Patient[];
  organs: DonorOrgan[];
  selectedOrganId: string;
  onSelectOrganId: (organId: string) => void;
  onRegisterPatient: (patient: Patient) => void;
  onNavigate: (route: RoutePath) => void;
  onApproveAndDispatch: (match: MatchCandidateResult) => void;
  onHarvestDonorOrgan: (newOrgan: DonorOrgan) => void;
  onInspectPatient: (patientId: string) => void;
}

export const RecipientsMatchView: React.FC<RecipientsMatchViewProps> = ({
  activeRoute,
  patients,
  organs,
  selectedOrganId,
  onSelectOrganId,
  onRegisterPatient,
  onNavigate,
  onApproveAndDispatch,
  onHarvestDonorOrgan,
  onInspectPatient,
}) => {
  const activeTab: 'registry' | 'matching' | 'inventory' =
    activeRoute === '/matching'
      ? 'matching'
      : activeRoute === '/inventory'
        ? 'inventory'
        : 'registry';

  const tabs: {
    id: 'registry' | 'matching' | 'inventory';
    label: string;
    route: RoutePath;
    testId: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'registry',
      label: `Recipient Registry (${patients.length})`,
      route: '/patients',
      testId: 'subnav-registry',
      icon: Users,
    },
    {
      id: 'matching',
      label: 'HLA Crossmatch',
      route: '/matching',
      testId: 'subnav-matching',
      icon: GitMerge,
    },
    {
      id: 'inventory',
      label: `Organ Vaults (${organs.length})`,
      route: '/inventory',
      testId: 'nav-/inventory',
      icon: Boxes,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Unified Sub-Workspace Segmented Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Recipients and Matching Workspace"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/[0.08]"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                data-testid={tab.testId}
                aria-selected={isSelected}
                onClick={() => onNavigate(tab.route)}
                className={`relative px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isSelected
                    ? 'text-zinc-950 dark:text-white font-semibold'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="recipients-match-subtab"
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
      </div>

      {activeTab === 'registry' ? (
        <PatientsView
          patients={patients}
          initialSubView={activeRoute === '/patients/new' ? 'new' : 'list'}
          onRegisterPatient={onRegisterPatient}
          onNavigate={onNavigate}
          onInspectPatient={onInspectPatient}
        />
      ) : (
        <InventoryMatchingView
          organs={organs}
          patients={patients}
          activeTab={activeTab === 'inventory' ? 'inventory' : 'matching'}
          selectedOrganId={selectedOrganId}
          onSelectOrganId={onSelectOrganId}
          onNavigate={onNavigate}
          onApproveAndDispatch={onApproveAndDispatch}
          onHarvestDonorOrgan={onHarvestDonorOrgan}
          onInspectPatient={onInspectPatient}
        />
      )}
    </div>
  );
};
