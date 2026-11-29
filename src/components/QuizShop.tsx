import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Clock,
  Coins,
  Crosshair,
  Flame,
  Heart,
  Radiation,
  Rocket,
  Shield,
  ShieldPlus,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { PilotCharacter } from '../data/characters';
import {
  InboundThreats,
  QuizQuestion,
  SpecialInventory,
  TemporaryBuffs,
  UpgradeLevels,
} from '../types/game';
import { generateRandomQuiz } from '../utils/quizGenerator';
import { soundEngine } from '../utils/sound';
import { PilotAvatar } from './PilotAvatar';

export type QuizShopItemId =
  | 'empItem'
  | 'abmItem'
  | 'orbitalStrike'
  | 'regenBuff'
  | 'maxHpBoost'
  | 'quizDoubleBuff'
  | 'turretTier'
  | 'fireRate'
  | 'radarRange'
  | 'salvoPower'
  | 'hyperFireBuff'
  | 'cryoShieldBuff'
  | 'repair'
  | 'overdrive';

interface QuizShopProps {
  open: boolean;
  pilot: PilotCharacter;
  tacticalCredits: number;
  baseHp: number;
  maxHp: number;
  overdriveGauge: number;
  upgrades: UpgradeLevels;
  buffs: TemporaryBuffs;
  inventory: SpecialInventory;
  inboundThreats: InboundThreats;
  wave: number;
  quizDoubleLeft: number;
  maxHpBoostLevel: number;
  isWaveBreak?: boolean;
  relocateNotice?: string | null;
  onEarnCredits: (amount: number, usedDoubleBooster: boolean) => void;
  onBuyItem: (item: QuizShopItemId, cost: number) => void;
  onFireCounter?: (kind: 'emp' | 'abm') => void;
  onClose: () => void;
}

const TURRET_TIER_COSTS = [200, 320];
const UPGRADE_COSTS = [140, 220, 310];
const SALVO_COSTS = [160, 240, 330];

const WRONG_ANSWER_COOLDOWN_SEC = 1.5;

