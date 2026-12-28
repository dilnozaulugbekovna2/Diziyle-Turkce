export interface DictationTokenDiff {
  expected: string;
  actual?: string;
  status: 'correct' | 'typo' | 'missing' | 'extra';
}

export interface DictationCheckResult {
  accuracyPercent: number;
  correctCount: number;
  totalCount: number;
  tokens: DictationTokenDiff[];
}

function normalizeTrWord(raw: string): string {
  return raw
    .toLocaleLowerCase('tr-TR')
    .replace(/[^a-zçğıöşüâîû0-9]/g, '')
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function checkDictationAgainstReference(
  userInput: string,
  referenceText: string,
): DictationCheckResult {
  const refWords = referenceText
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => normalizeTrWord(w).length > 0);
  const userWords = userInput
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => normalizeTrWord(w).length > 0);

  if (!refWords.length) {
    return { accuracyPercent: 0, correctCount: 0, totalCount: 0, tokens: [] };
  }

  const tokens: DictationTokenDiff[] = [];
  let correctCount = 0;
  let userCursor = 0;

  for (let i = 0; i < refWords.length; i++) {
    const expected = refWords[i];
    const normExp = normalizeTrWord(expected);
    const actual = userWords[userCursor];

    if (!actual) {
      tokens.push({ expected, status: 'missing' });
      continue;
    }

    const normAct = normalizeTrWord(actual);
    if (normExp === normAct) {
      tokens.push({ expected, actual, status: 'correct' });
      correctCount += 1;
      userCursor += 1;
      continue;
    }

    // Look ahead one word in case learner inserted an extra word
    const nextUser = userWords[userCursor + 1];
    if (nextUser && normalizeTrWord(nextUser) === normExp) {
      tokens.push({ expected: '', actual, status: 'extra' });
      tokens.push({ expected, actual: nextUser, status: 'correct' });
      correctCount += 1;
      userCursor += 2;
      continue;
    }

    const dist = levenshtein(normExp, normAct);
    const maxLen = Math.max(normExp.length, normAct.length);
    if (maxLen > 0 && dist <= (maxLen <= 4 ? 1 : 2)) {
      tokens.push({ expected, actual, status: 'typo' });
      correctCount += 0.5;
    } else {
      tokens.push({ expected, actual, status: 'missing' });
    }
    userCursor += 1;
  }

  while (userCursor < userWords.length) {
    tokens.push({ expected: '', actual: userWords[userCursor], status: 'extra' });
    userCursor += 1;
  }

  const accuracyPercent = Math.round((correctCount / refWords.length) * 100);
  return {
    accuracyPercent,
    correctCount: Math.round(correctCount),
    totalCount: refWords.length,
    tokens,
  };
}
