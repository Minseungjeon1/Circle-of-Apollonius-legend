import React, { useMemo, useState } from 'react';
import { ArrowRight, Camera, CheckCircle2, Compass, Crosshair, RotateCcw, Rocket, ShieldAlert, Swords, Timer } from 'lucide-react';
import { getPilotById } from '../data/characters';
import { CameraPreset, Point, Turret, TutorialStep } from '../types/game';
import { createTutorialMission, evaluatePoint, formatCoord, getDistance, isTooCloseToExisting } from '../utils/math';
import { soundEngine } from '../utils/sound';
import { Arena3D } from './Arena3D';
import { PilotAvatar } from './PilotAvatar';

interface Tutorial3DProps {
  onStartDefense: () => void;
  onStartSurvival: () => void;
  onStartBattle: () => void;
  onOpenExplorer: () => void;
  onBackToLobby: () => void;
}

const APOLLO_STEPS: Record<
  TutorialStep,
  { badge: string; title: string; message: string; hint: string }
> = {
  1: {
    badge: 'STEP 1 / 4 · 2:1 내분점 포착',
    title: '선분 BA를 2 : 1로 가르는 첫 번째 포탑!',
    message:
      '생도, 3D 홀로그램 전장에 온 것을 환영한다. 기지 B(-3, 0)와 적 드론 A(3, 0) 사이에서 BP : AP = 2 : 1이 되는 지점(내분점)에 첫 번째 요격 포탑을 세워라!',
    hint: '초록색 3D 링이 빛나는 좌표 (1, 0)을 클릭/터치하세요. (드래그로 3D 회전 가능)',
  },
  2: {
    badge: 'STEP 2 / 4 · 2:1 외분점 포착',
    title: '드론 A 너머 바깥쪽에도 2 : 1 지점이 있다!',
    message:
      '정확하다! BP = 4, AP = 2로 2:1이지. 하지만 선분 BA의 연장선 바깥쪽에도 B까지의 거리가 A까지의 거리의 2배가 되는 점(외분점)이 있다. A에서 오른쪽으로 6칸 더 나가라!',
    hint: '초록색 3D 링이 표시된 외분점 좌표 (9, 0)을 클릭하세요.',
  },
  3: {
    badge: 'STEP 3 / 4 · 2D/3D 자취 발견',
    title: '내분점과 외분점을 지름으로 하는 원!',
    message:
      '좋다! (1, 0)과 (9, 0)을 지름의 양 끝으로 하는 원 위의 모든 점이 BP : AP = 2 : 1을 만족한다. 중심 (5, 0), 반지름 4인 푸른 궤적 위(예: (5, 4) 또는 (5, -4))에 세 번째 포탑을 세워라!',
    hint: '바닥의 푸른 원 궤적 위 원하는 지점 아무 곳이나 클릭해 3번째 포탑을 완성하세요.',
  },
  4: {
    badge: 'STEP 4 / 4 · 3D 결계 전개 & 요격',
    title: '아폴로니우스 에너지 결계 준비 완료! 발사하라!',
    message:
      '포탑 3기가 2:1 원 위에 완벽히 정렬되었다! 이제 LOCK-ON & FIRE! 버튼을 눌러 3D 에너지 결계를 솟아오르게 하고 적 드론 A를 공중 폭파하라!',
    hint: '하단의 LOCK-ON & FIRE! 버튼을 누르세요.',
  },
  5: {
    badge: '3D TRAINING COMPLETE',
    title: '적 드론 공중 폭파! 실전 투입 준비 완료',
    message:
      '완벽한 요격이었다, 생도! 실전에서는 적 드론이 기지 B를 향해 미사일을 쏟아붓는다. 2:1 원 위에 포탑을 세우고 일차방정식·일차함수 퀴즈로 코인을 벌어 상점에서 포탑을 풀강해 보라!',
    hint: '아래 버튼으로 바로 실전 모드에 출격하세요.',
  },
};

