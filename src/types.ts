export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';

export type ContentKind = 'series' | 'movie';

export type DifficultyKey = 'easy' | 'medium' | 'hard';

export type UiLang = 'uz' | 'tr';

export type RouteKey = 'home' | 'levels' | 'watch' | 'vocabulary' | 'stats';

export type SubtitleMode = 'both' | 'tr' | 'uz' | 'off';

export interface SubtitleSegment {
  id: string;
  start: number;
  end: number;
  speaker?: string;
  tr: string;
  uz: string;
}

export type ExerciseType =
  | 'listening'
  | 'fill_blank'
  | 'multiple_choice'
  | 'order_dialogue'
  | 'who_said'
  | 'meaning'
  | 'true_false'
  | 'vocabulary'
  | 'complete_sentence'
  | 'word_order'
  | 'dictation'
  | 'matching';

export interface MatchingPair {
  tr: string;
  uz: string;
}

export interface ExerciseQuestion {
  id: string;
  type: ExerciseType;
  /** Subtitle segment index after which video automatically pauses */
  triggerSegmentIndex?: number;
  promptUz: string;
  sentenceTr?: string;
  options?: string[];
  correctIndex?: number;
  answerText?: string;
  wordBank?: string[];
  orderedLines?: string[];
  pairs?: MatchingPair[];
  explanationUz: string;
  approved: boolean;
}

export interface ContentItem {
  id: string;
  title: string;
  kind: ContentKind;
  genre: string;
  year: number;
  level: CefrLevel;
  difficulty: DifficultyKey;
  durationMinutes: number;
  descriptionUz: string;
  descriptionTr: string;
  posterUrl: string;
  bannerUrl: string;
  featured: boolean;
  published: boolean;
  vocabTopics: string[];
  isCustom?: boolean;
  createdAt?: string;
}

export interface SceneItem {
  id: string;
  contentId: string;
  season?: number;
  episode?: number;
  title: string;
  summaryUz: string;
  level: CefrLevel;
  difficulty: DifficultyKey;
  durationSeconds: number;
  sourceType: 'mp4' | 'audio' | 'youtube' | 'embed';
  sourceUrl: string;
  posterUrl?: string;
  youtubeId?: string;
  embeddable?: boolean;
  subtitles: SubtitleSegment[];
  transcript: string;
  exercises: ExerciseQuestion[];
  published: boolean;
  isCustom?: boolean;
  createdAt?: string;
}

export interface SavedWord {
  id: string;
  turkish: string;
  uzbek: string;
  exampleTr: string;
  exampleUz: string;
  pronunciation?: string;
  partOfSpeech?: string;
  level: CefrLevel;
  contentId?: string;
  sceneId?: string;
  status: 'new' | 'learning' | 'learned';
  reviewCount: number;
  nextReviewAt: string;
  addedAt: string;
}

export interface SceneProgress {
  sceneId: string;
  contentId: string;
  watchedSeconds: number;
  durationSeconds: number;
  completed: boolean;
  bestScore: number;
  attemptsCount: number;
  lastWatchedAt: string;
  completedCheckpoints?: string[];
}

export interface ExerciseAttempt {
  id: string;
  sceneId: string;
  contentId: string;
  level: CefrLevel;
  difficulty: DifficultyKey;
  correctCount: number;
  totalCount: number;
  scorePercent: number;
  durationSeconds: number;
  createdAt: string;
}

export interface UserProfile {
  name: string;
  level: CefrLevel;
  dailyGoalMinutes: number;
  points: number;
  streak: number;
  lastActiveDate: string;
  uiLang: UiLang;
  preferredSubMode: SubtitleMode;
  autoPauseCheckpoints: boolean;
  bookmarks: string[];
}

export interface AiExplanationResult {
  turkish: string;
  uzbek: string;
  pronunciation?: string;
  partOfSpeech?: string;
  root?: string;
  suffixes?: string;
  grammarExplanation: string;
  exampleTr?: string;
  exampleUz?: string;
}
