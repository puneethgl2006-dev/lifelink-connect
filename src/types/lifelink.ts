export type BloodType = 'O-' | 'O+' | 'A-' | 'A+' | 'B-' | 'B+' | 'AB-' | 'AB+';

export type OrganType = 'Heart' | 'Kidneys' | 'Liver' | 'Lungs';

export type UnosStatus = 'Status 1 Critical' | 'Status 2 Urgent' | 'Status 3 Active';

export type PriorityLevel = 'P1' | 'P2' | 'P3';

export type CaseStatus = 'In Transit' | 'Matching' | 'Prep' | 'Completed';

export type MissionStage =
  | 'DISPATCHED'
  | 'EN_ROUTE_CORRIDOR'
  | 'ARRIVED_AT_HOSPITAL'
  | 'IN_SURGERY_OR'
  | 'TRANSPLANT_COMPLETED';

export type RoutePath =
  | '/dashboard'
  | '/patients'
  | '/patients/new'
  | '/inventory'
  | '/matching'
  | '/logistics'
  | '/system-3d'
  | '/alerts'
  | '/messages';

export type SimulationScenarioMode =
  | 'NOMINAL_VAC_CRUISE'
  | 'SILK_BOARD_REROUTE'
  | 'THERMAL_EXCURSION'
  | 'EMERGENCY_VAC_OVERRIDE';


export interface HlaProfile {
  A1: string;
  A2: string;
  B1: string;
  B2: string;
  C1: string;
  C2: string;
  DR1: string;
  DR2: string;
  DQ1: string;
  DQ2: string;
  DP1: string;
  DP2: string;
}

export interface HospitalHub {
  id: string;
  name: string;
  shortName: string;
  zone: string;
  coordinates: [number, number];
  traumaLevel: string;
  helipadAvailable: boolean;
  isFallbackCenter?: boolean;
}

export interface DemoAccount {
  id: string;
  email: string;
  password: string;
  name: string;
  role: string;
  department: string;
  badgeCode: string;
}

export interface Patient {
  id: string;
  name: string;
  mrn: string;
  dob: string;
  age: number;
  sex: 'M' | 'F' | 'Other';
  bloodType: BloodType;
  organRequired: OrganType;
  urgency: 1 | 2 | 3 | 4 | 5;
  unosStatus: UnosStatus;
  heightCm: number;
  weightKg: number;
  bmi: number;
  hospitalName: string;
  coordinates: [number, number];
  clinicalNotes: string;
  hlaTyping: HlaProfile;
  registeredAt: string;
}

export interface OrganSpecification {
  organType: OrganType;
  viabilityWindowLabel: string;
  minViabilityHours: number;
  maxViabilityHours: number;
  tempRangeLabel: string;
  nominalTempCelsius: number;
  minTempCelsius: number;
  maxTempCelsius: number;
  solutions: string[];
}

export interface DonorOrgan {
  id: string;
  code: string;
  organType: OrganType;
  bloodType: BloodType;
  donorAge: number;
  harvestHospital: string;
  coordinates: [number, number];
  harvestTimeIso: string;
  maxViabilityHours: number;
  elapsedSeconds: number;
  tempCelsius: number;
  targetTempRange: string;
  preservationSolution: string;
  hlaTyping: HlaProfile;
  status: 'Available' | 'Matched' | 'In Transit' | 'Donated (BMCRI)' | 'Transplanted';
  assignedPatientId?: string;
  routedFallbackHospital?: string;
}

export interface ActiveCase {
  id: string;
  caseNumber: string;
  patientId: string;
  patientName: string;
  organId: string;
  organCode: string;
  organType: OrganType;
  bloodType: BloodType;
  sourceHospital: string;
  destinationHospital: string;
  originCoordinates?: [number, number];
  destinationCoordinates?: [number, number];
  routeWaypoints?: [number, number][];
  distanceKm?: number;
  priority: PriorityLevel;
  status: CaseStatus;
  missionStage?: MissionStage;
  progressRatio?: number;
  etaMinutes: number;
  matchScore: number;
  unitId: string;
}

export interface MatchCandidateResult {
  organId: string;
  patientId: string;
  patient: Patient;
  organ: DonorOrgan;
  aboCompatible: boolean;
  aboExact: boolean;
  hlaMatchedLoci: number;
  hlaTotalLoci: number;
  distanceKm: number;
  urgencyScore: number;         // Weighted 40%
  compatibilityScore: number;   // Weighted 35% (ABO + HLA)
  proximityScore: number;       // Weighted 25% (Haversine)
  totalMatchScore: number;      // 0 - 100
  survivalProbability: number;  // % estimated 1-yr graft survival
}

export interface TrafficJunction {
  id: string;
  name: string;
  code: string;
  corridorSegment: string;
  coordinates: [number, number];
  routeProgressThreshold: number; // 0 to 1 along corridor
  signalState: 'RED' | 'AMBER' | 'GREEN';
  preempted: boolean;
  normalDelaySec: number;
  vehicleQueueCount: number;
  distanceToAmbulanceMeters?: number;
}

export interface IoTTelemetryPoint {
  timestampLabel: string;
  tempCelsius: number;
  humidityPercent: number;
}

export interface SmartContainerTelemetry {
  containerId: string;
  mcuModel: string;
  sensorModel: string;
  tempCelsius: number;
  targetTempCelsius: number;
  ambientTempCelsius?: number;
  peltierPwmPercent?: number;
  humidityPercent: number;
  batteryPercent: number;
  lidSealed: boolean;
  shockG: number;
  peltierActive: boolean;
  anomalyActive: boolean;
  connectionMode?: 'PHYSICS_SIM' | 'REST_WEBHOOK' | 'USB_WEBSERIAL';
  lastPacketSource?: string;
  packetsReceivedCount?: number;
  history: IoTTelemetryPoint[];
}

export interface PriorityAlert {
  id: string;
  title: string;
  description: string;
  priority: PriorityLevel;
  category: 'MATCH' | 'COLD_CHAIN' | 'V2I_CORRIDOR' | 'VIABILITY';
  timestampIso: string;
  caseId: string;
  acknowledged: boolean;
}

export interface SecureMessage {
  id: string;
  caseId: string;
  senderName: string;
  senderRole: string;
  recipientGroup: string;
  plaintext: string;
  ciphertextPreview: string;
  ciphertextBase64?: string;
  ivHex: string;
  authTagHex: string;
  keyFingerprint?: string;
  timestampIso: string;
  verified: boolean;
}

export type HardwareJ1Signal = 'RED' | 'YELLOW' | 'GREEN';
export type HardwareJ2Signal = 'RED' | 'GREEN';

export interface HardwareJ1State {
  sig: HardwareJ1Signal;
  amb: 0 | 1;
  visual: boolean;
  siren_detected: boolean;
  siren_hz: number;
  lora_tx: boolean;
  countdown: number;
}

export interface HardwareJ2State {
  sig: HardwareJ2Signal;
  lora_rx: boolean;
  rssi: number;
}

export interface HardwarePreemptionEvent {
  id: string;
  timestamp: string;
  timestampIso: string;
  triggerSource: string;
  visual: boolean;
  siren_detected: boolean;
  siren_hz: number;
  sig: HardwareJ1Signal;
  countdown: number;
}

export interface HardwareCorridorStatus {
  j1: HardwareJ1State;
  j2: HardwareJ2State;
  j1Online: boolean;
  j2Online: boolean;
  lastSeenJ1: number;
  lastSeenJ2: number;
  eventLog: HardwarePreemptionEvent[];
}
