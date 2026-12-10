import React, { useState, useMemo } from 'react';
import { Plus, Download, Printer, X } from 'lucide-react';
import {
  BloodType,
  DonorOrgan,
  HlaProfile,
  MatchCandidateResult,
  OrganSpecification,
  OrganType,
  Patient,
  RoutePath,
} from '../types/lifelink';
import {
  BENGALURU_HOSPITALS,
  DEFAULT_HLA_PROFILES,
  ORGAN_SPECIFICATIONS,
} from '../data/seedData';
import {
  calculateMultiCriteriaMatch,
  downloadCsvReport,
  evaluateOrganViability,
} from '../utils/clinicalMath';

interface InventoryMatchingViewProps {
  organs: DonorOrgan[];
  patients: Patient[];
  activeTab: 'inventory' | 'matching';
  selectedOrganId: string;
  onSelectOrganId: (organId: string) => void;
  onNavigate: (route: RoutePath) => void;
  onApproveAndDispatch: (match: MatchCandidateResult) => void;
  onHarvestDonorOrgan: (newOrgan: DonorOrgan) => void;
  onInspectPatient?: (patientId: string) => void;
}

const TRANSPORTER_HERO_IMG = '/src/assets/images/hero_smart_organ_transporter_1794403695898.jpg';
const BLOOD_TYPES: BloodType[] = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'];
const HLA_LOCI: (keyof HlaProfile)[] = [
  'A1', 'A2', 'B1', 'B2', 'C1', 'C2',
  'DR1', 'DR2', 'DQ1', 'DQ2', 'DP1', 'DP2',
];

