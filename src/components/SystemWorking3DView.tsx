import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Play,
  Pause,
  Layers,
  Box,
  Radio,
  Gauge,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Thermometer,
  Navigation,
  ShieldCheck,
} from 'lucide-react';
import {
  ActiveCase,
  SimulationScenarioMode,
  SmartContainerTelemetry,
  TrafficJunction,
} from '../types/lifelink';

export type CameraPresetId = 1 | 2 | 3 | 4;

interface SystemWorking3DViewProps {
  activeCases: ActiveCase[];
  selectedCaseId: string;
  onSelectCaseId: (caseId: string) => void;
  telemetry: SmartContainerTelemetry;
  junctions: TrafficJunction[];
  v2iActive: boolean;
  liveEtaSeconds: number;
  baselineEtaSeconds: number;
  routeDistanceKm: number;
  activeScenario: SimulationScenarioMode;
  onTriggerScenario: (scenario: SimulationScenarioMode) => void;
}

interface ExplainerStep {
  step: 1 | 2 | 3 | 4 | 5;
  title: string;
  subsystem: string;
  hardwareProtocol: string;
  description: string;
  recommendedPreset: CameraPresetId;
}

const EXPLAINER_STEPS: ExplainerStep[] = [
  {
    step: 1,
    title: 'Step 1: Donor Graft Harvest & Hermetic Cryo-Vault Sealing',
    subsystem: 'Donor Hospital → ASIP_143 Smart Cryo-Box',
    hardwareProtocol: 'Custodiol HTK Perfusion · Hall-Effect Lid Lock · 4.2 °C Setpoint',
    description:
      'Following harvest at the Donor Hospital, the organ graft is suspended in sterile preservation bath inside the dual-wall Peltier cryo-chamber and sealed with optical tamper verification.',
    recommendedPreset: 1,
  },
  {
    step: 2,
    title: 'Step 2: ESP32 + DHT22 + NEO-6M Live IoT Telemetry Uplink',
    subsystem: 'Smart IoT Cryo-Box X-Ray Cutaway → TMC Cloud Tower',
    hardwareProtocol: 'ESP32-WROOM-32D · DHT22 Digital Bus · ADXL345 3-Axis Shock · MQTT/REST',
    description:
      'Inside the cryo-container, the ESP32 samples core temperature (4.2 °C), chamber humidity (96% RH), Peltier PWM duty, and G-force vibration every 1000ms, streaming encrypted packets to the TMC Cloud Tower.',
    recommendedPreset: 2,
  },
  {
    step: 3,
    title: 'Step 3: 500m C-V2X Geofence Emission & Roadside RSU Handshake',
    subsystem: 'Ambulance V2I Unit 4 → Roadside Unit (RSU) Controller',
    hardwareProtocol: '5.9 GHz C-V2X DSRC · Haversine ≤ 500m Trigger · Sub-20ms Latency',
    description:
      'As Ambulance Unit 4 approaches each Bengaluru corridor junction, its roof transponder emits an expanding 500m V2I geofence ring. Crossing ≤ 500m authenticates an emergency priority request with the roadside RSU.',
    recommendedPreset: 3,
  },
  {
    step: 4,
    title: 'Step 4: Automated VAC Green-Wave Preemption & Cross-Traffic Lock',
    subsystem: 'Intersection Traffic Signals (IIMB / Jayadeva / Dairy Circle / Lalbagh)',
    hardwareProtocol: 'Automated Vehicular Access Control (VAC) · Queue Flush Countdown',
    description:
      'The RSU overrides standard BTP signal timing: the ambulance corridor signal flips from RED to GREEN with a live countdown timer while cross-traffic lanes lock to RED, flushing the queue before arrival.',
    recommendedPreset: 3,
  },
  {
    step: 5,
    title: 'Step 5: Driver & Dispatch HUD Sync → Recipient Surgical OR Handoff',
    subsystem: 'Cockpit HUD Sync → Recipient Surgical Theater',
    hardwareProtocol: '-35% ETA Reduction · Cold-Ischemia Buffer Preserved · Zero-Stop Handoff',
    description:
      'Driver cockpit HUD and Chief Surgeon Mission Control synchronize live ETA savings (-35%), speed (68–82 km/h), and continuous 4.2 °C cold-chain integrity through direct handoff to the Recipient Surgical Theater.',
    recommendedPreset: 4,
  },
];

