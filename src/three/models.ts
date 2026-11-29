import * as THREE from 'three';
import { GRID_MAX, GRID_MIN, GRID_SPAN } from '../utils/math';

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createRadarGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070E1A';
  ctx.fillRect(0, 0, size, size);

  // Subtle radial tactical gradient
  const grad = ctx.createRadialGradient(size / 2, size / 2, 20, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, 'rgba(14, 165, 233, 0.14)');
  grad.addColorStop(0.7, 'rgba(15, 23, 42, 0.08)');
  grad.addColorStop(1, 'rgba(6, 11, 20, 0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const step = size / GRID_SPAN;

  // Minor & Major Grid lines
  for (let g = 0; g <= GRID_SPAN; g++) {
    const pos = g * step;
    const coord = GRID_MIN + g;
    const isAxis = coord === 0;
    const isMajor = coord % 3 === 0;

    ctx.strokeStyle = isAxis
      ? 'rgba(148, 163, 184, 0.55)'
      : isMajor
      ? 'rgba(56, 189, 248, 0.25)'
      : 'rgba(56, 189, 248, 0.09)';
    ctx.lineWidth = isAxis ? 3 : isMajor ? 1.8 : 1;

    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
  }

  // Concentric radar range rings
  [4, 8, 11.5].forEach((r) => {
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, r * step, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Crisp coordinate numbers along axes
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let coord = -9; coord <= 9; coord += 3) {
    if (coord === 0) continue;
    const xPos = (coord - GRID_MIN) * step;
    ctx.fillText(String(coord), xPos, size / 2 + 6);
    const yPos = (GRID_MAX - coord) * step;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(coord), size / 2 - 8, yPos);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Allied Missile Base (B): Upgraded 12-part futuristic aerospace citadel
 */
export function createBaseModel(shadowTex: THREE.Texture): {
  group: THREE.Group;
  shieldMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  orbitalRingMesh: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 3.0),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.7 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  // 1. Wide armored octagonal citadel plinth
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.62,
    metalness: 0.45,
  });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.32, 0.28, 8), plinthMat);
  plinth.position.y = 0.14;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Brushed titanium upper command deck
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.28,
    metalness: 0.85,
  });
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.92, 0.3, 8), deckMat);
  deck.position.y = 0.43;
  deck.castShadow = true;
  group.add(deck);

  // 3. Upper bunker collar with cyan energy trim
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x0891b2,
    emissiveIntensity: 1.1,
    roughness: 0.2,
    metalness: 0.4,
  });
  const deckTrim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.032, 8, 24), trimMat);
  deckTrim.rotation.x = Math.PI / 2;
  deckTrim.position.y = 0.58;
  group.add(deckTrim);

  // 4. Central glowing fusion reactor spire & cooling fins
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.8,
    roughness: 0.15,
    metalness: 0.2,
  });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.56, 16), coreMat);
  core.position.y = 0.84;
  group.add(core);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 8), deckMat);
  spire.position.y = 1.28;
  group.add(spire);

  const finGeo = new THREE.BoxGeometry(0.06, 0.46, 0.22);
  for (let i = 0; i < 4; i++) {
    const ang = (Math.PI / 2) * i;
    const fin = new THREE.Mesh(finGeo, deckMat);
    fin.position.set(Math.cos(ang) * 0.36, 0.78, Math.sin(ang) * 0.36);
    fin.rotation.y = -ang;
    group.add(fin);
  }

  // 5. Four angled perimeter defense silo pods + glowing beacons
  const pylonGeo = new THREE.BoxGeometry(0.22, 0.48, 0.24);
  const beaconGeo = new THREE.SphereGeometry(0.06, 8, 8);
  for (let i = 0; i < 4; i++) {
    const ang = (Math.PI / 2) * i + Math.PI / 4;
    const pylon = new THREE.Mesh(pylonGeo, deckMat);
    pylon.position.set(Math.cos(ang) * 0.88, 0.46, Math.sin(ang) * 0.88);
    pylon.rotation.y = -ang;
    pylon.rotation.z = 0.12;
    pylon.castShadow = true;
    group.add(pylon);

    const beacon = new THREE.Mesh(beaconGeo, trimMat);
    beacon.position.set(Math.cos(ang) * 0.88, 0.74, Math.sin(ang) * 0.88);
    group.add(beacon);
  }

  // 6. Rotating ground holographic radar ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.8,
  });
  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.04, 8, 48), ringMat);
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.y = 0.08;
  group.add(ringMesh);

  // 7. Tilted orbital shield ring spinning around the citadel
  const orbitalRingMesh = new THREE.Mesh(
    new THREE.TorusGeometry(1.12, 0.025, 8, 48),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 })
  );
  orbitalRingMesh.position.y = 0.82;
  orbitalRingMesh.rotation.x = Math.PI / 2.6;
  group.add(orbitalRingMesh);

  // 8. Translucent hemispherical energy shield dome
  const shieldMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x0891b2,
    emissiveIntensity: 0.6,
    transparent: true,
    opacity: 0.22,
    roughness: 0.12,
    metalness: 0.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.36, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    shieldMat
  );
  shieldMesh.position.y = 0.04;
  shieldMesh.renderOrder = 2;
  group.add(shieldMesh);

  return { group, shieldMesh, ringMesh, orbitalRingMesh };
}

