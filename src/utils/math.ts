import { ApolloniusData, GradeInfo, MissionConfig, Point, Turret } from '../types/game';

export const GRID_MIN = -12;
export const GRID_MAX = 12;
export const GRID_SPAN = GRID_MAX - GRID_MIN; // 24
export const MIN_TURRET_SPACING = 2.0;
export const BASE_TOLERANCE = 0.48;
export const OVERDRIVE_TOLERANCE = 0.92;

export function getDistance(p1: Point, p2: Point): number {
  return Math.hypot(p1.x - p2.x, p1.y - p2.y);
}

export function formatCoord(p: Point): string {
  const fx = Number.isInteger(p.x) ? p.x.toString() : p.x.toFixed(1);
  const fy = Number.isInteger(p.y) ? p.y.toString() : p.y.toFixed(1);
  return `(${fx}, ${fy})`;
}

/**
 * Maps 2D math coordinates (x, y) into Three.js ground coordinates (x, 0, -y)
 * so +Y math points toward North (-Z in Three.js).
 */
export function mathToWorld(p: Point, elevation = 0): [number, number, number] {
  return [p.x, elevation, -p.y];
}

export function worldToMath(wx: number, wz: number): Point {
  return { x: wx, y: -wz };
}

export function computeApollonius(A: Point, B: Point): ApolloniusData {
  const internal: Point = {
    x: (2 * A.x + B.x) / 3,
    y: (2 * A.y + B.y) / 3,
  };
  const external: Point = {
    x: 2 * A.x - B.x,
    y: 2 * A.y - B.y,
  };
  const center: Point = {
    x: (4 * A.x - B.x) / 3,
    y: (4 * A.y - B.y) / 3,
  };
  const distAB = getDistance(A, B);
  const radius = (2 / 3) * distAB;

  const cx = Number.isInteger(center.x) ? center.x : Number(center.x.toFixed(1));
  const cy = Number.isInteger(center.y) ? center.y : Number(center.y.toFixed(1));
  const r2 = Math.round(radius * radius * 100) / 100;

  const xTerm = cx === 0 ? 'x²' : cx > 0 ? `(x - ${cx})²` : `(x + ${Math.abs(cx)})²`;
  const yTerm = cy === 0 ? 'y²' : cy > 0 ? `(y - ${cy})²` : `(y + ${Math.abs(cy)})²`;
  const equationText = `${xTerm} + ${yTerm} = ${Number.isInteger(r2) ? r2 : r2.toFixed(1)}`;

  return {
    center,
    radius,
    internal,
    external,
    equationText,
  };
}

/**
 * Picks 2 clearly visible, well-spaced points on the BP : AP = 2 : 1 Apollonius circle
 * inside the tactical grid so the player sees 2 green guide beacons and must deduce/place the 3rd point.
 */
export function getTwoGuidePoints(mission: MissionConfig): [Point, Point] {
  const { A, B, apollonius } = mission;
  const { center, radius, internal } = apollonius;

  const snapAndCheck = (raw: Point): Point | null => {
    if (
      raw.x < GRID_MIN + 0.8 ||
      raw.x > GRID_MAX - 0.8 ||
      raw.y < GRID_MIN + 0.8 ||
      raw.y > GRID_MAX - 0.8
    ) {
      return null;
    }
    const s = snapPoint(raw);
    if (getDistance(s, A) < 1.2 || getDistance(s, B) < 1.4) return null;
    const ev = evaluatePoint(s, A, B, false);
    return ev.isOnCircle ? s : null;
  };

  // First green marker: internal 2:1 point (or nearest valid circle point)
  const p1 = snapAndCheck(internal) ?? snapPoint(internal);

  // Second green marker: try +/- 90 deg, +/- 120 deg, and external point so it's well-separated from p1, A, and B
  const baseAngle = Math.atan2(internal.y - center.y, internal.x - center.x);
  const candidateAngles = [
    baseAngle + Math.PI / 2,
    baseAngle - Math.PI / 2,
    baseAngle + (2 * Math.PI) / 3,
    baseAngle - (2 * Math.PI) / 3,
    baseAngle + Math.PI,
  ];

  for (const ang of candidateAngles) {
    const raw: Point = {
      x: center.x + Math.cos(ang) * radius,
      y: center.y + Math.sin(ang) * radius,
    };
    const valid = snapAndCheck(raw);
    if (valid && getDistance(valid, p1) >= MIN_TURRET_SPACING + 0.4) {
      return [p1, valid];
    }
  }

  const fallbackRaw: Point = {
    x: center.x + Math.cos(baseAngle + Math.PI / 2) * radius,
    y: center.y + Math.sin(baseAngle + Math.PI / 2) * radius,
  };
  return [p1, snapPoint(fallbackRaw)];
}

