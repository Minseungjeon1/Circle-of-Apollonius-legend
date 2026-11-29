import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CameraPreset, EnemyBombType, InboundThreats, MissionConfig, Point, Turret } from '../types/game';
import {
  evaluatePoint,
  getDistance,
  getTwoGuidePoints,
  GRID_MAX,
  GRID_MIN,
  GRID_SPAN,
  mathToWorld,
  snapPoint,
  worldToMath,
} from '../utils/math';
import {
  createApolloniusCircleGuide,
  createBaseModel,
  createContactShadowTexture,
  createDroneModel,
  createGuideBeaconModel,
  createHeavyBombModel,
  createMissileModel,
  createPerimeterPylons,
  createRadarGroundTexture,
  createRadarSweepMesh,
  createStarfield,
  createTurretModel,
  detectSoftwareWebGL,
  disposeObject3D,
} from '../three/models';
import { soundEngine } from '../utils/sound';

// Reusable math objects (Zero GC inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

interface EnemyMissileEntity {
  id: number;
  kind: EnemyBombType;
  mesh: THREE.Group;
  arcLine: THREE.Line;
  start: THREE.Vector3;
  ctrl: THREE.Vector3;
  end: THREE.Vector3;
  t: number;
  speed: number;
  alive: boolean;
}