export const QuizShop: React.FC<QuizShopProps> = ({
  open,
  pilot,
  tacticalCredits,
  baseHp,
  maxHp,
  overdriveGauge,
  upgrades,
  buffs,
  inventory,
  inboundThreats,
  wave,
  quizDoubleLeft,
  maxHpBoostLevel,
  isWaveBreak = false,
  relocateNotice = null,
  onEarnCredits,
  onBuyItem,
  onFireCounter,
  onClose,
}) => {
  const [quizFilter, setQuizFilter] = useState<'all' | 'eq' | 'func'>('all');
  const [question, setQuestion] = useState<QuizQuestion>(() => generateRandomQuiz());
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [wrongCooldownLeft, setWrongCooldownLeft] = useState(0);
  const [mobileTab, setMobileTab] = useState<'quiz' | 'shop'>('quiz');
  const [shopTab, setShopTab] = useState<'special' | 'buffs' | 'turrets'>('special');
  const [lastEarnedAmt, setLastEarnedAmt] = useState(0);

  useEffect(() => {
    if (open) {
      if (inboundThreats.nuke > 0 || inboundThreats.hBomb > 0) {
        setShopTab('special');
      }
      if (wrongCooldownLeft <= 0) {
        setSelectedIdx(null);
        setQuestion(
          generateRandomQuiz(quizFilter === 'all' ? undefined : quizFilter)
        );
      }
    }
  }, [open]);

  // Wrong answer penalty cooldown countdown
  useEffect(() => {
    if (!open || wrongCooldownLeft <= 0) return;
    const id = setInterval(() => {
      setWrongCooldownLeft((prev) => Math.max(0, Number((prev - 0.1).toFixed(1))));
    }, 100);
    return () => clearInterval(id);
  }, [open, wrongCooldownLeft]);

  if (!open) return null;

  const loadNextQuestion = (filterOverride?: 'all' | 'eq' | 'func') => {
    if (wrongCooldownLeft > 0) return;
    soundEngine.playClick();
    const f = filterOverride ?? quizFilter;
    setSelectedIdx(null);
    setQuestion(generateRandomQuiz(f === 'all' ? undefined : f));
  };

  const handleAnswer = (idx: number) => {
    if (selectedIdx !== null || wrongCooldownLeft > 0) return;
    setSelectedIdx(idx);
    if (idx === question.correctIndex) {
      soundEngine.playVictory();
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      const streakBonus = nextStreak >= 2 ? 12 : 0;
      const useDouble = quizDoubleLeft > 0;
      const earned = Math.round(
        (question.rewardCredits + streakBonus) * pilot.quizCoinMult * (useDouble ? 2 : 1)
      );
      setLastEarnedAmt(earned);
      onEarnCredits(earned, useDouble);
    } else {
      soundEngine.playMiss();
      setStreak(0);
      setWrongCooldownLeft(WRONG_ANSWER_COOLDOWN_SEC);
    }
  };

  const isCorrect = selectedIdx !== null && selectedIdx === question.correctIndex;

  const tierCost = upgrades.turretTier < 2 ? TURRET_TIER_COSTS[upgrades.turretTier] : null;
  const fireCost = upgrades.fireRate < 3 ? UPGRADE_COSTS[upgrades.fireRate] : null;
  const rangeCost = upgrades.radarRange < 3 ? UPGRADE_COSTS[upgrades.radarRange] : null;
  const salvoCost = upgrades.salvoPower < 3 ? SALVO_COSTS[upgrades.salvoPower] : null;

  const empCost = 140;
  const abmCost = 210;
  const orbitalCost = 230;
  const hyperBuffCost = 150;
  const cryoBuffCost = 165;
  const regenBuffCost = 155;
  const quizDoubleCost = 135;
  const repairCost = 130;
  const odCost = 180;
  const maxHpCost = maxHpBoostLevel < 3 ? 195 + maxHpBoostLevel * 45 : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quiz-shop-title"
    >
      <div className="w-full max-w-5xl max-h-[94dvh] flex flex-col bg-[#0B1220] border border-slate-700/90 rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <PilotAvatar pilot={pilot} sizeClass="w-11 h-11" />
            <div>
              <div className="text-xs font-mono text-cyan-400">
                {isWaveBreak
                  ? `WAVE ${wave - 1} 클리어 · 실시간 전투 진행 중 (미사일 이동 중!)`
                  : `실시간 전술 퀴즈 상점 · 문제 푸는 동안에도 미사일이 계속 날아옵니다!`}
              </div>
              <h2 id="quiz-shop-title" className="text-base sm:text-lg font-bold text-white">
                {pilot.name}의 전술 퀴즈 상점 (Tactical Credits)
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="px-2.5 py-1.5 bg-[#070D18] border border-slate-700 rounded-lg font-mono text-xs tabular-nums flex items-center gap-2">
              <Heart className="w-3.5 h-3.5 text-cyan-400" />
              <span className={baseHp <= 35 ? 'text-rose-400 font-bold' : 'text-slate-200 font-bold'}>
                {baseHp}/{maxHp}
              </span>
              {inboundThreats.normal + inboundThreats.nuke + inboundThreats.hBomb > 0 && (
                <span className="text-rose-400 font-bold">
                  · 접근 {inboundThreats.normal + inboundThreats.nuke + inboundThreats.hBomb}기
                </span>
              )}
            </div>
            {quizDoubleLeft > 0 && (
              <div className="px-2.5 py-1 bg-emerald-950/60 border border-emerald-500/50 rounded-lg font-mono text-xs font-bold text-emerald-300">
                TC 2배 부스터 ({quizDoubleLeft}회)
              </div>
            )}
            <div className="px-3.5 py-1.5 bg-amber-950/50 border border-amber-500/40 rounded-lg font-mono tabular-nums flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="text-sm font-extrabold text-amber-300">
                {tacticalCredits.toLocaleString()} TC
              </span>
            </div>
            <button
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer"
              aria-label="전장으로 복귀"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Relocation Notice inside Shop */}
        {relocateNotice && (
          <div className="px-5 py-2 bg-amber-950/75 border-b border-amber-500/50 flex items-center justify-between gap-2 text-xs text-amber-200 font-bold shrink-0">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{relocateNotice}</span>
            </div>
            <button
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold rounded cursor-pointer shrink-0"
            >
              전장 확인하기
            </button>
          </div>
        )}

        {/* Inbound Heavy Threat Warning inside Shop */}
        {(inboundThreats.nuke > 0 || inboundThreats.hBomb > 0) && (
          <div
            className={`px-5 py-3 border-b-2 flex flex-wrap items-center justify-between gap-3 text-sm shrink-0 ${
              inboundThreats.hBomb > 0
                ? 'bg-fuchsia-950/85 border-fuchsia-400 text-fuchsia-100'
                : 'bg-rose-950/85 border-amber-400 text-amber-100'
            }`}
          >
            <div className="flex items-center gap-2.5 font-extrabold">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
              <span>
                긴급 경보:
                {inboundThreats.nuke > 0 && ` 핵폭탄 ${inboundThreats.nuke}기`}
                {inboundThreats.hBomb > 0 && ` 수소폭탄 ${inboundThreats.hBomb}기`} 기지로 접근 중!
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {inboundThreats.nuke > 0 && inventory.empCount > 0 && onFireCounter && (
                <button
                  onClick={() => onFireCounter('emp')}
                  className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold rounded-lg cursor-pointer"
                >
                  즉시 EMP 발사 ({inventory.empCount})
                </button>
              )}
              {inventory.abmCount > 0 && onFireCounter && (
                <button
                  onClick={() => onFireCounter('abm')}
                  className="px-3 py-1.5 bg-fuchsia-500 hover:bg-fuchsia-400 text-white font-extrabold rounded-lg cursor-pointer"
                >
                  즉시 ABM 발사 ({inventory.abmCount})
                </button>
              )}
              <span className="font-mono font-bold text-amber-300">
                보유 EMP {inventory.empCount} · ABM {inventory.abmCount}
              </span>
            </div>
          </div>
        )}

        {/* Mobile Tab Switcher */}
        <div className="lg:hidden px-4 pt-3 flex gap-2 shrink-0">
          <button
            onClick={() => setMobileTab('quiz')}
            className={`flex-1 py-2 text-xs font-bold rounded-lg border cursor-pointer ${
              mobileTab === 'quiz'
                ? 'bg-cyan-950/60 border-cyan-500 text-cyan-200'
                : 'bg-[#070D18] border-slate-800 text-slate-400'
            }`}
          >
            퀴즈로 크레딧 획득
          </button>
          <button
            onClick={() => setMobileTab('shop')}
            className={`flex-1 py-2 text-xs font-bold rounded-lg border cursor-pointer ${
              mobileTab === 'shop'
                ? 'bg-amber-950/60 border-amber-500 text-amber-200'
                : 'bg-[#070D18] border-slate-800 text-slate-400'
            }`}
          >
            무기고 상점 ({tacticalCredits} TC)
          </button>
        </div>

        {/* Main 2-Column Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-y-auto">
          {/* Left: Harder Math Quiz + Wrong-Answer Cooldown */}
          <div
            className={`lg:col-span-6 p-5 space-y-4 border-b lg:border-b-0 lg:border-r border-slate-800 ${
              mobileTab === 'shop' ? 'hidden lg:block' : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-cyan-300">
                <Calculator className="w-4 h-4" />
                <span>전술 크레딧(TC) 획득 퀴즈</span>
              </div>

              <div className="flex items-center gap-1 p-0.5 bg-[#070D18] border border-slate-800 rounded-md text-[11px]">
                {(['all', 'eq', 'func'] as const).map((f) => (
                  <button
                    key={f}
                    disabled={wrongCooldownLeft > 0}
                    onClick={() => {
                      setQuizFilter(f);
                      loadNextQuestion(f);
                    }}
                    className={`px-2.5 py-1 rounded cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      quizFilter === f
                        ? 'bg-slate-800 text-white font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {f === 'all' ? '전체' : f === 'eq' ? '일차방정식' : '일차함수·교점'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span>분야: {question.category}</span>
              <span>
                보상: +
                {Math.round(
                  question.rewardCredits * pilot.quizCoinMult * (quizDoubleLeft > 0 ? 2 : 1)
                )}{' '}
                TC
                {streak >= 1 && <span className="text-emerald-400"> · {streak}연속 정답!</span>}
              </span>
            </div>

            <div className="p-5 bg-[#070D18] border border-slate-800 rounded-xl">
              <p className="text-base sm:text-lg font-bold text-white whitespace-pre-line leading-snug">
                {question.prompt}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {question.choices.map((choice, idx) => {
                const chosen = selectedIdx === idx;
                const isAns = idx === question.correctIndex;
                let btnStyle =
                  'bg-[#111A2E] hover:bg-slate-800 border-slate-700 text-slate-100';
                if (selectedIdx !== null) {
                  if (isAns) {
                    btnStyle = 'bg-emerald-950/60 border-emerald-500 text-emerald-200 font-bold';
                  } else if (chosen) {
                    btnStyle = 'bg-rose-950/60 border-rose-500 text-rose-200';
                  } else {
                    btnStyle = 'bg-[#0B1220] border-slate-800 text-slate-500';
                  }
                }

                return (
                  <button
                    key={idx}
                    onClick={() => handleAnswer(idx)}
                    disabled={selectedIdx !== null || wrongCooldownLeft > 0}
                    className={`py-3.5 px-4 rounded-lg border font-mono text-base font-bold transition-colors cursor-pointer disabled:cursor-default ${btnStyle}`}
                  >
                    {choice}
                  </button>
                );
              })}
            </div>

            {selectedIdx !== null && (
              <div className="space-y-3">
                <div
                  className={`p-3.5 rounded-lg border text-xs flex items-start gap-2.5 ${
                    isCorrect
                      ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                      : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
                  }`}
                >
                  {isCorrect ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <div className="font-bold">
                      {isCorrect
                        ? `정답! +${lastEarnedAmt} 전술 크레딧(TC) 획득!`
                        : `오답! 정답은 ${question.choices[question.correctIndex]} 입니다. (1.5초 쿨타임 적용)`}
                    </div>
                    <div className="text-slate-300 font-mono">{question.explanation}</div>
                  </div>
                </div>

                <button
                  onClick={() => loadNextQuestion()}
                  disabled={wrongCooldownLeft > 0}
                  className={`w-full py-2.5 px-4 font-bold text-sm rounded-lg flex items-center justify-center gap-2 transition-colors ${
                    wrongCooldownLeft > 0
                      ? 'bg-rose-950/50 border border-rose-500/40 text-rose-300 cursor-not-allowed'
                      : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 cursor-pointer'
                  }`}
                >
                  {wrongCooldownLeft > 0 ? (
                    <>
                      <Clock className="w-4 h-4" />
                      <span className="font-mono tabular-nums">
                        오답 쿨타임 대기 중 ({wrongCooldownLeft.toFixed(1)}s)
                      </span>
                    </>
                  ) : (
                    <>
                      <span>다음 문제로 크레딧 더 모으기</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Right: Special Counter-Weapons, Tactical Buffs & Upgraded Turrets */}
          <div
            className={`lg:col-span-6 p-5 space-y-3.5 ${
              mobileTab === 'quiz' ? 'hidden lg:block' : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
                <ShoppingBag className="w-4 h-4" />
                <span>전술 무기고 상점</span>
              </div>
              <div className="flex items-center gap-1 p-0.5 bg-[#070D18] border border-slate-800 rounded-md text-[11px]">
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setShopTab('special');
                  }}
                  className={`px-2.5 py-1 rounded cursor-pointer whitespace-nowrap ${
                    shopTab === 'special'
                      ? 'bg-slate-800 text-amber-300 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  특수 병기
                </button>
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setShopTab('buffs');
                  }}
                  className={`px-2.5 py-1 rounded cursor-pointer whitespace-nowrap ${
                    shopTab === 'buffs'
                      ? 'bg-slate-800 text-emerald-300 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  일시 버프·기지
                </button>
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setShopTab('turrets');
                  }}
                  className={`px-2.5 py-1 rounded cursor-pointer whitespace-nowrap ${
                    shopTab === 'turrets'
                      ? 'bg-slate-800 text-cyan-300 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  포탑 강화
                </button>
              </div>
            </div>

            {shopTab === 'special' && (
              <div className="space-y-2.5">
                {/* 1. EMP Counter-Bomb (Nuclear Bomb Counter) */}
                <div className="p-3.5 bg-[#111A2E] border border-amber-500/40 rounded-lg flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Radiation className="w-4 h-4 text-amber-400" />
                      <span>전술 EMP 요격탄 (핵폭탄 방어)</span>
                      <span className="text-xs font-mono text-amber-300">보유 {inventory.empCount}</span>
                    </div>
                    <p className="text-xs text-slate-400">
                      일반 포탑으로 막을 수 없는 <strong className="text-amber-300">적 핵폭탄</strong> 전용 요격탄 (자동/수동)
                    </p>
                  </div>
                  <button
                    onClick={() => onBuyItem('empItem', empCost)}
                    disabled={tacticalCredits < empCost}
                    className="px-3.5 py-2 rounded-lg font-mono text-xs font-bold bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {empCost} TC
                  </button>
                </div>

                {/* 2. Plasma ABM (Hydrogen Bomb + Nuclear Bomb Counter) */}
                <div className="p-3.5 bg-[#111A2E] border border-fuchsia-500/45 rounded-lg flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Sparkles className="w-4 h-4 text-fuchsia-400" />
                      <span>극초음속 플라즈마 ABM (수소폭탄 방어)</span>
                      <span className="text-xs font-mono text-fuchsia-300">보유 {inventory.abmCount}</span>
                    </div>
                    <p className="text-xs text-slate-400">
                      <strong className="text-fuchsia-300">수소폭탄</strong> 및 핵폭탄까지 완벽히 공중 분해하는 최상위 요격탄
                    </p>
                  </div>
                  <button
                    onClick={() => onBuyItem('abmItem', abmCost)}
                    disabled={tacticalCredits < abmCost}
                    className="px-3.5 py-2 rounded-lg font-mono text-xs font-bold bg-fuchsia-500 hover:bg-fuchsia-400 disabled:bg-slate-800 disabled:text-slate-500 text-white shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {abmCost} TC
                  </button>
                </div>

                {/* 3. NEW: Orbital Ion Strike */}
                <div className="p-3.5 bg-[#111A2E] border border-cyan-500/45 rounded-lg flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Zap className="w-4 h-4 text-cyan-400" />
                      <span>궤도 이온 폭격 (즉시 발사)</span>
                    </div>
                    <p className="text-xs text-slate-400">
                      위성 레이저로 적 드론 A에 <strong className="text-cyan-300">140 직격 피해</strong> + 공중 일반 미사일 전량 소멸
                    </p>
                  </div>
                  <button
                    onClick={() => onBuyItem('orbitalStrike', orbitalCost)}
                    disabled={tacticalCredits < orbitalCost}
                    className="px-3.5 py-2 rounded-lg font-mono text-xs font-bold bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {orbitalCost} TC
                  </button>
                </div>

                {/* 4. NEW: Quiz 2x Credit Booster */}
                <div className="p-3.5 bg-[#111A2E] border border-emerald-500/40 rounded-lg flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <TrendingUp className="w-4 h-4 text-emerald-400" />
                      <span>전술 연산 부스터 (퀴즈 3회 2배)</span>
                      {quizDoubleLeft > 0 && (
                        <span className="text-xs font-mono text-emerald-300">
                          남음 {quizDoubleLeft}회
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">
                      다음 수학 퀴즈 정답 3회의 TC 보상을 <strong className="text-emerald-300">2배</strong>로 증가
                    </p>
                  </div>
                  <button
                    onClick={() => onBuyItem('quizDoubleBuff', quizDoubleCost)}
                    disabled={tacticalCredits < quizDoubleCost}
                    className="px-3.5 py-2 rounded-lg font-mono text-xs font-bold bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {quizDoubleCost} TC
                  </button>
                </div>
              </div>
            )}

            {shopTab === 'buffs' && (
              <div className="space-y-2.5">
                {/* 1. Hyper Fire (20s) */}
                <div className="p-3.5 bg-[#111A2E] border border-rose-500/35 rounded-lg flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Flame className="w-4 h-4 text-rose-400" />
                      <span>초고속 과부하 버프 (20초)</span>
                      {buffs.hyperFireLeft > 0 && (
                        <span className="text-xs font-mono text-rose-300">
                          {buffs.hyperFireLeft.toFixed(0)}s 활성
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">20초간 포탑 연사 속도 2배 + 사거리 +1.2칸</p>
                  </div>
                  <button
                    onClick={() => onBuyItem('hyperFireBuff', hyperBuffCost)}
                    disabled={tacticalCredits < hyperBuffCost}
                    className="px-3.5 py-2 rounded-lg font-mono text-xs font-bold bg-rose-500 hover:bg-rose-400 disabled:bg-slate-800 disabled:text-slate-500 text-white shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {hyperBuffCost} TC
                  </button>
                </div>

                {/* 2. Cryo Shield (25s) */}
                <div className="p-3.5 bg-[#111A2E] border border-cyan-500/35 rounded-lg flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Shield className="w-4 h-4 text-cyan-400" />
                      <span>감속 방어막 버프 (25초)</span>
                      {buffs.cryoShieldLeft > 0 && (
                        <span className="text-xs font-mono text-cyan-300">
                          {buffs.cryoShieldLeft.toFixed(0)}s 활성
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">25초간 미사일 속도 35% 감속 · 피격 피해 대폭 경감</p>
                  </div>
                  <button
                    onClick={() => onBuyItem('cryoShieldBuff', cryoBuffCost)}
                    disabled={tacticalCredits < cryoBuffCost}
                    className="px-3.5 py-2 rounded-lg font-mono text-xs font-bold bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {cryoBuffCost} TC
                  </button>
                </div>

                {/* 3. NEW: Nano Regen Field (30s) */}
                <div className="p-3.5 bg-[#111A2E] border border-emerald-500/35 rounded-lg flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Heart className="w-4 h-4 text-emerald-400" />
                      <span>나노 자가 수리 필드 (30초)</span>
                      {buffs.regenLeft > 0 && (
                        <span className="text-xs font-mono text-emerald-300">
                          {buffs.regenLeft.toFixed(0)}s 활성
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">30초간 기지 HP 초당 +2 지속 회복 (최대 +60 HP)</p>
                  </div>
                  <button
                    onClick={() => onBuyItem('regenBuff', regenBuffCost)}
                    disabled={tacticalCredits < regenBuffCost}
                    className="px-3.5 py-2 rounded-lg font-mono text-xs font-bold bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {regenBuffCost} TC
                  </button>
                </div>

                {/* 4. NEW: Max HP Boost + Repair + Overdrive */}
                <div className="p-3.5 bg-[#111A2E] border border-sky-500/35 rounded-lg flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <ShieldPlus className="w-4 h-4 text-sky-400" />
                      <span>기지 장갑 증설 (+30 최대 HP)</span>
                      <span className="text-xs font-mono text-sky-300">Lv.{maxHpBoostLevel}/3</span>
                    </div>
                    <p className="text-xs text-slate-400">최대 기지 HP +30 영구 증설 + 즉시 +30 HP 회복</p>
                  </div>
                  <button
                    onClick={() => maxHpCost && onBuyItem('maxHpBoost', maxHpCost)}
                    disabled={!maxHpCost || tacticalCredits < maxHpCost}
                    className="px-3.5 py-2 rounded-lg font-mono text-xs font-bold bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {maxHpCost ? `${maxHpCost} TC` : 'MAX'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-3 bg-[#111A2E] border border-slate-800 rounded-lg flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                        <Heart className="w-3.5 h-3.5 text-emerald-400" />
                        <span>긴급 수리 +40 HP</span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {baseHp}/{maxHp}
                      </div>
                    </div>
                    <button
                      onClick={() => onBuyItem('repair', repairCost)}
                      disabled={tacticalCredits < repairCost || baseHp >= maxHp}
                      className="px-2.5 py-1.5 rounded-lg font-mono text-xs font-bold bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {baseHp >= maxHp ? 'FULL' : `${repairCost} TC`}
                    </button>
                  </div>

                  <div className="p-3 bg-[#111A2E] border border-slate-800 rounded-lg flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                        <Zap className="w-3.5 h-3.5 text-amber-400" />
                        <span>오버드라이브 100%</span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        현재 {Math.round(overdriveGauge)}%
                      </div>
                    </div>
                    <button
                      onClick={() => onBuyItem('overdrive', odCost)}
                      disabled={tacticalCredits < odCost || overdriveGauge >= 100}
                      className="px-2.5 py-1.5 rounded-lg font-mono text-xs font-bold bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {overdriveGauge >= 100 ? 'READY' : `${odCost} TC`}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {shopTab === 'turrets' && (
              <div className="space-y-2.5">
                {/* 1. Upgraded Turret Tier (MK-II / MK-III) */}
                <div className="p-3.5 bg-[#111A2E] border border-cyan-500/35 rounded-lg flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      <span>
                        업그레이드 포탑 ({upgrades.turretTier === 0 ? 'MK-I' : upgrades.turretTier === 1 ? 'MK-II 플라즈마' : 'MK-III 에이펙스'})
                      </span>
                      <span className="text-xs font-mono text-amber-300">
                        Lv.{upgrades.turretTier}/2
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      {upgrades.turretTier === 0
                        ? 'MK-II: 3D 포탑 외형 진화 + 요격 탄속·사거리·연사 강화'
                        : 'MK-III: 인근 일반 미사일까지 동시 요격하는 광역 스플래시'}
                    </p>
                  </div>
                  <button
                    onClick={() => tierCost && onBuyItem('turretTier', tierCost)}
                    disabled={!tierCost || tacticalCredits < tierCost}
                    className="px-3.5 py-2 rounded-lg font-mono text-xs font-bold bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {tierCost ? `${tierCost} TC` : 'MAX'}
                  </button>
                </div>

                {/* 2. Fire Rate */}
                <div className="p-3.5 bg-[#111A2E] border border-slate-800 rounded-lg flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Zap className="w-4 h-4 text-cyan-400" />
                      <span>포탑 연사 가속</span>
                      <span className="text-xs font-mono text-cyan-300">Lv.{upgrades.fireRate}/3</span>
                    </div>
                    <p className="text-xs text-slate-400">자동 요격 재장전 속도 +22% 영구 가속</p>
                  </div>
                  <button
                    onClick={() => fireCost && onBuyItem('fireRate', fireCost)}
                    disabled={!fireCost || tacticalCredits < fireCost}
                    className="px-3.5 py-2 rounded-lg font-mono text-xs font-bold bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {fireCost ? `${fireCost} TC` : 'MAX'}
                  </button>
                </div>

                {/* 3. Radar Range */}
                <div className="p-3.5 bg-[#111A2E] border border-slate-800 rounded-lg flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Crosshair className="w-4 h-4 text-emerald-400" />
                      <span>레이더 요격 반경</span>
                      <span className="text-xs font-mono text-emerald-300">Lv.{upgrades.radarRange}/3</span>
                    </div>
                    <p className="text-xs text-slate-400">포탑 자동 요격 반경 +0.85칸 영구 확장</p>
                  </div>
                  <button
                    onClick={() => rangeCost && onBuyItem('radarRange', rangeCost)}
                    disabled={!rangeCost || tacticalCredits < rangeCost}
                    className="px-3.5 py-2 rounded-lg font-mono text-xs font-bold bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {rangeCost ? `${rangeCost} TC` : 'MAX'}
                  </button>
                </div>

                {/* 4. Salvo Power */}
                <div className="p-3.5 bg-[#111A2E] border border-slate-800 rounded-lg flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Rocket className="w-4 h-4 text-rose-400" />
                      <span>결계 일제 사격 강화</span>
                      <span className="text-xs font-mono text-rose-300">Lv.{upgrades.salvoPower}/3</span>
                    </div>
                    <p className="text-xs text-slate-400">LOCK-ON 피해 +50 · 재사용 대기시간 -0.9초</p>
                  </div>
                  <button
                    onClick={() => salvoCost && onBuyItem('salvoPower', salvoCost)}
                    disabled={!salvoCost || tacticalCredits < salvoCost}
                    className="px-3.5 py-2 rounded-lg font-mono text-xs font-bold bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {salvoCost ? `${salvoCost} TC` : 'MAX'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Resume CTA */}
        <div className="px-5 py-3 border-t border-slate-800 bg-[#070D18] flex items-center justify-between gap-4 shrink-0">
          <span className="text-xs text-slate-400 hidden sm:inline">
            핵폭탄은 EMP/ABM으로, 수소폭탄은 극초음속 플라즈마 ABM으로만 요격할 수 있습니다!
          </span>
          <button
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="ml-auto px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm rounded-lg transition-colors cursor-pointer"
          >
            {isWaveBreak ? `WAVE ${wave} 출격하기!` : '전장으로 복귀'}
          </button>
        </div>
      </div>
    </div>
  );
};
