import React, { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import { motion } from 'framer-motion';
import {
  Search,
  ChevronRight,
  ChevronLeft,
  Download,
} from 'lucide-react';
import {
  BloodType,
  HlaProfile,
  HospitalHub,
  OrganSpecification,
  OrganType,
  Patient,
  RoutePath,
  UnosStatus,
} from '../types/lifelink';
import { BENGALURU_HOSPITALS, ORGAN_SPECIFICATIONS } from '../data/seedData';
import { calculateBmi, downloadCsvReport } from '../utils/clinicalMath';
import { SPRING_APPLE, STAGGER_CONTAINER, STAGGER_ITEM } from '../utils/motionConfig';

interface PatientsViewProps {
  patients: Patient[];
  initialSubView: 'list' | 'new';
  onRegisterPatient: (patient: Patient) => void;
  onNavigate: (route: RoutePath) => void;
  onInspectPatient: (patientId: string) => void;
}

const BLOOD_TYPES: BloodType[] = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'];
const HLA_LOCI: (keyof HlaProfile)[] = [
  'A1', 'A2', 'B1', 'B2', 'C1', 'C2',
  'DR1', 'DR2', 'DQ1', 'DQ2', 'DP1', 'DP2',
];

const DEFAULT_HLA: HlaProfile = {
  A1: 'A*02:01',
  A2: 'A*24:02',
  B1: 'B*15:01',
  B2: 'B*40:01',
  C1: 'C*03:04',
  C2: 'C*07:02',
  DR1: 'DRB1*04:01',
  DR2: 'DRB1*15:01',
  DQ1: 'DQB1*03:02',
  DQ2: 'DQB1*06:02',
  DP1: 'DPB1*04:01',
  DP2: 'DPB1*05:01',
};

export const PatientsView: React.FC<PatientsViewProps> = ({
  patients,
  initialSubView,
  onRegisterPatient,
  onNavigate,
  onInspectPatient,
}) => {
  const [subView, setSubView] = useState<'list' | 'new'>(initialSubView);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  useEffect(() => {
    setSubView(initialSubView);
  }, [initialSubView]);

  // Step 1: Demographics
  const [name, setName] = useState<string>('');
  const [mrn, setMrn] = useState<string>(() => `MRN-${Math.floor(1000 + Math.random() * 9000)}`);
  const [dob, setDob] = useState<string>('1984-05-19');
  const [sex, setSex] = useState<'M' | 'F' | 'Other'>('M');

  // Step 2: Clinical Compatibility
  const [organRequired, setOrganRequired] = useState<OrganType>('Heart');
  const [bloodType, setBloodType] = useState<BloodType>('O+');
  const [heightCm, setHeightCm] = useState<number>(172);
  const [weightKg, setWeightKg] = useState<number>(70);
  const [hla, setHla] = useState<HlaProfile>(DEFAULT_HLA);

  // Step 3: Logistics
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>('HOSP-JAYADEVA');

  // Step 4: UNOS Status
  const [unosStatus, setUnosStatus] = useState<UnosStatus>('Status 1 Critical');
  const [urgency, setUrgency] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [clinicalNotes, setClinicalNotes] = useState<string>(
    'Decompensated heart failure, awaiting urgent orthotopic transplant'
  );
  const [formError, setFormError] = useState<string>('');

  // Leaflet Hospital Selector Map for Step 3
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  const selectableHospitals: HospitalHub[] = BENGALURU_HOSPITALS.filter(
    (h) => !h.isFallbackCenter
  );
  const selectedHospital: HospitalHub =
    selectableHospitals.find((h) => h.id === selectedHospitalId) || selectableHospitals[0];

  const liveBmi = calculateBmi(heightCm, weightKg);

  const computedAge = (() => {
    const birthYear = parseInt(dob.split('-')[0] || '1984', 10);
    return Math.max(1, Math.min(100, 2026 - birthYear));
  })();

  useEffect(() => {
    if (subView !== 'new' || step !== 3 || !mapContainerRef.current) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(mapContainerRef.current, {
      center: [12.9177, 77.5933],
      zoom: 12,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 18,
    }).addTo(map);

    selectableHospitals.forEach((h) => {
      const isSelected = h.id === selectedHospitalId;
      const icon = L.divIcon({
        className: 'hospital-selector-marker',
        html: `<div style="
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 4px 10px;
          border-radius: 6px;
          background: ${isSelected ? '#09090b' : '#ffffff'};
          color: ${isSelected ? '#ffffff' : '#09090b'};
          border: 1.5px solid #09090b;
          font-size: 11px;
          font-weight: 600;
          white-space: nowrap;
          box-shadow: 0 4px 12px rgba(0,0,0,0.18);
          cursor: pointer;
        ">
          <span>✚</span>
          <span>${h.shortName}</span>
        </div>`,
        iconSize: [125, 26],
        iconAnchor: [62, 13],
      });

      const marker = L.marker(h.coordinates, { icon }).addTo(map);
      marker.on('click', () => {
        setSelectedHospitalId(h.id);
      });
    });

    mapInstanceRef.current = map;

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [subView, step, selectedHospitalId, selectableHospitals]);

  const handleSavePatient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Please enter the patient full name in Step 1.');
      setStep(1);
      return;
    }

    const nextIndex = patients.length + 1;
    const newId = `P-2026-${String(nextIndex).padStart(5, '0')}`;

    const newRecord: Patient = {
      id: newId,
      mrn: mrn.trim() || `MRN-${1000 + nextIndex}`,
      name: name.trim(),
      dob,
      age: computedAge,
      sex,
      bloodType,
      organRequired,
      urgency,
      unosStatus,
      heightCm,
      weightKg,
      bmi: liveBmi,
      hospitalName: selectedHospital.name,
      coordinates: selectedHospital.coordinates,
      clinicalNotes: clinicalNotes.trim() || 'Registered via ASIP_143 Clinical Intake',
      hlaTyping: hla,
      registeredAt: new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    };

    onRegisterPatient(newRecord);
    setName('');
    setFormError('');
    setStep(1);
    setSubView('list');
  };

  const filteredPatients = patients.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q) ||
      p.organRequired.toLowerCase().includes(q) ||
      p.hospitalName.toLowerCase().includes(q) ||
      p.bloodType.toLowerCase().includes(q)
    );
  });

  if (subView === 'list') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-6">
          <div>
            <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              02. Clinical Recipient Registry · Bengaluru Transplant Network
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-neutral-950 dark:text-white mt-1">
              Waitlist Recipients & 12-Locus HLA Profiles
            </h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
              Select any recipient to inspect full HLA tissue typing or launch multi-criteria crossmatching.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, name, organ..."
                className="pl-8 pr-3 py-2 rounded-lg bg-white dark:bg-[#11131A] border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-500"
              />
            </div>

            {/* Apple Segmented View Switcher */}
            <div className="flex items-center gap-0.5 p-1 bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-lg">
              {(['table', 'cards'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`relative px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    viewMode === mode
                      ? 'text-zinc-950 dark:text-white font-semibold'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
                  }`}
                >
                  {viewMode === mode && (
                    <motion.span
                      layoutId="patients-view-mode-pill"
                      transition={SPRING_APPLE}
                      className="absolute inset-0 rounded-md bg-white dark:bg-zinc-800 shadow-xs border border-zinc-200/70 dark:border-zinc-700/70"
                    />
                  )}
                  <span className="relative z-10">
                    {mode === 'table' ? 'Table' : 'Dossier Grid'}
                  </span>
                </button>
              ))}
            </div>

            <button
              type="button"
              data-testid="export-patients-csv-btn"
              onClick={() =>
                downloadCsvReport(
                  'lifelink_recipient_registry.csv',
                  [
                    'Patient ID',
                    'MRN',
                    'Full Name',
                    'Age',
                    'Sex',
                    'Blood Type',
                    'Organ Required',
                    'Urgency (1-5)',
                    'UNOS Status',
                    'BMI',
                    'Transplant Hospital',
                    'Clinical Notes',
                  ],
                  patients.map((p) => [
                    p.id,
                    p.mrn,
                    p.name,
                    p.age,
                    p.sex,
                    p.bloodType,
                    p.organRequired,
                    p.urgency,
                    p.unosStatus,
                    p.bmi,
                    p.hospitalName,
                    p.clinicalNotes,
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>

            <button
              type="button"
              data-testid="open-new-patient-btn"
              onClick={() => {
                setSubView('new');
                onNavigate('/patients/new');
              }}
              className="px-4 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Register New Recipient
            </button>
          </div>
        </div>

        {viewMode === 'table' ? (
          <section className="command-surface rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse" data-testid="patient-registry-table">
                <thead>
                  <tr className="border-b border-zinc-200/80 dark:border-zinc-800/80 text-xs font-medium text-zinc-500 dark:text-zinc-400 bg-zinc-50/70 dark:bg-zinc-900/40">
                    <th className="py-3.5 px-6">Patient ID</th>
                    <th className="py-3.5 px-4">Recipient & Clinical Summary</th>
                    <th className="py-3.5 px-4">Age · Sex</th>
                    <th className="py-3.5 px-4">BMI</th>
                    <th className="py-3.5 px-4">Blood · Organ</th>
                    <th className="py-3.5 px-4">Urgency (1–5)</th>
                    <th className="py-3.5 px-4">Transplant Center</th>
                    <th className="py-3.5 px-6 text-right">Registered</th>
                  </tr>
                </thead>
                <motion.tbody
                  variants={STAGGER_CONTAINER}
                  initial="hidden"
                  animate="show"
                  className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 text-xs"
                >
                  {filteredPatients.map((p) => (
                    <motion.tr
                      key={p.id}
                      variants={STAGGER_ITEM}
                      onClick={() => onInspectPatient(p.id)}
                      className="hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors cursor-pointer group"
                    >
                      <td className="py-4 px-6 font-mono font-semibold text-neutral-950 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400">
                        {p.id}
                      </td>
                      <td className="py-4 px-4">
                        <div className="font-semibold text-neutral-950 dark:text-white">
                          {p.name}
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 max-w-xs truncate">
                          {p.clinicalNotes}
                        </div>
                      </td>
                      <td className="py-4 px-4 font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                        {p.age}y · {p.sex}
                      </td>
                      <td className="py-4 px-4 font-mono tabular-nums font-semibold text-neutral-900 dark:text-white">
                        {p.bmi.toFixed(1)}
                      </td>
                      <td className="py-4 px-4 font-mono">
                        <span className="font-semibold text-neutral-950 dark:text-white">
                          {p.bloodType}
                        </span>
                        <span className="mx-1.5 text-neutral-300 dark:text-neutral-700" aria-hidden="true">·</span>
                        <span className="text-neutral-700 dark:text-neutral-300">
                          {p.organRequired}
                        </span>
                      </td>
                      <td className="py-4 px-4 font-mono">
                        <span
                          className={`font-semibold ${
                            p.urgency === 5
                              ? 'text-rose-600 dark:text-rose-400'
                              : p.urgency === 4
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-sky-600 dark:text-sky-400'
                          }`}
                        >
                          {p.urgency === 5 ? '✖' : p.urgency === 4 ? '▲' : '●'} {p.urgency}/5
                        </span>
                        <span className="mx-1.5 text-neutral-300 dark:text-neutral-700" aria-hidden="true">·</span>
                        <span className="text-neutral-600 dark:text-neutral-400">
                          {p.unosStatus}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <div className="text-neutral-900 dark:text-neutral-200">{p.hospitalName}</div>
                        <div className="font-mono text-[10px] text-neutral-500">
                          {p.coordinates[0].toFixed(4)}, {p.coordinates[1].toFixed(4)}
                        </div>
                      </td>
                      <td className="py-4 px-6 text-right font-mono tabular-nums text-neutral-500">
                        {p.registeredAt}
                      </td>
                    </motion.tr>
                  ))}
                </motion.tbody>
              </table>
            </div>
          </section>
        ) : (
          <motion.div
            variants={STAGGER_CONTAINER}
            initial="hidden"
            animate="show"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {filteredPatients.map((p) => (
              <motion.div
                key={p.id}
                variants={STAGGER_ITEM}
                whileHover={{ y: -2 }}
                transition={SPRING_APPLE}
                onClick={() => onInspectPatient(p.id)}
                className="command-surface rounded-xl p-6 hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors cursor-pointer flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs font-mono text-neutral-500">
                    <span>{p.id}</span>
                    <span
                      className={
                        p.urgency === 5
                          ? 'text-rose-600 dark:text-rose-400 font-semibold'
                          : p.urgency === 4
                            ? 'text-amber-600 dark:text-amber-400 font-semibold'
                            : 'text-sky-600 dark:text-sky-400 font-semibold'
                      }
                    >
                      {p.unosStatus} ({p.urgency}/5)
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white mt-1">
                    {p.name}
                  </h2>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                    {p.clinicalNotes}
                  </p>
                </div>

                <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-neutral-600 dark:text-neutral-400">
                  <span>
                    {p.organRequired} · ABO {p.bloodType} · BMI {p.bmi.toFixed(1)}
                  </span>
                  <span className="text-neutral-950 dark:text-white font-semibold">
                    Inspect HLA →
                  </span>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    );
  }

  // 4-Step Patient Registration Wizard
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200 dark:border-neutral-800 pb-6">
        <div>
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            02. Clinical Recipient Intake · 4-Stage Enrolment
          </div>
          <h1 className="font-display text-2xl font-bold text-neutral-950 dark:text-white mt-1">
            Register New Transplant Recipient & 12-Locus HLA Profile
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setSubView('list');
            onNavigate('/patients');
          }}
          className="px-3.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors self-start cursor-pointer"
        >
          ← Back to Registry
        </button>
      </div>

      {/* Stepper Bar (Swiss Grid 4-Column) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
        {[
          { num: 1, title: '01. Demographics', sub: 'Name, MRN, DOB, Sex' },
          { num: 2, title: '02. Clinical & HLA', sub: 'Organ, ABO, BMI, 12-Loci' },
          { num: 3, title: '03. Logistics Hub', sub: 'Bengaluru Leaflet Map' },
          { num: 4, title: '04. UNOS Priority', sub: 'Status 1–3 & Enrollment' },
        ].map((item) => {
          const isCurrent = step === item.num;
          return (
            <button
              key={item.num}
              type="button"
              data-testid={`reg-step-${item.num}`}
              onClick={() => setStep(item.num as 1 | 2 | 3 | 4)}
              className={`p-4 text-left transition-colors cursor-pointer ${
                isCurrent
                  ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                  : 'hover:bg-neutral-50 dark:hover:bg-neutral-900'
              }`}
            >
              <div className="text-xs font-semibold">{item.title}</div>
              <div
                className={`text-[11px] mt-0.5 ${
                  isCurrent ? 'text-neutral-300 dark:text-neutral-600' : 'text-neutral-500'
                }`}
              >
                {item.sub}
              </div>
            </button>
          );
        })}
      </div>

      {formError && (
        <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
          {formError}
        </div>
      )}

      <form
        onSubmit={handleSavePatient}
        className="bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 sm:p-8 space-y-6"
      >
        {step === 1 && (
          <div className="space-y-6">
            <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
              <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                Step 1: Recipient Demographics & Identity
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Enter verified hospital admission identity for UNOS / NOTTO crossmatching.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Full Legal Name *
                </label>
                <input
                  type="text"
                  required
                  data-testid="input-patient-name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setFormError('');
                  }}
                  placeholder="e.g., Ananya Rao"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-neutral-900 dark:focus:border-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Medical Record Number (MRN) *
                </label>
                <input
                  type="text"
                  required
                  value={mrn}
                  onChange={(e) => setMrn(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-sm font-mono text-neutral-950 dark:text-white focus:outline-none focus:border-neutral-900 dark:focus:border-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Date of Birth (Computed Age: {computedAge} yrs)
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-sm font-mono text-neutral-950 dark:text-white focus:outline-none focus:border-neutral-900 dark:focus:border-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Biological Sex
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['M', 'F', 'Other'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSex(s)}
                      className={`py-2.5 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        sex === s
                          ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                          : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      {s === 'M' ? 'Male (M)' : s === 'F' ? 'Female (F)' : 'Other'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-neutral-200 dark:border-neutral-800">
              <button
                type="button"
                data-testid="step1-next-btn"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-950 text-xs font-semibold transition-colors cursor-pointer"
              >
                Continue to Step 2 <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
              <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                Step 2: Clinical Compatibility, Biometrics & 12-Locus HLA Typing
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Configure required organ, ABO/Rh group, live BMI calculation, and HLA loci A1–DP2.
              </p>
            </div>

            {/* Required Organ Cards */}
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                Required Organ Graft
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {ORGAN_SPECIFICATIONS.map((spec: OrganSpecification) => {
                  const active = organRequired === spec.organType;
                  return (
                    <button
                      key={spec.organType}
                      type="button"
                      data-testid={`select-organ-${spec.organType}`}
                      onClick={() => setOrganRequired(spec.organType)}
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                          : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200'
                      }`}
                    >
                      <div className="text-sm font-bold">{spec.organType}</div>
                      <div className="text-[11px] font-mono opacity-80 mt-1">
                        {spec.viabilityWindowLabel} · {spec.tempRangeLabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ABO / Rh Buttons + Height / Weight + Live BMI */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  ABO / Rh Blood Group
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {BLOOD_TYPES.map((bt) => (
                    <button
                      key={bt}
                      type="button"
                      data-testid={`select-blood-${bt}`}
                      onClick={() => setBloodType(bt)}
                      className={`py-2 px-3 rounded-lg font-mono text-xs font-semibold border transition-colors cursor-pointer ${
                        bloodType === bt
                          ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                          : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      {bt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Height (cm)
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={230}
                    value={heightCm}
                    onChange={(e) => setHeightCm(Number(e.target.value) || 170)}
                    className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 font-mono text-sm text-neutral-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Weight (kg)
                  </label>
                  <input
                    type="number"
                    min={25}
                    max={200}
                    value={weightKg}
                    onChange={(e) => setWeightKg(Number(e.target.value) || 70)}
                    className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 font-mono text-sm text-neutral-950 dark:text-white"
                  />
                </div>
                <div
                  data-testid="live-bmi-badge"
                  className="p-2.5 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-center"
                >
                  <div className="text-[10px] text-neutral-500">Auto BMI</div>
                  <div className="text-lg font-mono font-bold tabular-nums text-neutral-950 dark:text-white">
                    {liveBmi.toFixed(1)}
                  </div>
                </div>
              </div>
            </div>

            {/* 12-Field HLA Tissue Typing Grid (A1 - DP2) */}
            <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center justify-between mb-3">
                <label className="text-xs font-semibold text-neutral-900 dark:text-white">
                  12-Field HLA Tissue Typing Grid (Loci A1 – DP2)
                </label>
                <span className="text-[11px] font-mono text-neutral-500">
                  MHC Class I & II Alleles
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                {HLA_LOCI.map((locus) => (
                  <div key={String(locus)}>
                    <label className="block text-[10px] font-mono text-neutral-500 mb-1">
                      HLA-{String(locus)}
                    </label>
                    <input
                      type="text"
                      value={hla[locus]}
                      onChange={(e) =>
                        setHla((prev: HlaProfile) => ({
                          ...prev,
                          [locus]: e.target.value,
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-md bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 font-mono text-xs text-neutral-950 dark:text-white"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-between pt-4 border-t border-neutral-200 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="button"
                data-testid="step2-next-btn"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-950 text-xs font-semibold cursor-pointer"
              >
                Continue to Step 3 <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
              <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                Step 3: Transplant Center Logistics & Bengaluru Hospital Selection
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Click a hospital marker on the interactive Leaflet map or select below for Haversine proximity scoring.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7">
                <div
                  ref={mapContainerRef}
                  className="w-full h-72 rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800"
                />
              </div>
              <div className="lg:col-span-5 space-y-2">
                {selectableHospitals.map((h: HospitalHub) => {
                  const isSelected = h.id === selectedHospitalId;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      data-testid={`select-hospital-${h.id}`}
                      onClick={() => setSelectedHospitalId(h.id)}
                      className={`w-full p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                          : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200'
                      }`}
                    >
                      <div className="text-xs font-semibold">{h.name}</div>
                      <div className="text-[11px] font-mono opacity-75 mt-0.5">
                        {h.zone} · {h.coordinates[0].toFixed(4)}, {h.coordinates[1].toFixed(4)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-between pt-4 border-t border-neutral-200 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="button"
                data-testid="step3-next-btn"
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-950 text-xs font-semibold cursor-pointer"
              >
                Continue to Step 4 <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6">
            <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
              <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                Step 4: UNOS Clinical Urgency Status & Final Enrolment
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Assign UNOS clinical urgency classification (40% weight in the Multi-Criteria Matching Engine).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  status: 'Status 1 Critical' as UnosStatus,
                  defaultUrg: 5 as 1 | 2 | 3 | 4 | 5,
                  desc: 'ICU life support, ECMO/LVAD or acute decompensation (<7 days)',
                },
                {
                  status: 'Status 2 Urgent' as UnosStatus,
                  defaultUrg: 4 as 1 | 2 | 3 | 4 | 5,
                  desc: 'Continuous inpatient inotropes, MELD ≥ 25, or rapid decline',
                },
                {
                  status: 'Status 3 Active' as UnosStatus,
                  defaultUrg: 3 as 1 | 2 | 3 | 4 | 5,
                  desc: 'Stable waitlist candidate ready for immediate call-in',
                },
              ].map((tier) => {
                const active = unosStatus === tier.status;
                return (
                  <button
                    key={tier.status}
                    type="button"
                    data-testid={`select-unos-${tier.status}`}
                    onClick={() => {
                      setUnosStatus(tier.status);
                      setUrgency(tier.defaultUrg);
                    }}
                    className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                        : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200'
                    }`}
                  >
                    <div className="text-xs font-bold">{tier.status}</div>
                    <p className="text-[11px] opacity-80 mt-1">{tier.desc}</p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Numeric Urgency Score (1 – 5)
                </label>
                <div className="flex gap-2">
                  {([1, 2, 3, 4, 5] as const).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setUrgency(u)}
                      className={`flex-1 py-2 rounded-lg font-mono text-xs font-bold border transition-colors cursor-pointer ${
                        urgency === u
                          ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                          : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-300 dark:border-neutral-700 text-neutral-600'
                      }`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Clinical Diagnosis & Notes
                </label>
                <input
                  type="text"
                  value={clinicalNotes}
                  onChange={(e) => setClinicalNotes(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-950 dark:text-white"
                />
              </div>
            </div>

            <div className="flex justify-between pt-4 border-t border-neutral-200 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="submit"
                data-testid="submit-patient-registration-btn"
                className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Save Recipient to Registry & Matching Engine
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};