interface PlayerShotEntity {
  mesh: THREE.Group;
  start: THREE.Vector3;
  ctrl: THREE.Vector3;
  targetMissileId?: number;
  targetPos: THREE.Vector3;
  t: number;
  speed: number;
  isSalvo: boolean;
  alive: boolean;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface ShockwaveEntity {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

export interface Arena3DProps {
  mission: MissionConfig;
  turrets: Turret[];
  scannerEnabled: boolean;
  cameraPreset: CameraPreset;
  simulationActive: boolean; // True in 3-Wave, Survival, Battle; false in Tutorial waiting steps
  isPaused?: boolean;
  overdriveActive: boolean;
  wave?: number;
  turretTier?: number;
  hyperFireActive?: boolean;
  cryoShieldActive?: boolean;
  turretRangeBonus?: number;
  turretReloadMult?: number;
  enemyFireInterval: number; // Seconds between enemy missile launches
  enemyMissileSpeed: number; // Progress per second
  missileVolleyCount?: number; // 1 -> 2 -> 3 simultaneous missiles per volley
  showTwoGreenGuides?: boolean; // Mark 2 green 2:1 points on map; player places 3rd manually
  showCircleGuide?: boolean; // Draw the 2:1 Apollonius circle directly on the 3D battlefield floor
  snapCircleAssist?: boolean; // Gently snap taps near the circle for easy mobile/desktop placement
  salvoRequestId: number; // Increment to trigger LOCK-ON & FIRE!
  orbitalStrikeRequestId?: number; // Increment to trigger Orbital Ion Strike FX
  empCount?: number;
  abmCount?: number;
  counterRequest?: { id: number; kind: 'emp' | 'abm' } | null;
  tutorialStep?: number;
  onGridClick: (point: Point) => void;
  onCursorHover: (point: Point | null, ratio: number | null, isMatch: boolean) => void;
  onMissileIntercepted: (count?: number) => void;
  onBaseHit: (damage: number, kind?: EnemyBombType) => void;
  onSalvoResult: (success: boolean, bonusIntercepts: number) => void;
  onInboundCountChange?: (count: number) => void;
  onInboundThreatsChange?: (threats: InboundThreats) => void;
  onBombSpawned?: (kind: 'nuke' | 'h_bomb') => void;
  onBombNeutralized?: (kind: 'nuke' | 'h_bomb', itemUsed: 'emp' | 'abm', autoUsed: boolean) => void;
}

export const Arena3D: React.FC<Arena3DProps> = ({
  mission,
  turrets,
  scannerEnabled,
  cameraPreset,
  simulationActive,
  isPaused = false,
  overdriveActive,
  wave = 1,
  turretTier = 0,
  hyperFireActive = false,
  cryoShieldActive = false,
  turretRangeBonus = 0,
  turretReloadMult = 1,
  enemyFireInterval,
  enemyMissileSpeed,
  missileVolleyCount = 1,
  showTwoGreenGuides = false,
  showCircleGuide = false,
  snapCircleAssist = true,
  salvoRequestId,
  orbitalStrikeRequestId = 0,
  empCount = 0,
  abmCount = 0,
  counterRequest = null,
  tutorialStep,
  onGridClick,
  onCursorHover,
  onMissileIntercepted,
  onBaseHit,
  onSalvoResult,
  onInboundCountChange,
  onInboundThreatsChange,
  onBombSpawned,
  onBombNeutralized,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = useState(false);

  // Mutable state ref for isolated 60fps Three.js loop
  const propsRef = useRef({
    mission,
    turrets,
    scannerEnabled,
    cameraPreset,
    simulationActive,
    isPaused,
    overdriveActive,
    wave,
    turretTier,
    hyperFireActive,
    cryoShieldActive,
    turretRangeBonus,
    turretReloadMult,
    enemyFireInterval,
    enemyMissileSpeed,
    missileVolleyCount,
    showTwoGreenGuides,
    showCircleGuide,
    snapCircleAssist,
    empCount,
    abmCount,
    tutorialStep,
    onGridClick,
    onCursorHover,
    onMissileIntercepted,
    onBaseHit,
    onSalvoResult,
    onInboundCountChange,
    onInboundThreatsChange,
    onBombSpawned,
    onBombNeutralized,
  });

  useEffect(() => {
    propsRef.current = {
      mission,
      turrets,
      scannerEnabled,
      cameraPreset,
      simulationActive,
      isPaused,
      overdriveActive,
      wave,
      turretTier,
      hyperFireActive,
      cryoShieldActive,
      turretRangeBonus,
      turretReloadMult,
      enemyFireInterval,
      enemyMissileSpeed,
      missileVolleyCount,
      showTwoGreenGuides,
      showCircleGuide,
      snapCircleAssist,
      empCount,
      abmCount,
      tutorialStep,
      onGridClick,
      onCursorHover,
      onMissileIntercepted,
      onBaseHit,
      onSalvoResult,
      onInboundCountChange,
      onInboundThreatsChange,
      onBombSpawned,
      onBombNeutralized,
    };
  });

  // Trigger refs read inside animation loop
  const salvoTriggerRef = useRef(0);
  const lastHandledSalvoRef = useRef(0);
  useEffect(() => {
    salvoTriggerRef.current = salvoRequestId;
  }, [salvoRequestId]);

  const orbitalTriggerRef = useRef(0);
  const lastHandledOrbitalRef = useRef(0);
  useEffect(() => {
    orbitalTriggerRef.current = orbitalStrikeRequestId;
  }, [orbitalStrikeRequestId]);

  const counterTriggerRef = useRef<{ id: number; kind: 'emp' | 'abm' } | null>(null);
  const lastHandledCounterRef = useRef(0);
  useEffect(() => {
    if (counterRequest) {
      counterTriggerRef.current = counterRequest;
    }
  }, [counterRequest]);

  const cameraPresetTransitionRef = useRef<{ active: boolean; preset: CameraPreset }>({
    active: false,
    preset: cameraPreset,
  });
  useEffect(() => {
    cameraPresetTransitionRef.current = { active: true, preset: cameraPreset };
  }, [cameraPreset]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';

    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    // Scene & Fog
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b14);
    scene.fog = new THREE.FogExp2(0x060b14, 0.0135);

    // Studio Environment Reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Camera & OrbitControls (responsive FOV & framing for portrait mobile vs desktop)
    const getResponsiveFov = (w: number, h: number) => {
      const aspect = Math.max(1, w) / Math.max(1, h);
      return aspect < 0.85 ? 58 : aspect < 1.15 ? 51 : 46;
    };
    const initW = Math.max(1, container.clientWidth);
    const initH = Math.max(1, container.clientHeight);
    let baseFov = getResponsiveFov(initW, initH);

    const camera = new THREE.PerspectiveCamera(baseFov, initW / initH, 0.1, 160);
    if (initW / initH < 0.9) {
      camera.position.set(0, 24.5, 24.5);
    } else {
      camera.position.set(0, 21, 22);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.14;
    controls.minDistance = 11;
    controls.maxDistance = 45;
    controls.enablePan = false;
    controls.target.set(0, 0, 0);

    controls.addEventListener('start', () => {
      cameraPresetTransitionRef.current.active = false;
    });

    // 3-Point Studio & Tactical Lighting
    const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 0.75);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1e0, 1.55);
    keyLight.position.set(12, 24, 14);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 55;
      keyLight.shadow.camera.left = -14;
      keyLight.shadow.camera.right = 14;
      keyLight.shadow.camera.top = 14;
      keyLight.shadow.camera.bottom = -14;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 0.85);
    rimLight.position.set(-14, 10, -16);
    scene.add(rimLight);

    // Ground & Extended Perimeter Arena (no floating box in void)
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const groundTex = createRadarGroundTexture(maxAniso);
    const shadowTex = createContactShadowTexture();

    const outerTerrainMat = new THREE.MeshStandardMaterial({
      color: 0x080f1d,
      roughness: 0.88,
      metalness: 0.25,
    });
    const outerTerrain = new THREE.Mesh(new THREE.CylinderGeometry(48, 52, 0.6, 48), outerTerrainMat);
    outerTerrain.position.y = -0.35;
    outerTerrain.receiveShadow = true;
    scene.add(outerTerrain);

    // Outer tactical perimeter bezel ring + pylons + atmospheric starfield
    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.42,
      metalness: 0.75,
    });
    const bezelRing = new THREE.Mesh(new THREE.RingGeometry(17.2, 18.0, 64), bezelMat);
    bezelRing.rotation.x = -Math.PI / 2;
    bezelRing.position.y = 0.005;
    scene.add(bezelRing);

    const perimeterPylons = createPerimeterPylons();
    scene.add(perimeterPylons);

    const starfield = createStarfield(240);
    scene.add(starfield);

    const gridPlaneMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.65,
      metalness: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const gridMesh = new THREE.Mesh(new THREE.PlaneGeometry(GRID_SPAN, GRID_SPAN), gridPlaneMat);
    gridMesh.rotation.x = -Math.PI / 2;
    gridMesh.position.y = 0.01;
    gridMesh.receiveShadow = true;
    scene.add(gridMesh);

    // Subtle perimeter border frame around 24x24 grid
    const borderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(GRID_SPAN, 0.1, GRID_SPAN));
    const borderLines = new THREE.LineSegments(
      borderGeo,
      new THREE.LineBasicMaterial({ color: 0x334155 })
    );
    borderLines.position.y = 0.02;
    scene.add(borderLines);

    // Dynamic Actors: Base B & Drone A & 2 Green 2:1 Guide Beacons
    const baseActor = createBaseModel(shadowTex);
    scene.add(baseActor.group);

    const droneActor = createDroneModel(shadowTex);
    scene.add(droneActor.group);

    const guideBeacon1 = createGuideBeaconModel();
    const guideBeacon2 = createGuideBeaconModel();
    guideBeacon1.group.visible = false;
    guideBeacon2.group.visible = false;
    scene.add(guideBeacon1.group);
    scene.add(guideBeacon2.group);

    // Tactical Radar Sweep Wedge on the Ground
    const radarSweep = createRadarSweepMesh();
    scene.add(radarSweep.mesh);

    // Holographic Apollonius Circle Floor Guide Container
    const circleGuideContainer = new THREE.Group();
    scene.add(circleGuideContainer);
    let circleGuideHandle: ReturnType<typeof createApolloniusCircleGuide> | null = null;
    let lastCircleGuideMissionId = '';
    let lastCircleGuideVisible = false;

    // Vertical Orbital Ion Beam mesh (shown briefly when Orbital Strike item is fired)
    const orbitalBeamMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const orbitalBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 1.35, 24, 24, 1, true),
      orbitalBeamMat
    );
    orbitalBeam.visible = false;
    scene.add(orbitalBeam);
    let orbitalBeamTimer = 0;

    // Turrets Group
    const turretMap = new Map<
      string,
      { group: THREE.Group; headGroup: THREE.Group; turret: Turret; recoil: number }
    >();
    const turretsLayer = new THREE.Group();
    scene.add(turretsLayer);

    // Hover Reticle & 3D Laser Scanner Beams
    const reticleGroup = new THREE.Group();
    reticleGroup.visible = false;
    const reticleRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const reticleRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.58, 28), reticleRingMat);
    reticleRing.rotation.x = -Math.PI / 2;
    reticleRing.position.y = 0.045;
    reticleGroup.add(reticleRing);

    const reticleDot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.06, 12),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    reticleDot.position.y = 0.045;
    reticleGroup.add(reticleDot);
    scene.add(reticleGroup);

    const laserLineBGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const laserLineBMat = new THREE.LineBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.85,
    });
    const laserLineB = new THREE.Line(laserLineBGeo, laserLineBMat);
    laserLineB.visible = false;
    scene.add(laserLineB);

    const laserLineAGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const laserLineAMat = new THREE.LineBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.85,
    });
    const laserLineA = new THREE.Line(laserLineAGeo, laserLineAMat);
    laserLineA.visible = false;
    scene.add(laserLineA);

    // Tutorial 3D Guide Group
    const tutorialGuideGroup = new THREE.Group();
    scene.add(tutorialGuideGroup);
    const tutRingMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.8,
    });
    const tutTargetRing = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.82, 32), tutRingMat);
    tutTargetRing.rotation.x = -Math.PI / 2;
    tutTargetRing.position.y = 0.05;
    tutorialGuideGroup.add(tutTargetRing);

    const tutCircleMat = new THREE.LineBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.75,
    });
    const tutCirclePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      tutCirclePts.push(new THREE.Vector3(Math.cos(a), 0.06, Math.sin(a)));
    }
    const tutCircleLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(tutCirclePts),
      tutCircleMat
    );
    tutorialGuideGroup.add(tutCircleLine);

    // Apollonius 3D Energy Barrier Group (animated on LOCK-ON & FIRE!)
    const barrierGroup = new THREE.Group();
    barrierGroup.visible = false;
    scene.add(barrierGroup);

    const barrierWallMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const barrierWall = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 1, 64, 1, true),
      barrierWallMat
    );
    barrierWall.renderOrder = 3;
    barrierGroup.add(barrierWall);

    const barrierRingMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.9,
    });
    const barrierGroundRing = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.045, 10, 64),
      barrierRingMat
    );
    barrierGroundRing.rotation.x = Math.PI / 2;
    barrierGroup.add(barrierGroundRing);

    const barrierTopRing = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.035, 10, 64),
      barrierRingMat
    );
    barrierTopRing.rotation.x = Math.PI / 2;
    barrierGroup.add(barrierTopRing);

    // Dynamic FX containers
    const projectilesLayer = new THREE.Group();
    scene.add(projectilesLayer);

    const enemyMissiles: EnemyMissileEntity[] = [];
    const playerShots: PlayerShotEntity[] = [];
    const burstParticles: BurstParticle[] = [];
    const shockwaves: ShockwaveEntity[] = [];

    // Shared small particle geometry
    const sharedParticleGeo = new THREE.SphereGeometry(0.11, 6, 6);
    const sharedRingGeo = new THREE.RingGeometry(0.45, 0.65, 28);

    const spawnExplosion = (pos: THREE.Vector3, colorHex: number, count = 16, maxScale = 3.2) => {
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: i % 3 === 0 ? 0xffffff : colorHex,
          transparent: true,
          opacity: 1,
        });
        const mesh = new THREE.Mesh(sharedParticleGeo, mat);
        mesh.position.copy(pos);
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.7;
        const spd = 2.2 + Math.random() * 5.2;
        const vel = new THREE.Vector3(
          Math.cos(theta) * Math.sin(phi) * spd,
          Math.cos(phi) * spd * 0.8 + 1.2,
          Math.sin(theta) * Math.sin(phi) * spd
        );
        projectilesLayer.add(mesh);
        burstParticles.push({
          mesh,
          vel,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.35,
        });
      }

      const ringMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(sharedRingGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos.x, Math.max(0.08, pos.y), pos.z);
      projectilesLayer.add(ring);
      shockwaves.push({
        mesh: ring,
        life: 0,
        maxLife: 0.55,
        maxScale,
      });
    };

    // Simulation bookkeeping inside loop
    let lastMissionId = '';
    let lastWaveSeen = 0;
    let nextMissileId = 1;
    let spawnTimer = 1.0;
    let bombSpawnTimer = 24.0;
    let barrierTimer = 0;
    let barrierSuccess = true;
    let cameraShake = 0;
    let salvoZoomTimer = 0;
    let baseShieldFlash = 0;
    let droneHitFlash = 0;
    let lastInboundReported = -1;
    let lastThreatSignature = '';

    // Raycaster & Pointer Interaction (tap/click vs orbit drag)
    const raycaster = new THREE.Raycaster();
    let pointerDownPos: { x: number; y: number } | null = null;
    let lastHoverPt: Point | null = null;
    let lastRaycastTime = 0;

    const getGroundPointFromEvent = (clientX: number, clientY: number): Point | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointerNdc, camera);
      const hit = raycaster.ray.intersectPlane(_groundPlane, _v1);
      if (!hit) return null;
      const mathPt = worldToMath(hit.x, hit.z);
      if (
        mathPt.x < GRID_MIN - 0.5 ||
        mathPt.x > GRID_MAX + 0.5 ||
        mathPt.y < GRID_MIN - 0.5 ||
        mathPt.y > GRID_MAX + 0.5
      ) {
        return null;
      }
      return snapPoint(mathPt);
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastRaycastTime < 28) return;
      lastRaycastTime = now;

      const pt = getGroundPointFromEvent(e.clientX, e.clientY);
      lastHoverPt = pt;
      if (!pt) {
        propsRef.current.onCursorHover(null, null, false);
        return;
      }
      const { mission: m, overdriveActive: od } = propsRef.current;
      const ev = evaluatePoint(pt, m.A, m.B, od);
      propsRef.current.onCursorHover(pt, ev.ratio, ev.isOnCircle);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      // Generous tap tolerance for touch screens so finger micro-jitter always registers cleanly
      const tapThreshold = e.pointerType === 'touch' ? 18 : 7;
      if (moved < tapThreshold) {
        const rawPt = getGroundPointFromEvent(e.clientX, e.clientY);
        if (rawPt) {
          let finalPt = rawPt;
          const {
            turrets: curT,
            mission: curM,
            showCircleGuide: curCircle,
            snapCircleAssist: curSnap,
          } = propsRef.current;
          const hittingExisting = curT.some((t) => getDistance(t, rawPt) < 0.85);
          if (!hittingExisting && curCircle && curSnap) {
            const c = curM.apollonius.center;
            const r = curM.apollonius.radius;
            const dCenter = Math.hypot(rawPt.x - c.x, rawPt.y - c.y);
            if (Math.abs(dCenter - r) <= 0.68 && dCenter > 0.05) {
              const ux = (rawPt.x - c.x) / dCenter;
              const uy = (rawPt.y - c.y) / dCenter;
              const snappedCirclePt: Point = {
                x: Math.max(GRID_MIN + 0.5, Math.min(GRID_MAX - 0.5, Math.round((c.x + ux * r) * 10) / 10)),
                y: Math.max(GRID_MIN + 0.5, Math.min(GRID_MAX - 0.5, Math.round((c.y + uy * r) * 10) / 10)),
              };
              if (getDistance(snappedCirclePt, curM.A) >= 1.1 && getDistance(snappedCirclePt, curM.B) >= 1.3) {
                finalPt = snappedCirclePt;
              }
            }
          }
          lastHoverPt = finalPt;
          propsRef.current.onGridClick(finalPt);
        }
      }
    };

    const onPointerLeave = () => {
      lastHoverPt = null;
      propsRef.current.onCursorHover(null, null, false);
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointerleave', onPointerLeave);

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      baseFov = getResponsiveFov(w, h);
      camera.fov = baseFov;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Main Clock & Frame Loop
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    const syncTurretMeshes = (turretsList: Turret[], tier: number) => {
      const activeIds = new Set(turretsList.map((t) => `${t.id}:${t.status}:${tier}`));
      for (const [key, entry] of turretMap.entries()) {
        if (!activeIds.has(key)) {
          turretsLayer.remove(entry.group);
          disposeObject3D(entry.group);
          turretMap.delete(key);
        }
      }
      for (const t of turretsList) {
        const key = `${t.id}:${t.status}:${tier}`;
        if (!turretMap.has(key)) {
          const built = createTurretModel(t.status === 'on_circle', shadowTex, tier);
          const [wx, , wz] = mathToWorld({ x: t.x, y: t.y });
          built.group.position.set(wx, 0, wz);
          turretsLayer.add(built.group);
          turretMap.set(key, { ...built, turret: { ...t }, recoil: 0 });
        }
      }
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const {
        mission: curMission,
        turrets: curTurrets,
        scannerEnabled: curScanner,
        simulationActive: curSim,
        isPaused: curPaused,
        overdriveActive: curOverdrive,
        wave: curWave,
        turretTier: curTier,
        hyperFireActive: curHyperFire,
        cryoShieldActive: curCryoShield,
        turretRangeBonus: curRangeBonus,
        turretReloadMult: curReloadMult,
        enemyFireInterval: curInterval,
        enemyMissileSpeed: curSpeed,
        missileVolleyCount: curVolleyCount,
        showTwoGreenGuides: curShowTwoGreenGuides,
        showCircleGuide: curShowCircleGuide,
        empCount: curEmpCount,
        abmCount: curAbmCount,
        tutorialStep: curTut,
      } = propsRef.current;

      // 1. Sync Mission Positions (A, B, and 2 Green 2:1 Guide Beacons)
      if (curMission.id !== lastMissionId) {
        lastMissionId = curMission.id;
        const [bx, , bz] = mathToWorld(curMission.B);
        const [ax, , az] = mathToWorld(curMission.A);
        baseActor.group.position.set(bx, 0, bz);
        droneActor.group.position.set(ax, 0, az);

        const [g1, g2] = getTwoGuidePoints(curMission);
        const [g1x, , g1z] = mathToWorld(g1);
        const [g2x, , g2z] = mathToWorld(g2);
        guideBeacon1.group.position.set(g1x, 0, g1z);
        guideBeacon2.group.position.set(g2x, 0, g2z);

        // Clear airborne missiles when A & B relocate or wave resets
        for (const em of enemyMissiles) {
          projectilesLayer.remove(em.mesh);
          projectilesLayer.remove(em.arcLine);
          disposeObject3D(em.mesh);
          disposeObject3D(em.arcLine);
        }
        enemyMissiles.length = 0;
        spawnTimer = 0.9;
        if (curWave !== lastWaveSeen) {
          lastWaveSeen = curWave;
          bombSpawnTimer = curWave === 1 ? 24.0 : 18.0;
        } else {
          bombSpawnTimer = Math.max(bombSpawnTimer, 9.0);
        }
      }

      // Show & animate the 2 green 2:1 guide beacons + Holographic Apollonius Circle Floor Guide + Radar Sweep
      starfield.rotation.y = elapsed * 0.02;
      radarSweep.mesh.rotation.z = -elapsed * 0.52;

      if (curMission.id !== lastCircleGuideMissionId || curShowCircleGuide !== lastCircleGuideVisible) {
        lastCircleGuideMissionId = curMission.id;
        lastCircleGuideVisible = curShowCircleGuide;
        while (circleGuideContainer.children.length > 0) {
          const child = circleGuideContainer.children[0];
          circleGuideContainer.remove(child);
          disposeObject3D(child);
        }
        circleGuideHandle = null;
        if (curShowCircleGuide) {
          circleGuideHandle = createApolloniusCircleGuide(curMission.apollonius.radius);
          const [cx, , cz] = mathToWorld(curMission.apollonius.center);
          circleGuideHandle.group.position.set(cx, 0, cz);
          circleGuideContainer.add(circleGuideHandle.group);
        }
      }

      if (circleGuideHandle) {
        circleGuideHandle.ticksMesh.rotation.y = elapsed * 0.22;
        const ringColor = curOverdrive ? 0x22d3ee : 0x10b981;
        circleGuideHandle.coreMat.color.setHex(ringColor);
        circleGuideHandle.auraMat.color.setHex(ringColor);
        circleGuideHandle.ticksMat.color.setHex(curOverdrive ? 0x67e8f9 : 0x34d399);
        circleGuideHandle.auraMat.opacity = 0.14 + Math.sin(elapsed * 2.8) * 0.04;
      }

      guideBeacon1.group.visible = curShowTwoGreenGuides;
      guideBeacon2.group.visible = curShowTwoGreenGuides;
      if (curShowTwoGreenGuides) {
        const pulseScale = 1 + Math.sin(elapsed * 3.8) * 0.1;
        guideBeacon1.ringMesh.scale.set(pulseScale, pulseScale, 1);
        guideBeacon2.ringMesh.scale.set(pulseScale, pulseScale, 1);
        guideBeacon1.crystalMesh.rotation.y = elapsed * 2.0;
        guideBeacon2.crystalMesh.rotation.y = -elapsed * 2.0;
        guideBeacon1.crystalMesh.position.y = 0.5 + Math.sin(elapsed * 3.2) * 0.08;
        guideBeacon2.crystalMesh.position.y = 0.5 + Math.cos(elapsed * 3.2) * 0.08;
      }

      // 2. Sync Turret 3D Meshes
      syncTurretMeshes(curTurrets, curTier);

      // 3. Animate Base & Drone idle motion
      baseActor.ringMesh.rotation.z = elapsed * 0.8;
      baseActor.orbitalRingMesh.rotation.z = -elapsed * 1.15;
      baseActor.orbitalRingMesh.rotation.y = elapsed * 0.45;
      const shieldMat = baseActor.shieldMesh.material as THREE.MeshStandardMaterial;
      if (baseShieldFlash > 0) {
        baseShieldFlash = Math.max(0, baseShieldFlash - dt * 2.5);
        shieldMat.color.setHex(0xef4444);
        shieldMat.opacity = 0.25 + baseShieldFlash * 0.45;
      } else if (curCryoShield) {
        shieldMat.color.setHex(0x60a5fa);
        shieldMat.opacity = 0.34 + Math.sin(elapsed * 6) * 0.08;
      } else if (curOverdrive) {
        shieldMat.color.setHex(0x34d399);
        shieldMat.opacity = 0.3 + Math.sin(elapsed * 8) * 0.08;
      } else {
        shieldMat.color.setHex(0x06b6d4);
        shieldMat.opacity = 0.2;
      }

      droneActor.bodyGroup.position.y = 1.85 + Math.sin(elapsed * 2.4) * 0.16;
      droneActor.bodyGroup.rotation.y = elapsed * 0.65;
      droneActor.haloRing.rotation.z = -elapsed * 1.1;
      const droneCoreMat = droneActor.coreMesh.material as THREE.MeshStandardMaterial;
      if (droneHitFlash > 0) {
        droneHitFlash = Math.max(0, droneHitFlash - dt * 3);
        droneCoreMat.emissiveIntensity = 3.5;
      } else {
        droneCoreMat.emissiveIntensity = 1.4 + Math.sin(elapsed * 5) * 0.3;
      }

      // 4. Hover Reticle & 3D Laser Scanner
      if (lastHoverPt) {
        const [hx, , hz] = mathToWorld(lastHoverPt);
        reticleGroup.visible = true;
        reticleGroup.position.set(hx, 0, hz);

        const ev = evaluatePoint(lastHoverPt, curMission.A, curMission.B, curOverdrive);
        reticleRingMat.color.setHex(curScanner && ev.isOnCircle ? 0x10b981 : 0x22d3ee);

        if (curScanner) {
          const [bx, , bz] = mathToWorld(curMission.B);
          const [ax, , az] = mathToWorld(curMission.A);

          const posB = laserLineBGeo.attributes.position as THREE.BufferAttribute;
          posB.setXYZ(0, bx, 0.55, bz);
          posB.setXYZ(1, hx, 0.06, hz);
          posB.needsUpdate = true;
          laserLineBMat.color.setHex(ev.isOnCircle ? 0x10b981 : 0x06b6d4);
          laserLineB.visible = true;

          const posA = laserLineAGeo.attributes.position as THREE.BufferAttribute;
          posA.setXYZ(0, ax, 1.85, az);
          posA.setXYZ(1, hx, 0.06, hz);
          posA.needsUpdate = true;
          laserLineAMat.color.setHex(ev.isOnCircle ? 0x10b981 : 0xef4444);
          laserLineA.visible = true;
        } else {
          laserLineB.visible = false;
          laserLineA.visible = false;
        }
      } else {
        reticleGroup.visible = false;
        laserLineB.visible = false;
        laserLineA.visible = false;
      }

      // 5. Tutorial 3D Guide Rings
      if (curTut && curTut <= 3) {
        tutorialGuideGroup.visible = true;
        if (curTut === 1) {
          const [ix, , iz] = mathToWorld(curMission.apollonius.internal);
          tutTargetRing.visible = true;
          tutTargetRing.position.set(ix, 0.05, iz);
          const sc = 1 + Math.sin(elapsed * 5) * 0.14;
          tutTargetRing.scale.set(sc, sc, 1);
          tutCircleLine.visible = false;
        } else if (curTut === 2) {
          const [ex, , ez] = mathToWorld(curMission.apollonius.external);
          tutTargetRing.visible = true;
          tutTargetRing.position.set(ex, 0.05, ez);
          const sc = 1 + Math.sin(elapsed * 5) * 0.14;
          tutTargetRing.scale.set(sc, sc, 1);
          tutCircleLine.visible = false;
        } else if (curTut === 3) {
          tutTargetRing.visible = false;
          tutCircleLine.visible = true;
          const [cx, , cz] = mathToWorld(curMission.apollonius.center);
          tutCircleLine.position.set(cx, 0, cz);
          tutCircleLine.scale.set(
            curMission.apollonius.radius,
            1,
            curMission.apollonius.radius
          );
        }
      } else {
        tutorialGuideGroup.visible = false;
      }

      // 6. Enemy Missile (1 -> 2 -> 3 simultaneous volley) & Heavy Bomb Spawning + Turret Auto-Interception
      if (curSim && !curPaused) {
        const spawnEnemyProjectile = (kind: EnemyBombType, spreadSlot = 0, totalSlots = 1) => {
          const [ax, , az] = mathToWorld(curMission.A);
          const [bx, , bz] = mathToWorld(curMission.B);
          const start = new THREE.Vector3(ax, 1.8, az);
          const end = new THREE.Vector3(bx, 0.65, bz);

          const mid = _v1.copy(start).lerp(end, 0.48);
          let sideAngle = (Math.random() - 0.5) * 1.6;
          if (kind === 'normal' && totalSlots > 1) {
            // Spread simultaneous missiles across distinct lateral lanes so 1 turret cannot snipe all effortlessly
            const normalized = spreadSlot - (totalSlots - 1) / 2;
            sideAngle = normalized * 1.05 + (Math.random() - 0.5) * 0.35;
          } else if (kind !== 'normal') {
            sideAngle = (Math.random() - 0.5) * 1.1;
          }

          const perpX = -(end.z - start.z);
          const perpZ = end.x - start.x;
          const perpLen = Math.hypot(perpX, perpZ) || 1;
          const lateralOffset = Math.sin(sideAngle) * curMission.apollonius.radius * 0.78;
          const ctrl = new THREE.Vector3(
            mid.x + (perpX / perpLen) * lateralOffset,
            kind === 'normal' ? 3.1 + Math.random() * 1.5 : 4.7,
            mid.z + (perpZ / perpLen) * lateralOffset
          );

          const curvePts: THREE.Vector3[] = [];
          for (let s = 0; s <= 24; s++) {
            const st = s / 24;
            const mt = 1 - st;
            curvePts.push(
              new THREE.Vector3(
                mt * mt * start.x + 2 * mt * st * ctrl.x + st * st * end.x,
                mt * mt * start.y + 2 * mt * st * ctrl.y + st * st * end.y,
                mt * mt * start.z + 2 * mt * st * ctrl.z + st * st * end.z
              )
            );
          }
          const arcColor = kind === 'h_bomb' ? 0xd946ef : kind === 'nuke' ? 0xf59e0b : 0xf97316;
          const arcLine = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(curvePts),
            new THREE.LineBasicMaterial({
              color: arcColor,
              transparent: true,
              opacity: kind === 'normal' ? 0.42 : 0.82,
            })
          );
          projectilesLayer.add(arcLine);

          const mMesh =
            kind === 'normal' ? createMissileModel(0xef4444) : createHeavyBombModel(kind);
          mMesh.position.copy(start);
          projectilesLayer.add(mMesh);

          const bombSpeed =
            kind === 'h_bomb'
              ? Math.min(0.068, 0.052 + (curWave - 1) * 0.005)
              : Math.min(0.062, 0.048 + (curWave - 1) * 0.005);

          enemyMissiles.push({
            id: nextMissileId++,
            kind,
            mesh: mMesh,
            arcLine,
            start,
            ctrl,
            end,
            t: 0,
            speed: kind === 'normal' ? curSpeed * (0.94 + Math.random() * 0.14) : bombSpeed,
            alive: true,
          });

          if (kind !== 'normal') {
            soundEngine.playMiss();
            propsRef.current.onBombSpawned?.(kind);
          }
        };

        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnTimer = curInterval;
          const volley = Math.max(1, Math.min(3, curVolleyCount));
          for (let v = 0; v < volley; v++) {
            spawnEnemyProjectile('normal', v, volley);
          }
        }

        // Periodic Nuclear Bomb / Hydrogen Bomb launches (paced comfortably for players)
        bombSpawnTimer -= dt;
        if (bombSpawnTimer <= 0) {
          bombSpawnTimer = curWave >= 3 ? 22.0 : 28.0;
          const bombKind: 'nuke' | 'h_bomb' =
            curWave <= 1
              ? Math.random() < 0.2
                ? 'h_bomb'
                : 'nuke'
              : Math.random() < (curWave >= 3 ? 0.55 : 0.4)
              ? 'h_bomb'
              : 'nuke';
          spawnEnemyProjectile(bombKind);
        }

        // Turret Auto-Interception Logic (deliberately paced; ignores Nuclear & Hydrogen bombs!)
        for (const entry of turretMap.values()) {
          entry.turret.cooldown = Math.max(0, entry.turret.cooldown - dt);
          if (entry.recoil > 0) {
            entry.recoil = Math.max(0, entry.recoil - dt * 2.6);
            entry.headGroup.position.y = 0.4 - entry.recoil * 0.18;
          }
          const isOn = entry.turret.status === 'on_circle';
          const tierRangeBonus = curTier * 0.65;
          const buffRangeBonus = curHyperFire ? 1.2 : 0;
          const range =
            (isOn ? (curOverdrive ? 4.4 : 2.95) : 1.1) +
            (isOn ? curRangeBonus + tierRangeBonus + buffRangeBonus : 0);
          const buffReloadMult = curHyperFire ? 0.52 : 1;
          const tierReloadMult = curTier >= 2 ? 0.78 : curTier === 1 ? 0.88 : 1;
          const reload =
            (isOn ? (curOverdrive ? 1.05 : 2.15) : 4.4) *
            (isOn ? curReloadMult * buffReloadMult * tierReloadMult : 1);

          // Find closest alive NORMAL enemy missile within ground distance
          let bestMissile: EnemyMissileEntity | null = null;
          let bestDist = Infinity;
          const tx = entry.group.position.x;
          const tz = entry.group.position.z;

          for (const em of enemyMissiles) {
            if (!em.alive || em.kind !== 'normal') continue;
            const d = Math.hypot(em.mesh.position.x - tx, em.mesh.position.z - tz);
            if (d <= range && d < bestDist) {
              bestDist = d;
              bestMissile = em;
            }
          }

          if (bestMissile) {
            _v2.set(
              bestMissile.mesh.position.x,
              entry.headGroup.position.y,
              bestMissile.mesh.position.z
            );
            entry.headGroup.lookAt(_v2);

            if (entry.turret.cooldown <= 0) {
              entry.turret.cooldown = reload;
              entry.recoil = 1.0;
              const shotColor = !isOn
                ? 0xf59e0b
                : curTier >= 2
                ? 0xfbbf24
                : curTier === 1
                ? 0x22d3ee
                : 0x10b981;
              const shotMesh = createMissileModel(shotColor);
              shotMesh.scale.setScalar(curTier >= 1 ? 0.82 : 0.7);
              const shotStart = new THREE.Vector3(tx, 0.55, tz);
              const shotTarget = bestMissile.mesh.position.clone();
              const shotCtrl = shotStart.clone().lerp(shotTarget, 0.5);
              shotCtrl.y += 1.0;
              shotMesh.position.copy(shotStart);
              projectilesLayer.add(shotMesh);

              // Subtle muzzle flash spark
              const flashMat = new THREE.MeshBasicMaterial({
                color: shotColor,
                transparent: true,
                opacity: 0.9,
              });
              const flashDot = new THREE.Mesh(sharedParticleGeo, flashMat);
              flashDot.scale.setScalar(1.3);
              flashDot.position.set(tx, 0.58, tz);
              projectilesLayer.add(flashDot);
              burstParticles.push({
                mesh: flashDot,
                vel: new THREE.Vector3(0, 0.8, 0),
                life: 0,
                maxLife: 0.16,
              });

              playerShots.push({
                mesh: shotMesh,
                start: shotStart,
                ctrl: shotCtrl,
                targetMissileId: bestMissile.id,
                targetPos: shotTarget,
                t: 0,
                speed: 2.65 + curTier * 1.1,
                isSalvo: false,
                alive: true,
              });
            }
          } else {
            entry.headGroup.rotation.y += dt * 0.7;
          }
        }
      }

      // 6B. Handle Manual Counter-Item Trigger (EMP / Plasma ABM)
      if (
        counterTriggerRef.current &&
        counterTriggerRef.current.id !== lastHandledCounterRef.current
      ) {
        lastHandledCounterRef.current = counterTriggerRef.current.id;
        const reqKind = counterTriggerRef.current.kind;
        let targetBomb: EnemyMissileEntity | null = null;
        let bestT = -1;

        for (const em of enemyMissiles) {
          if (!em.alive || em.kind === 'normal') continue;
          const canHit =
            reqKind === 'abm' ? em.kind === 'h_bomb' || em.kind === 'nuke' : em.kind === 'nuke';
          if (canHit && em.t > bestT) {
            bestT = em.t;
            targetBomb = em;
          }
        }

        if (targetBomb) {
          targetBomb.alive = false;
          const color = reqKind === 'abm' ? 0x38bdf8 : 0xfbbf24;
          soundEngine.playExplosion();
          cameraShake = 0.45;
          spawnExplosion(targetBomb.mesh.position, color, 28, 4.6);
          propsRef.current.onBombNeutralized?.(
            targetBomb.kind as 'nuke' | 'h_bomb',
            reqKind,
            false
          );
        }
      }

      // 6C. Handle Orbital Ion Strike FX
      if (orbitalTriggerRef.current !== lastHandledOrbitalRef.current) {
        lastHandledOrbitalRef.current = orbitalTriggerRef.current;
        const [ax, , az] = mathToWorld(curMission.A);
        orbitalBeam.position.set(ax, 12, az);
        orbitalBeam.visible = true;
        orbitalBeamTimer = 0.9;
        droneHitFlash = 1.0;
        cameraShake = 0.65;
        soundEngine.playExplosion();
        spawnExplosion(new THREE.Vector3(ax, 1.8, az), 0x22d3ee, 36, 5.8);

        for (const em of enemyMissiles) {
          if (em.alive && em.kind === 'normal') {
            em.alive = false;
            spawnExplosion(em.mesh.position, 0x22d3ee, 12, 2.4);
          }
        }
      }

      if (orbitalBeamTimer > 0) {
        orbitalBeamTimer = Math.max(0, orbitalBeamTimer - dt);
        const fade = orbitalBeamTimer / 0.9;
        orbitalBeamMat.opacity = fade * 0.65;
        orbitalBeam.scale.set(0.7 + (1 - fade) * 0.8, 1, 0.7 + (1 - fade) * 0.8);
        if (orbitalBeamTimer <= 0) {
          orbitalBeam.visible = false;
        }
      }

      // 7. Handle LOCK-ON & FIRE! Trigger
      if (salvoTriggerRef.current !== lastHandledSalvoRef.current) {
        lastHandledSalvoRef.current = salvoTriggerRef.current;
        const allOnCircle =
          curTurrets.length === 3 && curTurrets.every((t) => t.status === 'on_circle');

        barrierSuccess = allOnCircle;
        barrierTimer = 1.7;
        barrierGroup.visible = true;

        const [cx, , cz] = mathToWorld(curMission.apollonius.center);
        barrierGroup.position.set(cx, 0, cz);
        const r = curMission.apollonius.radius;
        barrierWall.scale.set(r, 1, r);
        barrierGroundRing.scale.set(r, r, 1);
        barrierTopRing.scale.set(r, r, 1);

        if (allOnCircle) {
          soundEngine.playBarrierRise();
          soundEngine.playLaunch();
          barrierWallMat.color.setHex(curOverdrive ? 0x22d3ee : 0x10b981);
          barrierRingMat.color.setHex(curOverdrive ? 0x67e8f9 : 0x34d399);
          salvoZoomTimer = 1.4;

          // Clear airborne NORMAL enemy missiles only (Nuclear & Hydrogen bombs ignore barrier!)
          let bonusKills = 0;
          for (const em of enemyMissiles) {
            if (em.alive && em.kind === 'normal') {
              em.alive = false;
              bonusKills++;
              spawnExplosion(em.mesh.position, 0x34d399, 14, 2.5);
            }
          }

          // Launch 3 curved salvo missiles from turrets to Drone A
          const [ax, , az] = mathToWorld(curMission.A);
          const droneTarget = new THREE.Vector3(ax, 1.85, az);
          curTurrets.forEach((t, idx) => {
            const [tx, , tz] = mathToWorld({ x: t.x, y: t.y });
            const start = new THREE.Vector3(tx, 0.55, tz);
            const ctrl = start.clone().lerp(droneTarget, 0.45);
            ctrl.y += 3.8 + idx * 0.6;
            const sMesh = createMissileModel(curOverdrive ? 0x22d3ee : 0x10b981);
            sMesh.position.copy(start);
            projectilesLayer.add(sMesh);

            playerShots.push({
              mesh: sMesh,
              start,
              ctrl,
              targetPos: droneTarget.clone(),
              t: 0,
              speed: 1.25,
              isSalvo: true,
              alive: true,
            });
          });

          setTimeout(() => {
            if (disposed) return;
            soundEngine.playExplosion();
            droneHitFlash = 1.0;
            cameraShake = 0.55;
            spawnExplosion(droneTarget, 0xf97316, 36, 5.5);
            propsRef.current.onSalvoResult(true, bonusKills);
          }, 820);
        } else {
          soundEngine.playMiss();
          barrierWallMat.color.setHex(0xf43f5e);
          barrierRingMat.color.setHex(0xfb7185);
          propsRef.current.onSalvoResult(false, 0);
        }
      }

      // 8. Animate Apollonius Energy Barrier
      if (barrierTimer > 0) {
        barrierTimer = Math.max(0, barrierTimer - dt);
        const progress = 1 - barrierTimer / 1.7;
        const height = barrierSuccess
          ? Math.sin(Math.min(1, progress * 1.4) * Math.PI * 0.5) * 3.4
          : 0.9 * (1 - progress);
        barrierWall.scale.y = Math.max(0.1, height);
        barrierWall.position.y = height * 0.5;
        barrierTopRing.position.y = height;
        const fade = barrierTimer < 0.45 ? barrierTimer / 0.45 : 1;
        barrierWallMat.opacity = (barrierSuccess ? 0.26 : 0.18) * fade;
        barrierRingMat.opacity = 0.92 * fade;
        if (barrierTimer <= 0) {
          barrierGroup.visible = false;
        }
      }

      // 9. Advance Enemy Missiles & Heavy Bombs
      let activeInbound = 0;
      let normalThreat = 0;
      let nukeThreat = 0;
      let hBombThreat = 0;
      let autoUsedEmp = false;
      let autoUsedAbm = false;

      for (let i = enemyMissiles.length - 1; i >= 0; i--) {
        const em = enemyMissiles[i];
        if (!em.alive) {
          projectilesLayer.remove(em.mesh);
          projectilesLayer.remove(em.arcLine);
          disposeObject3D(em.mesh);
          disposeObject3D(em.arcLine);
          enemyMissiles.splice(i, 1);
          continue;
        }

        if (!curPaused) {
          em.t += em.speed * (curCryoShield ? 0.65 : 1) * dt;
        }

        // Auto-deploy stocked counter-item right before a Nuclear/Hydrogen bomb impacts!
        if (!curPaused && em.kind === 'nuke' && em.t >= 0.88) {
          if (curEmpCount > 0 && !autoUsedEmp) {
            autoUsedEmp = true;
            em.alive = false;
            soundEngine.playExplosion();
            spawnExplosion(em.mesh.position, 0xfbbf24, 28, 4.6);
            propsRef.current.onBombNeutralized?.('nuke', 'emp', true);
            continue;
          } else if (curAbmCount > 0 && !autoUsedAbm) {
            autoUsedAbm = true;
            em.alive = false;
            soundEngine.playExplosion();
            spawnExplosion(em.mesh.position, 0x38bdf8, 28, 4.6);
            propsRef.current.onBombNeutralized?.('nuke', 'abm', true);
            continue;
          }
        } else if (!curPaused && em.kind === 'h_bomb' && em.t >= 0.88) {
          if (curAbmCount > 0 && !autoUsedAbm) {
            autoUsedAbm = true;
            em.alive = false;
            soundEngine.playExplosion();
            spawnExplosion(em.mesh.position, 0x38bdf8, 32, 5.2);
            propsRef.current.onBombNeutralized?.('h_bomb', 'abm', true);
            continue;
          }
        }

        activeInbound++;
        if (em.kind === 'normal') normalThreat++;
        else if (em.kind === 'nuke') nukeThreat++;
        else hBombThreat++;

        const t = Math.min(1, em.t);
        const mt = 1 - t;

        _v1.set(
          mt * mt * em.start.x + 2 * mt * t * em.ctrl.x + t * t * em.end.x,
          mt * mt * em.start.y + 2 * mt * t * em.ctrl.y + t * t * em.end.y,
          mt * mt * em.start.z + 2 * mt * t * em.ctrl.z + t * t * em.end.z
        );
        const nt = Math.min(1, t + 0.02);
        const nmt = 1 - nt;
        _v2.set(
          nmt * nmt * em.start.x + 2 * nmt * nt * em.ctrl.x + nt * nt * em.end.x,
          nmt * nmt * em.start.y + 2 * nmt * nt * em.ctrl.y + nt * nt * em.end.y,
          nmt * nmt * em.start.z + 2 * nmt * nt * em.ctrl.z + nt * nt * em.end.z
        );

        em.mesh.position.copy(_v1);
        em.mesh.lookAt(_v2);
        if (em.kind !== 'normal') {
          em.mesh.rotateZ(elapsed * 2.4);
        }

        // Glowing exhaust trail sparks behind enemy missiles & heavy bombs
        if (!curPaused && Math.random() < (em.kind === 'normal' ? 0.32 : 0.72)) {
          const trailColor = em.kind === 'h_bomb' ? 0xd946ef : em.kind === 'nuke' ? 0xf59e0b : 0xf97316;
          const trailMat = new THREE.MeshBasicMaterial({
            color: trailColor,
            transparent: true,
            opacity: 0.72,
          });
          const dot = new THREE.Mesh(sharedParticleGeo, trailMat);
          dot.scale.setScalar(em.kind === 'normal' ? 0.42 : 0.75);
          dot.position.copy(_v1);
          projectilesLayer.add(dot);
          burstParticles.push({
            mesh: dot,
            vel: new THREE.Vector3(
              (Math.random() - 0.5) * 0.4,
              0.35 + Math.random() * 0.3,
              (Math.random() - 0.5) * 0.4
            ),
            life: 0,
            maxLife: em.kind === 'normal' ? 0.22 : 0.34,
          });
        }

        if (em.t >= 1) {
          em.alive = false;
          baseShieldFlash = 1.0;
          cameraShake = em.kind === 'normal' ? 0.35 : 0.75;
          soundEngine.playBaseHit();
          const expColor = em.kind === 'h_bomb' ? 0xd946ef : em.kind === 'nuke' ? 0xf59e0b : 0xef4444;
          spawnExplosion(em.end, expColor, em.kind === 'normal' ? 18 : 34, em.kind === 'normal' ? 2.8 : 5.4);
          const dmg =
            em.kind === 'h_bomb'
              ? curCryoShield
                ? 45
                : 70
              : em.kind === 'nuke'
              ? curCryoShield
                ? 28
                : 45
              : curCryoShield
              ? 6
              : 15;
          propsRef.current.onBaseHit(dmg, em.kind);
        }
      }

      if (activeInbound !== lastInboundReported) {
        lastInboundReported = activeInbound;
        propsRef.current.onInboundCountChange?.(activeInbound);
      }
      const sig = `${normalThreat}:${nukeThreat}:${hBombThreat}`;
      if (sig !== lastThreatSignature) {
        lastThreatSignature = sig;
        propsRef.current.onInboundThreatsChange?.({
          normal: normalThreat,
          nuke: nukeThreat,
          hBomb: hBombThreat,
        });
      }

      // 10. Advance Player Interceptor & Salvo Shots
      for (let i = playerShots.length - 1; i >= 0; i--) {
        const ps = playerShots[i];
        if (!ps.alive) {
          projectilesLayer.remove(ps.mesh);
          disposeObject3D(ps.mesh);
          playerShots.splice(i, 1);
          continue;
        }

        // Homing update if tracking an enemy missile
        if (ps.targetMissileId) {
          const targetEm = enemyMissiles.find((m) => m.id === ps.targetMissileId && m.alive);
          if (targetEm) {
            ps.targetPos.copy(targetEm.mesh.position);
          }
        }

        ps.t += ps.speed * dt;
        const t = Math.min(1, ps.t);
        const mt = 1 - t;
        _v1.set(
          mt * mt * ps.start.x + 2 * mt * t * ps.ctrl.x + t * t * ps.targetPos.x,
          mt * mt * ps.start.y + 2 * mt * t * ps.ctrl.y + t * t * ps.targetPos.y,
          mt * mt * ps.start.z + 2 * mt * t * ps.ctrl.z + t * t * ps.targetPos.z
        );
        const nt = Math.min(1, t + 0.03);
        const nmt = 1 - nt;
        _v2.set(
          nmt * nmt * ps.start.x + 2 * nmt * nt * ps.ctrl.x + nt * nt * ps.targetPos.x,
          nmt * nmt * ps.start.y + 2 * nmt * nt * ps.ctrl.y + nt * nt * ps.targetPos.y,
          nmt * nmt * ps.start.z + 2 * nmt * nt * ps.ctrl.z + nt * nt * ps.targetPos.z
        );
        ps.mesh.position.copy(_v1);
        ps.mesh.lookAt(_v2);

        // Spawn subtle trail dot
        if (Math.random() < 0.65) {
          const trailMat = new THREE.MeshBasicMaterial({
            color: ps.isSalvo ? 0x34d399 : 0x22d3ee,
            transparent: true,
            opacity: 0.75,
          });
          const dot = new THREE.Mesh(sharedParticleGeo, trailMat);
          dot.scale.setScalar(ps.isSalvo ? 0.75 : 0.45);
          dot.position.copy(_v1);
          projectilesLayer.add(dot);
          burstParticles.push({
            mesh: dot,
            vel: new THREE.Vector3(0, 0.2, 0),
            life: 0,
            maxLife: 0.25,
          });
        }

        if (ps.t >= 1) {
          ps.alive = false;
          if (!ps.isSalvo && ps.targetMissileId) {
            const targetEm = enemyMissiles.find((m) => m.id === ps.targetMissileId && m.alive);
            if (targetEm) {
              targetEm.alive = false;
              let killCount = 1;
              soundEngine.playInterceptPop();
              spawnExplosion(targetEm.mesh.position, curTier >= 2 ? 0xfbbf24 : 0x10b981, 12, 2.2);

              // MK-III Apex Turret splash chain interception
              if (curTier >= 2) {
                for (const other of enemyMissiles) {
                  if (
                    other.alive &&
                    other.mesh.position.distanceTo(targetEm.mesh.position) <= 1.85
                  ) {
                    other.alive = false;
                    killCount++;
                    spawnExplosion(other.mesh.position, 0xfbbf24, 10, 2.0);
                  }
                }
              }

              propsRef.current.onMissileIntercepted(killCount);
            }
          }
        }
      }

      // 11. Advance Explosion Particles & Shockwave Rings
      for (let i = burstParticles.length - 1; i >= 0; i--) {
        const bp = burstParticles[i];
        bp.life += dt;
        if (bp.life >= bp.maxLife) {
          projectilesLayer.remove(bp.mesh);
          (bp.mesh.material as THREE.Material).dispose();
          burstParticles.splice(i, 1);
          continue;
        }
        bp.vel.y -= 5.5 * dt;
        bp.mesh.position.addScaledVector(bp.vel, dt);
        const ratio = 1 - bp.life / bp.maxLife;
        (bp.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
        bp.mesh.scale.setScalar(Math.max(0.1, ratio));
      }

      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.life += dt;
        if (sw.life >= sw.maxLife) {
          projectilesLayer.remove(sw.mesh);
          (sw.mesh.material as THREE.Material).dispose();
          shockwaves.splice(i, 1);
          continue;
        }
        const p = sw.life / sw.maxLife;
        const sc = 1 + p * sw.maxScale;
        sw.mesh.scale.set(sc, sc, 1);
        (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.85;
      }

      // 12. Camera Preset Damping, Salvo Zoom & Shake
      if (cameraPresetTransitionRef.current.active) {
        const isPortrait = container ? container.clientWidth < container.clientHeight : false;
        if (cameraPresetTransitionRef.current.preset === 'TOP_VIEW') {
          _v3.set(0, isPortrait ? 36 : 31, 0.01);
        } else {
          _v3.set(0, isPortrait ? 24.5 : 21, isPortrait ? 24.5 : 22);
        }
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _v3.x, 5.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _v3.y, 5.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _v3.z, 5.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, 0, 5.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, 0, 5.5, dt);

        if (camera.position.distanceTo(_v3) < 0.08) {
          cameraPresetTransitionRef.current.active = false;
        }
      }

      if (salvoZoomTimer > 0) {
        salvoZoomTimer = Math.max(0, salvoZoomTimer - dt);
        const targetFov = salvoZoomTimer > 0.3 ? baseFov - 6 : baseFov;
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6, dt);
        camera.updateProjectionMatrix();
      } else if (Math.abs(camera.fov - baseFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, baseFov, 5, dt);
        camera.updateProjectionMatrix();
      }

      if (cameraShake > 0) {
        cameraShake = Math.max(0, cameraShake - dt * 1.8);
        const sx = (Math.random() - 0.5) * cameraShake;
        const sy = (Math.random() - 0.5) * cameraShake;
        camera.position.x += sx;
        camera.position.y += sy;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointerleave', onPointerLeave);
      dom.removeEventListener('webglcontextlost', handleContextLost);

      controls.dispose();
      groundTex.dispose();
      shadowTex.dispose();
      radarSweep.texture.dispose();
      envTex.dispose();
      sharedParticleGeo.dispose();
      sharedRingGeo.dispose();
      disposeObject3D(scene);
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#070D18] border border-slate-800 rounded-xl p-6 text-center">
        <div className="text-base font-bold text-rose-400">3D WebGL 그래픽 가속을 초기화할 수 없습니다</div>
        <p className="text-xs text-slate-400 mt-1">
          브라우저 하드웨어 가속을 켜거나 최신 Chrome/Edge/Safari 브라우저에서 실행해 주세요.
        </p>
      </div>
    );
  }

  return <div ref={mountRef} className="w-full h-full relative overflow-hidden rounded-xl bg-[#060B14]" />;
};
