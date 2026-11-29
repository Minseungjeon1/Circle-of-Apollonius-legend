import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Coins,
  Compass,
  Flame,
  Heart,
  Radiation,
  RotateCcw,
  Rocket,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Zap,
} from 'lucide-react';
import { getPilotById, PILOT_CHARACTERS } from '../data/characters';
import {
  BattleRankEntry,
  CameraPreset,
  DefenseRankEntry,
  DefenseRunResult,
  EnemyBombType,
  InboundThreats,
  MissionConfig,
  PilotId,
  Point,
  SpecialInventory,
  TemporaryBuffs,
  Turret,
  UpgradeLevels,
} from '../types/game';
import {
  createSeededRng,
  evaluatePoint,
  formatCoord,
  generateMission,
  getDefenseGrade,
  getDistance,
  getRandomMissRoast,
  isTooCloseToExisting,
} from '../utils/math';
import { soundEngine } from '../utils/sound';
import { Arena3D } from './Arena3D';
import { PilotAvatar } from './PilotAvatar';
import { QuizShop, QuizShopItemId } from './QuizShop';

interface DefenseGameProps {
  mode: 'DEFENSE_3WAVE' | 'SURVIVAL' | 'BATTLE';
  onSaveDefenseRecord: (entry: DefenseRankEntry) => void;
  onSaveBattleRecord: (entry: BattleRankEntry) => void;
  onOpenExplorer: (mission: MissionConfig) => void;
  onBackToLobby: () => void;
}

const BASE_SALVO_COOLDOWN_SEC = 7.5;
const OVERDRIVE_DURATION_SEC = 10;

function getWaveDroneArmor(waveNum: number): number {
  if (waveNum === 1) return 200;
  if (waveNum === 2) return 300;
  return 400 + Math.floor((waveNum - 3) / 2) * 100;
}