/**
 * Enemy Drone Carrier (A): Composite 8-part hovering crimson stealth unit
 */
export function createDroneModel(shadowTex: THREE.Texture): {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  coreMesh: THREE.Mesh;
  haloRing: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Ground shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 2.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  // Ground target marker ring
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.85,
  });
  const haloRing = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.02, 32), haloMat);
  haloRing.rotation.x = -Math.PI / 2;
  haloRing.position.y = 0.04;
  group.add(haloRing);

  // Hovering body assembly
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 1.85;
  group.add(bodyGroup);

  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b2e,
    roughness: 0.48,
    metalness: 0.72,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.5,
    roughness: 0.25,
    metalness: 0.3,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.28,
    metalness: 0.88,
  });

  // 1. Primary hull (octahedral fuselage)
  const hull = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), armorMat);
  hull.scale.set(1.25, 0.65, 1.25);
  hull.castShadow = true;
  bodyGroup.add(hull);

  // 2. Swept wing blades (4 wings)
  const wingGeo = new THREE.BoxGeometry(0.95, 0.08, 0.28);
  for (let i = 0; i < 4; i++) {
    const ang = (Math.PI / 2) * i + Math.PI / 4;
    const wing = new THREE.Mesh(wingGeo, trimMat);
    wing.position.set(Math.cos(ang) * 0.76, 0.04, Math.sin(ang) * 0.76);
    wing.rotation.y = -ang;
    wing.castShadow = true;
    bodyGroup.add(wing);

    // Thruster pod at wingtip
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.22, 10), crimsonMat);
    pod.position.set(Math.cos(ang) * 1.16, -0.05, Math.sin(ang) * 1.16);
    bodyGroup.add(pod);
  }

  // 3. Central glowing reactor eye
  const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 16), crimsonMat);
  coreMesh.position.y = -0.18;
  bodyGroup.add(coreMesh);

  // 4. Vertical laser tether line down to ground ring
  const tetherGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0.05, 0),
    new THREE.Vector3(0, 1.65, 0),
  ]);
  const tether = new THREE.Line(
    tetherGeo,
    new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.45 })
  );
  group.add(tether);

  return { group, bodyGroup, coreMesh, haloRing };
}

/**
 * Intercept Turret (P1/P2/P3): Composite 6-part tactical AA launcher (supports MK-I / MK-II / MK-III)
 */
