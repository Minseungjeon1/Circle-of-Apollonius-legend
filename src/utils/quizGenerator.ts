import { QuizQuestion } from '../types/game';

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function nonZero(min: number, max: number, fallback = 2): number {
  const v = randInt(min, max);
  return v === 0 ? fallback : v;
}

function fmtSigned(n: number): string {
  return n >= 0 ? `+ ${n}` : `- ${Math.abs(n)}`;
}

function fmtCoeffX(a: number): string {
  if (a === 1) return 'x';
  if (a === -1) return '-x';
  return `${a}x`;
}

function shuffleChoices(correctVal: number | string, distractors: Array<number | string>): {
  choices: string[];
  correctIndex: number;
} {
  const uniqueSet = new Set<string>([String(correctVal)]);
  for (const d of distractors) {
    if (String(d) !== String(correctVal)) {
      uniqueSet.add(String(d));
    }
    if (uniqueSet.size >= 4) break;
  }
  let guard = 0;
  while (uniqueSet.size < 4 && guard < 30) {
    guard++;
    const fallback =
      typeof correctVal === 'number'
        ? correctVal + randInt(-6, 6)
        : `${randInt(-8, 8)}`;
    uniqueSet.add(String(fallback));
  }
  const arr = Array.from(uniqueSet);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return {
    choices: arr,
    correctIndex: arr.indexOf(String(correctVal)),
  };
}

/**
 * Balanced Linear Equation Generator (slightly stepped-up mental math, still fast in real-time)
 */
