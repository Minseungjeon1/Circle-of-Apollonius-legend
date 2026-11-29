import React from 'react';
import {
  Calculator,
  Clock,
  Crosshair,
  MousePointerClick,
  Radiation,
  Rocket,
  X,
} from 'lucide-react';
import { soundEngine } from '../utils/sound';

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
}

export const GuideModal: React.FC<GuideModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
    >
      <div className="w-full max-w-4xl max-h-[92dvh] flex flex-col bg-[#0B1220] border border-slate-700/90 rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 shrink-0">
          <div>
            <div className="text-xs font-mono text-cyan-400 font-semibold">
              COMPLETE TACTICAL RULEBOOK · 초보자 안내 &amp; 상세 규칙
            </div>
            <h2 id="guide-modal-title" className="text-lg sm:text-xl font-bold text-white mt-0.5">
              PROJECT APOLLONIUS 3D 상세 룰 가이드
            </h2>
          </div>
          <button
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {/* 1. Core Math Principle & Beginner How-To */}
          <div className="p-4 sm:p-5 bg-[#070D18] border border-emerald-500/35 rounded-xl space-y-3">
            <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm sm:text-base">
              <Crosshair className="w-4 h-4 shrink-0" />
              <span>1. 핵심 수학 원리: 아폴로니우스의 원 (BP : AP = 2 : 1)</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              아군 기지 <strong className="text-cyan-300 font-mono">B</strong>까지의 거리가 적 드론{' '}
              <strong className="text-rose-400 font-mono">A</strong>까지의 거리의{' '}
              <strong className="text-white">정확히 2배 (BP = 2 × AP)</strong>가 되는 점들을 모두 모으면,
              선분 AB의 <strong className="text-emerald-300">2:1 내분점</strong>과{' '}
              <strong className="text-emerald-300">2:1 외분점</strong>을 지름의 양 끝으로 하는 하나의 원이 만들어집니다.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 bg-[#111A2E] border border-slate-800 rounded-lg">
                <div className="font-bold text-emerald-300">① 초록 2:1 원 가이드</div>
                <p className="text-slate-400 mt-1 leading-relaxed">
                  전투가 시작되면 바닥에 <strong className="text-emerald-300">초록색 아폴로니우스 원</strong>과 기준 마커 2개가 자동 표시됩니다.
                </p>
              </div>
              <div className="p-3 bg-[#111A2E] border border-slate-800 rounded-lg">
                <div className="font-bold text-cyan-300">② 원 위 3곳에 포탑 배치</div>
                <p className="text-slate-400 mt-1 leading-relaxed">
                  초록 원 위 원하는 3곳을 터치/클릭하세요! 원 근처를 누르면 <strong className="text-slate-200">스냅 보조</strong>로 손쉽게 원 위에 배치됩니다.
                </p>
              </div>
              <div className="p-3 bg-[#111A2E] border border-slate-800 rounded-lg">
                <div className="font-bold text-rose-300">③ 잘못 놓았을 때 회수</div>
                <p className="text-slate-400 mt-1 leading-relaxed">
                  원 밖(붉은색)에 놓인 포탑은 사거리와 연사력이 크게 떨어집니다. 포탑을{' '}
                  <strong className="text-slate-200">다시 터치/클릭하면 즉시 회수</strong>되어 재설치할 수 있습니다.
                </p>
              </div>
            </div>
          </div>

          {/* 2. Combat, Volley Escalation & 1-Min Relocation */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-[#111A2E] border border-slate-800 rounded-xl space-y-2.5">
              <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm">
                <Rocket className="w-4 h-4 shrink-0" />
                <span>2. 자동 요격 &amp; LOCK-ON 일제 사격</span>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4">
                <li>
                  2:1 원 위에 놓인 초록 포탑은 사거리 안으로 진입하는 <strong className="text-white">일반 적 미사일</strong>을
                  자동으로 조준해 요격합니다.
                </li>
                <li>
                  포탑 <strong className="text-emerald-300">3기 모두</strong> 원 위에 배치되면{' '}
                  <strong className="text-emerald-300">LOCK-ON &amp; FIRE!</strong>(또는 Spacebar)가 활성화됩니다.
                </li>
                <li>
                  발사 시 3D 아폴로니우스 에너지 결계가 솟아오르며 공중의 일반 미사일을 일소하고 적 드론 A의 장갑을 크게 깎습니다.
                </li>
                <li>
                  미사일 요격으로 <strong className="text-amber-300">OVERDRIVE 100%</strong>가 차면 발동해 10초간
                  판정 범위 확대 + 연사 2배 + 쿨타임 초기화를 얻을 수 있습니다.
                </li>
              </ul>
            </div>

            <div className="p-4 bg-[#111A2E] border border-slate-800 rounded-xl space-y-2.5">
              <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
                <Clock className="w-4 h-4 shrink-0" />
                <span>3. 1분 위치 이동 &amp; 1→3연발 공세 진화</span>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4">
                <li>
                  전투 시작 시 적 드론은 한 번에 <strong className="text-white">1발</strong>씩 미사일을 발사합니다.
                </li>
                <li>
                  <strong className="text-amber-300">1분(60초)마다</strong> 적 드론 A와 기지 B가 새로운 좌표로 이동하며,
                  동시 발사 수가 <strong className="text-amber-300">1발 → 2발 → 3발</strong>로 늘어납니다.
                </li>
                <li>
                  위치가 바뀌면 기존 포탑이 초기화되므로, 새로 나타난 초록 마커 2개와 3번째 좌표를 다시 빠르게 잡아야 합니다.
                </li>
                <li>
                  동시 <strong className="text-emerald-300">3발 단계</strong>에 도달하면 진형이 고정되어 더 이상 이동하지 않습니다.
                </li>
              </ul>
            </div>
          </div>

          {/* 3. Heavy Bombs & Live Quiz Shop */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-[#111A2E] border border-rose-500/35 rounded-xl space-y-2.5">
              <div className="flex items-center gap-2 text-rose-300 font-bold text-sm">
                <Radiation className="w-4 h-4 text-amber-400 shrink-0" />
                <span>4. 특수 위협: 핵폭탄 &amp; 수소폭탄</span>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4">
                <li>
                  <strong className="text-amber-300">핵폭탄 (주황색 회전 탄두)</strong>과{' '}
                  <strong className="text-fuchsia-300">수소폭탄 (보라색 대형 탄두)</strong>은 일반 포탑과 결계로{' '}
                  <strong className="text-rose-300">절대 막을 수 없습니다.</strong>
                </li>
                <li>
                  <strong>핵폭탄</strong>: 상점의 <strong className="text-amber-300">전술 EMP 요격탄</strong> 또는{' '}
                  <strong className="text-fuchsia-300">플라즈마 ABM</strong>으로 요격 가능
                </li>
                <li>
                  <strong>수소폭탄</strong>: 오직 최상위 <strong className="text-fuchsia-300">극초음속 플라즈마 ABM</strong>으로만
                  공중 분해 가능 (피격 시 막대한 피해!)
                </li>
                <li>
                  요격탄을 보유 중이면 충돌 직전 자동 발동되며, 화면 상단 경보창 버튼으로 즉시 수동 발사할 수도 있습니다.
                </li>
              </ul>
            </div>

            <div className="p-4 bg-[#111A2E] border border-cyan-500/35 rounded-xl space-y-2.5">
              <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm">
                <Calculator className="w-4 h-4 shrink-0" />
                <span>5. 100% 실시간 수학 퀴즈 상점</span>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4">
                <li>
                  미사일 요격이나 웨이브 클리어로는 코인이 지급되지 않으며, 오직{' '}
                  <strong className="text-amber-300">퀴즈 상점</strong>에서 일차방정식·일차함수 문제를 맞혀야{' '}
                  전술 크레딧(TC)을 얻습니다.
                </li>
                <li>
                  문제를 틀리면 <strong className="text-rose-300">1.5초 오답 쿨타임</strong>이 걸리니 침착하게 풀어보세요!
                </li>
                <li>
                  <strong>주의:</strong> 문제를 푸는 동안에도 적 미사일은 멈추지 않고 계속 날아옵니다! 상점 상단의 기지 HP와 접근 경보를 확인하세요.
                </li>
                <li>
                  상점에서 <strong className="text-cyan-300">궤도 이온 폭격, 나노 자가 수리, 퀴즈 2배 부스터, 포탑 MK-III</strong> 등을 구매할 수 있습니다.
                </li>
              </ul>
            </div>
          </div>

          {/* 4. Controls Summary */}
          <div className="p-4 bg-[#070D18] border border-slate-800 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
            <div className="flex items-center gap-2 font-bold text-white">
              <MousePointerClick className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>기본 조작 요약</span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-slate-300">
              <span>[터치/클릭] 원 위 포탑 배치·회수</span>
              <span>[드래그] 3D 회전</span>
              <span>[핀치/휠] 확대/축소</span>
              <span>[Space] LOCK-ON &amp; FIRE!</span>
              <span>[탑뷰 버튼] 위에서 좌표 정밀 확인</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-800 bg-[#070D18] flex items-center justify-between gap-4 shrink-0">
          <span className="text-xs text-slate-400 hidden sm:inline">
            처음이시라면 로비의 [3D 튜토리얼] 4단계 훈련을 먼저 체험해 보는 것을 추천합니다!
          </span>
          <button
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="ml-auto px-6 py-2.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm rounded-lg transition-colors cursor-pointer"
          >
            브리핑 확인 완료
          </button>
        </div>
      </div>
    </div>
  );
};