export const Tutorial3D: React.FC<Tutorial3DProps> = ({
  onStartDefense,
  onStartSurvival,
  onStartBattle,
  onOpenExplorer,
  onBackToLobby,
}) => {
  const mission = useMemo(() => createTutorialMission(), []);
  const apolloPilot = useMemo(() => getPilotById('apollo'), []);
  const [step, setStep] = useState<TutorialStep>(1);
  const [turrets, setTurrets] = useState<Turret[]>([]);
  const [scannerEnabled, setScannerEnabled] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('ACTION_3D');
  const [salvoRequestId, setSalvoRequestId] = useState(0);
  const [firingBusy, setFiringBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{ pt: Point | null; ratio: number | null }>({
    pt: null,
    ratio: null,
  });

  const script = APOLLO_STEPS[step];

  const handleGridClick = (pt: Point) => {
    setFeedback(null);
    if (step === 1) {
      if (getDistance(pt, mission.apollonius.internal) <= 0.5) {
        soundEngine.playPinPlace(0, true);
        setTurrets([
          { id: 'tut-1', x: 1, y: 0, status: 'on_circle', ratio: 2.0, distError: 0, cooldown: 0 },
        ]);
        setStep(2);
      } else {
        soundEngine.playMiss();
        const ev = evaluatePoint(pt, mission.A, mission.B);
        setFeedback(
          `${formatCoord(pt)}의 비율은 ${ev.ratio.toFixed(2)} : 1이다. 내분점 (1, 0)을 클릭해보라.`
        );
      }
      return;
    }

    if (step === 2) {
      if (getDistance(pt, mission.apollonius.external) <= 0.5) {
        soundEngine.playPinPlace(1, true);
        setTurrets((prev) => [
          ...prev,
          { id: 'tut-2', x: 9, y: 0, status: 'on_circle', ratio: 2.0, distError: 0, cooldown: 0 },
        ]);
        setStep(3);
      } else {
        soundEngine.playMiss();
        const ev = evaluatePoint(pt, mission.A, mission.B);
        setFeedback(
          `${formatCoord(pt)}의 비율은 ${ev.ratio.toFixed(2)} : 1이다. 외분점 (9, 0)을 클릭해보라.`
        );
      }
      return;
    }

    if (step === 3) {
      const err = isTooCloseToExisting(pt, turrets, mission.A, mission.B);
      if (err) {
        soundEngine.playMiss();
        setFeedback(err);
        return;
      }
      const ev = evaluatePoint(pt, mission.A, mission.B);
      if (ev.isOnCircle) {
        soundEngine.playPinPlace(2, true);
        setTurrets((prev) => [
          ...prev,
          {
            id: 'tut-3',
            x: pt.x,
            y: pt.y,
            status: 'on_circle',
            ratio: ev.ratio,
            distError: ev.distError,
            cooldown: 0,
          },
        ]);
        setStep(4);
      } else {
        soundEngine.playMiss();
        setFeedback(
          `${formatCoord(pt)}의 비율은 ${ev.ratio.toFixed(2)} : 1이다! 푸른 원 궤적 위(예: (5, 4))를 클릭하라.`
        );
      }
    }
  };

  const handleFire = () => {
    if (step !== 4 || firingBusy) return;
    setFiringBusy(true);
    setSalvoRequestId((id) => id + 1);
  };

  const handleSalvoResult = (success: boolean) => {
    setFiringBusy(false);
    if (success) {
      soundEngine.playVictory();
      setStep(5);
    }
  };

  const handleReset = () => {
    soundEngine.playClick();
    setStep(1);
    setTurrets([]);
    setFiringBusy(false);
    setFeedback(null);
  };

  return (
    <div className="relative w-full h-[calc(100dvh-58px)] sm:h-[calc(100dvh-104px)] min-h-[460px] overflow-hidden bg-[#060B14]">
      <Arena3D
        mission={mission}
        turrets={turrets}
        scannerEnabled={scannerEnabled}
        cameraPreset={cameraPreset}
        simulationActive={false}
        overdriveActive={false}
        enemyFireInterval={5}
        enemyMissileSpeed={0.1}
        salvoRequestId={salvoRequestId}
        tutorialStep={step}
        onGridClick={handleGridClick}
        onCursorHover={(pt, ratio) => setHoverInfo({ pt, ratio })}
        onMissileIntercepted={() => {}}
        onBaseHit={() => {}}
        onSalvoResult={handleSalvoResult}
      />

      {/* Top Step Progress Strip */}
      <div className="absolute top-2 left-2 right-2 sm:top-3 sm:left-3 sm:right-3 z-20 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 bg-[#0B1220]/92 border border-slate-700/80 rounded-xl text-[11px] sm:text-xs font-mono">
          {[1, 2, 3, 4].map((s) => (
            <div
              key={s}
              className={`px-2 sm:px-2.5 py-1 rounded flex items-center gap-1 ${
                step > s
                  ? 'bg-emerald-950/60 text-emerald-300'
                  : step === s
                  ? 'bg-cyan-950/70 text-cyan-200 font-bold border border-cyan-500/40'
                  : 'text-slate-500'
              }`}
            >
              {step > s ? <CheckCircle2 className="w-3.5 h-3.5" /> : <span>0{s}</span>}
              <span className="hidden sm:inline">
                {s === 1 ? '내분점' : s === 2 ? '외분점' : s === 3 ? '2D/3D 원' : '결계 요격'}
              </span>
            </div>
          ))}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={() => {
              soundEngine.playClick();
              setCameraPreset((p) => (p === 'ACTION_3D' ? 'TOP_VIEW' : 'ACTION_3D'));
            }}
            className="px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs bg-[#0B1220]/92 border border-slate-700 text-slate-200 rounded-lg inline-flex items-center gap-1 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5 text-cyan-400" />
            <span>{cameraPreset === 'ACTION_3D' ? '탑뷰' : '3D 뷰'}</span>
          </button>
          <button
            onClick={() => {
              soundEngine.playClick();
              setScannerEnabled((v) => !v);
            }}
            className="px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs bg-[#0B1220]/92 border border-slate-700 text-emerald-300 rounded-lg cursor-pointer"
          >
            스캐너 {scannerEnabled ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={handleReset}
            className="px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs bg-[#0B1220]/92 border border-slate-700 text-slate-300 hover:text-white rounded-lg inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">초기화</span>
          </button>
          <button
            onClick={() => {
              soundEngine.playClick();
              onBackToLobby();
            }}
            className="px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs bg-[#0B1220]/92 border border-slate-700 text-slate-400 hover:text-white rounded-lg cursor-pointer"
          >
            로비
          </button>
        </div>
      </div>

      {/* Bottom Unified APOLLO Instructor Dock */}
      <div className="absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(920px,96vw)] max-h-[44dvh] overflow-y-auto sm:max-h-none bg-[#0B1220]/94 border border-slate-700/80 rounded-xl p-3 sm:p-4 shadow-2xl space-y-2.5 sm:space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3 flex-1">
            <PilotAvatar pilot={apolloPilot} sizeClass="w-12 h-12 mt-0.5" />
            <div className="space-y-1 flex-1">
              <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 font-semibold">
                <span>AI 전술 교관 APOLLO</span>
                <span className="text-slate-600">·</span>
                <span>{script.badge}</span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-white">{script.title}</h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{script.message}</p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-cyan-200">
                <Crosshair className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>{script.hint}</span>
              </div>
              {feedback && (
                <div className="px-3 py-1.5 bg-rose-950/60 border border-rose-500/40 rounded text-xs text-rose-200 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>{feedback}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 font-mono text-xs tabular-nums">
            <div className="px-3 py-1.5 bg-[#070D18] border border-slate-800 rounded text-slate-200">
              {hoverInfo.pt
                ? `${formatCoord(hoverInfo.pt)}${
                    scannerEnabled && hoverInfo.ratio !== null
                      ? ` · ${hoverInfo.ratio.toFixed(2)}:1`
                      : ''
                  }`
                : 'A(3,0) · B(-3,0)'}
            </div>
            <div className="text-emerald-400 font-bold">포탑 {turrets.length} / 3 배치</div>
          </div>
        </div>

        {step === 4 && (
          <button
            onClick={handleFire}
            disabled={firingBusy}
            className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-extrabold text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer"
          >
            <Rocket className="w-4 h-4" />
            <span>{firingBusy ? '3D 아폴로니우스 결계 전개 및 요격 중...' : 'LOCK-ON & FIRE!'}</span>
          </button>
        )}

        {step === 5 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <button
              onClick={() => {
                soundEngine.playClick();
                onStartDefense();
              }}
              className="py-2.5 px-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Timer className="w-3.5 h-3.5" />
              <span>3-WAVE 요격전</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                onStartSurvival();
              }}
              className="py-2.5 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>서바이벌 도전</span>
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                onStartBattle();
              }}
              className="py-2.5 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Swords className="w-3.5 h-3.5" />
              <span>1:1 부스 배틀</span>
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                onOpenExplorer();
              }}
              className="py-2.5 px-3 bg-[#111A2E] hover:bg-slate-800 border border-slate-700 text-emerald-300 font-semibold text-xs rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>3D 원리 실험실</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