function generateLinearEquation(): QuizQuestion {
  const type = randInt(0, 3);

  if (type === 0) {
    // 1. 2-step equation with broader integer & sign range: ax + b = c
    const a = [-4, -3, -2, 3, 4, 5, 6, 7][randInt(0, 7)];
    const xAns = nonZero(-6, 9, 3);
    const b = nonZero(-12, 12, 5);
    const c = a * xAns + b;

    const { choices, correctIndex } = shuffleChoices(xAns, [
      xAns + 1,
      xAns - 1,
      xAns + 2,
      -xAns,
    ]);

    return {
      id: `Q-EQ-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      category: '일차방정식 심화',
      prompt: `일차방정식을 푸세요:\n${fmtCoeffX(a)} ${fmtSigned(b)} = ${c}`,
      choices,
      correctIndex,
      explanation: `${fmtCoeffX(a)} = ${c - b} ⟹ x = ${xAns}`,
      rewardCredits: 48,
    };
  }

  if (type === 1) {
    // 2. Variables on both sides with negative values allowed: ax + b = cx + d
    const c = [-2, -1, 1, 2, 3][randInt(0, 4)];
    const a = c + randInt(2, 5);
    const xAns = nonZero(-5, 8, 3);
    const b = nonZero(-9, 9, 4);
    const d = (a - c) * xAns + b;

    const { choices, correctIndex } = shuffleChoices(xAns, [
      xAns + 1,
      xAns - 1,
      -xAns,
      xAns + 2,
    ]);

    return {
      id: `Q-EQ-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      category: '일차방정식 심화',
      prompt: `일차방정식의 해 x를 구하세요:\n${fmtCoeffX(a)} ${fmtSigned(b)} = ${fmtCoeffX(c)} ${fmtSigned(d)}`,
      choices,
      correctIndex,
      explanation: `이항하면 ${a - c}x = ${d - b} ⟹ x = ${xAns}`,
      rewardCredits: 50,
    };
  }

  if (type === 2) {
    // 3. Single parenthesis with 2x inside or extra constant: a(2x + b) = c  OR  a(x + b) + m = c
    if (Math.random() < 0.5) {
      const a = [2, 3, 4][randInt(0, 2)];
      const xAns = nonZero(-4, 7, 3);
      const b = nonZero(-5, 5, 3);
      const c = a * (2 * xAns + b);

      const { choices, correctIndex } = shuffleChoices(xAns, [
        xAns + 1,
        xAns - 1,
        -xAns,
        xAns + 2,
      ]);

      return {
        id: `Q-EQ-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        category: '일차방정식 심화',
        prompt: `괄호가 있는 일차방정식을 푸세요:\n${a}(2x ${fmtSigned(b)}) = ${c}`,
        choices,
        correctIndex,
        explanation: `2x ${fmtSigned(b)} = ${2 * xAns + b} ⟹ 2x = ${2 * xAns} ⟹ x = ${xAns}`,
        rewardCredits: 52,
      };
    }

    const a = [2, 3, 4][randInt(0, 2)];
    const xAns = nonZero(-5, 7, 4);
    const b = nonZero(-6, 6, 2);
    const m = nonZero(-7, 7, 3);
    const c = a * (xAns + b) + m;

    const { choices, correctIndex } = shuffleChoices(xAns, [
      xAns + 1,
      xAns - 1,
      -xAns,
      xAns + 2,
    ]);

    return {
      id: `Q-EQ-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      category: '일차방정식 심화',
      prompt: `일차방정식의 해 x를 구하세요:\n${a}(x ${fmtSigned(b)}) ${fmtSigned(m)} = ${c}`,
      choices,
      correctIndex,
      explanation: `${a}(x ${fmtSigned(b)}) = ${c - m} ⟹ x ${fmtSigned(b)} = ${xAns + b} ⟹ x = ${xAns}`,
      rewardCredits: 52,
    };
  }

  // 4. Single-fraction equation with coefficient on x: (a*x + b) / p = k
  const p = randInt(2, 4);
  const a = [2, 3][randInt(0, 1)];
  const xAns = nonZero(-4, 8, 3);
  const k = nonZero(-4, 7, 4);
  const b = p * k - a * xAns;

  const { choices, correctIndex } = shuffleChoices(xAns, [
    xAns + 1,
    xAns - 1,
    xAns + 2,
    -xAns,
  ]);

  return {
    id: `Q-EQ-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    category: '일차방정식 심화',
    prompt: `일차방정식을 푸세요:\n(${fmtCoeffX(a)} ${fmtSigned(b)}) / ${p} = ${k}`,
    choices,
    correctIndex,
    explanation: `양변에 ${p}를 곱하면 ${fmtCoeffX(a)} ${fmtSigned(b)} = ${p * k} ⟹ ${a}x = ${a * xAns} ⟹ x = ${xAns}`,
    rewardCredits: 54,
  };
}

/**
 * Balanced Linear Function & Intersection Generator (slightly stepped-up)
 */
function generateLinearFunction(): QuizQuestion {
  const type = randInt(0, 3);

  if (type === 0) {
    // 1. Evaluate y = ax + b at negative/positive x = t
    const a = [-4, -3, -2, 2, 3, 4][randInt(0, 5)];
    const b = nonZero(-8, 9, 3);
    const t = nonZero(-3, 5, 3);
    const yAns = a * t + b;

    const { choices, correctIndex } = shuffleChoices(yAns, [
      yAns + 2,
      yAns - 2,
      yAns + a,
      -yAns,
    ]);

    return {
      id: `Q-FN-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      category: '일차함수 · 교점',
      prompt: `일차함수 y = ${fmtCoeffX(a)} ${fmtSigned(b)} 에서 x = ${t} 일 때,\ny 의 값은?`,
      choices,
      correctIndex,
      explanation: `x = ${t} 대입 시 y = ${a}×(${t}) ${fmtSigned(b)} = ${yAns}`,
      rewardCredits: 48,
    };
  }

  if (type === 1) {
    // 2. Sum of x-intercept and y-intercept OR find x-intercept
    const a = [-4, -3, -2, 2, 3, 4][randInt(0, 5)];
    const xInt = nonZero(-6, 6, 3);
    const b = -a * xInt;
    const ans = xInt + b;

    const { choices, correctIndex } = shuffleChoices(ans, [
      xInt,
      b,
      -ans,
      ans + 2,
    ]);

    return {
      id: `Q-FN-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      category: '일차함수 · 교점',
      prompt: `일차함수 y = ${fmtCoeffX(a)} ${fmtSigned(b)} 의\n(x절편) + (y절편) 의 값은?`,
      choices,
      correctIndex,
      explanation: `x절편 = ${xInt}, y절편 = ${b} ⟹ 합 = ${ans}`,
      rewardCredits: 52,
    };
  }

  if (type === 2) {
    // 3. Find slope a when y = ax + b passes through (p, q)
    const aAns = [-3, -2, 2, 3, 4][randInt(0, 4)];
    const p = nonZero(-4, 5, 3);
    const b = nonZero(-7, 7, 4);
    const q = aAns * p + b;

    const { choices, correctIndex } = shuffleChoices(aAns, [
      -aAns,
      aAns + 1,
      aAns - 1,
      aAns + 2,
    ]);

    return {
      id: `Q-FN-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      category: '일차함수 · 교점',
      prompt: `일차함수 y = ax ${fmtSigned(b)} 의 그래프가 점 (${p}, ${q})를 지날 때,\n상수 a 의 값은?`,
      choices,
      correctIndex,
      explanation: `(${p}, ${q}) 대입 시 ${q} = ${p}a ${fmtSigned(b)} ⟹ ${p}a = ${q - b} ⟹ a = ${aAns}`,
      rewardCredits: 50,
    };
  }

  // 4. Intersection x-coordinate of two lines: y = a1x + b1 and y = a2x + b2
  const a2 = [-2, -1, 1, 2][randInt(0, 3)];
  const a1 = a2 + randInt(2, 4);
  const xAns = nonZero(-4, 6, 3);
  const b1 = nonZero(-6, 6, 2);
  const yVal = a1 * xAns + b1;
  const b2 = yVal - a2 * xAns;

  const { choices, correctIndex } = shuffleChoices(xAns, [
    xAns + 1,
    xAns - 1,
    -xAns,
    xAns + 2,
  ]);

  return {
    id: `Q-FN-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    category: '일차함수 · 교점',
    prompt: `두 직선 y = ${fmtCoeffX(a1)} ${fmtSigned(b1)} 와 y = ${fmtCoeffX(a2)} ${fmtSigned(b2)} 가 만나는 점의\nx좌표는?`,
    choices,
    correctIndex,
    explanation: `${fmtCoeffX(a1)} ${fmtSigned(b1)} = ${fmtCoeffX(a2)} ${fmtSigned(b2)} ⟹ ${a1 - a2}x = ${b2 - b1} ⟹ x = ${xAns}`,
    rewardCredits: 54,
  };
}

export function generateRandomQuiz(preferred?: 'eq' | 'func'): QuizQuestion {
  const pickEq = preferred ? preferred === 'eq' : Math.random() < 0.6;
  return pickEq ? generateLinearEquation() : generateLinearFunction();
}
