import { PilotId } from '../types/game';

export interface PilotCharacter {
  id: PilotId;
  name: string;
  codename: string;
  role: string;
  accentColor: string;
  portraitUrl: string;
  perkTitle: string;
  perkDesc: string;
  // Gameplay modifiers
  startCoins: number;
  maxHp: number;
  waveHealBonus: number;
  rangeBonus: number;
  fireRateMult: number; // < 1 means faster reload
  salvoDmgBonus: number;
  quizCoinMult: number;
  lines: {
    start: string;
    intercept: string;
    salvoHit: string;
    miss: string;
    victory: string;
  };
  briefing: [string, string, string];
}

export const PILOT_CHARACTERS: PilotCharacter[] = [
  {
    id: 'arin',
    name: '아린',
    codename: 'ARIN · AEGIS-01',
    role: '에이스 레이더 지휘관',
    accentColor: '#22D3EE',
    portraitUrl: '/src/assets/images/pilot_arin_1795619747136.jpg',
    perkTitle: '초정밀 레이더망',
    perkDesc: '포탑 사거리 +0.85칸 · 기본 방어막 +15 HP',
    startCoins: 0,
    maxHp: 115,
    waveHealBonus: 0,
    rangeBonus: 0.85,
    fireRateMult: 1.0,
    salvoDmgBonus: 0,
    quizCoinMult: 1.0,
    lines: {
      start: '전 구역 스캔 완료. 바닥에 그려진 초록 2:1 원 위에 포탑 3기를 세우세요!',
      intercept: '깔끔한 공중 요격! 적 미사일이 궤적을 못 벗어나네요.',
      salvoHit: '결계 공명 직격! 적 드론 장갑이 무너지고 있습니다.',
      miss: '좌표가 2:1에서 벗어났어요. 초록 원 궤적 위를 다시 노리세요!',
      victory: '완벽한 방어였습니다. 이 구역의 하늘은 우리가 지킵니다.',
    },
    briefing: [
      '전장 바닥에 빛나는 초록 아폴로니우스 2:1 원이 그려져 있습니다. 초록 원 위 원하는 3곳에 포탑을 배치하면 결계가 완성됩니다!',
      '포탑 3기가 모두 초록(OK)이 되면 [LOCK-ON & FIRE!]로 적 드론 A를 직격 타격하세요. 참고로 1분마다 적 위치가 이동하며 미사일이 1발 → 2발 → 3발로 늘어납니다.',
      '전술 크레딧(TC)은 상점에서 일차방정식 문제를 풀어야만 얻습니다! 핵폭탄은 EMP/ABM으로, 수소폭탄은 플라즈마 ABM으로만 막을 수 있으니 꼭 대비하세요.',
    ],
  },
  {
    id: 'kai',
    name: '카이',
    codename: 'KAI · BLAST-07',
    role: '고화력 병기 엔지니어',
    accentColor: '#F59E0B',
    portraitUrl: '/src/assets/images/pilot_kai_1795619746705.jpg',
    perkTitle: '고폭 미사일 탄두',
    perkDesc: '일제 사격 피해 +45 · 포탑 연사속도 +12%',
    startCoins: 0,
    maxHp: 100,
    waveHealBonus: 0,
    rangeBonus: 0,
    fireRateMult: 0.88,
    salvoDmgBonus: 45,
    quizCoinMult: 1.0,
    lines: {
      start: '크레딧은 퀴즈로 직접 버는 거야! 3발 동시 폭격 오기 전에 준비하자!',
      intercept: '펑! 불꽃놀이 제대로 터지는데?',
      salvoHit: '화끈한 직격탄! 내 미사일 위력 봤지?!',
      miss: '어이쿠, 내 미사일이 엉뚱한 데로 샜잖아! 좌표 다시 찍어!',
      victory: '최고의 폭파쇼였어! 다음엔 더 큰 드론 데려오라 그래!',
    },
    briefing: [
      '작전은 심플해! 바닥에 그려진 빛나는 초록 2:1 원 위에 포탑 3기를 찍어서 세우면 끝이야! 근처를 누르면 자동으로 원에 착 붙으니 편할 걸?',
      '3기가 다 정렬되면 [LOCK-ON & FIRE!] 버튼이나 스페이스바를 갈겨! 1분마다 좌표가 바뀌면서 미사일이 최대 3발씩 쏟아지니까 빠르게 재정비하자고.',
      '폭탄 요격할 크레딧은 오직 퀴즈 상점에서 일차방정식을 풀어야만 나온다! 핵폭탄엔 EMP, 수소폭탄엔 플라즈마 ABM 챙기는 거 절대 잊지 마!',
    ],
  },
  {
    id: 'luna',
    name: '루나',
    codename: 'LUNA · CALC-A',
    role: '천재 암산 전략가',
    accentColor: '#10B981',
    portraitUrl: '/src/assets/images/pilot_luna_1795619747717.jpg',
    perkTitle: '암산 크레딧 부스터',
    perkDesc: '퀴즈 전술 크레딧 보상 +40% · 연사속도 +6%',
    startCoins: 0,
    maxHp: 100,
    waveHealBonus: 0,
    rangeBonus: 0.25,
    fireRateMult: 0.94,
    salvoDmgBonus: 0,
    quizCoinMult: 1.4,
    lines: {
      start: '계산은 끝났어. 일차방정식 퀴즈로 크레딧 벌어 특수 요격탄부터 확보하자!',
      intercept: '정확한 궤도 계산. 오차율 0%에 수렴 중.',
      salvoHit: '완벽한 수치 해법이었어. 드론 장갑 붕괴 확인.',
      miss: '어라, 계산 실수? 잠깐 진정하고 비율을 다시 봐.',
      victory: '수학과 전략 앞에서는 어떤 드론도 살아남을 수 없지.',
    },
    briefing: [
      '기지 B까지 거리가 드론 A까지 거리의 2배가 되는 자취가 아폴로니우스 원이야. 바닥에 초록 원 가이드가 그려져 있으니 원 위 3곳에 배치해.',
      '포탑 3기가 정렬되면 [LOCK-ON & FIRE!]로 공중 미사일 일소 및 드론 직격! 1분마다 좌표가 바뀌고 1→2→3연발로 진화하니 주의해.',
      '크레딧은 퀴즈 상점에서 일차방정식·일차함수 문제를 맞혀야만 얻을 수 있어. 틀리면 1.5초 쿨타임이 걸리고, 문제 푸는 동안에도 미사일이 날아오니 침착하게!',
    ],
  },
  {
    id: 'apollo',
    name: '교관 APOLLO',
    codename: 'APOLLO · AI-CMD',
    role: '철벽 방위 AI 사령관',
    accentColor: '#38BDF8',
    portraitUrl: '/src/assets/images/pilot_apollo_1795619748200.jpg',
    perkTitle: '철벽 방어막 프로토콜',
    perkDesc: '최대 기지 HP 135 · 웨이브 종료 시 추가 수리 +15 HP',
    startCoins: 0,
    maxHp: 135,
    waveHealBonus: 15,
    rangeBonus: 0.2,
    fireRateMult: 1.0,
    salvoDmgBonus: 0,
    quizCoinMult: 1.1,
    lines: {
      start: '1분마다 위치가 이동하니 빠르게 초록 2:1 원 위에 포탑 3기를 배치하라!',
      intercept: '좋은 반사신경이다. 콤보를 계속 유지하라.',
      salvoHit: '교과서적인 아폴로니우스 결계 타격이다!',
      miss: '생도 시절로 돌아가고 싶은가? 초록 원 위를 똑바로 찍어라!',
      victory: '훌륭하다. 너는 이미 정예 요격 사령관 자격을 증명했다.',
    },
    briefing: [
      '제1수칙: 전장 바닥에 그려진 초록 아폴로니우스 2:1 원 위에 포탑 3기를 배치하라. (초록 마커 2곳은 핵심 기준점이다)',
      '제2수칙: 3기 정렬 후 [LOCK-ON & FIRE!]로 적 드론 A를 타격하라. 1분마다 진형이 이동하며 동시 발사 수가 최대 3발까지 증가한다.',
      '제3수칙: 특수 병기(EMP·플라즈마 ABM)와 강화에 필요한 크레딧은 퀴즈 상점의 일차방정식 풀이를 통해서만 보급된다. 핵·수소폭탄 경보에 즉각 대응하라!',
    ],
  },
];

export function getPilotById(id: PilotId): PilotCharacter {
  return PILOT_CHARACTERS.find((p) => p.id === id) ?? PILOT_CHARACTERS[0];
}