const CAMERA_PRESETS: {
  id: CameraPresetId;
  label: string;
  shortTag: string;
  position: [number, number, number];
  target: [number, number, number];
}[] = [
  {
    id: 1,
    label: 'Preset 1 — Full End-to-End Pipeline',
    shortTag: '6-Node Architecture Flow',
    position: [0, 26, 38],
    target: [0, 1.5, 0],
  },
  {
    id: 2,
    label: 'Preset 2 — Smart Cryo-Container X-Ray',
    shortTag: 'ESP32 + DHT22 + 4.2°C Chamber',
    position: [-10.5, 7.2, 11.5],
    target: [-10.5, 2.3, -5.5],
  },
  {
    id: 3,
    label: 'Preset 3 — Traffic VAC Signal Preemption',
    shortTag: '500m V2I Ring & RSU Green Wave',
    position: [5.5, 13.5, 19.5],
    target: [3.0, 1.0, 2.5],
  },
  {
    id: 4,
    label: 'Preset 4 — Driver & Dispatch HUD Sync',
    shortTag: 'Split 3D Preemption + Telemetry HUD',
    position: [-3.5, 7.0, 14.5],
    target: [3.5, 1.4, 2.5],
  },
];

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export const SystemWorking3DView: React.FC<SystemWorking3DViewProps> = ({
  activeCases,
  selectedCaseId,
  onSelectCaseId,
  telemetry,
  junctions,
  v2iActive,
  liveEtaSeconds,
  baselineEtaSeconds,
  routeDistanceKm,
  activeScenario,
  onTriggerScenario,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [activePreset, setActivePreset] = useState<CameraPresetId>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [simSpeed, setSimSpeed] = useState<1 | 2>(1);
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [autoAdvanceSteps, setAutoAdvanceSteps] = useState<boolean>(true);

  // Live 3D HUD reactive readouts updated from animation loop
  const [liveSignalPhase, setLiveSignalPhase] = useState<'RED' | 'GREEN'>('GREEN');
  const [signalCountdownSec, setSignalCountdownSec] = useState<number>(24);
  const [v2iDistanceMeters, setV2iDistanceMeters] = useState<number>(320);

  // Mutable refs consumed inside requestAnimationFrame without recreating WebGL scene
  const presetRef = useRef<CameraPresetId>(activePreset);
  presetRef.current = activePreset;

  const isPlayingRef = useRef<boolean>(isPlaying);
  isPlayingRef.current = isPlaying;

  const simSpeedRef = useRef<1 | 2>(simSpeed);
  simSpeedRef.current = simSpeed;

  const activeStepRef = useRef<1 | 2 | 3 | 4 | 5>(activeStep);
  activeStepRef.current = activeStep;

  const isAnomaly =
    telemetry.anomalyActive ||
    telemetry.tempCelsius > 8.0 ||
    !telemetry.lidSealed ||
    activeScenario === 'THERMAL_EXCURSION';

  const isAnomalyRef = useRef<boolean>(isAnomaly);
  isAnomalyRef.current = isAnomaly;

  const v2iActiveRef = useRef<boolean>(
    v2iActive || activeScenario === 'EMERGENCY_VAC_OVERRIDE'
  );
  v2iActiveRef.current = v2iActive || activeScenario === 'EMERGENCY_VAC_OVERRIDE';

  const resetCameraTriggerRef = useRef<boolean>(false);

  const currentCase =
    activeCases.find((c) => c.id === selectedCaseId) || activeCases[0];

  // Auto-cycle explainer steps 1..5 when playing and autoAdvanceSteps is enabled
  useEffect(() => {
    if (!isPlaying || !autoAdvanceSteps) return;
    const timer = setInterval(() => {
      setActiveStep((prev) => (prev === 5 ? 1 : ((prev + 1) as 1 | 2 | 3 | 4 | 5)));
    }, 5500 / simSpeed);
    return () => clearInterval(timer);
  }, [isPlaying, autoAdvanceSteps, simSpeed]);

  // Initialize Three.js WebGL Digital Twin Scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(460, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090d16);
    scene.fog = new THREE.FogExp2(0x090d16, 0.012);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 250);
    camera.position.set(0, 26, 38);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    // Detect software WebGL (SwiftShader / llvmpipe) per threejs skill guidelines
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererInfo = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      rendererInfo
    );

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const afterDraw = isSoftwareGl
      ? () =>
          new Promise<void>((resolve) => {
            const gl2 = gl as WebGL2RenderingContext;
            if (typeof gl2.fenceSync !== 'function') {
              gl.finish();
              resolve();
              return;
            }
            const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
            gl2.flush();
            const poll = () => {
              const s = gl2.clientWaitSync(sync!, 0, 0);
              if (s === gl2.ALREADY_SIGNALED || s === gl2.CONDITION_SATISFIED) {
                gl2.deleteSync(sync);
                resolve();
              } else {
                setTimeout(poll, 4);
              }
            };
            poll();
          })
      : () => Promise.resolve();

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Environment Lighting (PMREM RoomEnvironment for realistic metallic/acrylic speculars)
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.75);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 2.1);
    dirLight.position.set(18, 32, 22);
    if (!isSoftwareGl) {
      dirLight.castShadow = true;
      dirLight.shadow.mapSize.set(1024, 1024);
      dirLight.shadow.camera.near = 2;
      dirLight.shadow.camera.far = 90;
      const d = 28;
      dirLight.shadow.camera.left = -d;
      dirLight.shadow.camera.right = d;
      dirLight.shadow.camera.top = d;
      dirLight.shadow.camera.bottom = -d;
      dirLight.shadow.bias = -0.0005;
    }
    scene.add(dirLight);

    const controlsTarget = new THREE.Vector3(0, 1.5, 0);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 4;
    controls.maxDistance = 75;
    controls.target.copy(controlsTarget);

    let userInteracting = false;
    const onControlStart = () => {
      userInteracting = true;
    };
    const onControlEnd = () => {
      userInteracting = false;
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    // =========================================================================
    // BASE ARCHITECTURAL STAGE & BENGALURU 4-WAY ARTERIAL INTERSECTION
    // =========================================================================
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0b111e,
      roughness: 0.92,
      metalness: 0.08,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = !isSoftwareGl;
    scene.add(ground);

    const gridHelper = new THREE.GridHelper(80, 40, 0x1e293b, 0x111827);
    gridHelper.position.y = 0.01;
    scene.add(gridHelper);

    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x182132,
      roughness: 0.85,
      metalness: 0.1,
    });

    // Main East-West Green Corridor Avenue (Z = 2.5)
    const ewRoad = new THREE.Mesh(new THREE.BoxGeometry(52, 0.08, 5.2), roadMat);
    ewRoad.position.set(0, 0.04, 2.5);
    ewRoad.receiveShadow = !isSoftwareGl;
    scene.add(ewRoad);

    // Cross North-South Arterial Road (X = 3.0)
    const nsRoad = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.07, 32), roadMat);
    nsRoad.position.set(3.0, 0.035, 2.5);
    nsRoad.receiveShadow = !isSoftwareGl;
    scene.add(nsRoad);

    // Lane markings
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0x475569 });
    for (let x = -22; x <= 22; x += 3) {
      if (Math.abs(x - 3.0) < 3.2) continue;
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.12), stripeMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.09, 2.5);
      scene.add(dash);
    }

    // Glowing Green-Corridor Guided Lane Strip
    const corridorStripMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.55,
      roughness: 0.4,
      transparent: true,
      opacity: 0.45,
    });
    const corridorStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 2.1),
      corridorStripMat
    );
    corridorStrip.rotation.x = -Math.PI / 2;
    corridorStrip.position.set(0, 0.085, 1.45);
    scene.add(corridorStrip);

    // =========================================================================
    // NODE 1: DONOR HOSPITAL (Apollo Bannerghatta Retrieval Hub) [-19, 0, -5.5]
    // =========================================================================
    const donorHospGroup = new THREE.Group();
    donorHospGroup.position.set(-19, 0, -5.5);

    const hospBodyMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.35,
      metalness: 0.15,
    });
    const hospGlassMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      metalness: 0.8,
    });
    const donorTower = new THREE.Mesh(new THREE.BoxGeometry(5.2, 6.4, 4.4), hospBodyMat);
    donorTower.position.y = 3.2;
    donorTower.castShadow = !isSoftwareGl;
    donorHospGroup.add(donorTower);

    // Glass Windows
    for (let row = 1.5; row <= 5.0; row += 1.4) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.55, 4.5), hospGlassMat);
      win.position.y = row;
      donorHospGroup.add(win);
    }

    // Helipad & Red Cross Emblem
    const crossMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.7,
    });
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.4, 0.2), crossMat);
    crossV.position.set(0, 5.1, 2.25);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 0.2), crossMat);
    crossH.position.set(0, 5.1, 2.25);
    donorHospGroup.add(crossV, crossH);

    // Step Highlight Ring under Donor Hospital
    const donorRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.35,
    });
    const donorHighlightRing = new THREE.Mesh(
      new THREE.RingGeometry(3.4, 4.0, 32),
      donorRingMat
    );
    donorHighlightRing.rotation.x = -Math.PI / 2;
    donorHighlightRing.position.y = 0.08;
    donorHospGroup.add(donorHighlightRing);
    scene.add(donorHospGroup);

    // =========================================================================
    // NODE 2: SMART IoT CRYO-CONTAINER X-RAY CUTAWAY [-10.5, 0, -5.5]
    // (Shows outer shell, translucent cutaway window, 4.2°C organ chamber,
    //  Peltier cooling fins, and ESP32 + DHT22 + NEO-GPS PCB board)
    // =========================================================================
    const cryoBoxGroup = new THREE.Group();
    cryoBoxGroup.position.set(-10.5, 0, -5.5);

    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.6,
      metalness: 0.4,
    });
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 0.7, 24), pedestalMat);
    pedestal.position.y = 0.35;
    cryoBoxGroup.add(pedestal);

    // Outer Insulated Medical Shell (Back & Base walls for X-Ray cutaway)
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.3,
      metalness: 0.15,
    });
    const boxBase = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.3, 2.6), shellMat);
    boxBase.position.y = 0.85;
    const boxBack = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.4, 0.25), shellMat);
    boxBack.position.set(0, 2.2, -1.18);
    const boxLeft = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.4, 2.6), shellMat);
    boxLeft.position.set(-1.68, 2.2, 0);
    cryoBoxGroup.add(boxBase, boxBack, boxLeft);

    // Translucent Acrylic X-Ray Front/Top Cutaway Shield
    const xrayGlassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.1,
      metalness: 0.2,
      transparent: true,
      opacity: 0.24,
    });
    const xrayFront = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.3, 2.4), xrayGlassMat);
    xrayFront.position.set(0.08, 2.2, 0.05);
    cryoBoxGroup.add(xrayFront);

    // Internal Cryo Perfusion Chamber (4.2°C Nominal Cyan / >8.2°C Excursion Pulsing Crimson)
    const chamberCoreMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      transparent: true,
      opacity: 0.78,
    });
    const chamberCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 1.45, 24),
      chamberCoreMat
    );
    chamberCore.position.set(-0.45, 1.9, 0);
    cryoBoxGroup.add(chamberCore);

    // Suspended Donor Organ Graft inside Cryo Bath
    const organGraftMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.65,
      roughness: 0.35,
    });
    const organGraftMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 2),
      organGraftMat
    );
    organGraftMesh.position.set(-0.45, 1.9, 0);
    cryoBoxGroup.add(organGraftMesh);

    // Peltier Thermoelectric Cooling Module & Aluminum Heatsink Fins
    const peltierFinMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.25,
      metalness: 0.88,
    });
    for (let i = -3; i <= 3; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 1.2), peltierFinMat);
      fin.position.set(-1.35 + i * 0.14, 1.45, 0);
      cryoBoxGroup.add(fin);
    }

    // ESP32 + DHT22 + NEO-6M GPS Sensor PCB Board (Mounted on right side of cutaway)
    const pcbMat = new THREE.MeshStandardMaterial({
      color: 0x047857,
      roughness: 0.4,
      metalness: 0.3,
    });
    const pcbBoard = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.35, 0.12), pcbMat);
    pcbBoard.position.set(0.95, 2.05, -0.35);
    cryoBoxGroup.add(pcbBoard);

    // ESP32 RF Shield Module on PCB
    const mcuChipMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.25,
      metalness: 0.9,
    });
    const esp32Chip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.16), mcuChipMat);
    esp32Chip.position.set(0.78, 2.25, -0.32);
    cryoBoxGroup.add(esp32Chip);

    // DHT22 White Lattice Temperature/Humidity Sensor on PCB
    const dht22Mat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.5,
    });
    const dht22Sensor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.18), dht22Mat);
    dht22Sensor.position.set(1.22, 2.25, -0.3);
    cryoBoxGroup.add(dht22Sensor);

    // NEO-6M Ceramic GPS Patch Antenna on PCB
    const gpsPatchMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.3,
      metalness: 0.7,
    });
    const gpsPatch = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.16), gpsPatchMat);
    gpsPatch.position.set(0.98, 1.65, -0.3);
    cryoBoxGroup.add(gpsPatch);

    const cryoHighlightRing = new THREE.Mesh(
      new THREE.RingGeometry(2.5, 3.0, 32),
      donorRingMat.clone()
    );
    cryoHighlightRing.rotation.x = -Math.PI / 2;
    cryoHighlightRing.position.y = 0.08;
    cryoBoxGroup.add(cryoHighlightRing);

    scene.add(cryoBoxGroup);

    // =========================================================================
    // NODE 3: TMC CLOUD TOWER & V2I BROKER [0, 0, -10.5]
    // =========================================================================
    const cloudTowerGroup = new THREE.Group();
    cloudTowerGroup.position.set(0, 0, -10.5);

    const towerRackMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.3,
      metalness: 0.75,
    });
    const serverPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.5, 7.5, 8),
      towerRackMat
    );
    serverPillar.position.y = 3.75;
    cloudTowerGroup.add(serverPillar);

    // Glowing Telemetry Rings on Cloud Tower
    const cloudRingMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.1,
    });
    for (let y = 1.8; y <= 6.6; y += 1.2) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.07, 12, 24), cloudRingMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      cloudTowerGroup.add(ring);
    }

    // Top Microwave Dish / Antenna Mast
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 2.5, 8),
      peltierFinMat
    );
    mast.position.y = 8.5;
    const beaconSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 16, 16),
      cloudRingMat
    );
    beaconSphere.position.y = 9.8;
    cloudTowerGroup.add(mast, beaconSphere);
    scene.add(cloudTowerGroup);

    // =========================================================================
    // NODE 4: ROADSIDE RSU CONTROLLER & 4-WAY TRAFFIC SIGNALS [3.0, 0, 2.5]
    // =========================================================================
    const intersectionGroup = new THREE.Group();
    intersectionGroup.position.set(3.0, 0, 2.5);

    // Roadside Unit (RSU) Cabinet + C-V2X Transceiver Mast
    const rsuCabinet = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.6, 0.7),
      towerRackMat
    );
    rsuCabinet.position.set(-3.4, 0.8, -3.4);
    const rsuBeaconMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.2,
    });
    const rsuBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), rsuBeaconMat);
    rsuBeacon.position.set(-3.4, 1.9, -3.4);
    intersectionGroup.add(rsuCabinet, rsuBeacon);

    // Ambulance Corridor Traffic Signal Gantry (Controls Eastbound Ambulance Lane)
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.4,
      metalness: 0.8,
    });
    const mainSignalPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 5.2, 12),
      poleMat
    );
    mainSignalPole.position.set(3.2, 2.6, -3.1);
    const mainSignalArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.18, 2.8),
      poleMat
    );
    mainSignalArm.position.set(3.2, 4.9, -1.8);
    const signalHeadBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 1.45, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x0f172a })
    );
    signalHeadBox.position.set(3.2, 4.4, -0.9);
    intersectionGroup.add(mainSignalPole, mainSignalArm, signalHeadBox);

    // Ambulance Corridor Signal Lamps (Red & Green)
    const corridorRedLampMat = new THREE.MeshStandardMaterial({
      color: 0x450a0a,
      emissive: 0xef4444,
      emissiveIntensity: 0.1,
    });
    const corridorGreenLampMat = new THREE.MeshStandardMaterial({
      color: 0x064e3b,
      emissive: 0x10b981,
      emissiveIntensity: 1.6,
    });
    const corridorRedLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 16, 16),
      corridorRedLampMat
    );
    corridorRedLamp.position.set(2.9, 4.78, -0.9);
    const corridorGreenLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 16, 16),
      corridorGreenLampMat
    );
    corridorGreenLamp.position.set(2.9, 4.02, -0.9);
    intersectionGroup.add(corridorRedLamp, corridorGreenLamp);

    // Cross-Traffic Signal Pole (Locks to RED when V2I preempts)
    const crossPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.14, 4.6, 12),
      poleMat
    );
    crossPole.position.set(-3.2, 2.3, 3.2);
    const crossHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 1.2, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x0f172a })
    );
    crossHead.position.set(-3.2, 4.1, 3.2);
    const crossRedLampMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.5,
    });
    const crossRedLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 12, 12),
      crossRedLampMat
    );
    crossRedLamp.position.set(-3.2, 4.35, 3.48);
    intersectionGroup.add(crossPole, crossHead, crossRedLamp);

    // Waiting Cross-Traffic Civilian Vehicles (Held safely at Red Stop Line)
    const civCarMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.4,
      metalness: 0.5,
    });
    const civCar1 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 2.4), civCarMat);
    civCar1.position.set(-1.1, 0.5, -5.2);
    const civCar2 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 2.4), civCarMat);
    civCar2.position.set(1.1, 0.5, 5.4);
    intersectionGroup.add(civCar1, civCar2);

    scene.add(intersectionGroup);

    // =========================================================================
    // NODE 5: AMBULANCE V2I UNIT 4 + EXPANDING 500m GEOFENCE RING
    // =========================================================================
    const ambulanceGroup = new THREE.Group();
    ambulanceGroup.position.set(-8.0, 0.08, 1.45);

    const ambBodyMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.25,
      metalness: 0.15,
    });
    const ambStripeMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      emissive: 0xbe123c,
      emissiveIntensity: 0.45,
    });

    // Main Rear Medical Module
    const ambModule = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.65, 1.65), ambBodyMat);
    ambModule.position.set(-0.35, 1.05, 0);
    ambModule.castShadow = !isSoftwareGl;
    ambulanceGroup.add(ambModule);

    // Emergency Crimson Side Stripe
    const ambStripe = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.32, 1.68), ambStripeMat);
    ambStripe.position.set(-0.35, 0.95, 0);
    ambulanceGroup.add(ambStripe);

    // Forward Cab
    const ambCab = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.25, 1.55), ambBodyMat);
    ambCab.position.set(1.75, 0.85, 0);
    ambCab.castShadow = !isSoftwareGl;
    ambulanceGroup.add(ambCab);

    // Windshield
    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.55, 1.38),
      hospGlassMat
    );
    windshield.position.set(2.35, 1.05, 0);
    ambulanceGroup.add(windshield);

    // Roof V2I Strobe Lightbar
    const strobeLeftMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.5,
    });
    const strobeRightMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.5,
    });
    const strobeL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.2, 0.5), strobeLeftMat);
    strobeL.position.set(0.8, 1.98, -0.45);
    const strobeR = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.2, 0.5), strobeRightMat);
    strobeR.position.set(0.8, 1.98, 0.45);
    ambulanceGroup.add(strobeL, strobeR);

    // 4 Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.26, 16);
    wheelGeo.rotateX(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
    const wheelOffsets: [number, number, number][] = [
      [-1.15, 0.38, 0.82],
      [-1.15, 0.38, -0.82],
      [1.55, 0.38, 0.82],
      [1.55, 0.38, -0.82],
    ];
    wheelOffsets.forEach(([wx, wy, wz]) => {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.position.set(wx, wy, wz);
      ambulanceGroup.add(wheel);
    });

    // Expanding 500m C-V2X Geofence Wave Ring around Ambulance
    const geofenceRingMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    });
    const geofenceRing = new THREE.Mesh(
      new THREE.RingGeometry(1.8, 2.15, 48),
      geofenceRingMat
    );
    geofenceRing.rotation.x = -Math.PI / 2;
    geofenceRing.position.y = 0.08;
    ambulanceGroup.add(geofenceRing);

    scene.add(ambulanceGroup);

    // =========================================================================
    // NODE 6: RECIPIENT SURGICAL THEATER (Sri Jayadeva Institute) [19, 0, -5.5]
    // =========================================================================
    const recipientHospGroup = new THREE.Group();
    recipientHospGroup.position.set(19, 0, -5.5);

    const recTower = new THREE.Mesh(new THREE.BoxGeometry(5.6, 7.2, 4.6), hospBodyMat);
    recTower.position.y = 3.6;
    recTower.castShadow = !isSoftwareGl;
    recipientHospGroup.add(recTower);

    const recAccentMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.55,
      roughness: 0.2,
    });
    for (let row = 1.6; row <= 5.8; row += 1.4) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.55, 4.7), recAccentMat);
      win.position.y = row;
      recipientHospGroup.add(win);
    }

    const recHighlightRing = new THREE.Mesh(
      new THREE.RingGeometry(3.6, 4.2, 32),
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.4,
      })
    );
    recHighlightRing.rotation.x = -Math.PI / 2;
    recHighlightRing.position.y = 0.08;
    recipientHospGroup.add(recHighlightRing);
    scene.add(recipientHospGroup);

    // =========================================================================
    // GLOWING TELEMETRY & V2I DATA PACKET LINKS BETWEEN ALL 6 NODES
    // =========================================================================
    interface PacketLink {
      curve: THREE.QuadraticBezierCurve3;
      packets: THREE.Mesh[];
      speedOffset: number;
    }

    const linkDefinitions: {
      start: THREE.Vector3;
      mid: THREE.Vector3;
      end: THREE.Vector3;
      color: number;
    }[] = [
      // Link 1: Donor Hospital -> Smart Cryo-Container
      {
        start: new THREE.Vector3(-19, 3.5, -5.5),
        mid: new THREE.Vector3(-14.7, 6.2, -5.5),
        end: new THREE.Vector3(-10.5, 2.8, -5.5),
        color: 0x38bdf8,
      },
      // Link 2: Smart Cryo-Container -> TMC Cloud Tower (ESP32 + DHT22 Uplink)
      {
        start: new THREE.Vector3(-10.5, 3.0, -5.5),
        mid: new THREE.Vector3(-5.2, 8.8, -8.5),
        end: new THREE.Vector3(0, 6.5, -10.5),
        color: 0x06b6d4,
      },
      // Link 3: TMC Cloud Tower -> Roadside RSU & Traffic Intersection
      {
        start: new THREE.Vector3(0, 6.5, -10.5),
        mid: new THREE.Vector3(1.8, 8.5, -4.5),
        end: new THREE.Vector3(3.0, 4.5, 1.6),
        color: 0x10b981,
      },
      // Link 4: Intersection Preemption -> Recipient Surgical Theater
      {
        start: new THREE.Vector3(3.0, 4.5, 1.6),
        mid: new THREE.Vector3(11.5, 7.8, -2.0),
        end: new THREE.Vector3(19, 4.2, -5.5),
        color: 0x34d399,
      },
    ];

    const packetLinks: PacketLink[] = [];
    const packetGeo = new THREE.SphereGeometry(0.26, 12, 12);

    linkDefinitions.forEach((def, idx) => {
      const curve = new THREE.QuadraticBezierCurve3(def.start, def.mid, def.end);
      const points = curve.getPoints(36);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
      const lineMat = new THREE.LineBasicMaterial({
        color: def.color,
        transparent: true,
        opacity: 0.45,
      });
      scene.add(new THREE.Line(lineGeo, lineMat));

      const pMat = new THREE.MeshStandardMaterial({
        color: def.color,
        emissive: def.color,
        emissiveIntensity: 1.5,
      });
      const packets: THREE.Mesh[] = [];
      for (let k = 0; k < 3; k++) {
        const pkt = new THREE.Mesh(packetGeo, pMat);
        scene.add(pkt);
        packets.push(pkt);
      }
      packetLinks.push({ curve, packets, speedOffset: idx * 0.22 });
    });

    //Resize observer
    const handleResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(460, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // =========================================================================
    // REAL-TIME ANIMATION & PHYSICS SYNC LOOP
    // =========================================================================
    let disposed = false;
    let rafId = 0;
    let simElapsed = 0;
    let lastTime = performance.now();
    let hudUpdateCounter = 0;

    const animate = (now: number) => {
      if (disposed) return;

      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      if (isPlayingRef.current) {
        simElapsed += dt * simSpeedRef.current;
      }

      // 1. Smoothly damp camera to active preset when user is not manually dragging OrbitControls
      const targetPreset =
        CAMERA_PRESETS.find((p) => p.id === presetRef.current) || CAMERA_PRESETS[0];

      if (!userInteracting || resetCameraTriggerRef.current) {
        const dampLambda = 4.2;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          targetPreset.position[0],
          dampLambda,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          targetPreset.position[1],
          dampLambda,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          targetPreset.position[2],
          dampLambda,
          dt
        );

        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          targetPreset.target[0],
          dampLambda,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          targetPreset.target[1],
          dampLambda,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          targetPreset.target[2],
          dampLambda,
          dt
        );
        resetCameraTriggerRef.current = false;
      }

      controls.update();

      // 2. Animate Ambulance Unit 4 along the Bengaluru Corridor Avenue (X from -16 to +15)
      const cycleProgress = (simElapsed * 0.12) % 1; // 0 .. 1
      const ambX = -16 + cycleProgress * 31;
      ambulanceGroup.position.x = ambX;

      // Strobe emergency lightbar alternation
      const strobePulse = Math.sin(simElapsed * 14) > 0;
      strobeLeftMat.emissiveIntensity = strobePulse ? 2.0 : 0.2;
      strobeRightMat.emissiveIntensity = strobePulse ? 0.2 : 2.0;

      // 3. Expanding 500m V2I Geofence Ring around Ambulance
      const ringPhase = (simElapsed * 0.85) % 1;
      const ringScale = 0.6 + ringPhase * 2.8;
      geofenceRing.scale.set(ringScale, ringScale, 1);
      geofenceRingMat.opacity = (1 - ringPhase) * 0.8;

      // 4. Compute live distance from Ambulance to Intersection RSU (X = 3.0)
      const distToJunctionWorld = Math.abs(3.0 - ambX);
      const simulatedMeters = Math.round(distToJunctionWorld * 42);
      const isPreempted =
        SimulatedPreemptionCheck(ambX, v2iActiveRef.current);

      if (isPreempted) {
        corridorGreenLampMat.emissiveIntensity = 2.2;
        corridorGreenLampMat.color.setHex(0x10b981);
        corridorRedLampMat.emissiveIntensity = 0.05;
        corridorRedLampMat.color.setHex(0x3f1d1d);
        rsuBeaconMat.color.setHex(0x10b981);
        rsuBeaconMat.emissive.setHex(0x10b981);
      } else {
        corridorGreenLampMat.emissiveIntensity = 0.08;
        corridorGreenLampMat.color.setHex(0x064e3b);
        corridorRedLampMat.emissiveIntensity = 2.0;
        corridorRedLampMat.color.setHex(0xef4444);
        rsuBeaconMat.color.setHex(0xf59e0b);
        rsuBeaconMat.emissive.setHex(0xf59e0b);
      }

      // 5. Smart Cryo-Container X-Ray Chamber & Organ Graft Animation
      organGraftMesh.rotation.y = simElapsed * 1.1;
      organGraftMesh.position.y = 1.9 + Math.sin(simElapsed * 2.5) * 0.07;

      if (isAnomalyRef.current) {
        // Thermal Excursion Alert (>8.2°C): Pulse bright crimson red
        const errPulse = 0.6 + 0.4 * Math.abs(Math.sin(simElapsed * 8));
        chamberCoreMat.color.setHex(0xf43f5e);
        chamberCoreMat.emissive.setHex(0xe11d48);
        chamberCoreMat.emissiveIntensity = 1.4 * errPulse;
        xrayGlassMat.color.setHex(0xf43f5e);
      } else {
        // Nominal 4.2°C Cryo Loop: Calm surgical cyan
        chamberCoreMat.color.setHex(0x06b6d4);
        chamberCoreMat.emissive.setHex(0x0891b2);
        chamberCoreMat.emissiveIntensity = 0.85;
        xrayGlassMat.color.setHex(0x38bdf8);
      }

      // 6. Animate Glowing Telemetry Data Packets along all 4 Bézier Links
      packetLinks.forEach((link) => {
        link.packets.forEach((pkt, pIdx) => {
          const t = (simElapsed * 0.38 + link.speedOffset + pIdx / link.packets.length) % 1;
          const pos = link.curve.getPointAt(t);
          pkt.position.copy(pos);
        });
      });

      // 7. Highlight active subsystem ring for current Explainer Step (1..5)
      const stepNow = activeStepRef.current;
      donorHighlightRing.scale.setScalar(
        stepNow === 1 ? 1 + 0.12 * Math.sin(simElapsed * 5) : 1
      );
      cryoHighlightRing.scale.setScalar(
        stepNow === 2 ? 1 + 0.15 * Math.sin(simElapsed * 5) : 1
      );

      // Update React HUD state every ~12 frames
      hudUpdateCounter++;
      if (hudUpdateCounter % 12 === 0) {
        setLiveSignalPhase(isPreempted ? 'GREEN' : 'RED');
        setV2iDistanceMeters(simulatedMeters);
        setSignalCountdownSec(
          isPreempted
            ? Math.max(4, 28 - Math.floor((cycleProgress * 32) % 24))
            : Math.max(5, 18 - Math.floor((cycleProgress * 20) % 15))
        );
      }

      renderer.render(scene, camera);
      afterDraw().then(() => {
        if (!disposed) {
          rafId = requestAnimationFrame(animate);
        }
      });
    };

    function SimulatedPreemptionCheck(ambXCoord: number, globalV2i: boolean): boolean {
      // Preempts to GREEN when Ambulance enters 500m geofence (-9.5 <= X <= 9.5) or global V2I override is active
      if (globalV2i && ambXCoord >= -13.0) return true;
      return ambXCoord >= -8.5 && ambXCoord <= 9.5;
    }

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.dispose();

      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) {
          mesh.geometry.dispose();
        }
        if (mesh.material) {
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      });
      renderer.dispose();
    };
  }, []);

  const currentStepObj =
    EXPLAINER_STEPS.find((s) => s.step === activeStep) || EXPLAINER_STEPS[0];

  const handleSelectStep = (stepNumber: 1 | 2 | 3 | 4 | 5) => {
    setAutoAdvanceSteps(false);
    setActiveStep(stepNumber);
    const stepMeta = EXPLAINER_STEPS.find((s) => s.step === stepNumber);
    if (stepMeta) {
      setActivePreset(stepMeta.recommendedPreset);
      resetCameraTriggerRef.current = true;
    }
  };

  const handleSelectPreset = (presetId: CameraPresetId) => {
    setActivePreset(presetId);
    resetCameraTriggerRef.current = true;
  };

  return (
    <div className="space-y-6" data-testid="system-working-3d-view">
      {/* Top Section Header & Active Mission Sync Banner */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-neutral-500 dark:text-neutral-400">
            <span>06. 3D Hardware & Traffic VAC Digital Twin (Three.js WebGL Simulation)</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
              ● Live Mission Synced: {currentCase?.caseNumber || '#8821'} ({currentCase?.organCode || '#309 HEART'})
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-neutral-950 dark:text-white mt-1">
            ASIP_143 End-to-End 3D System Working & VAC Signal Preemption Twin
          </h1>
        </div>

        {/* Active Mission Selector + Play/Pause & Speed Controls */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Select Active Transport Mission for 3D Twin"
            data-testid="3d-mission-select"
            value={currentCase?.id || ''}
            onChange={(e) => onSelectCaseId(e.target.value)}
            className="px-3 py-2 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs font-mono font-semibold text-neutral-900 dark:text-white"
          >
            {activeCases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.caseNumber} · {c.organCode} → {c.patientName} ({c.destinationHospital})
              </option>
            ))}
          </select>

          <button
            type="button"
            data-testid="3d-play-pause-btn"
            onClick={() => setIsPlaying((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-950 text-xs font-semibold cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Pause 3D Sim' : 'Play 3D Sim'}
          </button>

          <div
            role="group"
            aria-label="3D Simulation Speed"
            className="flex items-center gap-1 p-1 rounded-lg bg-neutral-200/80 dark:bg-neutral-900"
          >
            {([1, 2] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                data-testid={`3d-speed-${spd}x`}
                onClick={() => setSimSpeed(spd)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold transition-colors cursor-pointer ${
                  simSpeed === spd
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              resetCameraTriggerRef.current = true;
            }}
            title="Recenter 3D Camera"
            className="p-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 4 Camera Preset Buttons Strip */}
      <div
        role="group"
        aria-label="3D Camera View Presets"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        {CAMERA_PRESETS.map((preset) => {
          const isSelected = activePreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              data-testid={`3d-preset-${preset.id}`}
              onClick={() => handleSelectPreset(preset.id)}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                isSelected
                  ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white shadow-sm'
                  : 'bg-white dark:bg-[#11131A] border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 hover:border-neutral-400'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                <span className="truncate">{preset.label}</span>
                {preset.id === 1 && <Layers className="w-3.5 h-3.5 shrink-0 text-emerald-500" />}
                {preset.id === 2 && <Box className="w-3.5 h-3.5 shrink-0 text-sky-400" />}
                {preset.id === 3 && <Radio className="w-3.5 h-3.5 shrink-0 text-emerald-400" />}
                {preset.id === 4 && <Gauge className="w-3.5 h-3.5 shrink-0 text-amber-400" />}
              </div>
              <div
                className={`text-[11px] font-mono mt-1 ${
                  isSelected
                    ? 'text-neutral-300 dark:text-neutral-600'
                    : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                {preset.shortTag}
              </div>
            </button>
          );
        })}
      </div>

      {/* Thermal Excursion Warning Banner if Anomaly is Active */}
      {isAnomaly && (
        <div
          data-testid="3d-thermal-excursion-alert"
          className="p-4 rounded-xl bg-rose-600 text-white flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <div className="text-xs sm:text-sm">
              <strong className="font-semibold">
                CRITICAL COLD-CHAIN THERMAL EXCURSION ({telemetry.tempCelsius.toFixed(1)} °C &gt; 8.0 °C Limit):
              </strong>{' '}
              3D Cryo-Container Chamber pulsing red. Secondary Peltier PWM boosted to 100% duty cycle.
            </div>
          </div>
          <button
            type="button"
            onClick={() => onTriggerScenario('NOMINAL_VAC_CRUISE')}
            className="px-3 py-1.5 rounded-lg bg-white text-rose-700 text-xs font-semibold cursor-pointer shrink-0"
          >
            Restore Nominal 4.2 °C Loop
          </button>
        </div>
      )}

      {/* Main 3D Canvas & Preset 4 Split Driver/Dispatch HUD Container */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Interactive Three.js WebGL Viewport */}
        <div
          className={`${
            activePreset === 4 ? 'lg:col-span-7' : 'lg:col-span-12'
          } relative rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-[#090D16] flex flex-col`}
        >
          {/* Top Solid HUD Telemetry Strip (No backdrop-filter over WebGL canvas) */}
          <div className="bg-[#0D1322] border-b border-neutral-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-neutral-200">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-emerald-400 font-semibold">
                ● {currentCase?.sourceHospital || 'Apollo Bannerghatta'} →{' '}
                {currentCase?.destinationHospital || 'Sri Jayadeva Institute'}
              </span>
              <span className="text-neutral-600">|</span>
              <span>Payload: {currentCase?.organCode || '#309 HEART'}</span>
              <span className="text-neutral-600">|</span>
              <span
                className={
                  isAnomaly ? 'text-rose-400 font-bold' : 'text-sky-300 font-semibold'
                }
              >
                Cryo Chamber: {telemetry.tempCelsius.toFixed(1)} °C / {telemetry.humidityPercent}% RH
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span
                data-testid="3d-signal-phase-badge"
                className={`px-2 py-0.5 rounded font-semibold ${
                  liveSignalPhase === 'GREEN'
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                    : 'bg-rose-950 text-rose-300 border border-rose-700'
                }`}
              >
                VAC SIGNAL: {liveSignalPhase} ({signalCountdownSec}s)
              </span>
              <span className="text-neutral-400">
                RSU Dist: <strong className="text-white">{v2iDistanceMeters}m</strong>
              </span>
            </div>
          </div>

          {/* WebGL Canvas Mount */}
          <div
            ref={mountRef}
            data-testid="threejs-webgl-canvas-container"
            className="w-full h-[480px] sm:h-[520px] cursor-grab active:cursor-grabbing"
          />

          {/* Bottom Solid 3D Node Legend & Mouse Hint Bar */}
          <div className="bg-[#0D1322] border-t border-neutral-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-neutral-400">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-400 inline-block" />
                1. Donor Hospital & Cryo-Box (ESP32+DHT22)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 inline-block" />
                2. Ambulance Unit 4 (500m C-V2X Ring)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-400 inline-block" />
                3. RSU Signal Preemption → Recipient OR
              </span>
            </div>
            <span>Left-drag: Orbit · Scroll: Zoom · Right-drag: Pan</span>
          </div>
        </div>

        {/* Preset 4 — Driver & Dispatch HUD Sync Split Console (Visible in Preset 4) */}
        {activePreset === 4 && (
          <div
            data-testid="preset-4-hud-sync-panel"
            className="lg:col-span-5 bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 flex flex-col justify-between space-y-5"
          >
            <div className="space-y-2 border-b border-neutral-200 dark:border-neutral-800 pb-4">
              <div className="flex items-center justify-between text-xs font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                <span>PRESET 4 · DRIVER COCKPIT & DISPATCH HUD SYNC</span>
                <span>C-V2X LINK LOCKED</span>
              </div>
              <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white">
                Unit 4 Ambulance Cockpit & Surgical Dispatch Telemetry
              </h2>
              <p className="text-xs text-neutral-500">
                Real-time synchronization between the 3D intersection RSU signal controller, ambulance velocity, and ESP32 cold-chain monitor.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                <div className="text-xs text-neutral-500 flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-emerald-500" />
                  Live V2I ETA Savings
                </div>
                <div className="text-2xl font-mono font-bold text-neutral-950 dark:text-white mt-1">
                  {formatClock(liveEtaSeconds)}
                </div>
                <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 mt-0.5">
                  Baseline {formatClock(baselineEtaSeconds)} (-35% V2I Wave)
                </div>
              </div>

              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                <div className="text-xs text-neutral-500 flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-sky-500" />
                  Ambulance Corridor Speed
                </div>
                <div className="text-2xl font-mono font-bold text-neutral-950 dark:text-white mt-1">
                  {simSpeed === 2 ? '84 km/h' : '68 km/h'}
                </div>
                <div className="text-[11px] font-mono text-neutral-500 mt-0.5">
                  {routeDistanceKm} km OSRM Green Corridor
                </div>
              </div>

              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                <div className="text-xs text-neutral-500 flex items-center gap-1.5">
                  <Thermometer className="w-3.5 h-3.5 text-sky-500" />
                  Cryo-Container Core
                </div>
                <div
                  className={`text-2xl font-mono font-bold mt-1 ${
                    isAnomaly
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-neutral-950 dark:text-white'
                  }`}
                >
                  {telemetry.tempCelsius.toFixed(1)} °C
                </div>
                <div className="text-[11px] font-mono text-neutral-500 mt-0.5">
                  DHT22: {telemetry.humidityPercent}% RH · {telemetry.lidSealed ? 'SEALED' : 'UNSEALED'}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                <div className="text-xs text-neutral-500 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-emerald-500" />
                  Next Intersection RSU
                </div>
                <div
                  className={`text-2xl font-mono font-bold mt-1 ${
                    liveSignalPhase === 'GREEN'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {liveSignalPhase} · {signalCountdownSec}s
                </div>
                <div className="text-[11px] font-mono text-neutral-500 mt-0.5">
                  Geofence Dist: {v2iDistanceMeters}m (≤500m Trigger)
                </div>
              </div>
            </div>

            {/* 4 Corridor Junctions Sync Table inside Preset 4 */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Bengaluru Corridor RSU Preemption Queue
              </div>
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-lg overflow-hidden text-xs font-mono">
                {junctions.map((j) => (
                  <div
                    key={j.id}
                    className="px-3 py-2 flex items-center justify-between bg-neutral-50/50 dark:bg-neutral-900/40"
                  >
                    <span className="font-medium text-neutral-900 dark:text-white">
                      {j.name} ({j.code})
                    </span>
                    <span
                      className={
                        j.signalState === 'GREEN'
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'text-amber-600 dark:text-amber-400'
                      }
                    >
                      {j.signalState} · {j.distanceToAmbulanceMeters ?? 420}m
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Step-by-Step Evaluator Explainer Overlay (Steps 1 to 5) */}
      <section
        data-testid="3d-explainer-overlay"
        className="bg-white dark:bg-[#11131A] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden"
      >
        <div className="p-5 border-b border-neutral-200 dark:border-neutral-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>LIVE EVALUATOR PRESENTATION GUIDE · STEPS 1 TO 5</span>
            </div>
            <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white mt-0.5">
              {currentStepObj.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoAdvanceSteps((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border cursor-pointer ${
                autoAdvanceSteps
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-600 text-emerald-800 dark:text-emerald-300'
                  : 'bg-neutral-100 dark:bg-neutral-900 border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400'
              }`}
            >
              {autoAdvanceSteps ? '● Auto-Step Cycling ON' : 'Auto-Step Cycling OFF'}
            </button>

            <button
              type="button"
              data-testid="3d-prev-step-btn"
              onClick={() =>
                handleSelectStep(activeStep === 1 ? 5 : ((activeStep - 1) as 1 | 2 | 3 | 4 | 5))
              }
              className="p-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              aria-label="Previous Step"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              data-testid="3d-next-step-btn"
              onClick={() =>
                handleSelectStep(activeStep === 5 ? 1 : ((activeStep + 1) as 1 | 2 | 3 | 4 | 5))
              }
              className="p-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              aria-label="Next Step"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 5 Clickable Subsystem Stepper Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800 border-b border-neutral-200 dark:border-neutral-800">
          {EXPLAINER_STEPS.map((item) => {
            const isCurrent = item.step === activeStep;
            const isDone = item.step < activeStep;
            return (
              <button
                key={item.step}
                type="button"
                data-testid={`3d-step-${item.step}`}
                onClick={() => handleSelectStep(item.step)}
                className={`p-3.5 text-left transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                    : isDone
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-300'
                      : 'hover:bg-neutral-50 dark:hover:bg-neutral-900/50 text-neutral-600 dark:text-neutral-400'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono font-bold">
                  <span>STEP 0{item.step}</span>
                  {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                </div>
                <div className="text-xs font-semibold mt-1 line-clamp-1">
                  {item.subsystem}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Step Detailed Technical Readout */}
        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center bg-neutral-50/60 dark:bg-neutral-900/30">
          <div className="lg:col-span-8 space-y-1.5">
            <div className="text-xs font-mono text-neutral-500">
              SUBSYSTEM: <strong className="text-neutral-900 dark:text-white">{currentStepObj.subsystem}</strong> · PROTOCOL:{' '}
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                {currentStepObj.hardwareProtocol}
              </span>
            </div>
            <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
              {currentStepObj.description}
            </p>
          </div>

          <div className="lg:col-span-4 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => handleSelectPreset(currentStepObj.recommendedPreset)}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              Focus Camera on Step 0{currentStepObj.step} (Preset {currentStepObj.recommendedPreset})
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
