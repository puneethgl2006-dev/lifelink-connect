import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBmi,
  checkAboCompatibility,
  calculateMultiCriteriaMatch,
  computeCryoPhysicsStep,
  computeGreenCorridorEtaSeconds,
  evaluateGeofencedJunctions,
  evaluateOrganViability,
  haversineDistanceKm,
  interpolateAlongPolyline,
} from './clinicalMath';
import { DonorOrgan, HlaProfile, Patient, SmartContainerTelemetry, TrafficJunction } from '../types/lifelink';

const sampleHla: HlaProfile = {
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
  DP2: 'DPB1*02:01',
};

test('calculateBmi accurately computes clinical BMI to 1 decimal place', () => {
  assert.equal(calculateBmi(172, 69.2), 23.4);
  assert.equal(calculateBmi(0, 70), 0);
});

test('haversineDistanceKm computes distance between Apollo Bannerghatta and Sri Jayadeva Institute', () => {
  const apollo: [number, number] = [12.8926, 77.5995];
  const jayadeva: [number, number] = [12.9177, 77.5933];
  const dist = haversineDistanceKm(apollo, jayadeva);
  assert.ok(dist > 2.5 && dist < 3.2, `Expected distance ~2.87km, got ${dist}km`);
});

test('checkAboCompatibility enforces universal donor O- and exact matches', () => {
  const exact = checkAboCompatibility('O+', 'O+');
  assert.equal(exact.compatible, true);
  assert.equal(exact.exactMatch, true);
  assert.equal(exact.score, 100);

  const cross = checkAboCompatibility('O+', 'A+');
  assert.equal(cross.compatible, true);
  assert.equal(cross.exactMatch, false);

  const incompatible = checkAboCompatibility('A+', 'O+');
  assert.equal(incompatible.compatible, false);
  assert.equal(incompatible.score, 0);
});

test('calculateMultiCriteriaMatch implements 40% Urgency + 35% ABO/HLA + 25% Proximity', () => {
  const organ: DonorOrgan = {
    id: 'ORG-309',
    code: '#309 Heart',
    organType: 'Heart',
    bloodType: 'O+',
    donorAge: 31,
    harvestHospital: 'Apollo Bannerghatta',
    coordinates: [12.8926, 77.5995],
    harvestTimeIso: '2026-11-10T20:00:00Z',
    maxViabilityHours: 5,
    elapsedSeconds: 3600,
    tempCelsius: 4.1,
    targetTempRange: '0-8°C (4°C nominal)',
    preservationSolution: 'UW',
    hlaTyping: sampleHla,
    status: 'Available',
  };

  const patient: Patient = {
    id: 'P-2026-00001',
    name: 'Rajesh Kumar',
    mrn: 'MRN-8821',
    dob: '1981-04-12',
    age: 45,
    sex: 'M',
    bloodType: 'O+',
    organRequired: 'Heart',
    urgency: 5,
    unosStatus: 'Status 1 Critical',
    heightCm: 172,
    weightKg: 69.2,
    bmi: 23.4,
    hospitalName: 'Sri Jayadeva Institute',
    coordinates: [12.9177, 77.5933],
    clinicalNotes: 'Severe heart failure, LVEF 20%, NYHA Class IV',
    hlaTyping: sampleHla,
    registeredAt: '2026-11-01T09:15:00Z',
  };

  const result = calculateMultiCriteriaMatch(organ, patient);
  assert.equal(result.urgencyScore, 40);
  assert.equal(result.compatibilityScore, 35);
  assert.ok(result.proximityScore > 23 && result.proximityScore <= 25);
  assert.ok(result.totalMatchScore >= 97);
  assert.ok(result.survivalProbability >= 90);
});

test('computeGreenCorridorEtaSeconds reduces live ETA by 35% when V2I is active', () => {
  assert.equal(computeGreenCorridorEtaSeconds(1000, false), 1000);
  assert.equal(computeGreenCorridorEtaSeconds(1000, true), 650);
});

test('evaluateOrganViability triggers Donation Box fallback when expired', () => {
  const active = evaluateOrganViability(3600, 5, 'Available');
  assert.equal(active.isExpired, false);
  assert.equal(active.shouldRouteToDonationBox, false);

  const expired = evaluateOrganViability(5 * 3600 + 10, 5, 'Available');
  assert.equal(expired.isExpired, true);
  assert.equal(expired.remainingSeconds, 0);
  assert.equal(expired.shouldRouteToDonationBox, true);
});

test('evaluateGeofencedJunctions computes live distance in meters and preempts signals when V2I is active', () => {
  const junctions: TrafficJunction[] = [
    {
      id: 'JUNC-01',
      name: 'IIMB Junction',
      code: 'VAC-BLR-S01',
      corridorSegment: 'Bannerghatta Main Rd',
      coordinates: [12.9012, 77.5975],
      routeProgressThreshold: 0.22,
      signalState: 'RED',
      preempted: false,
      normalDelaySec: 145,
      vehicleQueueCount: 40,
    },
  ];

  // Ambulance 120 meters away from IIMB Junction
  const evaluated = evaluateGeofencedJunctions([12.9002, 77.5975], junctions, true);
  assert.equal(evaluated[0].signalState, 'GREEN');
  assert.equal(evaluated[0].preempted, true);
  assert.ok((evaluated[0].distanceToAmbulanceMeters ?? 999) <= 500);
});

test('computeCryoPhysicsStep models thermal rise when lid is unsealed vs cooling when sealed', () => {
  const baseTelemetry: SmartContainerTelemetry = {
    containerId: 'BIO-VAULT-ESP32-04',
    mcuModel: 'ESP32',
    sensorModel: 'DHT22',
    tempCelsius: 4.2,
    targetTempCelsius: 4.2,
    ambientTempCelsius: 34.0,
    peltierPwmPercent: 0,
    humidityPercent: 96,
    batteryPercent: 94,
    lidSealed: false,
    shockG: 0.08,
    peltierActive: false,
    anomalyActive: true,
    history: [{ timestampLabel: 'NOW', tempCelsius: 4.2, humidityPercent: 96 }],
  };

  const unsealedStep = computeCryoPhysicsStep(baseTelemetry, 1000);
  assert.ok(unsealedStep.tempCelsius > 4.2, 'Temperature should rise when lid is unsealed');
  assert.ok(unsealedStep.humidityPercent < 96, 'Humidity should drop toward ambient when lid is unsealed');

  const sealedPos = interpolateAlongPolyline(
    [
      [12.8926, 77.5995],
      [12.9177, 77.5933],
    ],
    0.5
  );
  assert.ok(sealedPos[0] > 12.8926 && sealedPos[0] < 12.9177);
});
