import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Compass,
  Crosshair,
  Flame,
  GraduationCap,
  HelpCircle,
  Music,
  Shield,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DefenseGame } from './components/DefenseGame';
import { Explorer3DModal } from './components/Explorer3DModal';
import { GuideModal } from './components/GuideModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { Tutorial3D } from './components/Tutorial3D';
import { BattleRankEntry, DefenseRankEntry, GameMode, MissionConfig } from './types/game';
import { soundEngine } from './utils/sound';

const DEFENSE_STORAGE_KEY = 'apollonius_3d_defense_ranks_v1';
const BATTLE_STORAGE_KEY = 'apollonius_3d_battle_ranks_v1';

const INITIAL_DEFENSE_BENCHMARKS: DefenseRankEntry[] = [
  {
    id: 'bench-3w-1',
    callsign: '교관 APOLLO',
    mode: 'DEFENSE_3WAVE',
    score: 3650,
    kills: 14,
    waveReached: 3,
    hpRemaining: 100,
    scannerUsed: false,
    grade: 'SSS',
    date: '기준 기록',
    isInstructor: true,
  },
  {
    id: 'bench-surv-1',
    callsign: '아폴로니우스',
    mode: 'SURVIVAL',
    score: 4820,
    kills: 26,
    waveReached: 5,
    hpRemaining: 0,
    scannerUsed: true,
    grade: 'SSS',
    date: '기준 기록',
    isInstructor: true,
  },
];

