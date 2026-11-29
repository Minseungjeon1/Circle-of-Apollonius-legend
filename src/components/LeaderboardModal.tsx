import React, { useState } from 'react';
import { RotateCcw, Trophy, X } from 'lucide-react';
import { BattleRankEntry, DefenseRankEntry } from '../types/game';
import { soundEngine } from '../utils/sound';

interface LeaderboardModalProps {
  open: boolean;
  defenseRanks: DefenseRankEntry[];
  battleRanks: BattleRankEntry[];
  onResetRecords: () => void;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  open,
  defenseRanks,
  battleRanks,
  onResetRecords,
  onClose,
}) => {
  const [tab, setTab] = useState<'DEFENSE_3WAVE' | 'SURVIVAL' | 'BATTLE'>('DEFENSE_3WAVE');
  const [confirmReset, setConfirmReset] = useState(false);

  if (!open) return null;

  const filteredDefense = defenseRanks
    .filter((r) => r.mode === tab)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-modal-title"
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-[#0B1220] border border-slate-700/80 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-400" />
            <div>
              <h2 id="leaderboard-modal-title" className="text-lg font-bold text-slate-100">
                부스 로컬 랭킹보드
              </h2>
              <p className="text-xs text-slate-400">
                3-WAVE 요격전, 서바이벌, 1:1 배틀 최고 기록이 브라우저에 저장됩니다
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              soundEngine.playClick();
              setConfirmReset(false);
              onClose();
            }}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-[#070D18] border border-slate-800 rounded-lg">
            <button
              onClick={() => {
                soundEngine.playClick();
                setTab('DEFENSE_3WAVE');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                tab === 'DEFENSE_3WAVE'
                  ? 'bg-slate-800 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              3-WAVE 요격전
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                setTab('SURVIVAL');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                tab === 'SURVIVAL'
                  ? 'bg-slate-800 text-emerald-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              ENDLESS 서바이벌
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                setTab('BATTLE');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                tab === 'BATTLE'
                  ? 'bg-slate-800 text-amber-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              1:1 부스 배틀
            </button>
          </div>

          {!confirmReset ? (
            <button
              onClick={() => {
                soundEngine.playClick();
                setConfirmReset(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-400 hover:text-rose-300 border border-slate-800 rounded-md cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>기록 초기화</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-rose-300">초기화할까요?</span>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onResetRecords();
                  setConfirmReset(false);
                }}
                className="px-2.5 py-1 text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white rounded cursor-pointer"
              >
                확인
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1 text-xs bg-slate-800 text-slate-300 rounded cursor-pointer"
              >
                취소
              </button>
            </div>
          )}
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {tab !== 'BATTLE' ? (
            filteredDefense.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                아직 등록된 기록이 없습니다. 첫 번째 최고 점수를 기록해 보세요!
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs text-slate-400">
                      <th className="py-2.5 pr-3 font-medium">순위</th>
                      <th className="py-2.5 px-3 font-medium">콜사인</th>
                      <th className="py-2.5 px-3 font-medium">등급</th>
                      <th className="py-2.5 px-3 font-medium">웨이브 · 격추</th>
                      <th className="py-2.5 px-3 font-medium">스캐너</th>
                      <th className="py-2.5 pl-3 font-medium text-right">총점</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-sm">
                    {filteredDefense.map((entry, idx) => (
                      <tr key={entry.id} className="hover:bg-slate-800/30">
                        <td className="py-3 pr-3 font-mono tabular-nums text-slate-300">{idx + 1}위</td>
                        <td className="py-3 px-3 font-medium text-slate-100">
                          {entry.callsign}
                          {entry.isInstructor && (
                            <span className="ml-2 text-[11px] text-slate-400">· 기준</span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-cyan-300">{entry.grade}</td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-300">
                          W{entry.waveReached} · {entry.kills}기
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-400">
                          {entry.scannerUsed ? 'ON' : 'OFF(하드코어)'}
                        </td>
                        <td className="py-3 pl-3 text-right font-mono tabular-nums font-bold text-emerald-400">
                          {entry.score.toLocaleString()}점
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : battleRanks.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              아직 1:1 부스 배틀 전적이 없습니다. 두 도전자가 같은 조건으로 승부해 보세요!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs text-slate-400">
                    <th className="py-2.5 pr-3 font-medium">승자</th>
                    <th className="py-2.5 px-3 font-medium">도전자</th>
                    <th className="py-2.5 px-3 font-medium">스캐너</th>
                    <th className="py-2.5 pl-3 font-medium text-right">점수 대결</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {battleRanks.slice(0, 10).map((b) => (
                    <tr key={b.id} className="hover:bg-slate-800/30">
                      <td className="py-3 pr-3 font-semibold text-emerald-300">{b.winner}</td>
                      <td className="py-3 px-3 text-slate-400">{b.loser}</td>
                      <td className="py-3 px-3 text-xs text-slate-400">
                        {b.scannerUsed ? 'ON' : 'OFF'}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono tabular-nums text-cyan-300">
                        {b.winnerScore.toLocaleString()} vs {b.loserScore.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