export function createTurretModel(
  onCircle: boolean,
  shadowTex: THREE.Texture,
  tier = 0
): {
  group: THREE.Group;
  headGroup: THREE.Group;
} {
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  const accentHex = !onCircle ? 0xf43f5e : tier >= 2 ? 0xf59e0b : tier === 1 ? 0x22d3ee : 0x10b981;

  // 1. Hexagonal plinth
  const baseMat = new THREE.MeshStandardMaterial({
    color: tier >= 1 ? 0x0f172a : 0x1e293b,
    roughness: 0.62,
    metalness: 0.45,
  });
  const baseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.56, 0.24, 6), baseMat);
  baseMesh.position.y = 0.12;
  baseMesh.castShadow = true;
  group.add(baseMesh);

  // 2. Ground status ring
  const statusRing = new THREE.Mesh(
    new THREE.RingGeometry(0.56, tier >= 1 ? 0.72 : 0.68, 24),
    new THREE.MeshBasicMaterial({ color: accentHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  statusRing.rotation.x = -Math.PI / 2;
  statusRing.position.y = 0.03;
  group.add(statusRing);

  // MK-II+ armored collar
  if (tier >= 1) {
    const collarMat = new THREE.MeshStandardMaterial({
      color: tier >= 2 ? 0xf59e0b : 0x22d3ee,
      emissive: tier >= 2 ? 0xd97706 : 0x0891b2,
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.8,
    });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 8, 24), collarMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.25;
    group.add(collar);
  }

  // 3. Swivel Turret Head
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.4;
  group.add(headGroup);

  const steelMat = new THREE.MeshStandardMaterial({
    color: tier >= 2 ? 0x94a3b8 : 0x64748b,
    roughness: 0.24,
    metalness: 0.88,
  });
  const pod = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.3, 0.54), steelMat);
  pod.castShadow = true;
  headGroup.add(pod);

  // Twin launch rails (longer & thicker for MK-II+)
  const railRadius = tier >= 1 ? 0.072 : 0.06;
  const railLen = tier >= 1 ? 0.68 : 0.56;
  const railGeo = new THREE.CylinderGeometry(railRadius, railRadius * 1.2, railLen, 10);
  railGeo.rotateX(Math.PI / 3);
  const leftRail = new THREE.Mesh(railGeo, steelMat);
  leftRail.position.set(-0.22, 0.14, 0.14);
  headGroup.add(leftRail);

  const rightRail = new THREE.Mesh(railGeo, steelMat);
  rightRail.position.set(0.22, 0.14, 0.14);
  headGroup.add(rightRail);

  // Glowing tactical lens
  const lensMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.85,
    roughness: 0.15,
  });
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 12), lensMat);
  lens.position.set(0, 0.15, 0.24);
  headGroup.add(lens);

  // MK-III Apex overhead halo & plasma core emitter
  if (tier >= 2) {
    const crown = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.03, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 0.34;
    headGroup.add(crown);
  }

  return { group, headGroup };
}

/**
 * 3D Tactical Cruise Missile Mesh: Multi-stage tapered fuselage, collar, swept delta fins, canards & plasma thruster
 */
export function createMissileModel(colorHex: number): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.24,
    metalness: 0.84,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.35,
    metalness: 0.75,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 2.2,
    roughness: 0.18,
  });

  // Orient along +Z so lookAt() points nose forward
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.095, 0.62, 12), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  group.add(fuselage);

  // Mid-stage tactical booster collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.11, 12), darkMetalMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.z = -0.08;
  group.add(collar);

  // Accent luminous ring
  const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 6, 16), glowMat);
  glowRing.position.z = 0.14;
  group.add(glowRing);

  // Sharp aerodynamic nosecone
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.074, 0.32, 12), glowMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 0.46;
  group.add(nose);

  // Plasma exhaust bell + bright thruster core
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 0.12, 10), darkMetalMat);
  bell.rotation.x = Math.PI / 2;
  bell.position.z = -0.35;
  group.add(bell);

  const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.24, 10), glowMat);
  nozzle.rotation.x = -Math.PI / 2;
  nozzle.position.z = -0.49;
  group.add(nozzle);

  // Swept delta rear fins (4-way)
  const rearFinGeo = new THREE.BoxGeometry(0.38, 0.022, 0.2);
  const finH = new THREE.Mesh(rearFinGeo, darkMetalMat);
  finH.position.z = -0.22;
  group.add(finH);

  const finV = new THREE.Mesh(rearFinGeo, darkMetalMat);
  finV.rotation.z = Math.PI / 2;
  finV.position.z = -0.22;
  group.add(finV);

  // Forward guidance canard fins
  const canardGeo = new THREE.BoxGeometry(0.22, 0.018, 0.09);
  const canardH = new THREE.Mesh(canardGeo, glowMat);
  canardH.position.z = 0.22;
  group.add(canardH);

  return group;
}

/**
 * Heavy Special Enemy Warheads (Nuclear Bomb / Hydrogen Bomb)
 * Cannot be intercepted by standard turrets — requires EMP or Plasma ABM items!
 */