export function snapPoint(raw: Point): Point {
  const clampedX = Math.max(GRID_MIN + 0.5, Math.min(GRID_MAX - 0.5, raw.x));
  const clampedY = Math.max(GRID_MIN + 0.5, Math.min(GRID_MAX - 0.5, raw.y));

  const nearestIntX = Math.round(clampedX);
  const nearestIntY = Math.round(clampedY);

  if (Math.hypot(clampedX - nearestIntX, clampedY - nearestIntY) <= 0.28) {
    return { x: nearestIntX, y: nearestIntY };
  }

  return {
    x: Math.round(clampedX * 5) / 5,
    y: Math.round(clampedY * 5) / 5,
  };
}

export function evaluatePoint(
  pt: Point,
  A: Point,
  B: Point,
  overdriveActive = false
): {
  isOnCircle: boolean;
  isBullseye: boolean;
  ratio: number;
  distError: number;
  dA: number;
  dB: number;
} {
  const dA = getDistance(pt, A);
  const dB = getDistance(pt, B);
  const ratio = dA > 0.01 ? dB / dA : 99.9;
  const ap = computeApollonius(A, B);
  const distError = Math.abs(getDistance(pt, ap.center) - ap.radius);
  const tol = overdriveActive ? OVERDRIVE_TOLERANCE : BASE_TOLERANCE;

  const isOnCircle = distError <= tol && dA >= 0.4;
  const isBullseye = distError <= 0.16 && dA >= 0.4;

  return { isOnCircle, isBullseye, ratio, distError, dA, dB };
}

export function isTooCloseToExisting(
  candidate: Point,
  turrets: Turret[],
  A: Point,
  B: Point
): string | null {
  if (getDistance(candidate, A) < 1.1) {
    return '적 드론(A) 바로 아래에는 포탑을 설치할 수 없습니다.';
  }
  if (getDistance(candidate, B) < 1.3) {
    return '아군 기지(B) 영역 위에는 포탑을 설치할 수 없습니다.';
  }
  for (const t of turrets) {
    if (getDistance(candidate, t) < MIN_TURRET_SPACING) {
      return `포탑 간격이 너무 좁습니다 (${MIN_TURRET_SPACING}칸 이상 띄워 배치하세요).`;
    }
  }
  return null;
}

// Seeded PRNG (Mulberry32) so 1:1 Booth Battle gives identical wave geometry to both players
export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SECTOR_NAMES = [
  'NEO-SEOUL AEGIS 01',
  'ORBITAL RING DELTA',
  'CYBERNETIC FRONTIER',
  'STRATOSPHERE K-2',
  'TITAN PERIMETER',
  'HELIO-DOME SECTOR',
];

const VECTOR_POOL: Array<[number, number]> = [
  [2, 0],
  [-2, 0],
  [0, 2],
  [0, -2],
  [2, 1],
  [-2, 1],
  [1, 2],
  [-1, -2],
  [2, -1],
  [1, -2],
  [2, 2],
  [-2, 2],
];