export const DefenseGame: React.FC<DefenseGameProps> = ({
  mode,
  onSaveDefenseRecord,
  onSaveBattleRecord,
  onOpenExplorer,
  onBackToLobby,
}) => {
  // Setup & Match Flow
  const [phase, setPhase] = useState<'SETUP' | 'BRIEFING' | 'PLAYING' | 'HANDOFF' | 'RESULT'>('SETUP');
  const [briefingStep, setBriefingStep] = useState<0 | 1 | 2>(0);
  const [p1Name, setP1Name] = useState(mode === 'BATTLE' ? 'PLAYER 1' : '생도-01');
  const [p2Name, setP2Name] = useState('PLAYER 2');
  const [p1PilotId, setP1PilotId] = useState<PilotId>('arin');
  const [p2PilotId, setP2PilotId] = useState<PilotId>('kai');
  const [scannerEnabled, setScannerEnabled] = useState(true);
  const [scannerUsedThisRun, setScannerUsedThisRun] = useState(true);

  // Battle dual-turn state
  const [battleTurn, setBattleTurn] = useState<1 | 2>(1);
  const [battleSeed, setBattleSeed] = useState<number>(() => Date.now());
  const [p1Result, setP1Result] = useState<DefenseRunResult | null>(null);
  const [p2Result, setP2Result] = useState<DefenseRunResult | null>(null);
  const rngRef = useRef<() => number>(Math.random);

  // Gameplay State
  const [wave, setWave] = useState(1);
  const [mission, setMission] = useState<MissionConfig>(() => generateMission(0));
  const [turrets, setTurrets] = useState<Turret[]>([]);
  const [baseHp, setBaseHp] = useState(100);
  const [droneHp, setDroneHp] = useState(200);
  const [droneMaxHp, setDroneMaxHp] = useState(200);
  const [score, setScore] = useState(0);
  const [kills, setKills] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [overdriveGauge, setOverdriveGauge] = useState(0);
  const [overdriveLeft, setOverdriveLeft] = useState(0);
  const [salvoCooldown, setSalvoCooldown] = useState(0);
  const [salvoRequestId, setSalvoRequestId] = useState(0);
  const [inboundCount, setInboundCount] = useState(0);
  const [inboundThreats, setInboundThreats] = useState<InboundThreats>({
    normal: 0,
    nuke: 0,
    hBomb: 0,
  });

  // Economy, Upgrades, Temporary Buffs, Special Inventory & Pilot Line
  const [missileVolleyCount, setMissileVolleyCount] = useState<1 | 2 | 3>(1);
  const [relocateLeft, setRelocateLeft] = useState<number>(60);
  const [orbitalStrikeRequestId, setOrbitalStrikeRequestId] = useState(0);
  const [tacticalCredits, setTacticalCredits] = useState(0);
  const [creditsEarned, setCreditsEarned] = useState(0);
  const [quizDoubleLeft, setQuizDoubleLeft] = useState(0);
  const [maxHpBoostLevel, setMaxHpBoostLevel] = useState(0);
  const [upgrades, setUpgrades] = useState<UpgradeLevels>({
    turretTier: 0,
    fireRate: 0,
    radarRange: 0,
    salvoPower: 0,
  });
  const [buffs, setBuffs] = useState<TemporaryBuffs>({
    hyperFireLeft: 0,
    cryoShieldLeft: 0,
    regenLeft: 0,
  });
  const regenAccumRef = useRef(0);
  const [inventory, setInventory] = useState<SpecialInventory>({
    empCount: 0,
    abmCount: 0,
  });
  const [counterRequest, setCounterRequest] = useState<{ id: number; kind: 'emp' | 'abm' } | null>(
    null
  );
  const [shopOpen, setShopOpen] = useState(false);
  const [shopWaveBreak, setShopWaveBreak] = useState(false);
  const [pilotLine, setPilotLine] = useState('');

  // Camera & Dock UI
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('ACTION_3D');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{
    pt: Point | null;
    ratio: number | null;
    isMatch: boolean;
  }>({ pt: null, ratio: null, isMatch: false });
  const [bannerMsg, setBannerMsg] = useState<{ type: 'info' | 'warn' | 'good'; text: string } | null>(
    null
  );
  const [relocateAlert, setRelocateAlert] = useState<{
    title: string;
    subtitle: string;
    coords: string;
  } | null>(null);
  const relocateAlertTimerRef = useRef<number | null>(null);
  const [bombSpawnFlash, setBombSpawnFlash] = useState<'nuke' | 'h_bomb' | null>(null);
  const bombFlashTimerRef = useRef<number | null>(null);

  const triggerRelocateNotice = useCallback(
    (title: string, subtitle: string, nextM: MissionConfig) => {
      if (relocateAlertTimerRef.current !== null) {
        window.clearTimeout(relocateAlertTimerRef.current);
      }
      setRelocateAlert({
        title,
        subtitle,
        coords: `적 드론 A${formatCoord(nextM.A)} · 기지 B${formatCoord(nextM.B)}`,
      });
      setPilotLine(`위치 이동 경보! 새 좌표 A${formatCoord(nextM.A)}, B${formatCoord(nextM.B)} 기준으로 2:1 포탑을 세우세요!`);
      relocateAlertTimerRef.current = window.setTimeout(() => {
        setRelocateAlert(null);
        relocateAlertTimerRef.current = null;
      }, 5000);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (relocateAlertTimerRef.current !== null) {
        window.clearTimeout(relocateAlertTimerRef.current);
      }
      if (bombFlashTimerRef.current !== null) {
        window.clearTimeout(bombFlashTimerRef.current);
      }
    };
  }, []);

  const activePilot = useMemo(
    () => getPilotById(mode === 'BATTLE' && battleTurn === 2 ? p2PilotId : p1PilotId),
    [mode, battleTurn, p1PilotId, p2PilotId]
  );
  const effectiveMaxHp = activePilot.maxHp + maxHpBoostLevel * 30;

  // Live refs for async callbacks
  const stateRef = useRef({
    phase,
    wave,
    score,
    kills,
    baseHp,
    effectiveMaxHp,
    droneHp,
    combo,
    maxCombo,
    scannerUsedThisRun,
    mission,
    overdriveLeft,
    battleTurn,
    p1Name,
    p2Name,
    activePilot,
    upgrades,
    creditsEarned,
    shopOpen,
    missileVolleyCount,
    relocateLeft,
  });
  useEffect(() => {
    stateRef.current = {
      phase,
      wave,
      score,
      kills,
      baseHp,
      effectiveMaxHp,
      droneHp,
      combo,
      maxCombo,
      scannerUsedThisRun,
      mission,
      overdriveLeft,
      battleTurn,
      p1Name,
      p2Name,
      activePilot,
      upgrades,
      creditsEarned,
      shopOpen,
      missileVolleyCount,
      relocateLeft,
    };
  });

  const finalizeRun = useCallback(
    (cleared: boolean, finalScoreOverride?: number, finalHpOverride?: number) => {
      const s = stateRef.current;
      const hpRem = finalHpOverride ?? s.baseHp;
      const clearBonus = cleared ? (mode === 'DEFENSE_3WAVE' || mode === 'BATTLE' ? 500 : 0) : 0;
      const hpBonus = Math.max(0, hpRem) * 8;
      const totalScore = (finalScoreOverride ?? s.score) + clearBonus + hpBonus;

      setShopOpen(false);
      setShopWaveBreak(false);

      const result: DefenseRunResult = {
        score: totalScore,
        kills: s.kills,
        waveReached: s.wave,
        hpRemaining: Math.max(0, hpRem),
        cleared,
        scannerUsed: s.scannerUsedThisRun,
        maxCombo: s.maxCombo,
        pilotId: s.activePilot.id,
        creditsEarned: s.creditsEarned,
        lastMission: s.mission,
      };

      if (cleared) soundEngine.playVictory();
      else soundEngine.playMiss();

      if (mode === 'BATTLE') {
        if (s.battleTurn === 1) {
          setP1Result(result);
          setPhase('HANDOFF');
        } else {
          setP2Result(result);
          if (p1Result) {
            const p1Wins = p1Result.score >= result.score;
            onSaveBattleRecord({
              id: `BTL-${Date.now()}`,
              winner: p1Wins ? s.p1Name || 'PLAYER 1' : s.p2Name || 'PLAYER 2',
              loser: p1Wins ? s.p2Name || 'PLAYER 2' : s.p1Name || 'PLAYER 1',
              winnerScore: Math.max(p1Result.score, result.score),
              loserScore: Math.min(p1Result.score, result.score),
              scannerUsed: s.scannerUsedThisRun,
              date: new Date().toLocaleDateString('ko-KR'),
            });
          }
          setPhase('RESULT');
        }
      } else {
        setP1Result(result);
        const gradeInfo = getDefenseGrade(totalScore, cleared, s.scannerUsedThisRun);
        onSaveDefenseRecord({
          id: `DEF-${Date.now()}`,
          callsign: `${s.p1Name.trim() || '요격수'} (${s.activePilot.name})`,
          mode: mode === 'SURVIVAL' ? 'SURVIVAL' : 'DEFENSE_3WAVE',
          score: totalScore,
          kills: s.kills,
          waveReached: s.wave,
          hpRemaining: Math.max(0, hpRem),
          scannerUsed: s.scannerUsedThisRun,
          grade: gradeInfo.grade,
          date: new Date().toLocaleDateString('ko-KR'),
        });
        setPhase('RESULT');
      }
    },
    [mode, onSaveBattleRecord, onSaveDefenseRecord, p1Result]
  );

  // Sync BGM mood with active combat vs setup/result
  useEffect(() => {
    soundEngine.setBgmMood(phase === 'PLAYING' || phase === 'BRIEFING' ? 'combat' : 'lobby');
  }, [phase]);

  // Cooldown, Overdrive, Temporary Buffs, Nano Regen & 60s Relocation Countdown (keeps running while QuizShop is open!)
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const id = setInterval(() => {
      setSalvoCooldown((c) => Math.max(0, c - 0.1));
      setOverdriveLeft((o) => Math.max(0, o - 0.1));
      setBuffs((b) => {
        if (b.regenLeft > 0) {
          regenAccumRef.current += 0.1;
          if (regenAccumRef.current >= 0.5) {
            regenAccumRef.current -= 0.5;
            setBaseHp((hp) => Math.min(stateRef.current.effectiveMaxHp, hp + 1));
          }
        } else {
          regenAccumRef.current = 0;
        }
        return {
          hyperFireLeft: Math.max(0, b.hyperFireLeft - 0.1),
          cryoShieldLeft: Math.max(0, b.cryoShieldLeft - 0.1),
          regenLeft: Math.max(0, b.regenLeft - 0.1),
        };
      });

      // Every 60s (1 min) relocate A & B and escalate missile count (1 -> 2 -> 3) until 3 missiles reached
      const curVolley = stateRef.current.missileVolleyCount;
      if (curVolley < 3) {
        setRelocateLeft((prev) => {
          const next = Number((prev - 0.1).toFixed(1));
          if (next <= 0) {
            const nextVolley = (curVolley === 1 ? 2 : 3) as 2 | 3;
            const curM = stateRef.current.mission;
            const prevKey = `${curM.A.x},${curM.A.y}|${curM.B.x},${curM.B.y}`;
            const nextMission = generateMission(
              stateRef.current.wave - 1,
              rngRef.current,
              prevKey
            );
            soundEngine.playBarrierRise();
            setMission(nextMission);
            setTurrets([]);
            setMissileVolleyCount(nextVolley);
            triggerRelocateNotice(
              nextVolley === 2
                ? '미사일 발사 위치 이동! (동시 2발 공세 시작)'
                : '최종 진형 위치 이동 & 고정! (동시 3발 공세 시작)',
              '적 드론 A와 기지 B가 새 좌표로 이동했습니다. 초록 마커 2개와 3번째 2:1 포탑을 다시 배치하세요!',
              nextMission
            );
            setBannerMsg({
              type: 'warn',
              text:
                nextVolley === 2
                  ? '전장 위치 이동! 적 드론이 2발 동시 미사일 발사를 시작합니다! 초록 마커 2개 + 1곳을 직접 배치하세요!'
                  : '최종 진형 고정! 이제 위치 이동이 멈추고 매 발사마다 미사일 3발이 동시 날아옵니다!',
            });
            return nextVolley < 3 ? 60 : 0;
          }
          return next;
        });
      }
    }, 100);
    return () => clearInterval(id);
  }, [phase, triggerRelocateNotice]);

  // Re-evaluate turret statuses whenever Overdrive toggles
  const overdriveActive = overdriveLeft > 0;
  useEffect(() => {
    setTurrets((prev) =>
      prev.map((t) => {
        const ev = evaluatePoint(t, mission.A, mission.B, overdriveActive);
        return {
          ...t,
          status: ev.isOnCircle ? 'on_circle' : 'off_circle',
          ratio: ev.ratio,
          distError: ev.distError,
        };
      })
    );
  }, [overdriveActive, mission.A, mission.B]);

  const initPlayRun = (turn: 1 | 2, seedToUse: number) => {
    const pilot = getPilotById(mode === 'BATTLE' && turn === 2 ? p2PilotId : p1PilotId);
    const rng = mode === 'BATTLE' ? createSeededRng(seedToUse) : Math.random;
    rngRef.current = rng;
    const firstMission = generateMission(0, rng);
    const armor1 = getWaveDroneArmor(1);

    setBattleTurn(turn);
    setWave(1);
    setMission(firstMission);
    setTurrets([]);
    setMaxHpBoostLevel(0);
    setBaseHp(pilot.maxHp);
    setDroneHp(armor1);
    setDroneMaxHp(armor1);
    setScore(0);
    setKills(0);
    setCombo(0);
    setMaxCombo(0);
    setOverdriveGauge(0);
    setOverdriveLeft(0);
    setSalvoCooldown(0);
    setMissileVolleyCount(1);
    setRelocateLeft(60);
    setOrbitalStrikeRequestId(0);
    setInboundCount(0);
    setInboundThreats({ normal: 0, nuke: 0, hBomb: 0 });
    setTacticalCredits(0);
    setCreditsEarned(0);
    setQuizDoubleLeft(0);
    setUpgrades({ turretTier: 0, fireRate: 0, radarRange: 0, salvoPower: 0 });
    setBuffs({ hyperFireLeft: 0, cryoShieldLeft: 0, regenLeft: 0 });
    regenAccumRef.current = 0;
    setInventory({ empCount: 0, abmCount: 0 });
    setCounterRequest(null);
    setShopOpen(false);
    setShopWaveBreak(false);
    if (relocateAlertTimerRef.current !== null) {
      window.clearTimeout(relocateAlertTimerRef.current);
      relocateAlertTimerRef.current = null;
    }
    setRelocateAlert(null);
    if (bombFlashTimerRef.current !== null) {
      window.clearTimeout(bombFlashTimerRef.current);
      bombFlashTimerRef.current = null;
    }
    setBombSpawnFlash(null);
    setPilotLine(pilot.lines.start);
    setScannerUsedThisRun(scannerEnabled);
    setBannerMsg({
      type: 'info',
      text: '초록 마커 2개는 2:1 기준점! 3번째 포탑은 직접 추리해 배치하세요. (코인은 일차방정식 퀴즈로만 획득)',
    });
    setBriefingStep(0);
    setPhase('BRIEFING');
  };

  const handleStartNewMatch = () => {
    soundEngine.playClick();
    const freshSeed = Date.now();
    setBattleSeed(freshSeed);
    setP1Result(null);
    setP2Result(null);
    initPlayRun(1, freshSeed);
  };

  const handleGridClick = useCallback((pt: Point) => {
    if (stateRef.current.phase !== 'PLAYING' || stateRef.current.shopOpen) return;
    setBannerMsg(null);

    setTurrets((prev) => {
      const existingIdx = prev.findIndex((t) => getDistance(t, pt) < 0.85);
      if (existingIdx !== -1) {
        soundEngine.playPinRemove();
        return prev.filter((_, i) => i !== existingIdx);
      }

      if (prev.length >= 3) {
        setBannerMsg({
          type: 'warn',
          text: '포탑은 최대 3기까지 배치 가능합니다. 기존 포탑을 클릭하면 회수됩니다.',
        });
        return prev;
      }

      const err = isTooCloseToExisting(
        pt,
        prev,
        stateRef.current.mission.A,
        stateRef.current.mission.B
      );
      if (err) {
        soundEngine.playMiss();
        setBannerMsg({ type: 'warn', text: err });
        return prev;
      }

      const ev = evaluatePoint(
        pt,
        stateRef.current.mission.A,
        stateRef.current.mission.B,
        stateRef.current.overdriveLeft > 0
      );
      soundEngine.playPinPlace(prev.length, ev.isOnCircle);

      if (!ev.isOnCircle) {
        setPilotLine(stateRef.current.activePilot.lines.miss);
        setBannerMsg({
          type: 'warn',
          text: `주의: ${formatCoord(pt)}는 2:1 궤도 밖입니다! 클릭해 회수하거나 위치를 재조정하세요.`,
        });
      }

      const newTurret: Turret = {
        id: `T-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        x: pt.x,
        y: pt.y,
        status: ev.isOnCircle ? 'on_circle' : 'off_circle',
        ratio: ev.ratio,
        distError: ev.distError,
        cooldown: 0.2,
      };
      return [...prev, newTurret];
    });
  }, []);

  const handleMissileIntercepted = useCallback((count = 1) => {
    setKills((k) => k + count);

    setCombo((c) => {
      const next = c + count;
      setMaxCombo((mc) => Math.max(mc, next));
      const mult = Math.min(4, 1 + Math.floor(next / 3) * 0.5);
      setScore((s) => s + Math.round(110 * count * mult));
      if (next % 3 === 0) {
        setPilotLine(stateRef.current.activePilot.lines.intercept);
      }
      return next;
    });
    setOverdriveGauge((g) => Math.min(100, g + 14 * count));
  }, []);

  const handleBombSpawned = useCallback((kind: 'nuke' | 'h_bomb') => {
    soundEngine.playBombWarning(kind === 'h_bomb');
    if (bombFlashTimerRef.current !== null) {
      window.clearTimeout(bombFlashTimerRef.current);
    }
    setBombSpawnFlash(kind);
    bombFlashTimerRef.current = window.setTimeout(() => {
      setBombSpawnFlash(null);
      bombFlashTimerRef.current = null;
    }, 2800);
    setPilotLine(
      kind === 'h_bomb'
        ? '초대형 경보! 적 수소폭탄 접근 중! 퀴즈 상점에서 플라즈마 ABM을 확보하세요!'
        : '비상 경보! 적 핵폭탄 투하 감지! EMP 또는 플라즈마 ABM으로 요격하세요!'
    );
    setBannerMsg({
      type: 'warn',
      text:
        kind === 'h_bomb'
          ? '초대형 경보! 적 수소폭탄 투하! 일반 포탑·EMP로 요격 불가 — 퀴즈 상점에서 플라즈마 ABM을 확보하세요!'
          : '비상 경보! 적 핵폭탄 투하! 일반 포탑 요격 불가 — EMP 요격탄 또는 플라즈마 ABM이 필요합니다!',
    });
  }, []);

  const handleBombNeutralized = useCallback(
    (kind: 'nuke' | 'h_bomb', itemUsed: 'emp' | 'abm', autoUsed: boolean) => {
      setInventory((inv) => ({
        empCount: itemUsed === 'emp' ? Math.max(0, inv.empCount - 1) : inv.empCount,
        abmCount: itemUsed === 'abm' ? Math.max(0, inv.abmCount - 1) : inv.abmCount,
      }));
      const pts = kind === 'h_bomb' ? 550 : 350;
      setScore((s) => s + pts);
      setKills((k) => k + 1);
      setBannerMsg({
        type: 'good',
        text: `${kind === 'h_bomb' ? '수소폭탄' : '핵폭탄'}을 ${
          itemUsed === 'abm' ? '플라즈마 ABM' : '전술 EMP'
        }${autoUsed ? '(자동 방어)' : ''}으로 완벽히 요격했습니다! (+${pts}점)`,
      });
    },
    []
  );

  const handleBaseHit = useCallback(
    (damage: number, kind?: EnemyBombType) => {
      setCombo(0);
      setBaseHp((hp) => {
        const nextHp = Math.max(0, hp - damage);
        if (nextHp <= 0 && stateRef.current.phase === 'PLAYING') {
          setTimeout(() => finalizeRun(false, undefined, 0), 250);
        }
        return nextHp;
      });
      const label =
        kind === 'h_bomb' ? '수소폭탄 직격' : kind === 'nuke' ? '핵폭탄 직격' : '기지 피격';
      setBannerMsg({ type: 'warn', text: `${label} (-${damage} HP)! 콤보가 초기화되었습니다.` });
    },
    [finalizeRun]
  );

  const handleTriggerOverdrive = () => {
    if (overdriveGauge < 100 || overdriveActive) return;
    soundEngine.playOverdrive();
    setOverdriveGauge(0);
    setOverdriveLeft(OVERDRIVE_DURATION_SEC);
    setSalvoCooldown(0);
    setBannerMsg({
      type: 'good',
      text: 'OVERDRIVE 가동! 10초간 판정 범위 확장 · 포탑 연사 2배 · 일제 사격 쿨다운 즉시 초기화!',
    });
  };

  const effectiveSalvoCooldown = Math.max(
    4.0,
    BASE_SALVO_COOLDOWN_SEC - upgrades.salvoPower * 0.9
  );

  const handleLockOnFire = () => {
    if (turrets.length !== 3 || salvoCooldown > 0 || shopOpen) return;
    setSalvoCooldown(effectiveSalvoCooldown);
    setSalvoRequestId((id) => id + 1);
  };

  const applyDroneDamage = useCallback(
    (damage: number, bonusPoints: number, bonusIntercepts: number, sourceLabel: string) => {
      const s = stateRef.current;
      const nextScore = s.score + bonusPoints;
      setScore(nextScore);
      if (bonusIntercepts > 0) {
        setKills((k) => k + bonusIntercepts);
      }
      setOverdriveGauge((g) => Math.min(100, g + 25));
      setPilotLine(s.activePilot.lines.salvoHit);

      const nextDroneHp = Math.max(0, s.droneHp - damage);
      setDroneHp(nextDroneHp);

      if (nextDroneHp > 0) {
        setBannerMsg({
          type: 'good',
          text: `${sourceLabel} 명중 (-${damage} 장갑)! 남은 드론 장갑: ${nextDroneHp}`,
        });
        return;
      }

      const isFinalDefenseWave =
        (mode === 'DEFENSE_3WAVE' || mode === 'BATTLE') && s.wave >= 3;

      if (isFinalDefenseWave) {
        setPilotLine(s.activePilot.lines.victory);
        setBannerMsg({ type: 'good', text: '최종 WAVE 3 적 드론 기함 격추 완료!' });
        setTimeout(() => finalizeRun(true, nextScore), 900);
      } else {
        const nextWave = s.wave + 1;
        const waveBonus = 350 + s.wave * 100;
        const healAmount = 15 + s.activePilot.waveHealBonus;
        const healedHp = Math.min(s.effectiveMaxHp, s.baseHp + healAmount);

        setScore(nextScore + waveBonus);
        setBaseHp(healedHp);
        setBannerMsg({
          type: 'good',
          text: `WAVE ${s.wave} 격추! (+${waveBonus}점 · 기지 HP +${healAmount})`,
        });

        setTimeout(() => {
          if (stateRef.current.phase !== 'PLAYING') return;
          const prevKey = `${s.mission.A.x},${s.mission.A.y}|${s.mission.B.x},${s.mission.B.y}`;
          const nextMission = generateMission(nextWave - 1, rngRef.current, prevKey);
          const nextArmor = getWaveDroneArmor(nextWave);
          setWave(nextWave);
          setMission(nextMission);
          setTurrets([]);
          setDroneHp(nextArmor);
          setDroneMaxHp(nextArmor);
          setSalvoCooldown(0);
          if (stateRef.current.missileVolleyCount < 3) {
            setRelocateLeft(60);
          }
          triggerRelocateNotice(
            `WAVE ${nextWave} 진입 · 미사일 발사 위치 변경!`,
            '새 웨이브 적 드론 A와 기지 B 위치가 변경되었습니다. 전장 복귀 후 포탑을 재배치하세요.',
            nextMission
          );
          setShopWaveBreak(true);
          setShopOpen(true);
        }, 1250);
      }
    },
    [finalizeRun, mode, triggerRelocateNotice]
  );

  const handleSalvoResult = useCallback(
    (success: boolean, bonusIntercepts: number) => {
      const s = stateRef.current;
      if (!success) {
        setCombo(0);
        setPilotLine(s.activePilot.lines.miss);
        setBannerMsg({ type: 'warn', text: getRandomMissRoast() });
        return;
      }

      const isOd = s.overdriveLeft > 0;
      const baseDmg = 100 + s.activePilot.salvoDmgBonus + s.upgrades.salvoPower * 50;
      const salvoDamage = isOd ? baseDmg * 2 : baseDmg;
      const salvoPoints = (isOd ? 850 : 450) + bonusIntercepts * 120;
      applyDroneDamage(salvoDamage, salvoPoints, bonusIntercepts, '직격탄');
    },
    [applyDroneDamage]
  );

  const handleEarnCredits = (amount: number, usedDoubleBooster: boolean) => {
    setTacticalCredits((c) => c + amount);
    setCreditsEarned((ce) => ce + amount);
    if (usedDoubleBooster) {
      setQuizDoubleLeft((q) => Math.max(0, q - 1));
    }
  };

  const handleBuyShopItem = (item: QuizShopItemId, cost: number) => {
    if (tacticalCredits < cost) return;
    soundEngine.playClick();
    setTacticalCredits((c) => c - cost);

    if (item === 'empItem') {
      soundEngine.playVictory();
      setInventory((inv) => ({ ...inv, empCount: inv.empCount + 1 }));
    } else if (item === 'abmItem') {
      soundEngine.playVictory();
      setInventory((inv) => ({ ...inv, abmCount: inv.abmCount + 1 }));
    } else if (item === 'orbitalStrike') {
      setShopOpen(false);
      setShopWaveBreak(false);
      setOrbitalStrikeRequestId((id) => id + 1);
      applyDroneDamage(140, 420, 0, '궤도 이온 폭격');
    } else if (item === 'quizDoubleBuff') {
      soundEngine.playOverdrive();
      setQuizDoubleLeft((q) => q + 3);
    } else if (item === 'regenBuff') {
      soundEngine.playOverdrive();
      setBuffs((b) => ({ ...b, regenLeft: Math.min(60, b.regenLeft + 30) }));
    } else if (item === 'maxHpBoost' && maxHpBoostLevel < 3) {
      soundEngine.playVictory();
      const nextMax = effectiveMaxHp + 30;
      setMaxHpBoostLevel((lvl) => lvl + 1);
      setBaseHp((hp) => Math.min(nextMax, hp + 30));
    } else if (item === 'turretTier' && upgrades.turretTier < 2) {
      soundEngine.playVictory();
      setUpgrades((u) => ({ ...u, turretTier: u.turretTier + 1 }));
    } else if (item === 'fireRate' && upgrades.fireRate < 3) {
      setUpgrades((u) => ({ ...u, fireRate: u.fireRate + 1 }));
    } else if (item === 'radarRange' && upgrades.radarRange < 3) {
      setUpgrades((u) => ({ ...u, radarRange: u.radarRange + 1 }));
    } else if (item === 'salvoPower' && upgrades.salvoPower < 3) {
      setUpgrades((u) => ({ ...u, salvoPower: u.salvoPower + 1 }));
    } else if (item === 'hyperFireBuff') {
      soundEngine.playOverdrive();
      setBuffs((b) => ({ ...b, hyperFireLeft: Math.min(40, b.hyperFireLeft + 20) }));
    } else if (item === 'cryoShieldBuff') {
      soundEngine.playOverdrive();
      setBuffs((b) => ({ ...b, cryoShieldLeft: Math.min(50, b.cryoShieldLeft + 25) }));
    } else if (item === 'repair') {
      setBaseHp((hp) => Math.min(effectiveMaxHp, hp + 40));
    } else if (item === 'overdrive') {
      soundEngine.playOverdrive();
      setOverdriveGauge(100);
    }
  };

  const handleFireCounterItem = (kind: 'emp' | 'abm') => {
    if (kind === 'emp' && inventory.empCount <= 0) return;
    if (kind === 'abm' && inventory.abmCount <= 0) return;
    setCounterRequest({ id: Date.now() + Math.random(), kind });
  };

  // Wave scaling: moderate speed so players can defend & solve live quizzes fairly
  const enemyFireInterval = Math.max(2.15, 3.85 - (wave - 1) * 0.45);
  const enemyMissileSpeed = Math.min(0.22, 0.145 + (wave - 1) * 0.024);

  const totalRangeBonus = activePilot.rangeBonus + upgrades.radarRange * 0.85;
  const totalReloadMult = activePilot.fireRateMult * Math.pow(0.78, upgrades.fireRate);

  // Keyboard shortcut Space to fire (when shop closed)
  useEffect(() => {
    if (phase !== 'PLAYING' || shopOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && turrets.length === 3 && salvoCooldown <= 0) {
        e.preventDefault();
        handleLockOnFire();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const activePlayerName = useMemo(
    () => (mode === 'BATTLE' && battleTurn === 2 ? p2Name : p1Name) || '요격수',
    [mode, battleTurn, p1Name, p2Name]
  );

  // ==================== SETUP SCREEN (WITH CHARACTER SELECT) ====================
  if (phase === 'SETUP') {
    const modeTitle =
      mode === 'DEFENSE_3WAVE'
        ? '3-WAVE 요격 디펜스'
        : mode === 'SURVIVAL'
        ? 'ENDLESS 서바이벌'
        : '1:1 부스 배틀 (동일 시드 대결)';

    const renderCharacterGrid = (
      selectedId: PilotId,
      onSelect: (id: PilotId) => void,
      ringColor: string
    ) => (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {PILOT_CHARACTERS.map((char) => {
          const active = selectedId === char.id;
          return (
            <button
              key={char.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onSelect(char.id);
              }}
              className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                active
                  ? `bg-[#111A2E] ${ringColor}`
                  : 'bg-[#070D18] border-slate-800 hover:border-slate-700'
              }`}
            >
              <PilotAvatar pilot={char} sizeClass="w-14 h-14" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-white truncate">{char.name}</span>
                  <span className="text-[11px] font-mono" style={{ color: char.accentColor }}>
                    {char.role}
                  </span>
                </div>
                <div className="text-xs font-semibold text-emerald-300 mt-0.5">{char.perkTitle}</div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">{char.perkDesc}</div>
              </div>
            </button>
          );
        })}
      </div>
    );

    return (
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="bg-[#0B1220] border border-slate-800 rounded-xl p-6 sm:p-7 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs font-mono text-cyan-400 font-semibold">
                {mode === 'BATTLE'
                  ? '1:1 BOOTH SHOWDOWN'
                  : mode === 'SURVIVAL'
                  ? 'INFINITE WAVE SURVIVAL'
                  : 'MAIN 3D DEFENSE · 약 3분 플레이'}
              </div>
              <h2 className="text-2xl font-bold text-white mt-1">{modeTitle}</h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                전장에 그려진 <strong className="text-emerald-300 font-mono">초록 아폴로니우스 2:1 원</strong> 위에 포탑 3기를 배치하고, 퀴즈 상점에서 얻는 크레딧(TC)으로 핵·수소폭탄과 3연발 공세를 막아내세요!
              </p>
            </div>
            <button
              onClick={() => {
                soundEngine.playClick();
                onBackToLobby();
              }}
              className="px-3 py-1.5 text-xs text-slate-400 hover:text-white border border-slate-800 rounded-md cursor-pointer shrink-0"
            >
              로비로
            </button>
          </div>

          {mode === 'BATTLE' ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="btl-p1" className="block text-xs font-semibold text-cyan-300 mb-1.5">
                    선공 도전자 (PLAYER 1) 이름
                  </label>
                  <input
                    id="btl-p1"
                    type="text"
                    maxLength={14}
                    value={p1Name}
                    onChange={(e) => setP1Name(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[#070D18] border border-slate-700 focus:border-cyan-400 rounded-lg text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="btl-p2" className="block text-xs font-semibold text-amber-300 mb-1.5">
                    후공 도전자 (PLAYER 2) 이름
                  </label>
                  <input
                    id="btl-p2"
                    type="text"
                    maxLength={14}
                    value={p2Name}
                    onChange={(e) => setP2Name(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[#070D18] border border-slate-700 focus:border-amber-400 rounded-lg text-sm text-white outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-cyan-300">PLAYER 1 파일럿 선택</div>
                {renderCharacterGrid(p1PilotId, setP1PilotId, 'border-cyan-400')}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-amber-300">PLAYER 2 파일럿 선택</div>
                {renderCharacterGrid(p2PilotId, setP2PilotId, 'border-amber-400')}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <label htmlFor="def-callsign" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  사령관 콜사인 (랭킹보드 등록명)
                </label>
                <input
                  id="def-callsign"
                  type="text"
                  maxLength={14}
                  value={p1Name}
                  onChange={(e) => setP1Name(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070D18] border border-slate-700 focus:border-cyan-400 rounded-lg text-sm text-white outline-none"
                />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-300">출격 파일럿 캐릭터 선택</div>
                {renderCharacterGrid(p1PilotId, setP1PilotId, 'border-cyan-400')}
              </div>
            </div>
          )}

          {/* Scanner Option */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() => {
                soundEngine.playClick();
                setScannerEnabled(true);
              }}
              className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                scannerEnabled
                  ? 'bg-emerald-950/35 border-emerald-500 text-white'
                  : 'bg-[#111A2E] border-slate-800 text-slate-400'
              }`}
            >
              <div className="font-bold text-sm text-emerald-300">3D 레이저 스캐너 ON</div>
              <p className="text-xs text-slate-400 mt-0.5">
                커서 위치의 BP : AP 비율을 실시간 3D 레이저로 확인
              </p>
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                setScannerEnabled(false);
              }}
              className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                !scannerEnabled
                  ? 'bg-amber-950/35 border-amber-500 text-white'
                  : 'bg-[#111A2E] border-slate-800 text-slate-400'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-sm text-amber-300">
                <Flame className="w-4 h-4" />
                <span>스캐너 OFF (하드코어)</span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                좌표 암산 전용 · 등급 판정 +15% 보너스 적용
              </p>
            </button>
          </div>

          {/* Beginner Friendly 3-Step Briefing */}
          <div className="p-4 bg-[#070D18] border border-cyan-500/30 rounded-xl space-y-2.5">
            <div className="text-xs font-mono font-bold text-cyan-300">
              처음 오셨나요? 3단계 초간단 플레이 방법
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-300">
              <div className="p-2.5 bg-[#0B1220] border border-slate-800 rounded-lg">
                <div className="font-bold text-emerald-300">1. 초록 원 위에 포탑 3기</div>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                  바닥에 그려진 <strong className="text-emerald-300">초록 2:1 원</strong> 위 원하는 3곳에 포탑을 세우세요. (초록 마커 2곳 참고)
                </p>
              </div>
              <div className="p-2.5 bg-[#0B1220] border border-slate-800 rounded-lg">
                <div className="font-bold text-amber-300">2. LOCK-ON으로 드론 격파</div>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                  포탑 3기가 모두 초록(OK)이 되면 <strong className="text-white">LOCK-ON &amp; FIRE!</strong>로 드론 A를 직격 타격합니다.
                </p>
              </div>
              <div className="p-2.5 bg-[#0B1220] border border-slate-800 rounded-lg">
                <div className="font-bold text-cyan-300">3. 퀴즈 상점으로 폭탄 방어</div>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                  핵폭탄(EMP)·수소폭탄(ABM) 경보가 뜨면 <strong className="text-white">퀴즈 상점</strong>에서 문제를 풀어 요격탄을 구매하세요!
                </p>
              </div>
            </div>
          </div>

          <button
            onClick={handleStartNewMatch}
            className="w-full py-3.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-base rounded-lg transition-colors cursor-pointer"
          >
            {mode === 'BATTLE' ? `${p1Name || 'PLAYER 1'} 먼저 출격하기` : '3D 전장 배치 시작'}
          </button>
        </div>
      </div>
    );
  }

  // ==================== BATTLE HANDOFF SCREEN ====================
  if (phase === 'HANDOFF' && p1Result) {
    const p1Char = getPilotById(p1Result.pilotId);
    const p2Char = getPilotById(p2PilotId);
    return (
      <div className="max-w-2xl mx-auto px-4 py-10">
        <div className="bg-[#0B1220] border border-amber-500/40 rounded-xl p-6 sm:p-8 text-center space-y-6">
          <div className="flex justify-center">
            <PilotAvatar pilot={p1Char} sizeClass="w-16 h-16" />
          </div>
          <div>
            <div className="text-xs font-mono text-cyan-400 font-semibold">CHALLENGER 1 COMPLETE</div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
              {p1Name || 'PLAYER 1'} 기록: {p1Result.score.toLocaleString()}점
            </h2>
          </div>
          <div className="grid grid-cols-3 gap-3 font-mono tabular-nums text-sm">
            <div className="p-3 bg-[#111A2E] border border-slate-800 rounded-lg">
              <div className="text-xs text-slate-400">격추 수</div>
              <div className="text-lg font-bold text-emerald-300 mt-0.5">{p1Result.kills}기</div>
            </div>
            <div className="p-3 bg-[#111A2E] border border-slate-800 rounded-lg">
              <div className="text-xs text-slate-400">남은 HP</div>
              <div className="text-lg font-bold text-cyan-300 mt-0.5">{p1Result.hpRemaining}</div>
            </div>
            <div className="p-3 bg-[#111A2E] border border-slate-800 rounded-lg">
              <div className="text-xs text-slate-400">누적 크레딧</div>
              <div className="text-lg font-bold text-amber-300 mt-0.5">{p1Result.creditsEarned} TC</div>
            </div>
          </div>
          <p className="text-sm text-slate-300">
            이제 <strong className="text-amber-300">{p2Name || 'PLAYER 2'} ({p2Char.name})</strong> 차례입니다!
            동일한 웨이브 좌표 조건으로 반격에 나서세요.
          </p>
          <button
            onClick={() => {
              soundEngine.playClick();
              initPlayRun(2, battleSeed);
            }}
            className="w-full py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-base rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Swords className="w-5 h-5" />
            <span>{p2Name || 'PLAYER 2'} 동일 조건 출격!</span>
          </button>
        </div>
      </div>
    );
  }

  // ==================== RESULT SCREEN ====================
  if (phase === 'RESULT' && p1Result) {
    if (mode === 'BATTLE' && p2Result) {
      const p1Won = p1Result.score > p2Result.score;
      const draw = p1Result.score === p2Result.score;
      const winnerLabel = draw
        ? '무승부!'
        : `${p1Won ? p1Name || 'PLAYER 1' : p2Name || 'PLAYER 2'} 승리!`;

      return (
        <div className="max-w-3xl mx-auto px-4 py-8">
          <div className="bg-[#0B1220] border border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="text-center space-y-2">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-500/15 border border-amber-400/50 text-amber-400">
                <Trophy className="w-6 h-6" />
              </div>
              <div className="text-xs font-mono text-emerald-400">1:1 BOOTH BATTLE RESULT</div>
              <h2 className="text-3xl font-extrabold text-white">{winnerLabel}</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono tabular-nums">
              {[
                { label: p1Name || 'PLAYER 1', res: p1Result, win: p1Won && !draw, accent: 'border-cyan-500/50' },
                { label: p2Name || 'PLAYER 2', res: p2Result, win: !p1Won && !draw, accent: 'border-amber-500/50' },
              ].map((player, idx) => {
                const char = getPilotById(player.res.pilotId);
                return (
                  <div key={idx} className={`p-5 bg-[#111A2E] border rounded-xl space-y-3 ${player.accent}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <PilotAvatar pilot={char} sizeClass="w-10 h-10" />
                        <div>
                          <div className="font-bold text-sm text-white">{player.label}</div>
                          <div className="text-[11px] text-slate-400">{char.name}</div>
                        </div>
                      </div>
                      {player.win && <span className="text-xs font-bold text-emerald-400">WINNER</span>}
                    </div>
                    <div className="text-3xl font-extrabold text-white">{player.res.score.toLocaleString()}점</div>
                    <div className="text-xs text-slate-300 space-y-1 pt-2 border-t border-slate-800">
                      <div className="flex justify-between">
                        <span>미사일 격추 수</span>
                        <span>{player.res.kills}기</span>
                      </div>
                      <div className="flex justify-between">
                        <span>남은 기지 HP 보너스</span>
                        <span>+{player.res.hpRemaining * 8}점 ({player.res.hpRemaining} HP)</span>
                      </div>
                      <div className="flex justify-between">
                        <span>3-WAVE 완주</span>
                        <span>{player.res.cleared ? '성공 (+500)' : `${player.res.waveReached}W 종료`}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onOpenExplorer(p2Result.lastMission);
                }}
                className="py-3 px-4 bg-[#111A2E] hover:bg-slate-800 border border-emerald-500/40 text-emerald-300 font-semibold text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <Compass className="w-4 h-4" />
                <span>3D 원리 실험실</span>
              </button>
              <button
                onClick={handleStartNewMatch}
                className="py-3 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>바로 리매치</span>
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onBackToLobby();
                }}
                className="py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm rounded-lg cursor-pointer"
              >
                메인으로
              </button>
            </div>
          </div>
        </div>
      );
    }

    const gradeInfo = getDefenseGrade(p1Result.score, p1Result.cleared, p1Result.scannerUsed);
    const pilotChar = getPilotById(p1Result.pilotId);
    return (
      <div className="max-w-3xl mx-auto px-4 py-8">
        <div className="bg-[#0B1220] border border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800">
            <div className="flex items-center gap-3.5">
              <PilotAvatar pilot={pilotChar} sizeClass="w-16 h-16" />
              <div>
                <div className="text-xs font-mono text-emerald-400 font-semibold">
                  {p1Result.cleared ? 'DEFENSE ACCOMPLISHED' : 'BASE SHIELD BREACHED'}
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white mt-0.5">
                  {p1Name || '요격수'} · {p1Result.score.toLocaleString()}점
                </h2>
              </div>
            </div>
            <div className="flex items-center gap-3 px-4 py-2.5 bg-[#111A2E] border border-slate-700 rounded-xl">
              <Award className="w-7 h-7" style={{ color: gradeInfo.accentColor }} />
              <div>
                <div className="text-[11px] text-slate-400">전술 등급</div>
                <div className="text-xl font-extrabold font-display" style={{ color: gradeInfo.accentColor }}>
                  {gradeInfo.grade} · {gradeInfo.title}
                </div>
              </div>
            </div>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            <strong className="text-white">{pilotChar.name}:</strong> "{p1Result.cleared ? pilotChar.lines.victory : gradeInfo.comment}"
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums text-center">
            <div className="p-3.5 bg-[#111A2E] border border-slate-800 rounded-lg">
              <div className="text-xs text-slate-400">미사일 격추</div>
              <div className="text-xl font-bold text-emerald-300 mt-1">{p1Result.kills}기</div>
            </div>
            <div className="p-3.5 bg-[#111A2E] border border-slate-800 rounded-lg">
              <div className="text-xs text-slate-400">도달 웨이브</div>
              <div className="text-xl font-bold text-cyan-300 mt-1">WAVE {p1Result.waveReached}</div>
            </div>
            <div className="p-3.5 bg-[#111A2E] border border-slate-800 rounded-lg">
              <div className="text-xs text-slate-400">남은 기지 HP</div>
              <div className="text-xl font-bold text-amber-300 mt-1">{p1Result.hpRemaining}</div>
            </div>
            <div className="p-3.5 bg-[#111A2E] border border-slate-800 rounded-lg">
              <div className="text-xs text-slate-400">누적 크레딧</div>
              <div className="text-xl font-bold text-amber-400 mt-1">{p1Result.creditsEarned} TC</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              onClick={() => {
                soundEngine.playClick();
                onOpenExplorer(p1Result.lastMission);
              }}
              className="py-3 px-4 bg-[#111A2E] hover:bg-slate-800 border border-emerald-500/40 text-emerald-300 font-semibold text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              <span>3D 원리 실험실</span>
            </button>
            <button
              onClick={handleStartNewMatch}
              className="py-3 px-4 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>다시 도전하기</span>
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                onBackToLobby();
              }}
              className="py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm rounded-lg cursor-pointer"
            >
              로비로 돌아가기
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== ACTIVE 3D BATTLEFIELD VIEW ====================
  const allOnCircle = turrets.length === 3 && turrets.every((t) => t.status === 'on_circle');

  return (
    <div className="relative w-full h-[calc(100dvh-58px)] sm:h-[calc(100dvh-104px)] min-h-[460px] overflow-hidden bg-[#060B14]">
      <Arena3D
        mission={mission}
        turrets={turrets}
        scannerEnabled={scannerEnabled}
        cameraPreset={cameraPreset}
        simulationActive={phase === 'PLAYING'}
        isPaused={false}
        overdriveActive={overdriveActive}
        wave={wave}
        turretTier={upgrades.turretTier}
        hyperFireActive={buffs.hyperFireLeft > 0}
        cryoShieldActive={buffs.cryoShieldLeft > 0}
        turretRangeBonus={totalRangeBonus}
        turretReloadMult={totalReloadMult}
        enemyFireInterval={enemyFireInterval}
        enemyMissileSpeed={enemyMissileSpeed}
        missileVolleyCount={missileVolleyCount}
        showTwoGreenGuides={true}
        showCircleGuide={true}
        snapCircleAssist={true}
        salvoRequestId={salvoRequestId}
        orbitalStrikeRequestId={orbitalStrikeRequestId}
        empCount={inventory.empCount}
        abmCount={inventory.abmCount}
        counterRequest={counterRequest}
        onGridClick={handleGridClick}
        onCursorHover={(pt, ratio, isMatch) => setHoverInfo({ pt, ratio, isMatch })}
        onMissileIntercepted={handleMissileIntercepted}
        onBaseHit={handleBaseHit}
        onSalvoResult={handleSalvoResult}
        onInboundCountChange={setInboundCount}
        onInboundThreatsChange={setInboundThreats}
        onBombSpawned={handleBombSpawned}
        onBombNeutralized={handleBombNeutralized}
      />

      {/* Pre-Game Character Rule Briefing Overlay */}
      {phase === 'BRIEFING' && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pilot-briefing-title"
        >
          <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto bg-[#0B1220] border border-cyan-500/50 rounded-2xl shadow-2xl">
            <div className="px-4 py-3.5 sm:px-6 sm:py-4 bg-[#070D18] border-b border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <PilotAvatar pilot={activePilot} sizeClass="w-11 h-11 sm:w-12 sm:h-12" />
                <div className="min-w-0">
                  <div className="text-[11px] font-mono font-bold truncate" style={{ color: activePilot.accentColor }}>
                    {activePilot.codename} · 출격 전 룰 브리핑
                  </div>
                  <h3 id="pilot-briefing-title" className="text-sm sm:text-lg font-extrabold text-white truncate">
                    {activePilot.name} ({activePilot.role})
                  </h3>
                </div>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-xs shrink-0">
                {[0, 1, 2].map((stepIdx) => (
                  <button
                    key={stepIdx}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setBriefingStep(stepIdx as 0 | 1 | 2);
                    }}
                    className={`w-7 h-7 rounded-md border font-bold cursor-pointer transition-colors ${
                      briefingStep === stepIdx
                        ? 'bg-cyan-500 border-cyan-400 text-slate-950'
                        : 'bg-[#111A2E] border-slate-700 text-slate-400 hover:text-white'
                    }`}
                  >
                    {stepIdx + 1}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
              <div className="flex items-center gap-2 text-xs font-mono text-cyan-300 font-bold">
                <span>
                  {briefingStep === 0
                    ? 'STEP 1/3 · 초록 원 위에 포탑 3기 배치'
                    : briefingStep === 1
                    ? 'STEP 2/3 · LOCK-ON 타격 & 1분마다 위치 이동'
                    : 'STEP 3/3 · 일차방정식 퀴즈 상점 & 핵·수소폭탄 방어'}
                </span>
              </div>

              <div className="p-4 sm:p-5 bg-[#070D18] border border-slate-800 rounded-xl min-h-[92px] sm:min-h-[108px] flex items-center">
                <p className="text-sm sm:text-base text-slate-100 leading-relaxed font-medium">
                  “{activePilot.briefing[briefingStep]}”
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setPhase('PLAYING');
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-400 hover:text-white border border-slate-800 hover:border-slate-600 rounded-lg cursor-pointer"
                >
                  브리핑 건너뛰고 바로 출격
                </button>

                <div className="flex items-center gap-2">
                  {briefingStep > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setBriefingStep((s) => (s - 1) as 0 | 1 | 2);
                      }}
                      className="px-4 py-2.5 bg-[#111A2E] hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs sm:text-sm rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>이전</span>
                    </button>
                  )}

                  {briefingStep < 2 ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setBriefingStep((s) => (s + 1) as 0 | 1 | 2);
                      }}
                      className="px-5 py-2.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-xs sm:text-sm rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>다음 규칙</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playBarrierRise();
                        setPhase('PLAYING');
                      }}
                      className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm rounded-lg inline-flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 cursor-pointer"
                    >
                      <Rocket className="w-4 h-4" />
                      <span>알겠어! 전투 시작!</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top Compact Status Strip */}
      <div className="absolute top-2 left-2 right-2 sm:top-3 sm:left-3 sm:right-3 z-20 pointer-events-none flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-3 px-2.5 py-1.5 sm:px-3.5 sm:py-2 bg-[#0B1220]/94 border border-slate-700/80 rounded-xl text-[11px] sm:text-xs font-mono tabular-nums">
          <div className="font-bold text-cyan-300 hidden sm:block">
            {mode === 'BATTLE' ? `P${battleTurn} · ${activePlayerName}` : activePlayerName}
          </div>
          <span className="text-slate-600 hidden sm:inline">|</span>
          <div>
            <span className="text-slate-400">W</span>
            <span className="font-bold text-white">
              {wave}
              {mode !== 'SURVIVAL' ? '/3' : ''}
            </span>
          </div>
          <span className="text-slate-600">|</span>
          <div className="flex items-center gap-1 sm:gap-1.5">
            <span className="text-amber-300 font-bold">동시 {missileVolleyCount}/3발</span>
            {missileVolleyCount < 3 ? (
              <span
                className={
                  relocateLeft <= 5
                    ? 'px-1.5 py-0.5 bg-amber-500 text-slate-950 rounded font-extrabold'
                    : 'text-slate-400'
                }
              >
                · {Math.ceil(relocateLeft)}s
              </span>
            ) : (
              <span className="text-emerald-400 hidden sm:inline">· 진형고정</span>
            )}
          </div>
          <span className="text-slate-600">|</span>
          <div className="flex items-center gap-1 sm:gap-1.5">
            <Heart className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-cyan-400" />
            <div className="w-10 sm:w-16 h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  baseHp > 50 ? 'bg-cyan-400' : baseHp > 25 ? 'bg-amber-400' : 'bg-rose-500'
                }`}
                style={{ width: `${Math.min(100, (baseHp / effectiveMaxHp) * 100)}%` }}
              />
            </div>
            <span className="font-bold text-white">
              {baseHp}
              <span className="hidden sm:inline">/{effectiveMaxHp}</span>
            </span>
          </div>
          <span className="text-slate-600">|</span>
          <div className="flex items-center gap-1 sm:gap-1.5">
            <span className="text-rose-400 font-bold">드론</span>
            <div className="w-8 sm:w-14 h-2 bg-slate-800 rounded-full overflow-hidden hidden sm:block">
              <div
                className="h-full bg-rose-500 transition-all"
                style={{ width: `${(droneHp / droneMaxHp) * 100}%` }}
              />
            </div>
            <span className="font-bold text-rose-300">{droneHp}</span>
          </div>
          {upgrades.turretTier > 0 && (
            <>
              <span className="text-slate-600 hidden md:inline">|</span>
              <span className="font-bold text-amber-300 hidden md:inline">
                포탑 {upgrades.turretTier === 2 ? 'MK-III' : 'MK-II'}
              </span>
            </>
          )}
          {buffs.hyperFireLeft > 0 && (
            <>
              <span className="text-slate-600">|</span>
              <span className="font-bold text-rose-300">연사 {buffs.hyperFireLeft.toFixed(0)}s</span>
            </>
          )}
          {buffs.cryoShieldLeft > 0 && (
            <>
              <span className="text-slate-600">|</span>
              <span className="font-bold text-cyan-300">감속 {buffs.cryoShieldLeft.toFixed(0)}s</span>
            </>
          )}
          {buffs.regenLeft > 0 && (
            <>
              <span className="text-slate-600">|</span>
              <span className="font-bold text-emerald-300">수리 {buffs.regenLeft.toFixed(0)}s</span>
            </>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 px-2.5 py-1.5 sm:px-3.5 sm:py-2 bg-[#0B1220]/94 border border-slate-700/80 rounded-xl text-[11px] sm:text-xs font-mono tabular-nums">
          <div className="flex items-center gap-1 text-amber-300 font-bold">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            <span>{tacticalCredits} TC</span>
          </div>
          <span className="text-slate-600">|</span>
          <div>
            <span className="text-slate-400 hidden sm:inline">SCORE </span>
            <span className="font-bold text-emerald-300">{score.toLocaleString()}</span>
          </div>
          {combo >= 2 && (
            <>
              <span className="text-slate-600">·</span>
              <span className="font-bold text-amber-300">{combo}x</span>
            </>
          )}
          {inboundCount > 0 && (
            <>
              <span className="text-slate-600 hidden sm:inline">·</span>
              <span className="text-rose-400 font-bold hidden sm:inline">접근 {inboundCount}기</span>
            </>
          )}
          <button
            onClick={() => {
              soundEngine.playClick();
              setPhase('SETUP');
            }}
            className="ml-0.5 sm:ml-1 px-2 py-0.5 text-[11px] text-slate-400 hover:text-white border border-slate-700 rounded cursor-pointer"
          >
            중단
          </button>
        </div>
      </div>

      {/* Screen-Edge Tactical Warning Vignette for Nuke / Hydrogen Bomb */}
      {phase === 'PLAYING' && (inboundThreats.nuke > 0 || inboundThreats.hBomb > 0) && (
        <div
          className={`pointer-events-none absolute inset-0 z-10 border-4 ${
            inboundThreats.hBomb > 0
              ? 'border-fuchsia-500/80 shadow-[inset_0_0_72px_rgba(217,70,239,0.35)]'
              : 'border-rose-500/80 shadow-[inset_0_0_64px_rgba(244,63,94,0.32)]'
          }`}
        />
      )}

      {/* Initial Spawn Large Flash Warning (Non-blocking) */}
      {phase === 'PLAYING' && bombSpawnFlash && !shopOpen && (
        <div className="pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 z-35 w-[92vw] max-w-lg text-center">
          <div
            className={`px-6 py-4 rounded-2xl border-2 shadow-2xl ${
              bombSpawnFlash === 'h_bomb'
                ? 'bg-fuchsia-950/95 border-fuchsia-300 text-fuchsia-100'
                : 'bg-rose-950/95 border-amber-300 text-amber-100'
            }`}
          >
            <div className="text-xs font-mono font-bold tracking-widest text-amber-300">
              {bombSpawnFlash === 'h_bomb' ? 'THERMONUCLEAR ALERT' : 'NUCLEAR STRIKE ALERT'}
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-white mt-1 flex items-center justify-center gap-2">
              <Radiation className="w-6 h-6 text-amber-400 shrink-0" />
              <span>
                {bombSpawnFlash === 'h_bomb'
                  ? '초대형 수소폭탄 투하 감지!'
                  : '적 핵폭탄 투하 감지!'}
              </span>
            </div>
            <div className="text-xs sm:text-sm text-slate-200 mt-1 font-semibold">
              {bombSpawnFlash === 'h_bomb'
                ? '일반 포탑·EMP 방어 불가 · 플라즈마 ABM이 필요합니다!'
                : '일반 포탑 방어 불가 · 전술 EMP 또는 플라즈마 ABM이 필요합니다!'}
            </div>
          </div>
        </div>
      )}

      {/* Large Urgent Heavy Bomb Alert & Counter-Fire Card */}
      {(inboundThreats.nuke > 0 || inboundThreats.hBomb > 0) && !shopOpen && (
        <div className="absolute top-20 sm:top-16 left-1/2 -translate-x-1/2 z-30 max-w-2xl w-[94vw]">
          <div
            className={`px-5 py-3.5 rounded-2xl border-2 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              inboundThreats.hBomb > 0
                ? 'bg-fuchsia-950/95 border-fuchsia-400'
                : 'bg-rose-950/95 border-amber-400'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-black/40 border border-amber-400/50 shrink-0">
                <AlertTriangle className="w-6 h-6 text-amber-400" />
              </div>
              <div>
                <div className="text-sm sm:text-base font-extrabold text-white">
                  {inboundThreats.hBomb > 0
                    ? `수소폭탄 ${inboundThreats.hBomb}기 접근 중! (초위험)`
                    : `핵폭탄 ${inboundThreats.nuke}기 접근 중! (위험)`}
                </div>
                <div className="text-xs text-amber-200 font-medium mt-0.5">
                  {inboundThreats.hBomb > 0
                    ? '일반 포탑·EMP 요격 불가 — 오직 플라즈마 ABM으로만 요격 가능'
                    : '일반 포탑 요격 불가 — 전술 EMP 또는 플라즈마 ABM 필요'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {inboundThreats.nuke > 0 && inventory.empCount > 0 && (
                <button
                  onClick={() => handleFireCounterItem('emp')}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm rounded-xl inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
                >
                  <Radiation className="w-4 h-4" />
                  <span>EMP 요격 발사 ({inventory.empCount})</span>
                </button>
              )}
              {inventory.abmCount > 0 && (
                <button
                  onClick={() => handleFireCounterItem('abm')}
                  className="px-4 py-2 bg-fuchsia-500 hover:bg-fuchsia-400 text-white font-extrabold text-xs sm:text-sm rounded-xl inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>플라즈마 ABM 발사 ({inventory.abmCount})</span>
                </button>
              )}
              {((inboundThreats.hBomb > 0 && inventory.abmCount === 0) ||
                (inboundThreats.nuke > 0 &&
                  inventory.empCount === 0 &&
                  inventory.abmCount === 0)) && (
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setShopWaveBreak(false);
                    setShopOpen(true);
                  }}
                  className="px-4 py-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-extrabold text-xs sm:text-sm rounded-xl shadow-lg cursor-pointer"
                >
                  퀴즈 상점에서 요격탄 구매!
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Prominent Relocation Alert Card (visible even alongside threat alerts) */}
      {phase === 'PLAYING' && relocateAlert && !shopOpen && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 z-30 max-w-xl w-[94vw] pointer-events-auto ${
            inboundThreats.nuke > 0 || inboundThreats.hBomb > 0 ? 'top-48 sm:top-44' : 'top-20 sm:top-16'
          }`}
        >
          <div className="px-4 py-3 bg-[#1A1405]/95 border-2 border-amber-400 rounded-xl shadow-2xl flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Compass className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="text-xs sm:text-sm font-extrabold text-amber-300">
                  {relocateAlert.title}
                </div>
                <div className="text-xs text-slate-100">{relocateAlert.subtitle}</div>
                <div className="text-[11px] font-mono text-cyan-300 font-semibold">
                  새 좌표: {relocateAlert.coords}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRelocateAlert(null)}
              className="px-2 py-1 text-[11px] font-mono text-amber-300 hover:text-white border border-amber-500/40 rounded cursor-pointer shrink-0"
            >
              확인
            </button>
          </div>
        </div>
      )}

      {/* 5-Second Pre-Relocation Countdown Warning */}
      {phase === 'PLAYING' &&
        !shopOpen &&
        !relocateAlert &&
        missileVolleyCount < 3 &&
        relocateLeft > 0 &&
        relocateLeft <= 5 && (
          <div className="absolute top-20 sm:top-16 left-1/2 -translate-x-1/2 z-25 pointer-events-none">
            <div className="px-4 py-1.5 bg-amber-950/95 border border-amber-400/70 rounded-lg text-xs font-bold text-amber-200 shadow-lg whitespace-nowrap">
              {Math.ceil(relocateLeft)}초 후 미사일 발사 위치(A·B)가 이동합니다!
            </div>
          </div>
        )}

      {/* Transient Alert Banner */}
      {bannerMsg &&
        !shopOpen &&
        !relocateAlert &&
        !(missileVolleyCount < 3 && relocateLeft > 0 && relocateLeft <= 5) &&
        inboundThreats.nuke === 0 &&
        inboundThreats.hBomb === 0 && (
        <div className="absolute top-20 sm:top-16 left-1/2 -translate-x-1/2 z-20 pointer-events-none max-w-xl w-[92vw]">
          <div
            className={`px-4 py-2 rounded-lg border text-xs font-medium text-center shadow-lg ${
              bannerMsg.type === 'warn'
                ? 'bg-rose-950/95 border-rose-500/60 text-rose-200'
                : bannerMsg.type === 'good'
                ? 'bg-emerald-950/95 border-emerald-500/60 text-emerald-200'
                : 'bg-[#0B1220]/95 border-cyan-500/50 text-cyan-200'
            }`}
          >
            {bannerMsg.text}
          </div>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 z-20 w-[min(1000px,97vw)] transition-transform duration-200 ${
          dockCollapsed ? 'bottom-0 translate-y-[calc(100%-34px)]' : 'bottom-2 sm:bottom-3 translate-y-0'
        }`}
      >
        <div className="flex justify-center">
          <button
            onClick={() => {
              soundEngine.playClick();
              setDockCollapsed((c) => !c);
            }}
            className="px-4 py-1 bg-[#0B1220]/95 border border-b-0 border-slate-700/80 rounded-t-lg text-[11px] font-mono text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{dockCollapsed ? '전술 컨트롤 열기' : '전술 컨트롤 접기'}</span>
          </button>
        </div>

        <div className="bg-[#0B1220]/95 border border-slate-700/80 rounded-xl p-2.5 sm:p-3 shadow-2xl space-y-2 sm:space-y-2.5">
          {/* Contextual Helper Strip */}
          <div className="px-2.5 py-1.5 bg-[#070D18] border border-slate-800 rounded-lg text-[11px] flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-slate-200 leading-snug">
              {turrets.some((t) => t.status === 'off_circle') ? (
                <span className="text-rose-300 font-semibold">
                  붉은 포탑이 초록 원을 벗어났습니다. 터치/클릭해 회수한 뒤 초록 원 위에 맞춰주세요.
                </span>
              ) : turrets.length < 3 ? (
                <span className="text-emerald-300">
                  바닥의 <strong className="text-white">빛나는 초록 아폴로니우스 원</strong> 위 원하는 {3 - turrets.length}곳을 터치/클릭해 포탑을 배치하세요!
                </span>
              ) : salvoCooldown <= 0 ? (
                <span className="text-emerald-300 font-bold">
                  결계 정렬 완료! 지금 [LOCK-ON &amp; FIRE!]를 눌러 적 드론 A를 직격 타격하세요!
                </span>
              ) : (
                <span className="text-slate-300">
                  포탑 3기 자동 요격 가동 중 · 일제 사격 충전 ({salvoCooldown.toFixed(1)}s)
                </span>
              )}
            </span>
            <span className="font-mono text-slate-400 hidden sm:inline">
              클릭: 원 위 배치/회수 · 드래그: 회전 · 휠: 줌
            </span>
            <span className="font-mono text-slate-400 sm:hidden">
              터치: 배치/회수 · 드래그: 회전 · 핀치: 줌
            </span>
          </div>

          {/* Row 1: Pilot Line + Coordinates + View/Scanner */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <PilotAvatar pilot={activePilot} sizeClass="w-8 h-8" />
              <div className="min-w-0">
                <div className="text-[11px] font-bold truncate" style={{ color: activePilot.accentColor }}>
                  {activePilot.name}
                  <span className="ml-2 font-mono text-slate-400 font-normal">
                    A{formatCoord(mission.A)} · B{formatCoord(mission.B)}
                  </span>
                </div>
                <div className="text-[11px] sm:text-xs text-slate-200 truncate">{pilotLine}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 font-mono w-full sm:w-auto justify-end">
              <span
                className={`hidden sm:inline-block px-2.5 py-1 bg-[#070D18] border rounded tabular-nums ${
                  !scannerEnabled
                    ? 'border-amber-500/40 text-amber-300'
                    : hoverInfo.isMatch
                    ? 'border-emerald-500/60 text-emerald-300 font-bold'
                    : 'border-slate-800 text-cyan-300'
                }`}
              >
                {hoverInfo.pt
                  ? scannerEnabled && hoverInfo.ratio !== null
                    ? `${formatCoord(hoverInfo.pt)} · ${hoverInfo.ratio.toFixed(2)}:1`
                    : `${formatCoord(hoverInfo.pt)} · SCAN OFF`
                  : '원 위 터치/클릭 배치'}
              </span>

              <button
                onClick={() => {
                  soundEngine.playClick();
                  setCameraPreset((p) => (p === 'ACTION_3D' ? 'TOP_VIEW' : 'ACTION_3D'));
                }}
                className="flex-1 sm:flex-none min-h-[38px] sm:min-h-0 px-2.5 py-1.5 sm:py-1 bg-[#111A2E] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-lg sm:rounded inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-cyan-400" />
                <span>{cameraPreset === 'ACTION_3D' ? '탑뷰' : '3D뷰'}</span>
              </button>

              <button
                onClick={() => {
                  soundEngine.playClick();
                  setScannerEnabled((prev) => {
                    const next = !prev;
                    if (next) setScannerUsedThisRun(true);
                    return next;
                  });
                }}
                className={`flex-1 sm:flex-none min-h-[38px] sm:min-h-0 px-2.5 py-1.5 sm:py-1 rounded-lg sm:rounded border font-semibold cursor-pointer ${
                  scannerEnabled
                    ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-300'
                    : 'bg-amber-950/50 border-amber-500/50 text-amber-300'
                }`}
              >
                스캐너 {scannerEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {/* Row 2: Turrets + Quiz/Shop + Overdrive + LOCK-ON & FIRE! */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {[0, 1, 2].map((idx) => {
                const t = turrets[idx];
                return (
                  <div
                    key={idx}
                    className={`flex-1 sm:flex-none justify-center px-2 sm:px-2.5 py-1.5 rounded-md border font-mono text-[11px] flex items-center gap-1 ${
                      !t
                        ? 'bg-[#070D18] border-slate-800 text-slate-500'
                        : t.status === 'on_circle'
                        ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300'
                        : 'bg-rose-950/40 border-rose-500/50 text-rose-300'
                    }`}
                  >
                    <span className="font-bold">{idx + 1}</span>
                    <span className="truncate">
                      {!t ? '빈 슬롯' : `${formatCoord(t)} ${t.status === 'on_circle' ? 'OK' : '이탈'}`}
                    </span>
                  </div>
                );
              })}
              {turrets.length > 0 && (
                <button
                  onClick={() => {
                    soundEngine.playPinRemove();
                    setTurrets([]);
                  }}
                  className="p-2 sm:p-1.5 text-slate-400 hover:text-rose-300 bg-[#070D18] border border-slate-800 rounded-md cursor-pointer"
                  title="포탑 전체 회수"
                  aria-label="포탑 전체 회수"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setShopWaveBreak(false);
                  setShopOpen(true);
                }}
                className="min-h-[42px] sm:min-h-0 px-3 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-amber-300 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>퀴즈 상점 ({tacticalCredits} TC)</span>
              </button>

              <button
                onClick={handleTriggerOverdrive}
                disabled={overdriveGauge < 100 && !overdriveActive}
                className={`min-h-[42px] sm:min-h-0 px-3 py-2 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-default ${
                  overdriveActive
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : overdriveGauge >= 100
                    ? 'bg-amber-500 hover:bg-amber-400 border-amber-400 text-slate-950'
                    : 'bg-[#070D18] border-slate-800 text-slate-400'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>
                  {overdriveActive
                    ? `OD ${overdriveLeft.toFixed(0)}s`
                    : overdriveGauge >= 100
                    ? 'OVERDRIVE!'
                    : `OD ${Math.round(overdriveGauge)}%`}
                </span>
              </button>

              <button
                onClick={handleLockOnFire}
                disabled={turrets.length !== 3 || salvoCooldown > 0}
                className={`col-span-2 sm:col-span-1 min-h-[44px] sm:min-h-0 px-4 py-2 rounded-lg font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                  turrets.length === 3 && salvoCooldown <= 0
                    ? allOnCircle
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20'
                      : 'bg-rose-500 hover:bg-rose-400 text-white'
                    : 'bg-slate-800 text-slate-500'
                }`}
              >
                <Rocket className="w-4 h-4" />
                <span>
                  {salvoCooldown > 0
                    ? `충전 ${salvoCooldown.toFixed(1)}s`
                    : turrets.length === 3
                    ? 'LOCK-ON & FIRE!'
                    : `포탑 ${3 - turrets.length}기 필요`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {turrets.some((t) => t.status === 'off_circle') && !bannerMsg && !shopOpen && (
        <div className="absolute top-20 sm:top-16 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="px-3.5 py-1.5 bg-rose-950/90 border border-rose-500/50 rounded-lg text-xs text-rose-200 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>붉은색 포탑이 2:1 원에서 벗어났습니다. 클릭해 회수 후 재조준하세요!</span>
          </div>
        </div>
      )}

      {/* Tactical Quiz Shop (pauses 3D combat cleanly while open) */}
      <QuizShop
        open={shopOpen}
        pilot={activePilot}
        tacticalCredits={tacticalCredits}
        baseHp={baseHp}
        maxHp={effectiveMaxHp}
        overdriveGauge={overdriveGauge}
        upgrades={upgrades}
        buffs={buffs}
        inventory={inventory}
        inboundThreats={inboundThreats}
        wave={wave}
        quizDoubleLeft={quizDoubleLeft}
        maxHpBoostLevel={maxHpBoostLevel}
        isWaveBreak={shopWaveBreak}
        relocateNotice={relocateAlert ? `${relocateAlert.title} (${relocateAlert.coords})` : null}
        onEarnCredits={handleEarnCredits}
        onBuyItem={handleBuyShopItem}
        onFireCounter={handleFireCounterItem}
        onClose={() => {
          setShopOpen(false);
          setShopWaveBreak(false);
        }}
      />
    </div>
  );
};
