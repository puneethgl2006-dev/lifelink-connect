import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  DEMO_ACCOUNTS,
  INITIAL_ACTIVE_CASES,
  INITIAL_IOT_TELEMETRY,
  INITIAL_ORGANS,
  INITIAL_PATIENTS,
  INITIAL_PRIORITY_ALERTS,
  INITIAL_SECURE_MESSAGES,
  INITIAL_TRAFFIC_JUNCTIONS,
} from './src/data/seedData.js';
import {
  ActiveCase,
  DemoAccount,
  DonorOrgan,
  Patient,
  PriorityAlert,
  SecureMessage,
  SmartContainerTelemetry,
  TrafficJunction,
} from './src/types/lifelink.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'lifelink_db.json');

export interface ServerDatabaseState {
  currentAccount: DemoAccount;
  patients: Patient[];
  organs: DonorOrgan[];
  activeCases: ActiveCase[];
  junctions: TrafficJunction[];
  v2iActive: boolean;
  telemetry: SmartContainerTelemetry;
  alerts: PriorityAlert[];
  messages: SecureMessage[];
  successfulTransplantsCount: number;
  updatedAtIso: string;
}

function createSeedDatabase(): ServerDatabaseState {
  return {
    currentAccount: DEMO_ACCOUNTS[0],
    patients: INITIAL_PATIENTS,
    organs: INITIAL_ORGANS,
    activeCases: INITIAL_ACTIVE_CASES.map((c) => ({
      ...c,
      missionStage: c.status === 'In Transit' ? 'EN_ROUTE_CORRIDOR' : 'DISPATCHED',
      progressRatio: c.status === 'In Transit' ? 0.35 : 0.1,
    })),
    junctions: INITIAL_TRAFFIC_JUNCTIONS,
    v2iActive: false,
    telemetry: {
      ...INITIAL_IOT_TELEMETRY,
      ambientTempCelsius: 28.5,
      peltierPwmPercent: 78,
      connectionMode: 'PHYSICS_SIM',
      lastPacketSource: 'ESP32-BOOT-NOMINAL',
      packetsReceivedCount: 12,
    },
    alerts: INITIAL_PRIORITY_ALERTS,
    messages: INITIAL_SECURE_MESSAGES,
    successfulTransplantsCount: 142,
    updatedAtIso: new Date().toISOString(),
  };
}

function loadDatabase(): ServerDatabaseState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    const fileExists = fs.existsSync(DB_FILE);
    const fileSize = fileExists ? fs.statSync(DB_FILE).size : 0;

    if (fileExists && fileSize > 0) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8').trim();
      if (raw.length > 0) {
        const parsed = JSON.parse(raw) as Partial<ServerDatabaseState>;
        const seed = createSeedDatabase();
        if (parsed && Array.isArray(parsed.patients) && parsed.patients.length > 0) {
          return {
            currentAccount: parsed.currentAccount || seed.currentAccount,
            patients: parsed.patients,
            organs:
              Array.isArray(parsed.organs) && parsed.organs.length > 0
                ? parsed.organs
                : seed.organs,
            activeCases:
              Array.isArray(parsed.activeCases) && parsed.activeCases.length > 0
                ? parsed.activeCases
                : seed.activeCases,
            junctions:
              Array.isArray(parsed.junctions) && parsed.junctions.length > 0
                ? parsed.junctions
                : seed.junctions,
            v2iActive: typeof parsed.v2iActive === 'boolean' ? parsed.v2iActive : false,
            telemetry:
              parsed.telemetry && typeof parsed.telemetry.tempCelsius === 'number'
                ? { ...seed.telemetry, ...parsed.telemetry }
                : seed.telemetry,
            alerts:
              Array.isArray(parsed.alerts) && parsed.alerts.length > 0
                ? parsed.alerts
                : seed.alerts,
            messages:
              Array.isArray(parsed.messages) && parsed.messages.length > 0
                ? parsed.messages
                : seed.messages,
            successfulTransplantsCount:
              typeof parsed.successfulTransplantsCount === 'number'
                ? parsed.successfulTransplantsCount
                : seed.successfulTransplantsCount,
            updatedAtIso: parsed.updatedAtIso || new Date().toISOString(),
          };
        }
      }
    }
  } catch (err) {
    console.warn('Auto-seeding lifelink_db.json after read/parse check:', err);
  }

  const initial = createSeedDatabase();
  saveDatabase(initial);
  return initial;
}

