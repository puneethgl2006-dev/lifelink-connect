import React, { useState, useEffect } from 'react';
import {
  Dna,
  Navigation,
  Printer,
  Save,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  DonorOrgan,
  HlaProfile,
  MatchCandidateResult,
  Patient,
  RoutePath,
  UnosStatus,
} from '../types/lifelink';
import { BENGALURU_HOSPITALS } from '../data/seedData';
import {
  calculateBmi,
  calculateMultiCriteriaMatch,
  evaluateOrganViability,
  urgencyFromUnosStatus,
} from '../utils/clinicalMath';

interface CaseInspectorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient | null;
  organ: DonorOrgan | null;
  onApproveAndDispatch: (match: MatchCandidateResult) => void;
  onUpdatePatient: (patientId: string, updates: Partial<Patient>) => void;
  onDeletePatient: (patientId: string) => void;
  onNavigate: (route: RoutePath) => void;
}

const HLA_KEYS: (keyof HlaProfile)[] = [
  'A1',
  'A2',
  'B1',
  'B2',
  'C1',
  'C2',
  'DR1',
  'DR2',
  'DQ1',
  'DQ2',
  'DP1',
  'DP2',
];

export const CaseInspectorDrawer: React.FC<CaseInspectorDrawerProps> = ({
  isOpen,
  onClose,
  patient,
  organ,
  onApproveAndDispatch,
  onUpdatePatient,
  onDeletePatient,
  onNavigate,
}) => {
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editUnos, setEditUnos] = useState<UnosStatus>('Status 1 Critical');
  const [editUrgency, setEditUrgency] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [editWeightKg, setEditWeightKg] = useState<number>(70);
  const [editHospitalName, setEditHospitalName] = useState<string>('Sri Jayadeva Institute');
  const [editNotes, setEditNotes] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState<string>('');

  useEffect(() => {
    if (patient) {
      setEditUnos(patient.unosStatus);
      setEditUrgency(patient.urgency);
      setEditWeightKg(patient.weightKg);
      setEditHospitalName(patient.hospitalName);
      setEditNotes(patient.clinicalNotes);
      setSavedNotice('');
      setIsEditing(false);
    }
  }, [patient]);

  if (!isOpen || !patient || !organ) return null;

  const match = calculateMultiCriteriaMatch(organ, patient);
  const viability = evaluateOrganViability(
    organ.elapsedSeconds,
    organ.maxViabilityHours,
    organ.status
  );

  const selectableHospitals = BENGALURU_HOSPITALS.filter((h) => !h.isFallbackCenter);

  const handleSaveUpdates = (e: React.FormEvent) => {
    e.preventDefault();
    const targetHosp =
      selectableHospitals.find((h) => h.name === editHospitalName) || selectableHospitals[0];
    const nextBmi = calculateBmi(patient.heightCm || 170, editWeightKg);
    onUpdatePatient(patient.id, {
      unosStatus: editUnos,
      urgency: editUrgency,
      weightKg: editWeightKg,
      bmi: nextBmi,
      hospitalName: targetHosp.name,
      coordinates: targetHosp.coordinates,
      clinicalNotes: editNotes,
    });
    setIsEditing(false);
    setSavedNotice('Recipient clinical record updated & persisted to server database.');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Surgical Case Crossmatch Inspector"
      className="fixed inset-0 z-50 flex justify-end bg-neutral-950/70 backdrop-blur-xs"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#0d131f] border-l border-neutral-200 dark:border-neutral-800 h-full overflow-y-auto p-6 flex flex-col justify-between shadow-2xl">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between border-b border-neutral-200 dark:border-neutral-800 pb-4">
            <div>
              <div className="text-xs font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-semibold">
                ASIP_143 Surgical Crossmatch & Cold-Chain Dossier
              </div>
              <h2 className="text-xl font-bold text-neutral-900 dark:text-white mt-1">
                {organ.code} → {patient.name} ({patient.id})
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {organ.harvestHospital} to {patient.hospitalName} ({match.distanceKm} km Haversine Corridor)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Dossier
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Case Inspector"
                className="p-2 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {savedNotice && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 font-medium">
              ● {savedNotice}
            </div>
          )}

          {/* 4-Column Score & Survival Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
              <div className="text-[10px] text-emerald-600 dark:text-emerald-400 uppercase">
                TOTAL MATCH
              </div>
              <div className="text-2xl font-bold text-neutral-900 dark:text-white mt-1">
                {match.totalMatchScore}%
              </div>
              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">
                Multi-Criteria
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/30">
              <div className="text-[10px] text-sky-600 dark:text-sky-400 uppercase">
                1-YR SURVIVAL
              </div>
              <div className="text-2xl font-bold text-neutral-900 dark:text-white mt-1">
                {match.survivalProbability}%
              </div>
              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">
                Graft Estimate
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
              <div className="text-[10px] text-neutral-500 uppercase">VIABILITY LEFT</div>
              <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {viability.formattedCountdown}
              </div>
              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">
                {organ.preservationSolution} · {organ.tempCelsius}°C
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
              <div className="text-[10px] text-neutral-500 uppercase">HLA ALLELES</div>
              <div className="text-2xl font-bold text-neutral-900 dark:text-white mt-1">
                {match.hlaMatchedLoci}/12
              </div>
              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">
                ABO {organ.bloodType} → {patient.bloodType}
              </div>
            </div>
          </div>

          {/* Side-by-Side Donor vs Recipient Cards (with Edit Toggle) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-900/80 border border-neutral-200 dark:border-neutral-800 space-y-2">
              <div className="text-xs font-mono uppercase text-sky-600 dark:text-sky-400 font-semibold">
                Donor Graft Telemetry
              </div>
              <div className="text-sm font-bold text-neutral-900 dark:text-white">
                {organ.code} ({organ.id})
              </div>
              <div className="text-xs text-neutral-600 dark:text-neutral-300 space-y-1 font-mono">
                <div>ABO Group: {organ.bloodType} · Age {organ.donorAge}y</div>
                <div>Solution: {organ.preservationSolution} ({organ.tempCelsius}°C)</div>
                <div>Hub: {organ.harvestHospital}</div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-900/80 border border-neutral-200 dark:border-neutral-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase text-emerald-600 dark:text-emerald-400 font-semibold">
                  Recipient Clinical Profile
                </span>
                <button
                  type="button"
                  data-testid="edit-patient-dossier-btn"
                  onClick={() => setIsEditing((prev) => !prev)}
                  className="text-xs font-semibold text-neutral-900 dark:text-white underline cursor-pointer"
                >
                  {isEditing ? 'Cancel Edit' : 'Edit Record'}
                </button>
              </div>
              <div className="text-sm font-bold text-neutral-900 dark:text-white">
                {patient.name} ({patient.id})
              </div>
              <div className="text-xs text-neutral-600 dark:text-neutral-300 space-y-1 font-mono">
                <div>
                  ABO Group: {patient.bloodType} · Age {patient.age}y · BMI {patient.bmi}
                </div>
                <div>
                  Tier: {patient.unosStatus} (Urg {patient.urgency}/5)
                </div>
                <div>Hub: {patient.hospitalName}</div>
              </div>
            </div>
          </div>

          {/* Interactive Recipient Edit Form */}
          {isEditing && (
            <form
              onSubmit={handleSaveUpdates}
              className="p-4 rounded-xl bg-neutral-100/80 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 space-y-4"
            >
              <div className="text-xs font-bold text-neutral-950 dark:text-white">
                Update Recipient Clinical Status & Allocation Parameters
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                    UNOS Urgency Tier
                  </label>
                  <select
                    value={editUnos}
                    onChange={(e) => {
                      const nextStatus = e.target.value as UnosStatus;
                      setEditUnos(nextStatus);
                      setEditUrgency(urgencyFromUnosStatus(nextStatus));
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-950 dark:text-white"
                  >
                    <option value="Status 1 Critical">Status 1 Critical (5/5)</option>
                    <option value="Status 2 Urgent">Status 2 Urgent (4/5)</option>
                    <option value="Status 3 Active">Status 3 Active (3/5)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                    Weight (kg)
                  </label>
                  <input
                    type="number"
                    step={0.1}
                    value={editWeightKg}
                    onChange={(e) => setEditWeightKg(Number(e.target.value) || 70)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-xs font-mono text-neutral-950 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                    Transplant Hospital
                  </label>
                  <select
                    value={editHospitalName}
                    onChange={(e) => setEditHospitalName(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-950 dark:text-white"
                  >
                    {selectableHospitals.map((h) => (
                      <option key={h.id} value={h.name}>
                        {h.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                  Clinical Notes & Hemodynamic Summary
                </label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-950 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  data-testid="discharge-patient-btn"
                  onClick={() => {
                    onDeletePatient(patient.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Discharge / Remove from Waitlist
                </button>

                <button
                  type="submit"
                  data-testid="save-patient-updates-btn"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Clinical Updates
                </button>
              </div>
            </form>
          )}

          {/* 12-Locus HLA Allele Comparison Matrix */}
          <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-900/80 border border-neutral-200 dark:border-neutral-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Dna className="w-4 h-4 text-emerald-500" />
                <span className="text-xs font-bold text-neutral-900 dark:text-white">
                  12-Locus HLA Tissue Typing Comparison (A1 – DP2)
                </span>
              </div>
              <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                {match.hlaMatchedLoci} of 12 Loci Identical
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {HLA_KEYS.map((key) => {
                const dVal = organ.hlaTyping[key];
                const rVal = patient.hlaTyping[key];
                const isMatch = dVal === rVal;
                return (
                  <div
                    key={key}
                    className={`p-2 rounded-lg border text-[11px] font-mono ${
                      isMatch
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    <div className="font-bold flex items-center justify-between">
                      <span>{key}</span>
                      <span>{isMatch ? '✓' : '≠'}</span>
                    </div>
                    <div className="truncate text-[10px] opacity-85 mt-0.5">{rVal}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3 mt-6">
          <button
            type="button"
            onClick={() => {
              onNavigate('/logistics');
              onClose();
            }}
            className="px-4 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 flex items-center gap-2 cursor-pointer"
          >
            <Navigation className="w-4 h-4 text-sky-500" />
            <span>Open V2I Corridor Map</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-medium text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onApproveAndDispatch(match);
                onClose();
                onNavigate('/logistics');
              }}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-lg shadow-emerald-600/20"
            >
              <Truck className="w-4 h-4" />
              <span>Approve & Dispatch V2I Transport</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