export function generateMission(
  waveIndex = 0,
  rng: () => number = Math.random,
  excludeKey?: string
): MissionConfig {
  const pool =
    waveIndex === 0
      ? VECTOR_POOL.slice(0, 4)
      : waveIndex === 1
      ? VECTOR_POOL.slice(4, 10)
      : VECTOR_POOL;

  for (let attempt = 0; attempt < 90; attempt++) {
    const [p, q] = pool[Math.floor(rng() * pool.length)];
    const dx = 3 * p;
    const dy = 3 * q;

    const bx = Math.floor(rng() * 17) - 8;
    const by = Math.floor(rng() * 17) - 8;
    const B: Point = { x: bx, y: by };
    const A: Point = { x: bx + dx, y: by + dy };

    const ap = computeApollonius(A, B);
    const margin = 10.6;
    const circleFits =
      ap.center.x - ap.radius >= -margin &&
      ap.center.x + ap.radius <= margin &&
      ap.center.y - ap.radius >= -margin &&
      ap.center.y + ap.radius <= margin;

    const pointsFit =
      Math.abs(A.x) <= 9 &&
      Math.abs(A.y) <= 9 &&
      Math.abs(B.x) <= 9 &&
      Math.abs(B.y) <= 9;

    const key = `${A.x},${A.y}|${B.x},${B.y}`;
    if (circleFits && pointsFit && key !== excludeKey) {
      return {
        id: `W${waveIndex + 1}-${Math.floor(rng() * 9999)}`,
        A,
        B,
        apollonius: ap,
        sectorName: SECTOR_NAMES[waveIndex % SECTOR_NAMES.length],
      };
    }
  }

  const A = { x: 2, y: 1 };
  const B = { x: -4, y: 1 };
  return {
    id: `W${waveIndex + 1}-DEF`,
    A,
    B,
    apollonius: computeApollonius(A, B),
    sectorName: 'AEGIS PERIMETER',
  };
}

export function createTutorialMission(): MissionConfig {
  const B: Point = { x: -3, y: 0 };
  const A: Point = { x: 3, y: 0 };
  return {
    id: 'TUTORIAL-3D',
    A,
    B,
    apollonius: computeApollonius(A, B),
    sectorName: '3D HOLODECK RANGE 01',
  };
}

export function getDefenseGrade(score: number, cleared: boolean, scannerUsed: boolean): GradeInfo {
  const effective = scannerUsed ? score : score * 1.15;

  if (cleared && effective >= 3400) {
    return {
      grade: 'SSS',
      title: '아폴로니우스의 환생',
      comment: '3D 전장을 완벽히 지배한 절대 방위 사령관! 적 드론이 발사버튼을 누르자마자 후회했을 겁니다.',
      accentColor: '#22D3EE',
    };
  }
  if (effective >= 2400) {
    return {
      grade: 'S',
      title: '홀로그램 마스터',
      comment: '기지 피해 최소화 + 폭풍 콤보 요격! 수학 캠프 부스의 진정한 에이스입니다.',
      accentColor: '#10B981',
    };
  }
  if (effective >= 1600) {
    return {
      grade: 'A',
      title: '정밀 궤도 요격관',
      comment: '안정적인 포탑 배치와 깔끔한 결계 전개! 조금만 더 콤보를 쌓으면 S등급이 코앞입니다.',
      accentColor: '#38BDF8',
    };
  }
  if (effective >= 900) {
    return {
      grade: 'B',
      title: '전술 생도',
      comment: '방어선은 지켜냈지만 기지 수리비가 꽤 나왔습니다. 내분점과 외분점 각도를 노려보세요!',
      accentColor: '#F59E0B',
    };
  }
  return {
    grade: 'C',
    title: '좌표계 길치 방위대',
    comment: '적 미사일들이 기지 위에서 소풍을 즐겼군요! 3D 원리 실험실에서 비법을 전수받고 재도전하세요.',
    accentColor: '#F43F5E',
  };
}

export const MISS_ROASTS = [
  '결계 동기화 실패! 미사일이 허공에 비싼 불꽃놀이만 쏘고 사라졌습니다.',
  '아폴로니우스가 홀로그램을 끄고 퇴근하려 합니다. 포탑 위치를 확인하세요!',
  'BP : AP = 2 : 1인데 혹시 1 : 2로 역주행하신 건 아니죠?',
  '방어막 에너지가 빗나가며 적 드론 조종사가 박수를 치고 있습니다.',
  '좌표 오차 발생! 내분점과 외분점 사이의 원을 다시 짚어보세요.',
];

export function getRandomMissRoast(): string {
  return MISS_ROASTS[Math.floor(Math.random() * MISS_ROASTS.length)];
}