function saveDatabase(state: ServerDatabaseState): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    state.updatedAtIso = new Date().toISOString();
    fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to persist lifelink_db.json:', err);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '2mb' }));

  let dbState: ServerDatabaseState = loadDatabase();

  // 1. Get Full Authoritative State
  app.get('/api/state', (_req, res) => {
    res.json(dbState);
  });

  // 2. Sync State Mutation from Client
  app.post('/api/state/sync', (req, res) => {
    const incoming = req.body as Partial<ServerDatabaseState>;
    if (incoming && typeof incoming === 'object') {
      dbState = {
        ...dbState,
        ...(incoming.currentAccount ? { currentAccount: incoming.currentAccount } : {}),
        ...(Array.isArray(incoming.patients) ? { patients: incoming.patients } : {}),
        ...(Array.isArray(incoming.organs) ? { organs: incoming.organs } : {}),
        ...(Array.isArray(incoming.activeCases) ? { activeCases: incoming.activeCases } : {}),
        ...(Array.isArray(incoming.junctions) ? { junctions: incoming.junctions } : {}),
        ...(typeof incoming.v2iActive === 'boolean' ? { v2iActive: incoming.v2iActive } : {}),
        ...(incoming.telemetry && typeof incoming.telemetry.tempCelsius === 'number'
          ? { telemetry: { ...dbState.telemetry, ...incoming.telemetry } }
          : {}),
        ...(Array.isArray(incoming.alerts) ? { alerts: incoming.alerts } : {}),
        ...(Array.isArray(incoming.messages) ? { messages: incoming.messages } : {}),
        ...(typeof incoming.successfulTransplantsCount === 'number'
          ? { successfulTransplantsCount: incoming.successfulTransplantsCount }
          : {}),
      };
      saveDatabase(dbState);
    }
    res.json({ ok: true, updatedAtIso: dbState.updatedAtIso });
  });

  // 3. Authenticate Operator / Surgeon Session
  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    const matched = DEMO_ACCOUNTS.find(
      (acc) =>
        acc.email.toLowerCase() === String(email || '').trim().toLowerCase() &&
        acc.password === String(password || '').trim()
    );

    if (!matched) {
      res.status(401).json({
        ok: false,
        error: 'Invalid clinical credentials. Use one of the verified OrganFlow accounts.',
      });
      return;
    }

    dbState.currentAccount = matched;
    saveDatabase(dbState);
    res.json({ ok: true, account: matched });
  });

  // 4. Patient CRUD Endpoints
  app.post('/api/patients', (req, res) => {
    const newPatient = req.body as Patient;
    if (!newPatient || !newPatient.id || !newPatient.name) {
      res.status(400).json({ ok: false, error: 'Missing required patient fields' });
      return;
    }
    dbState.patients = [newPatient, ...dbState.patients.filter((p) => p.id !== newPatient.id)];
    const alert: PriorityAlert = {
      id: `ALT-REG-${Date.now()}`,
      priority: newPatient.urgency === 5 ? 'P1' : newPatient.urgency === 4 ? 'P2' : 'P3',
      category: 'MATCH',
      title: `New Recipient Enrolled: ${newPatient.name} (${newPatient.id})`,
      description: `Registered for ${newPatient.organRequired} (${newPatient.bloodType}, BMI ${newPatient.bmi}) at ${newPatient.hospitalName}. Added to Server Matching Engine.`,
      timestampIso: new Date().toLocaleTimeString('en-IN'),
      acknowledged: false,
      caseId: newPatient.id,
    };
    dbState.alerts = [alert, ...dbState.alerts];
    saveDatabase(dbState);
    res.json({ ok: true, patient: newPatient, state: dbState });
  });

  app.put('/api/patients/:id', (req, res) => {
    const { id } = req.params;
    const updates = req.body as Partial<Patient>;
    const idx = dbState.patients.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Patient not found' });
      return;
    }
    const updated: Patient = { ...dbState.patients[idx], ...updates, id };
    dbState.patients[idx] = updated;
    saveDatabase(dbState);
    res.json({ ok: true, patient: updated, state: dbState });
  });

  app.delete('/api/patients/:id', (req, res) => {
    const { id } = req.params;
    const target = dbState.patients.find((p) => p.id === id);
    dbState.patients = dbState.patients.filter((p) => p.id !== id);
    dbState.activeCases = dbState.activeCases.filter((c) => c.patientId !== id);
    if (target) {
      dbState.alerts.unshift({
        id: `ALT-DSC-${Date.now()}`,
        priority: 'P3',
        category: 'MATCH',
        title: `Recipient Discharged from Active Waitlist: ${target.name} (${target.id})`,
        description: `Record removed from active allocation queue by ${dbState.currentAccount.name}.`,
        timestampIso: new Date().toLocaleTimeString('en-IN'),
        acknowledged: true,
        caseId: target.id,
      });
    }
    saveDatabase(dbState);
    res.json({ ok: true, state: dbState });
  });

  // 5. Donor Organ Harvest Intake & Updates
  app.post('/api/organs', (req, res) => {
    const newOrgan = req.body as DonorOrgan;
    if (!newOrgan || !newOrgan.id || !newOrgan.code) {
      res.status(400).json({ ok: false, error: 'Missing required donor organ fields' });
      return;
    }
    dbState.organs = [newOrgan, ...dbState.organs.filter((o) => o.id !== newOrgan.id)];
    dbState.alerts.unshift({
      id: `ALT-ORG-${Date.now()}`,
      priority: 'P1',
      category: 'VIABILITY',
      title: `New Donor Graft Harvested: ${newOrgan.code} (ABO ${newOrgan.bloodType})`,
      description: `Retrieved at ${newOrgan.harvestHospital} in ${newOrgan.preservationSolution} (${newOrgan.tempCelsius} °C). Viability window: ${newOrgan.maxViabilityHours} hrs.`,
      timestampIso: new Date().toLocaleTimeString('en-IN'),
      acknowledged: false,
      caseId: newOrgan.id,
    });
    saveDatabase(dbState);
    res.json({ ok: true, organ: newOrgan, state: dbState });
  });

  // 6. Live ESP32 + DHT22 Hardware Webhook Ingestion Endpoint (for College Prototype / cURL / Real MCU)
  app.post('/api/telemetry/ingest', (req, res) => {
    const body = req.body as Partial<{
      tempCelsius: number;
      humidityPercent: number;
      batteryPercent: number;
      lidSealed: boolean;
      shockG: number;
      ambientTempCelsius: number;
      peltierPwmPercent: number;
      source: string;
    }>;

    const nextTemp =
      typeof body.tempCelsius === 'number'
        ? Math.round(body.tempCelsius * 10) / 10
        : dbState.telemetry.tempCelsius;
    const nextHumidity =
      typeof body.humidityPercent === 'number'
        ? Math.round(body.humidityPercent)
        : dbState.telemetry.humidityPercent;
    const nextBattery =
      typeof body.batteryPercent === 'number'
        ? Math.max(0, Math.min(100, Math.round(body.batteryPercent)))
        : dbState.telemetry.batteryPercent;
    const nextLidSealed =
      typeof body.lidSealed === 'boolean' ? body.lidSealed : dbState.telemetry.lidSealed;
    const nextShock =
      typeof body.shockG === 'number'
        ? Math.round(body.shockG * 100) / 100
        : dbState.telemetry.shockG;

    const isAnomaly = nextTemp > 8.0 || !nextLidSealed || nextShock > 1.0;
    const nextPackets = (dbState.telemetry.packetsReceivedCount || 12) + 1;
    const packetSource = body.source || 'ESP32-REST-WEBHOOK';

    const nextHistory = [
      ...(Array.isArray(dbState.telemetry.history) ? dbState.telemetry.history.slice(1) : []),
      {
        timestampLabel: new Date().toLocaleTimeString('en-IN', {
          minute: '2-digit',
          second: '2-digit',
        }),
        tempCelsius: nextTemp,
        humidityPercent: nextHumidity,
      },
    ];

    dbState.telemetry = {
      ...dbState.telemetry,
      tempCelsius: nextTemp,
      humidityPercent: nextHumidity,
      batteryPercent: nextBattery,
      lidSealed: nextLidSealed,
      shockG: nextShock,
      ambientTempCelsius:
        typeof body.ambientTempCelsius === 'number'
          ? body.ambientTempCelsius
          : dbState.telemetry.ambientTempCelsius ?? 28.5,
      peltierPwmPercent:
        typeof body.peltierPwmPercent === 'number'
          ? body.peltierPwmPercent
          : dbState.telemetry.peltierPwmPercent ?? 78,
      anomalyActive: isAnomaly,
      lastPacketSource: packetSource,
      packetsReceivedCount: nextPackets,
      history: nextHistory,
    };

    let alertTriggered = false;
    if (isAnomaly) {
      alertTriggered = true;
      dbState.alerts.unshift({
        id: `ALT-HW-${Date.now()}`,
        priority: 'P1',
        category: 'COLD_CHAIN',
        title: `Hardware Telemetry Alert [${packetSource}]: ${nextTemp.toFixed(1)} °C · Lid ${
          nextLidSealed ? 'SEALED' : 'OPEN BREACH'
        }`,
        description: `Ingested live packet #${nextPackets} from ${packetSource}. Core temp ${nextTemp.toFixed(
          1
        )} °C, RH ${nextHumidity}%, Shock ${nextShock}G.`,
        timestampIso: new Date().toLocaleTimeString('en-IN'),
        acknowledged: false,
        caseId: 'CASE-8821',
      });
    }

    saveDatabase(dbState);
    res.json({
      ok: true,
      alertTriggered,
      telemetry: dbState.telemetry,
    });
  });

  // 7. Reset Server Database to Baseline Seed
  app.post('/api/reset', (_req, res) => {
    dbState = createSeedDatabase();
    saveDatabase(dbState);
    res.json({ ok: true, state: dbState });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LifeLink Connect (ASIP_143) Full-Stack Server running on http://localhost:${PORT}`);
  });
}

startServer();