export default function App() {
  const [mode, setMode] = useState<GameMode>('LOBBY');
  const [muted, setMuted] = useState(false);
  const [bgmEnabled, setBgmEnabled] = useState(true);

  const [guideOpen, setGuideOpen] = useState(false);
  const [explorerOpen, setExplorerOpen] = useState(false);
  const [explorerMission, setExplorerMission] = useState<MissionConfig | null>(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);

  const [defenseRanks, setDefenseRanks] = useState<DefenseRankEntry[]>(() => {
    try {
      const raw = localStorage.getItem(DEFENSE_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return INITIAL_DEFENSE_BENCHMARKS;
  });

  const [battleRanks, setBattleRanks] = useState<BattleRankEntry[]>(() => {
    try {
      const raw = localStorage.getItem(BATTLE_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(DEFENSE_STORAGE_KEY, JSON.stringify(defenseRanks));
    } catch {
      // ignore
    }
  }, [defenseRanks]);

  useEffect(() => {
    try {
      localStorage.setItem(BATTLE_STORAGE_KEY, JSON.stringify(battleRanks));
    } catch {
      // ignore
    }
  }, [battleRanks]);

  useEffect(() => {
    const unlock = () => {
      soundEngine.unlockAndStartBgm();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    if (mode === 'LOBBY' || mode === 'TUTORIAL') {
      soundEngine.setBgmMood('lobby');
    }
  }, [mode]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) soundEngine.playClick();
  };

  const handleToggleBgm = () => {
    const next = !bgmEnabled;
    setBgmEnabled(next);
    soundEngine.setBgmEnabled(next);
    soundEngine.playClick();
  };

  const handleSaveDefenseRecord = (entry: DefenseRankEntry) => {
    setDefenseRanks((prev) => [...prev, entry].sort((a, b) => b.score - a.score).slice(0, 30));
  };

  const handleSaveBattleRecord = (entry: BattleRankEntry) => {
    setBattleRanks((prev) => [entry, ...prev].slice(0, 20));
  };

  const handleResetRecords = () => {
    setDefenseRanks(INITIAL_DEFENSE_BENCHMARKS);
    setBattleRanks([]);
  };

  const openExplorerWith = (mission?: MissionConfig | null) => {
    setExplorerMission(mission ?? null);
    setExplorerOpen(true);
  };

  const switchMode = (nextMode: GameMode) => {
    soundEngine.playClick();
    setMode(nextMode);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#060B14] text-slate-100">
      {/* Top Bar (3-Zone Contract) */}
      <header className="sticky top-0 z-30 bg-[#060B14] border-b border-slate-800/80">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            onClick={() => switchMode('LOBBY')}
            className="text-sm sm:text-lg font-extrabold tracking-tight text-white font-display whitespace-nowrap shrink-0 cursor-pointer hover:text-cyan-300 transition-colors"
          >
            PROJECT APOLLONIUS 3D
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-400">
            <button
              onClick={() => switchMode('TUTORIAL')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'TUTORIAL' ? 'text-emerald-300 font-semibold' : ''
              }`}
            >
              3D 튜토리얼
            </button>
            <button
              onClick={() => switchMode('DEFENSE_3WAVE')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'DEFENSE_3WAVE' ? 'text-cyan-300 font-semibold' : ''
              }`}
            >
              3-WAVE 요격전
            </button>
            <button
              onClick={() => switchMode('SURVIVAL')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'SURVIVAL' ? 'text-emerald-300 font-semibold' : ''
              }`}
            >
              서바이벌
            </button>
            <button
              onClick={() => switchMode('BATTLE')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'BATTLE' ? 'text-amber-300 font-semibold' : ''
              }`}
            >
              1:1 배틀
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                openExplorerWith(null);
              }}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              3D 원리 실험실
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                setLeaderboardOpen(true);
              }}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              랭킹보드
            </button>
          </nav>

          {/* Zone 3: Sound Toggle + Primary Guide CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={handleToggleBgm}
              className={`px-2 sm:px-2.5 py-2 text-xs font-mono font-bold border rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                bgmEnabled && !muted
                  ? 'bg-cyan-950/50 border-cyan-500/40 text-cyan-300 hover:border-cyan-400'
                  : 'bg-[#0B1220] border-slate-800 text-slate-500 hover:text-slate-300'
              }`}
              aria-label={bgmEnabled ? '배경음악 끄기' : '배경음악 켜기'}
              title={bgmEnabled ? '배경음악 끄기' : '배경음악 켜기'}
            >
              <Music className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{bgmEnabled && !muted ? 'BGM ON' : 'BGM OFF'}</span>
            </button>
            <button
              onClick={handleToggleMute}
              className="p-2 text-slate-400 hover:text-white bg-[#0B1220] border border-slate-800 rounded-lg transition-colors cursor-pointer"
              aria-label={muted ? '전체 음소거 해제' : '전체 음소거'}
              title={muted ? '전체 음소거 해제' : '전체 음소거'}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              )}
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                setGuideOpen(true);
              }}
              className="px-2.5 sm:px-3.5 py-2 text-xs font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">10초 룰 가이드</span>
              <span className="sm:hidden">가이드</span>
            </button>
          </div>
        </div>

        {/* Mobile Quick Navigation Strip (Lobby only so combat gets full viewport) */}
        {mode === 'LOBBY' && (
          <nav className="lg:hidden border-t border-slate-800/70 bg-[#070D18] px-3 py-1.5 flex items-center gap-2 overflow-x-auto text-xs font-medium text-slate-300">
            <button
              onClick={() => switchMode('TUTORIAL')}
              className="px-2.5 py-1.5 rounded-md bg-[#0B1220] border border-slate-800 text-emerald-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              3D 튜토리얼
            </button>
            <button
              onClick={() => switchMode('DEFENSE_3WAVE')}
              className="px-2.5 py-1.5 rounded-md bg-[#0B1220] border border-slate-800 text-cyan-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              3-WAVE 요격전
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                openExplorerWith(null);
              }}
              className="px-2.5 py-1.5 rounded-md bg-[#0B1220] border border-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              3D 원리 실험실
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                setLeaderboardOpen(true);
              }}
              className="px-2.5 py-1.5 rounded-md bg-[#0B1220] border border-slate-800 text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              랭킹보드
            </button>
          </nav>
        )}
      </header>

      {/* Top Mission Banner (desktop/tablet only so mobile 3D arena gets full screen height) */}
      <div className="hidden sm:block bg-[#0B1220] border-b border-slate-800/70">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <Crosshair className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              3D 작전 목표: 기지(<strong className="text-cyan-300 font-mono">B</strong>)와 적 드론(
              <strong className="text-rose-400 font-mono">A</strong>)에 대해{' '}
              <strong className="text-emerald-300 font-mono">BP : AP = 2 : 1</strong> 원 궤적 위에 포탑 3기를
              배치하고 미사일 공세를 막아내라.
            </span>
          </div>
          <div className="text-slate-400 font-mono hidden md:block">
            3D 미사일 요격 디펜스 · 수학 캠프 에디션
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1">
        {mode === 'LOBBY' && (
          <div className="relative overflow-hidden">
            {/* Subtle cyber-radar background grid & atmospheric glow */}
            <div
              className="pointer-events-none absolute inset-0 opacity-25"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(34,211,238,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(34,211,238,0.12) 1px, transparent 1px)',
                backgroundSize: '44px 44px',
              }}
            />
            <div className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[780px] h-[360px] bg-cyan-500/10 blur-3xl rounded-full" />

            <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-11 space-y-8">
              {/* Hero */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
                <div className="lg:col-span-8 space-y-3.5">
                  <div className="text-xs font-mono text-cyan-400 font-semibold tracking-wider">
                    3D HOLOGRAM INTERCEPT DEFENSE · BP : AP = 2 : 1
                  </div>
                  <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.12] [text-wrap:balance]">
                    3D 미사일 요격 디펜스:
                    <span className="block text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-emerald-300 to-sky-400">
                      아폴로니우스 결계를 전개하라
                    </span>
                  </h1>
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                    전장에 그려지는 <strong className="text-emerald-300">초록 아폴로니우스 2:1 원</strong> 위에
                    포탑 3기를 손쉽게 배치해 결계를 펼치세요! 1분마다 진형이 이동하며 미사일이{' '}
                    <strong className="text-amber-300">1발 → 2발 → 3발</strong>로 거세집니다. 퀴즈 상점에서
                    오직 수학 문제로만 얻는 크레딧(TC)으로 핵폭탄·수소폭탄까지 제압하세요.
                  </p>
                </div>

                {/* Right Tactical Spec Readout Box */}
                <div className="lg:col-span-4 bg-[#0B1220] border border-cyan-500/30 rounded-xl p-4 space-y-2.5 font-mono text-xs shadow-xl shadow-cyan-950/30">
                  <div className="flex items-center justify-between text-cyan-300 font-bold border-b border-slate-800 pb-2">
                    <span>TACTICAL BRIEFING</span>
                    <span className="text-emerald-400">SYSTEM READY</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400">핵심 방정식</span>
                    <span className="text-emerald-300 font-bold">BP : AP = 2 : 1</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400">전장 가이드</span>
                    <span>초록 원 궤적 + 스냅 보조</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400">공세 진화</span>
                    <span className="text-amber-300">1분 이동 · 1→2→3연발 + 핵폭탄</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400">경제 시스템</span>
                    <span className="text-cyan-300">100% 수학 퀴즈 크레딧</span>
                  </div>
                </div>
              </section>

              {/* 4 Game Mode Cards */}
              <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {/* 1. 3-WAVE Defense */}
                <div className="bg-[#0B1220] border border-slate-800 hover:border-cyan-400/60 rounded-xl p-5 flex flex-col justify-between gap-5 transition-all hover:-translate-y-0.5 shadow-lg shadow-black/30">
                  <div className="space-y-2.5">
                    <div className="text-xs text-cyan-400 font-mono font-semibold">01 · 메인 디펜스 (약 3분)</div>
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                      <Shield className="w-5 h-5 text-cyan-400 shrink-0" />
                      <span>3-WAVE 요격전</span>
                    </h2>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      1분마다 바뀌는 좌표에서 1→3연발 미사일과 핵·수소폭탄 공세를 막아내고 적 드론
                      기함을 격추하세요.
                    </p>
                  </div>
                  <button
                    onClick={() => switchMode('DEFENSE_3WAVE')}
                    className="w-full py-2.5 px-4 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-sm rounded-lg transition-colors cursor-pointer"
                  >
                    3-WAVE 출격
                  </button>
                </div>

                {/* 2. ENDLESS Survival */}
                <div className="bg-[#0B1220] border border-slate-800 hover:border-emerald-400/60 rounded-xl p-5 flex flex-col justify-between gap-5 transition-all hover:-translate-y-0.5 shadow-lg shadow-black/30">
                  <div className="space-y-2.5">
                    <div className="text-xs text-emerald-400 font-mono font-semibold">02 · 무한 생존</div>
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                      <Flame className="w-5 h-5 text-emerald-400 shrink-0" />
                      <span>ENDLESS 서바이벌</span>
                    </h2>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      점점 빨라지는 3연발 폭격과 핵·수소폭탄 세례! 퀴즈 상점의 궤도 폭격·나노 수리·MK-III
                      포탑으로 끝없이 버티세요.
                    </p>
                  </div>
                  <button
                    onClick={() => switchMode('SURVIVAL')}
                    className="w-full py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm rounded-lg transition-colors cursor-pointer"
                  >
                    서바이벌 시작
                  </button>
                </div>

                {/* 3. 1:1 Booth Battle */}
                <div className="bg-[#0B1220] border border-slate-800 hover:border-amber-400/60 rounded-xl p-5 flex flex-col justify-between gap-5 transition-all hover:-translate-y-0.5 shadow-lg shadow-black/30">
                  <div className="space-y-2.5">
                    <div className="text-xs text-amber-400 font-mono font-semibold">03 · 동일 시드 점수 대결</div>
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                      <Swords className="w-5 h-5 text-amber-400 shrink-0" />
                      <span>1:1 부스 배틀</span>
                    </h2>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      두 도전자가 완전히 동일한 웨이브 좌표로 대결해 [격추 수 + 남은 기지 HP + 클리어 점수]
                      합산으로 승부합니다.
                    </p>
                  </div>
                  <button
                    onClick={() => switchMode('BATTLE')}
                    className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm rounded-lg transition-colors cursor-pointer"
                  >
                    1:1 대결 개시
                  </button>
                </div>

                {/* 4. 3D Tutorial */}
                <div className="bg-[#0B1220] border border-slate-800 hover:border-slate-500 rounded-xl p-5 flex flex-col justify-between gap-5 transition-all hover:-translate-y-0.5 shadow-lg shadow-black/30">
                  <div className="space-y-2.5">
                    <div className="text-xs text-slate-400 font-mono font-semibold">04 · AI 교관 APOLLO</div>
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                      <GraduationCap className="w-5 h-5 text-cyan-300 shrink-0" />
                      <span>3D 튜토리얼</span>
                    </h2>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      2:1 내분점 → 외분점 → 2D/3D 자취 발견 → 3D 결계 전개 요격까지 4단계 훈련 후 바로
                      본 게임에 진입합니다.
                    </p>
                  </div>
                  <button
                    onClick={() => switchMode('TUTORIAL')}
                    className="w-full py-2.5 px-4 bg-[#111A2E] hover:bg-slate-800 border border-slate-700 text-cyan-300 font-bold text-sm rounded-lg transition-colors cursor-pointer"
                  >
                    4단계 훈련 시작
                  </button>
                </div>
              </section>

            {/* Secondary Utilities Row */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-800/80">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  openExplorerWith(null);
                }}
                className="p-4 bg-[#0B1220] hover:bg-[#111A2E] border border-slate-800 rounded-xl flex items-center gap-3.5 text-left transition-colors cursor-pointer"
              >
                <Compass className="w-6 h-6 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-white">3D 원리 실험실</div>
                  <div className="text-xs text-slate-400 mt-0.5">3D 원·구를 회전하며 BP = 2×AP 검증</div>
                </div>
              </button>

              <button
                onClick={() => {
                  soundEngine.playClick();
                  setLeaderboardOpen(true);
                }}
                className="p-4 bg-[#0B1220] hover:bg-[#111A2E] border border-slate-800 rounded-xl flex items-center gap-3.5 text-left transition-colors cursor-pointer"
              >
                <Trophy className="w-6 h-6 text-amber-400 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-white">부스 로컬 랭킹보드</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    3-WAVE / 서바이벌 / 1:1 배틀 명예의 전당
                  </div>
                </div>
              </button>

              <button
                onClick={() => {
                  soundEngine.playClick();
                  setGuideOpen(true);
                }}
                className="p-4 bg-[#0B1220] hover:bg-[#111A2E] border border-slate-800 rounded-xl flex items-center gap-3.5 text-left transition-colors cursor-pointer"
              >
                <BookOpen className="w-6 h-6 text-cyan-400 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-white">10초 컷 전술 룰 가이드</div>
                  <div className="text-xs text-slate-400 mt-0.5">마우스 회전·줌 및 요격 핵심 규칙</div>
                </div>
              </button>
            </section>
            </div>
          </div>
        )}

        {mode === 'TUTORIAL' && (
          <Tutorial3D
            onStartDefense={() => switchMode('DEFENSE_3WAVE')}
            onStartSurvival={() => switchMode('SURVIVAL')}
            onStartBattle={() => switchMode('BATTLE')}
            onOpenExplorer={() => openExplorerWith(null)}
            onBackToLobby={() => switchMode('LOBBY')}
          />
        )}

        {(mode === 'DEFENSE_3WAVE' || mode === 'SURVIVAL' || mode === 'BATTLE') && (
          <DefenseGame
            key={mode}
            mode={mode}
            onSaveDefenseRecord={handleSaveDefenseRecord}
            onSaveBattleRecord={handleSaveBattleRecord}
            onOpenExplorer={(m) => openExplorerWith(m)}
            onBackToLobby={() => switchMode('LOBBY')}
          />
        )}
      </main>

      <GuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
      <Explorer3DModal
        open={explorerOpen}
        initialMission={explorerMission}
        onClose={() => setExplorerOpen(false)}
      />
      <LeaderboardModal
        open={leaderboardOpen}
        defenseRanks={defenseRanks}
        battleRanks={battleRanks}
        onResetRecords={handleResetRecords}
        onClose={() => setLeaderboardOpen(false)}
      />
    </div>
  );
}