export function createHeavyBombModel(kind: 'nuke' | 'h_bomb'): THREE.Group {
  const group = new THREE.Group();
  const isHBomb = kind === 'h_bomb';

  const coreHex = isHBomb ? 0xd946ef : 0xf59e0b;
  const trimHex = isHBomb ? 0x38bdf8 : 0xef4444;

  const shellMat = new THREE.MeshStandardMaterial({
    color: isHBomb ? 0xf8fafc : 0x1e293b,
    roughness: 0.28,
    metalness: 0.82,
  });
  const coreGlowMat = new THREE.MeshStandardMaterial({
    color: coreHex,
    emissive: coreHex,
    emissiveIntensity: 2.4,
    roughness: 0.15,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    color: trimHex,
    emissive: trimHex,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  // Heavy blunt-tipped warhead body (oriented along +Z)
  const hull = new THREE.Mesh(
    new THREE.CylinderGeometry(isHBomb ? 0.26 : 0.22, isHBomb ? 0.28 : 0.24, isHBomb ? 1.05 : 0.9, 14),
    shellMat
  );
  hull.rotation.x = Math.PI / 2;
  group.add(hull);

  // Glowing containment core band
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(isHBomb ? 0.285 : 0.245, isHBomb ? 0.285 : 0.245, 0.22, 14),
    coreGlowMat
  );
  band.rotation.x = Math.PI / 2;
  band.position.z = 0.05;
  group.add(band);

  // Rounded warhead cap
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(isHBomb ? 0.265 : 0.225, 14, 12),
    hazardMat
  );
  nose.scale.set(1, 1, 1.35);
  nose.position.z = isHBomb ? 0.52 : 0.44;
  group.add(nose);

  // Rotating/Orbiting warning hazard rings so player immediately spots it
  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(isHBomb ? 0.44 : 0.36, 0.035, 8, 24),
    new THREE.MeshBasicMaterial({ color: coreHex })
  );
  outerRing.position.z = 0.05;
  group.add(outerRing);

  if (isHBomb) {
    const secondRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.028, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    secondRing.rotation.x = Math.PI / 3;
    secondRing.position.z = 0.05;
    group.add(secondRing);
  }

  // Heavy cruciform stabilizer fins
  const finGeo = new THREE.BoxGeometry(isHBomb ? 0.85 : 0.72, 0.04, 0.32);
  const finH = new THREE.Mesh(finGeo, hazardMat);
  finH.position.z = -0.34;
  group.add(finH);

  const finV = new THREE.Mesh(finGeo, hazardMat);
  finV.rotation.z = Math.PI / 2;
  finV.position.z = -0.34;
  group.add(finV);

  return group;
}

/**
 * Glowing Emerald 2:1 Guide Beacon Marker (marks 2 of the 3 Apollonius circle points)
 */
export function createGuideBeaconModel(): {
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  crystalMesh: THREE.Mesh;
} {
  const group = new THREE.Group();

  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.42, 24),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    })
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.035;
  group.add(innerRing);

  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.54, 0.66, 28),
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    })
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.038;
  group.add(ringMesh);

  // Vertical soft holographic light pillar
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.18, 1.45, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beam.position.y = 0.74;
  group.add(beam);

  // Floating emerald octahedron beacon crystal
  const crystalMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 2.0,
      roughness: 0.18,
      metalness: 0.3,
    })
  );
  crystalMesh.position.y = 0.52;
  group.add(crystalMesh);

  return { group, ringMesh, crystalMesh };
}

/**
 * 12 Outer Perimeter Tactical Radar Pylons around the circular arena bezel
 */
export function createPerimeterPylons(): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.78,
  });
  const tipMatCyan = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const tipMatAmber = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  const radius = 17.65;
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const pylon = new THREE.Group();
    pylon.position.set(Math.cos(ang) * radius, 0, Math.sin(ang) * radius);
    pylon.rotation.y = -ang;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.55), baseMat);
    plinth.position.y = 0.19;
    pylon.add(plinth);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 1.35, 8), baseMat);
    mast.position.y = 0.92;
    pylon.add(mast);

    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 10),
      i % 3 === 0 ? tipMatAmber : tipMatCyan
    );
    tip.position.y = 1.65;
    pylon.add(tip);

    group.add(pylon);
  }

  return group;
}