export const InventoryMatchingView: React.FC<InventoryMatchingViewProps> = ({
  organs,
  patients,
  activeTab,
  selectedOrganId,
  onSelectOrganId,
  onNavigate,
  onApproveAndDispatch,
  onHarvestDonorOrgan,
  onInspectPatient,
}) => {
  const [dispatchedNotice, setDispatchedNotice] = useState<string>('');
  const [isHarvestModalOpen, setIsHarvestModalOpen] = useState<boolean>(false);

  // New Donor Organ Harvest Form State
  const [harvestOrganType, setHarvestOrganType] = useState<OrganType>('Heart');
  const [harvestBloodType, setHarvestBloodType] = useState<BloodType>('O+');
  const [harvestDonorAge, setHarvestDonorAge] = useState<number>(28);
  const [harvestHospitalId, setHarvestHospitalId] = useState<string>('HOSP-APOLLO');
  const [harvestSolution, setHarvestSolution] = useState<string>('Custodiol');
  const [harvestTempC, setHarvestTempC] = useState<number>(4.0);
  const [harvestViabilityHrs, setHarvestViabilityHrs] = useState<number>(5);
  const [harvestHla, setHarvestHla] = useState<HlaProfile>(DEFAULT_HLA_PROFILES.rajesh);

  const selectedOrgan = useMemo(
    () => organs.find((o) => o.id === selectedOrganId) || organs[0],
    [organs, selectedOrganId]
  );

  const rankedMatches = useMemo(() => {
    if (!selectedOrgan) return [];
    return patients
      .map((patient) => ({
        patient,
        result: calculateMultiCriteriaMatch(selectedOrgan, patient),
      }))
      .sort((a, b) => b.result.totalMatchScore - a.result.totalMatchScore);
  }, [selectedOrgan, patients]);

  const selectableHospitals = BENGALURU_HOSPITALS.filter((h) => !h.isFallbackCenter);

  const handleSelectOrganTypePreset = (type: OrganType) => {
    setHarvestOrganType(type);
    const spec = ORGAN_SPECIFICATIONS.find((s) => s.organType === type);
    if (spec) {
      setHarvestTempC(spec.nominalTempCelsius);
      setHarvestViabilityHrs(spec.maxViabilityHours);
      setHarvestSolution(spec.solutions[0] || 'UW');
    }
  };

  const handleCreateHarvestedOrgan = (e: React.FormEvent) => {
    e.preventDefault();
    const numCode = Math.floor(700 + Math.random() * 290);
    const hosp =
      selectableHospitals.find((h) => h.id === harvestHospitalId) || selectableHospitals[0];
    const spec =
      ORGAN_SPECIFICATIONS.find((s) => s.organType === harvestOrganType) ||
      ORGAN_SPECIFICATIONS[0];

    const newOrgan: DonorOrgan = {
      id: `ORG-${numCode}`,
      code: `#${numCode} ${harvestOrganType === 'Kidneys' ? 'Kidney' : harvestOrganType}`,
      organType: harvestOrganType,
      bloodType: harvestBloodType,
      donorAge: harvestDonorAge,
      harvestHospital: hosp.name,
      coordinates: hosp.coordinates,
      harvestTimeIso: new Date().toLocaleTimeString('en-IN'),
      maxViabilityHours: harvestViabilityHrs,
      elapsedSeconds: 60,
      tempCelsius: harvestTempC,
      targetTempRange: spec.tempRangeLabel,
      preservationSolution: harvestSolution,
      hlaTyping: harvestHla,
      status: 'Available',
    };

    onHarvestDonorOrgan(newOrgan);
    onSelectOrganId(newOrgan.id);
    setIsHarvestModalOpen(false);
  };

  const handleExportCrossmatchCsv = () => {
    if (!selectedOrgan) return;
    downloadCsvReport(
      `asip143_crossmatch_${selectedOrgan.id}.csv`,
      [
        'Donor Organ',
        'Donor ABO',
        'Recipient ID',
        'Recipient Name',
        'Recipient ABO',
        'Required Organ',
        'UNOS Status',
        'Total Match Score (%)',
        '40% Urgency Score',
        '35% ABO/HLA Score',
        'HLA Loci Matched',
        '25% Proximity Score',
        'Distance (km)',
        '1-Yr Survival Estimate (%)',
      ],
      rankedMatches.map(({ patient, result }) => [
        selectedOrgan.code,
        selectedOrgan.bloodType,
        patient.id,
        patient.name,
        patient.bloodType,
        patient.organRequired,
        patient.unosStatus,
        result.totalMatchScore,
        result.urgencyScore,
        result.compatibilityScore,
        `${result.hlaMatchedLoci}/12`,
        result.proximityScore,
        result.distanceKm,
        result.survivalProbability,
      ])
    );
  };

  if (activeTab === 'inventory') {
    return (
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-6">
          <div>
            <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              03. Cold-Chain Bio-Vault Inventory · Bengaluru Procurement Network
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-neutral-950 dark:text-white mt-1">
              Available Donor Organs & Preservation Specifications
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-testid="open-harvest-organ-modal-btn"
              onClick={() => setIsHarvestModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Log Donor Organ Harvest
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/matching')}
              className="px-4 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Multi-Criteria Matching Engine →
            </button>
          </div>
        </div>

        {/* Organ Specifications & Viability Limits Matrix (Swiss 4-Column Grid + Hardware Showcase) */}
        <section className="bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-neutral-200 dark:divide-neutral-800">
            <div className="lg:col-span-4 relative min-h-[200px] bg-neutral-900">
              <img
                src={TRANSPORTER_HERO_IMG}
                alt="ESP32 Cryo-Preservation Organ Bio-Vault"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent p-5 flex flex-col justify-end text-white">
                <div className="text-xs font-mono text-emerald-400">● ISO-13485 Cryo-Telemetry</div>
                <div className="font-display text-base font-semibold mt-0.5">
                  Standardized Cold Ischemia Thresholds
                </div>
              </div>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800">
              {ORGAN_SPECIFICATIONS.map((spec: OrganSpecification) => (
                <div key={spec.organType} className="p-5 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="text-xs font-medium text-neutral-500">Organ Protocol</div>
                    <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white mt-0.5">
                      {spec.organType}
                    </h2>
                  </div>
                  <div className="space-y-1.5 text-xs font-mono">
                    <div>
                      <span className="text-neutral-500">Viability: </span>
                      <span className="font-semibold text-neutral-950 dark:text-white">
                        {spec.viabilityWindowLabel}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500">Thermal: </span>
                      <span className="text-sky-700 dark:text-sky-400 font-semibold">
                        {spec.tempRangeLabel}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500">Solutions: </span>
                      <span className="text-neutral-800 dark:text-neutral-200">
                        {spec.solutions.join(', ')}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Live Donor Organ Inventory Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {organs.map((organ) => {
            const v = evaluateOrganViability(
              organ.elapsedSeconds,
              organ.maxViabilityHours,
              organ.status
            );
            const isDonationBox = organ.status === 'Donated (BMCRI)';

            return (
              <div
                key={organ.id}
                className="bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono text-neutral-500">
                    <span>{organ.id} · ABO {organ.bloodType}</span>
                    <span
                      className={
                        isDonationBox
                          ? 'text-rose-600 dark:text-rose-400 font-semibold'
                          : organ.status === 'In Transit'
                            ? 'text-sky-600 dark:text-sky-400 font-semibold'
                            : 'text-emerald-700 dark:text-emerald-400 font-semibold'
                      }
                    >
                      {isDonationBox ? '✖ Donation Box' : `● ${organ.status}`}
                    </span>
                  </div>

                  <h3 className="font-display text-xl font-bold text-neutral-950 dark:text-white">
                    {organ.code}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {organ.harvestHospital} · Donor Age {organ.donorAge}y · {organ.preservationSolution} ({organ.tempCelsius} °C)
                  </p>
                </div>

                <div className="space-y-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-neutral-500">Cold Ischemia Remaining</span>
                    <span className="text-xl font-mono font-semibold tabular-nums text-neutral-950 dark:text-white">
                      {v.formattedCountdown}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                    <div
                      className={`h-full ${
                        isDonationBox || v.isExpired
                          ? 'bg-rose-500'
                          : v.percentRemaining < 25
                            ? 'bg-amber-500'
                            : 'bg-emerald-600'
                      }`}
                      style={{ width: `${isDonationBox ? 100 : v.percentRemaining}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectOrganId(organ.id);
                      onNavigate('/matching');
                    }}
                    className="w-full py-2.5 px-4 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-semibold text-neutral-900 dark:text-white transition-colors cursor-pointer"
                  >
                    Run Multi-Criteria Crossmatch →
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Donor Organ Harvest Intake Modal */}
        {isHarvestModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Log Donor Organ Harvest"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto"
          >
            <div className="w-full max-w-2xl bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 space-y-5 shadow-2xl">
              <div className="flex items-start justify-between border-b border-neutral-200 dark:border-neutral-800 pb-4">
                <div>
                  <div className="text-xs font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                    NOTTO / ASIP_143 Organ Retrieval Protocol
                  </div>
                  <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white mt-0.5">
                    Log Newly Harvested Donor Graft & 12-Locus HLA
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsHarvestModalOpen(false)}
                  className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateHarvestedOrgan} className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['Heart', 'Kidneys', 'Liver', 'Lungs'] as OrganType[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleSelectOrganTypePreset(t)}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        harvestOrganType === t
                          ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950'
                          : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                      Donor ABO / Rh
                    </label>
                    <select
                      value={harvestBloodType}
                      onChange={(e) => setHarvestBloodType(e.target.value as BloodType)}
                      className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs font-mono text-neutral-950 dark:text-white"
                    >
                      {BLOOD_TYPES.map((bt) => (
                        <option key={bt} value={bt}>
                          {bt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                      Donor Age (yrs)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={85}
                      value={harvestDonorAge}
                      onChange={(e) => setHarvestDonorAge(Number(e.target.value) || 28)}
                      className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs font-mono text-neutral-950 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                      Retrieval Hospital Hub
                    </label>
                    <select
                      value={harvestHospitalId}
                      onChange={(e) => setHarvestHospitalId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-950 dark:text-white"
                    >
                      {selectableHospitals.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                      Preservation Solution
                    </label>
                    <select
                      value={harvestSolution}
                      onChange={(e) => setHarvestSolution(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-950 dark:text-white"
                    >
                      {['Custodiol', 'UW', 'HTK', 'Perfadex', 'Steen'].map((sol) => (
                        <option key={sol} value={sol}>
                          {sol}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                      Core Temp (°C)
                    </label>
                    <input
                      type="number"
                      step={0.1}
                      value={harvestTempC}
                      onChange={(e) => setHarvestTempC(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs font-mono text-neutral-950 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                      Max Viability Window (hrs)
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={48}
                      value={harvestViabilityHrs}
                      onChange={(e) => setHarvestViabilityHrs(Number(e.target.value) || 6)}
                      className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs font-mono text-neutral-950 dark:text-white"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                      Donor 12-Locus HLA Profile
                    </span>
                    <div className="flex gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setHarvestHla(DEFAULT_HLA_PROFILES.rajesh)}
                        className="text-emerald-700 dark:text-emerald-400 underline cursor-pointer"
                      >
                        Preset: Match Rajesh (Heart)
                      </button>
                      <span>·</span>
                      <button
                        type="button"
                        onClick={() => setHarvestHla(DEFAULT_HLA_PROFILES.priya)}
                        className="text-emerald-700 dark:text-emerald-400 underline cursor-pointer"
                      >
                        Preset: Match Priya (Kidney)
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {HLA_LOCI.map((locus) => (
                      <div key={String(locus)}>
                        <label className="block text-[10px] font-mono text-neutral-500">
                          {String(locus)}
                        </label>
                        <input
                          type="text"
                          value={harvestHla[locus]}
                          onChange={(e) =>
                            setHarvestHla((prev) => ({ ...prev, [locus]: e.target.value }))
                          }
                          className="w-full px-2 py-1 rounded bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 font-mono text-[11px] text-neutral-950 dark:text-white"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                  <button
                    type="button"
                    onClick={() => setIsHarvestModalOpen(false)}
                    className="px-4 py-2 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-400 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    data-testid="submit-harvest-organ-btn"
                    className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Save Graft to Cold-Chain Inventory
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Multi-Criteria Matching Engine View
  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-6">
        <div>
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            03. Algorithmic Allocation Engine · ASIP_143 Formula
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-neutral-950 dark:text-white mt-1">
            Multi-Criteria Organ Matching & Survival Probability
          </h1>
          <p className="text-xs font-mono text-neutral-600 dark:text-neutral-400 mt-1">
            Match Score = (40% Urgency + 35% ABO/HLA Compatibility + 25% Haversine Proximity)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="export-crossmatch-csv-btn"
            onClick={handleExportCrossmatchCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Crossmatch CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Official Report
          </button>
        </div>
      </div>

      {/* Apple Segmented Organ Selector */}
      <div
        role="group"
        aria-label="Select Donor Organ for Crossmatch"
        className="flex flex-wrap items-center gap-1 p-1 bg-neutral-200/75 dark:bg-neutral-900 rounded-lg"
      >
        {organs.map((o) => (
          <button
            key={o.id}
            type="button"
            data-testid={`match-select-organ-${o.id}`}
            onClick={() => onSelectOrganId(o.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedOrgan?.id === o.id
                ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs font-semibold'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
            }`}
          >
            {o.code} ({o.bloodType})
          </button>
        ))}
      </div>

      {dispatchedNotice && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
          {dispatchedNotice}
        </div>
      )}

      {/* Selected Donor Graft Header Strip */}
      {selectedOrgan && (
        <section className="bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">
              Source Donor Graft Selected for Crossmatch
            </div>
            <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white">
              {selectedOrgan.code} · Donor ABO {selectedOrgan.bloodType} · {selectedOrgan.harvestHospital}
            </h2>
            <div className="text-xs font-mono text-neutral-500">
              Preservation: {selectedOrgan.preservationSolution} · Core Temp: {selectedOrgan.tempCelsius} °C · Coordinates: [{selectedOrgan.coordinates[0].toFixed(4)}, {selectedOrgan.coordinates[1].toFixed(4)}]
            </div>
          </div>

          <div className="font-mono text-xs text-neutral-600 dark:text-neutral-300 border-t md:border-t-0 md:border-l border-neutral-200 dark:border-neutral-800 pt-3 md:pt-0 md:pl-6 shrink-0">
            <div className="text-neutral-400">Weighting Calibration</div>
            <div className="font-semibold text-neutral-950 dark:text-white mt-0.5">
              40% Urgency · 35% ABO/HLA · 25% Haversine
            </div>
          </div>
        </section>
      )}

      {/* Ranked Candidate Cards with Circular Progress Ring & Unboxed Swiss Grid Breakdown */}
      <div className="space-y-4">
        {rankedMatches.map(({ patient, result }, idx) => {
          const radius = 28;
          const circumference = 2 * Math.PI * radius;
          const dashOffset =
            circumference - (result.totalMatchScore / 100) * circumference;
          const isRecommended = result.totalMatchScore >= 80 && result.aboCompatible;

          return (
            <div
              key={patient.id}
              data-testid={`match-candidate-${patient.id}`}
              className={`bg-white dark:bg-[#11131A] border rounded-xl p-6 transition-colors ${
                idx === 0 && isRecommended
                  ? 'border-neutral-900 dark:border-neutral-200'
                  : 'border-neutral-200 dark:border-neutral-800'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                {/* Left: Circular Progress Ring + Recipient Bio */}
                <div className="flex items-center gap-5">
                  <div className="relative w-18 h-18 flex items-center justify-center shrink-0">
                    <svg className="w-18 h-18 -rotate-90" viewBox="0 0 72 72">
                      <circle
                        cx="36"
                        cy="36"
                        r={radius}
                        stroke="currentColor"
                        strokeWidth="5"
                        fill="transparent"
                        className="text-neutral-200 dark:text-neutral-800"
                      />
                      <circle
                        cx="36"
                        cy="36"
                        r={radius}
                        stroke="currentColor"
                        strokeWidth="5"
                        strokeDasharray={circumference}
                        strokeDashoffset={dashOffset}
                        strokeLinecap="round"
                        fill="transparent"
                        className={
                          result.totalMatchScore >= 80
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : result.totalMatchScore >= 55
                              ? 'text-amber-500'
                              : 'text-rose-500'
                        }
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-sm font-mono font-bold tabular-nums text-neutral-950 dark:text-white">
                        {result.totalMatchScore}%
                      </span>
                      <span className="text-[9px] text-neutral-500">Match</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                        {patient.name}
                      </h3>
                      <span className="font-mono text-xs text-neutral-500">
                        · {patient.id} · {patient.unosStatus}
                      </span>
                    </div>

                    <div className="text-xs text-neutral-600 dark:text-neutral-400">
                      Requires <strong className="text-neutral-950 dark:text-white">{patient.organRequired}</strong> · ABO{' '}
                      <strong className="font-mono text-neutral-950 dark:text-white">{patient.bloodType}</strong> · Age {patient.age}y · BMI {patient.bmi.toFixed(1)} · {patient.hospitalName} ({result.distanceKm} km)
                    </div>

                    <div className="text-xs text-neutral-500 italic">
                      “{patient.clinicalNotes}”
                    </div>
                  </div>
                </div>

                {/* Center: Exposed 4-Cell Swiss Telemetry Breakdown */}
                <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-neutral-200 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-neutral-50/60 dark:bg-neutral-900/40 shrink-0">
                  <div className="px-3.5 py-2.5">
                    <div className="text-[10px] text-neutral-500">40% Urgency</div>
                    <div className="text-sm font-mono font-semibold tabular-nums text-neutral-950 dark:text-white mt-0.5">
                      {result.urgencyScore}/40
                    </div>
                    <div className="text-[10px] font-mono text-neutral-500">
                      Score {patient.urgency}/5
                    </div>
                  </div>

                  <div className="px-3.5 py-2.5">
                    <div className="text-[10px] text-neutral-500">35% ABO/HLA</div>
                    <div className="text-sm font-mono font-semibold tabular-nums text-neutral-950 dark:text-white mt-0.5">
                      {result.compatibilityScore}/35
                    </div>
                    <div className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                      {result.hlaMatchedLoci}/12 Loci
                    </div>
                  </div>

                  <div className="px-3.5 py-2.5">
                    <div className="text-[10px] text-neutral-500">25% Proximity</div>
                    <div className="text-sm font-mono font-semibold tabular-nums text-neutral-950 dark:text-white mt-0.5">
                      {result.proximityScore}/25
                    </div>
                    <div className="text-[10px] font-mono text-sky-700 dark:text-sky-400">
                      {result.distanceKm} km
                    </div>
                  </div>

                  <div className="px-3.5 py-2.5">
                    <div className="text-[10px] text-neutral-500">Survival Prob</div>
                    <div className="text-sm font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                      {result.survivalProbability}%
                    </div>
                    <div className="text-[10px] font-mono text-neutral-500">
                      1-Yr Graft
                    </div>
                  </div>
                </div>

                {/* Right: Primary Dispatch + HLA Dossier Action */}
                <div className="flex flex-col gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid={`approve-dispatch-${patient.id}`}
                    onClick={() => {
                      if (!selectedOrgan) return;
                      setDispatchedNotice(
                        `Dispatched ${selectedOrgan.code} to ${patient.name} (${patient.hospitalName}) with ${result.totalMatchScore}% match.`
                      );
                      onApproveAndDispatch(result);
                    }}
                    className={`px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      isRecommended
                        ? 'bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200'
                        : 'border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                    }`}
                  >
                    Approve & Dispatch Transport
                  </button>
                  {onInspectPatient && (
                    <button
                      type="button"
                      onClick={() => onInspectPatient(patient.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:underline transition-colors cursor-pointer text-center"
                    >
                      Inspect & Edit HLA Dossier
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
