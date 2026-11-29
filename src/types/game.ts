export interface Point {
  x: number;
  y: number;
}

export interface ApolloniusData {
  center: Point;
  radius: number;
  internal: Point;
  external: Point;
  equationText: string;
}

export interface MissionConfig {
  id: string;
  A: Point; // Enemy Drone
  B: Point; // Allied Missile Base
  apollonius: ApolloniusData;
  sectorName: string;
}

export type TurretStatus = 'on_circle' | 'off_circle';

export interface Turret {
  id: string;
  x: number;
  y: number;
  status: TurretStatus;
  ratio: number;
  distError: number;
  cooldown: number; // seconds until next auto-intercept shot
}

export type GameMode = 'LOBBY' | 'TUTORIAL' | 'DEFENSE_3WAVE' | 'SURVIVAL' | 'BATTLE';

export type CameraPreset = 'ACTION_3D' | 'TOP_VIEW';

export type TutorialStep = 1 | 2 | 3 | 4 | 5;

export type RankGrade = 'SSS' | 'S' | 'A' | 'B' | 'C';

export interface GradeInfo {
  grade: RankGrade;
  title: string;
  comment: string;
  accentColor: string;
}

export interface DefenseRankEntry {
  id: string;
  callsign: string;
  mode: 'DEFENSE_3WAVE' | 'SURVIVAL';
  score: number;
  kills: number;
  waveReached: number;
  hpRemaining: number;
  scannerUsed: boolean;
  grade: RankGrade;
  date: string;
  isInstructor?: boolean;
}

export interface BattleRankEntry {
  id: string;
  winner: string;
  loser: string;
  winnerScore: number;
  loserScore: number;
  scannerUsed: boolean;
  date: string;
}

export interface DefenseRunResult {
  score: number;
  kills: number;
  waveReached: number;
  hpRemaining: number;
  cleared: boolean;
  scannerUsed: boolean;
  maxCombo: number;
  pilotId: PilotId;
  creditsEarned: number;
  lastMission: MissionConfig;
}

export type PilotId = 'arin' | 'kai' | 'luna' | 'apollo';

export interface UpgradeLevels {
  turretTier: number; // 0 (MK-I) .. 2 (MK-III)
  fireRate: number; // 0..3
  radarRange: number; // 0..3
  salvoPower: number; // 0..3
}

export interface TemporaryBuffs {
  hyperFireLeft: number; // seconds remaining
  cryoShieldLeft: number; // seconds remaining
  regenLeft: number; // seconds remaining (nano repair +2 HP/s)
}

export type EnemyBombType = 'normal' | 'nuke' | 'h_bomb';

export interface SpecialInventory {
  empCount: number; // counters Nuclear Bombs
  abmCount: number; // counters Hydrogen Bombs (and Nuclear Bombs)
}

export interface InboundThreats {
  normal: number;
  nuke: number;
  hBomb: number;
}

export interface QuizQuestion {
  id: string;
  category: '일차방정식 심화' | '일차함수 · 교점';
  prompt: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
  rewardCredits: number;
}