/**
 * Subtle Holographic Starfield Backdrop around outer perimeter
 */
export function createStarfield(count = 260): THREE.Points {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = 24 + Math.random() * 44;
    const theta = Math.random() * Math.PI * 2;
    const y = 2 + Math.random() * 26;
    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(theta) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0x7dd3fc,
    size: 0.24,
    transparent: true,
    opacity: 0.55,
    sizeAttenuation: true,
  });
  return new THREE.Points(geo, mat);
}

/**
 * Holographic 2:1 Apollonius Circle Floor Guide (crisp concentric rings, rotating orbital ticks & center crosshair)
 */
export function createApolloniusCircleGuide(
  radius: number,
  accentHex = 0x10b981
): {
  group: THREE.Group;
  ticksMesh: THREE.LineSegments;
  coreMat: THREE.MeshBasicMaterial;
  auraMat: THREE.MeshBasicMaterial;
  ticksMat: THREE.LineBasicMaterial;
} {
  const group = new THREE.Group();

  // 1. Crisp core circle band
  const coreMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  const coreRing = new THREE.Mesh(
    new THREE.RingGeometry(Math.max(0.1, radius - 0.075), radius + 0.075, 96),
    coreMat
  );
  coreRing.rotation.x = -Math.PI / 2;
  coreRing.position.y = 0.036;
  group.add(coreRing);

  // 2. Soft wide tolerance aura showing valid placement zone (~0.48 units)
  const auraMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(Math.max(0.05, radius - 0.42), radius + 0.42, 96),
    auraMat
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.032;
  group.add(auraRing);

  // 3. Rotating segmented orbital ticks along outer edge
  const tickPts: THREE.Vector3[] = [];
  const tickCount = 36;
  const rOut = radius + 0.24;
  for (let i = 0; i < tickCount; i++) {
    const a1 = (i / tickCount) * Math.PI * 2;
    const a2 = a1 + (Math.PI * 2) / (tickCount * 2.2);
    tickPts.push(
      new THREE.Vector3(Math.cos(a1) * rOut, 0.042, Math.sin(a1) * rOut),
      new THREE.Vector3(Math.cos(a2) * rOut, 0.042, Math.sin(a2) * rOut)
    );
  }
  const ticksMat = new THREE.LineBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.72,
  });
  const ticksMesh = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(tickPts),
    ticksMat
  );
  group.add(ticksMesh);

  // 4. Subtle center crosshair
  const crossPts = [
    new THREE.Vector3(-0.35, 0.035, 0),
    new THREE.Vector3(0.35, 0.035, 0),
    new THREE.Vector3(0, 0.035, -0.35),
    new THREE.Vector3(0, 0.035, 0.35),
  ];
  const cross = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(crossPts),
    new THREE.LineBasicMaterial({ color: accentHex, transparent: true, opacity: 0.45 })
  );
  group.add(cross);

  return { group, ticksMesh, coreMat, auraMat, ticksMat };
}

/**
 * Translucent Rotating Radar Sweep Wedge for the Tactical Battlefield Floor
 */
export function createRadarSweepMesh(): {
  mesh: THREE.Mesh;
  texture: THREE.CanvasTexture;
} {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Sweep wedge spanning 55 degrees
  const steps = 40;
  const maxAngle = (55 * Math.PI) / 180;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const a0 = t * maxAngle;
    const a1 = ((i + 1.2) / steps) * maxAngle;
    const alpha = Math.pow(t, 2.2) * 0.24;
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, cx);
    grad.addColorStop(0, `rgba(34, 211, 238, ${alpha * 0.4})`);
    grad.addColorStop(0.7, `rgba(16, 185, 129, ${alpha})`);
    grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, cx, a0, a1);
    ctx.closePath();
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(GRID_SPAN * 1.15, GRID_SPAN * 1.15),
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.022;
  return { mesh, texture };
}

export function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh || (child as THREE.Line).isLine || (child as THREE.Points).isPoints) {
      const renderable = child as THREE.Mesh;
      renderable.geometry?.dispose();
      if (Array.isArray(renderable.material)) {
        renderable.material.forEach((m) => m.dispose());
      } else if (renderable.material) {
        renderable.material.dispose();
      }
    }
  });
}
