import type {
  ExerciseAttempt,
  SavedWord,
  SceneProgress,
  UserProfile,
} from '../types';

const KEYS = {
  profile: 'dt_profile_v2',
  vocab: 'dt_vocab_v2',
  progress: 'dt_progress_v2',
  attempts: 'dt_attempts_v2',
} as const;

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function sanitizeId(raw: string): string {
  return raw
    .toLocaleLowerCase('tr-TR')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80) || `id_${Date.now()}`;
}

export const DEFAULT_PROFILE: UserProfile = {
  name: 'O‘quvchi',
  level: 'B1',
  dailyGoalMinutes: 15,
  points: 0,
  streak: 1,
  lastActiveDate: todayIsoDate(),
  uiLang: 'uz',
  preferredSubMode: 'both',
  autoPauseCheckpoints: true,
  bookmarks: ['sahane-hayatim'],
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota failures
  }
}

export function loadProfile(): UserProfile {
  const saved = readJson<Partial<UserProfile>>(KEYS.profile, {});
  return {
    ...DEFAULT_PROFILE,
    ...saved,
    bookmarks: Array.isArray(saved.bookmarks) ? saved.bookmarks : DEFAULT_PROFILE.bookmarks,
  };
}

export function saveProfile(profile: UserProfile): void {
  writeJson(KEYS.profile, profile);
}

export function loadSavedWords(): SavedWord[] {
  const data = readJson<SavedWord[]>(KEYS.vocab, []);
  return Array.isArray(data) ? data : [];
}

export function saveSavedWords(words: SavedWord[]): void {
  writeJson(KEYS.vocab, words);
}

export function loadProgressMap(): Record<string, SceneProgress> {
  const data = readJson<Record<string, SceneProgress>>(KEYS.progress, {});
  return data && typeof data === 'object' ? data : {};
}

export function saveProgressMap(map: Record<string, SceneProgress>): void {
  writeJson(KEYS.progress, map);
}

export function loadAttempts(): ExerciseAttempt[] {
  const data = readJson<ExerciseAttempt[]>(KEYS.attempts, []);
  return Array.isArray(data) ? data : [];
}

export function saveAttempts(attempts: ExerciseAttempt[]): void {
  writeJson(KEYS.attempts, attempts.slice(0, 200));
}

export function computeNextStreak(profile: UserProfile): { streak: number; lastActiveDate: string } {
  const today = todayIsoDate();
  if (profile.lastActiveDate === today) {
    return { streak: Math.max(1, profile.streak), lastActiveDate: today };
  }
  const prev = new Date(`${profile.lastActiveDate}T00:00:00Z`).getTime();
  const curr = new Date(`${today}T00:00:00Z`).getTime();
  const diffDays = Math.round((curr - prev) / (24 * 3600 * 1000));
  if (diffDays === 1) {
    return { streak: profile.streak + 1, lastActiveDate: today };
  }
  return { streak: 1, lastActiveDate: today };
}
