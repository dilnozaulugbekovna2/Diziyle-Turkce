import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  BookmarkPlus,
  CheckCircle2,
  Circle,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Subtitles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { WORD_LEXICON } from '../data/catalog';
import { checkDictationAgainstReference, type DictationCheckResult } from '../lib/dictation';
import { cleanWord, formatTime, tokenizeTurkish } from '../lib/subtitles';
import type {
  ContentItem,
  ExerciseQuestion,
  SavedWord,
  SceneItem,
  SubtitleMode,
  SubtitleSegment,
  UiLang,
} from '../types';
import { ExerciseRunner } from './ExerciseRunner';
import { InteractiveCheckpointCard } from './InteractiveCheckpointCard';
import { TurkishCharsBar } from './TurkishCharsBar';

interface VideoLearningPlayerProps {
  content: ContentItem;
  scene: SceneItem;
  uiLang: UiLang;
  initialSubMode: SubtitleMode;
  autoPauseDefault: boolean;
  savedWords: SavedWord[];
  completedCheckpoints: string[];
  isCompleted?: boolean;
  onToggleCompleted?: () => void;
  nextScene?: SceneItem | null;
  onSelectNextScene?: (sceneId: string) => void;
  onBack?: () => void;
  onSaveWord: (word: Omit<SavedWord, 'id' | 'status' | 'reviewCount' | 'nextReviewAt' | 'addedAt'>) => void;
  onCheckpointCompleted: (checkpointId: string, isCorrect: boolean) => void;
  onProgressUpdate: (watchedSeconds: number, durationSeconds: number, completed: boolean) => void;
  onQuizComplete: (correct: number, total: number, durationSeconds: number) => void;
}

type SideTab = 'subtitles' | 'dictation' | 'tasks';

interface CheckpointEntry {
  question: ExerciseQuestion;
  orderIdx: number;
  prevPauseTime: number;
  triggerTime: number;
  segmentStart: number;
  segmentIndex: number;
}

export const VideoLearningPlayer: React.FC<VideoLearningPlayerProps> = ({
  content,
  scene,
  uiLang,
  initialSubMode,
  autoPauseDefault,
  savedWords,
  completedCheckpoints,
  isCompleted = false,
  onToggleCompleted,
  nextScene,
  onSelectNextScene,
  onBack,
  onSaveWord,
  onCheckpointCompleted,
  onProgressUpdate,
  onQuizComplete,
}) => {
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const lastReportRef = useRef(0);
  const triggeredRef = useRef<Set<string>>(new Set());
  const replayStopAtRef = useRef<number | null>(null);
  const dictInputRef = useRef<HTMLTextAreaElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(scene.durationSeconds || 60);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [subMode, setSubMode] = useState<SubtitleMode>(initialSubMode);
  const [autoPause, setAutoPause] = useState(autoPauseDefault);
  const [subOffset, setSubOffset] = useState(0);
  const [subSize, setSubSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [showSettings, setShowSettings] = useState(false);
  const [sideTab, setSideTab] = useState<SideTab>('subtitles');

  // Video completion state
  const [videoEnded, setVideoEnded] = useState(false);
  const [sessionAnswers, setSessionAnswers] = useState<Record<string, boolean>>({});

  // Active pause checkpoint modal
  const [activeCheckpoint, setActiveCheckpoint] = useState<CheckpointEntry | null>(null);

  // Word lookup panel (pure local dictionary — no AI)
  const [selectedWord, setSelectedWord] = useState<{
    word: string;
    sentenceTr: string;
    sentenceUz: string;
  } | null>(null);

  // Dictation state
  const [dictIdx, setDictIdx] = useState(0);
  const [dictInput, setDictInput] = useState('');
  const [dictResult, setDictResult] = useState<DictationCheckResult | null>(null);

  // Reset state cleanly when scene changes
  useEffect(() => {
    triggeredRef.current = new Set();
    replayStopAtRef.current = null;
    setActiveCheckpoint(null);
    setVideoEnded(false);
    setSessionAnswers({});
    setCurrentTime(0);
    setIsPlaying(false);
    setDuration(scene.durationSeconds || 60);
    setDictIdx(0);
    setDictInput('');
    setDictResult(null);
    setSelectedWord(null);
  }, [scene.id, scene.durationSeconds]);

  // Build ordered checkpoint schedule with exact [prevPauseTime, triggerTime] windows
  const checkpointSchedule = useMemo<CheckpointEntry[]>(() => {
    const subs = scene.subtitles;
    const raw = scene.exercises
      .filter((q) => typeof q.triggerSegmentIndex === 'number' && subs[q.triggerSegmentIndex!])
      .map((q) => {
        const seg = subs[q.triggerSegmentIndex!];
        return {
          question: q,
          triggerTime: seg.end,
          segmentStart: seg.start,
          segmentIndex: q.triggerSegmentIndex!,
        };
      })
      .sort((a, b) => a.triggerTime - b.triggerTime);

    return raw.map((item, idx) => ({
      ...item,
      orderIdx: idx,
      prevPauseTime: idx === 0 ? 0 : raw[idx - 1].triggerTime,
    }));
  }, [scene.exercises, scene.subtitles]);

  const activeSegment = useMemo<SubtitleSegment | null>(() => {
    const adjTime = currentTime + subOffset;
    return (
      scene.subtitles.find((s) => adjTime >= s.start && adjTime <= s.end) || null
    );
  }, [scene.subtitles, currentTime, subOffset]);

  // High-precision requestAnimationFrame loop so pauses land EXACTLY on time (never early or late)
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;

    const tick = () => {
      const el = mediaRef.current;
      if (!el || el.paused) return;
      const t = el.currentTime;
      setCurrentTime(t);

      // If replaying a single segment/interval for dictation or checkpoint review
      if (replayStopAtRef.current !== null && t >= replayStopAtRef.current) {
        const stopTime = replayStopAtRef.current;
        replayStopAtRef.current = null;
        el.pause();
        el.currentTime = stopTime;
        setCurrentTime(stopTime);
        setIsPlaying(false);
        return;
      }

      // Exact auto-pause checkpoint detection
      if (autoPause && !activeCheckpoint) {
        for (const cp of checkpointSchedule) {
          if (!triggeredRef.current.has(cp.question.id) && t >= cp.triggerTime) {
            triggeredRef.current.add(cp.question.id);
            el.pause();
            el.currentTime = cp.triggerTime;
            setCurrentTime(cp.triggerTime);
            setIsPlaying(false);
            setActiveCheckpoint(cp);
            return;
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, autoPause, activeCheckpoint, checkpointSchedule]);

  // Keyboard shortcuts: Space (play/pause), R (replay current segment)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (activeCheckpoint || videoEnded) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        if (activeSegment) seekTo(activeSegment.start);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const togglePlay = () => {
    const el = mediaRef.current;
    if (!el || activeCheckpoint) return;
    if (videoEnded) {
      handleRestart();
      return;
    }
    if (el.paused) {
      replayStopAtRef.current = null;
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const handleRestart = () => {
    const el = mediaRef.current;
    triggeredRef.current = new Set();
    replayStopAtRef.current = null;
    setActiveCheckpoint(null);
    setVideoEnded(false);
    setSessionAnswers({});
    if (el) {
      el.currentTime = 0;
      setCurrentTime(0);
      el.play().catch(() => {});
    }
  };

  const seekTo = (time: number, clearTriggerForAfter = false) => {
    const el = mediaRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(duration || 60, time));
    replayStopAtRef.current = null;
    setVideoEnded(false);
    el.currentTime = clamped;
    setCurrentTime(clamped);
    if (clearTriggerForAfter) {
      for (const cp of checkpointSchedule) {
        if (cp.triggerTime > clamped + 0.05) {
          triggeredRef.current.delete(cp.question.id);
        }
      }
    }
  };

  const handleTimeUpdate = () => {
    const el = mediaRef.current;
    if (!el) return;
    const t = el.currentTime;
    setCurrentTime(t);

    if (Math.abs(t - lastReportRef.current) >= 4) {
      lastReportRef.current = t;
      const done = duration > 0 && t / duration >= 0.95;
      onProgressUpdate(t, duration, done);
    }
  };

  const handleMediaEnded = () => {
    setIsPlaying(false);
    onProgressUpdate(duration, duration, true);
    // If the final pause checkpoint hasn't triggered yet, show it first; otherwise show completion screen
    const lastCp = checkpointSchedule[checkpointSchedule.length - 1];
    if (autoPause && lastCp && !triggeredRef.current.has(lastCp.question.id)) {
      triggeredRef.current.add(lastCp.question.id);
      setActiveCheckpoint(lastCp);
      return;
    }
    setVideoEnded(true);
  };

  const handleContinueFromCheckpoint = (cp: CheckpointEntry) => {
    const el = mediaRef.current;
    setActiveCheckpoint(null);
    replayStopAtRef.current = null;

    // If this was near the end of the video (within 1.5s of end or last checkpoint past end), show completion
    const isEnd =
      el && duration > 0 && cp.triggerTime >= duration - 1.2 && cp.orderIdx === checkpointSchedule.length - 1;
    if (isEnd) {
      setVideoEnded(true);
      onProgressUpdate(duration, duration, true);
      return;
    }

    if (el) {
      el.currentTime = cp.triggerTime + 0.04;
      el.play().catch(() => {});
    }
  };

  const handleReplayCheckpointInterval = (cp: CheckpointEntry) => {
    const el = mediaRef.current;
    setActiveCheckpoint(null);
    setVideoEnded(false);
    // Allow this checkpoint to pause again at its exact triggerTime after replay
    triggeredRef.current.delete(cp.question.id);
    if (el) {
      el.currentTime = cp.prevPauseTime;
      setCurrentTime(cp.prevPauseTime);
      el.play().catch(() => {});
    }
  };

  const handleWordClick = (rawToken: string, seg: SubtitleSegment) => {
    const cleaned = cleanWord(rawToken);
    if (!cleaned) return;
    const el = mediaRef.current;
    if (el && !el.paused) el.pause();
    setSelectedWord({
      word: cleaned,
      sentenceTr: seg.tr,
      sentenceUz: seg.uz,
    });
  };

  const localLex = useMemo(() => {
    if (!selectedWord) return null;
    const key = selectedWord.word.toLocaleLowerCase('tr-TR');
    return WORD_LEXICON[key] || null;
  }, [selectedWord]);

  const isWordSaved = useMemo(() => {
    if (!selectedWord) return false;
    const lower = selectedWord.word.toLocaleLowerCase('tr-TR');
    return savedWords.some((w) => w.turkish.toLocaleLowerCase('tr-TR') === lower);
  }, [selectedWord, savedWords]);

  const sessionStats = useMemo(() => {
    const total = checkpointSchedule.length;
    const answered = Object.values(sessionAnswers);
    const correct = answered.filter(Boolean).length;
    const percent = total > 0 ? Math.round((correct / total) * 100) : 100;
    return { total, correct, answeredCount: answered.length, percent };
  }, [checkpointSchedule.length, sessionAnswers]);

  const subFontClass =
    subSize === 'lg'
      ? 'text-lg sm:text-2xl'
      : subSize === 'sm'
        ? 'text-sm sm:text-base'
        : 'text-base sm:text-lg';

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const dictSeg = scene.subtitles[dictIdx] || null;

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-5">
      {/* Top breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        {onBack ? (
          <button
            onClick={onBack}
            className="min-h-[40px] inline-flex items-center gap-2 text-sm text-[#9da6b8] hover:text-[#f3f0ea] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {uiLang === 'uz' ? 'Darajalar' : 'Seviyeler'}
          </button>
        ) : (
          <span className="text-sm font-medium text-[#f3f0ea]">{content.title}</span>
        )}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-[#9da6b8]">
          <span className="font-mono font-semibold text-[#d4a259]">{scene.level}</span>
          <span>·</span>
          <span className="tabular-nums">{formatTime(duration)}</span>
          <span className="hidden sm:inline">·</span>
          <span className="hidden sm:inline tabular-nums">
            {checkpointSchedule.length} {uiLang === 'uz' ? 'pauzali test' : 'duraklamalı test'}
          </span>
          {onToggleCompleted && (
            <button
              type="button"
              onClick={onToggleCompleted}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                isCompleted
                  ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-white/[0.04] border-white/15 text-[#c8cfdc] hover:text-[#f3f0ea] hover:border-emerald-500/40'
              }`}
            >
              {isCompleted ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  {uiLang === 'uz' ? 'Bajarildi' : 'Tamamlandı'}
                </>
              ) : (
                <>
                  <Circle className="w-3.5 h-3.5" />
                  {uiLang === 'uz' ? 'Bajarildi deb belgilash' : 'Tamamlandı işaretle'}
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Main grid */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Video Column */}
        <div className="lg:col-span-8 space-y-4">
          <div className="relative rounded-xl overflow-hidden bg-black border border-white/10 shadow-2xl">
            <div className="relative bg-black">
              {scene.sourceType === 'audio' ? (
                <div className="aspect-video w-full bg-gradient-to-br from-[#141a29] via-[#0e1320] to-[#090b12] flex flex-col items-center justify-center p-8 gap-5">
                  <Headphones className="w-16 h-16 text-[#d4a259]" />
                  <p className="font-display text-2xl text-[#f3f0ea] text-center">{scene.title}</p>
                  <audio
                    ref={(el) => {
                      mediaRef.current = el;
                    }}
                    src={scene.sourceUrl}
                    muted={muted}
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onTimeUpdate={handleTimeUpdate}
                    onLoadedMetadata={(e) => {
                      const d = e.currentTarget.duration;
                      if (Number.isFinite(d) && d > 0) setDuration(d);
                    }}
                    onEnded={handleMediaEnded}
                    className="hidden"
                  />
                </div>
              ) : (
                <video
                  ref={(el) => {
                    mediaRef.current = el;
                  }}
                  src={scene.sourceUrl}
                  poster={scene.posterUrl || content.bannerUrl}
                  playsInline
                  muted={muted}
                  onClick={togglePlay}
                  onPlay={() => {
                    setVideoEnded(false);
                    setIsPlaying(true);
                  }}
                  onPause={() => setIsPlaying(false)}
                  onTimeUpdate={handleTimeUpdate}
                  onLoadedMetadata={(e) => {
                    const d = e.currentTarget.duration;
                    if (Number.isFinite(d) && d > 0) setDuration(d);
                  }}
                  onEnded={handleMediaEnded}
                  className={`w-full aspect-video object-contain bg-black cursor-pointer transition-opacity duration-200 ${
                    activeCheckpoint || videoEnded
                      ? 'hidden sm:block sm:opacity-20 sm:blur-[3px] sm:min-h-[440px]'
                      : 'max-h-[62vh] sm:max-h-[66vh]'
                  }`}
                />
              )}

              {/* In-place Auto-Pause Interactive Test Overlay */}
              {activeCheckpoint && (
                <div className="relative sm:absolute sm:inset-0 z-20 flex items-center justify-center bg-[#090b12]/90 sm:bg-[#090b12]/82 backdrop-blur-md p-2.5 sm:p-5 overflow-y-auto">
                  <div className="animate-modal-pop w-full max-w-2xl my-auto">
                    <InteractiveCheckpointCard
                      key={activeCheckpoint.question.id}
                      question={activeCheckpoint.question}
                      index={activeCheckpoint.orderIdx}
                      total={checkpointSchedule.length}
                      uiLang={uiLang}
                      onReplaySegment={() => handleReplayCheckpointInterval(activeCheckpoint)}
                      onAnswer={(isCorrect) => {
                        setSessionAnswers((prev) => ({
                          ...prev,
                          [activeCheckpoint.question.id]: isCorrect,
                        }));
                        onCheckpointCompleted(activeCheckpoint.question.id, isCorrect);
                      }}
                      onContinue={() => handleContinueFromCheckpoint(activeCheckpoint)}
                    />
                  </div>
                </div>
              )}

              {/* Video Finished Overlay */}
              {videoEnded && !activeCheckpoint && (
                <div className="relative sm:absolute sm:inset-0 z-20 flex items-center justify-center bg-[#090b12]/92 sm:bg-[#090b12]/85 backdrop-blur-md p-4 sm:p-6">
                  <div className="animate-modal-pop max-w-md w-full rounded-2xl bg-[#111726]/95 border border-[#d4a259]/40 p-5 sm:p-8 text-center space-y-5 shadow-2xl">
                    <div className="animate-ring-glow w-14 h-14 rounded-full bg-[#d4a259]/15 border border-[#d4a259]/40 flex items-center justify-center mx-auto">
                      <Award className="w-7 h-7 text-[#d4a259]" />
                    </div>
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-[11px] font-mono text-emerald-300">
                        <CheckCircle2 className="w-3 h-3" />
                        {uiLang === 'uz' ? 'Bajarildi' : 'Tamamlandı'}
                      </span>
                      <h2 className="font-display text-3xl text-[#f3f0ea]">
                        {uiLang === 'uz' ? 'Video tugadi!' : 'Video bitti!'}
                      </h2>
                      <p className="text-sm text-[#9da6b8]">{scene.title}</p>
                    </div>

                    {sessionStats.answeredCount > 0 && (
                      <div className="flex items-center justify-center gap-8 py-3 border-y border-white/10">
                        <div>
                          <p className="text-2xl font-mono font-bold tabular-nums text-[#d4a259]">
                            {sessionStats.percent}%
                          </p>
                          <p className="text-xs text-[#9da6b8]">
                            {uiLang === 'uz' ? 'Natija' : 'Skor'}
                          </p>
                        </div>
                        <div>
                          <p className="text-2xl font-mono font-bold tabular-nums text-[#f3f0ea]">
                            {sessionStats.correct}/{sessionStats.total}
                          </p>
                          <p className="text-xs text-[#9da6b8]">
                            {uiLang === 'uz' ? 'To‘g‘ri javob' : 'Doğru cevap'}
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                      <button
                        onClick={handleRestart}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-medium text-[#f3f0ea] transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        {uiLang === 'uz' ? 'Qayta ko‘rish' : 'Tekrar izle'}
                      </button>

                      {nextScene && onSelectNextScene ? (
                        <button
                          onClick={() => onSelectNextScene(nextScene.id)}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#9b1d3a] hover:bg-[#b52346] text-sm font-semibold text-[#f3f0ea] transition-colors cursor-pointer"
                        >
                          {uiLang === 'uz' ? 'Keyingi video' : 'Sonraki video'}
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      ) : onBack ? (
                        <button
                          onClick={onBack}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#d4a259] hover:bg-[#e1b169] text-sm font-semibold text-[#090b12] transition-colors cursor-pointer"
                        >
                          {uiLang === 'uz' ? 'Bosh sahifa' : 'Ana sayfa'}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              )}

              {/* Big center play prompt when paused & no checkpoint & not ended */}
              {!isPlaying && !activeCheckpoint && !videoEnded && currentTime < 0.5 && (
                <button
                  onClick={togglePlay}
                  aria-label="O‘ynatish"
                  className="absolute inset-0 flex items-center justify-center bg-black/30 hover:bg-black/20 transition-colors cursor-pointer"
                >
                  <span className="relative flex items-center justify-center">
                    <span className="animate-play-ripple absolute w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 border-[#e6bd6b]/70" />
                    <span className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#9b1d3a]/95 hover:bg-[#b52346] text-[#f3f0ea] flex items-center justify-center shadow-2xl transition-transform hover:scale-105 active:scale-95">
                      <Play className="w-7 h-7 sm:w-8 sm:h-8 fill-current ml-1" />
                    </span>
                  </span>
                </button>
              )}

              {/* Subtitle overlay */}
              {subMode !== 'off' && activeSegment && !activeCheckpoint && !videoEnded && (
                <div className="absolute bottom-2 sm:bottom-4 inset-x-2 sm:inset-x-8 flex justify-center pointer-events-none">
                  <div
                    key={activeSegment.id}
                    className="animate-subtitle-in max-w-2xl rounded-lg bg-[#090b12]/86 backdrop-blur-md border border-white/10 px-3 py-1.5 sm:px-4 sm:py-2.5 text-center space-y-0.5 sm:space-y-1 pointer-events-auto"
                  >
                    {(subMode === 'both' || subMode === 'tr') && (
                      <p className={`${subFontClass} font-semibold text-[#f3f0ea] leading-snug`}>
                        {activeSegment.speaker && (
                          <span className="text-[#d4a259] text-xs font-mono mr-2">
                            {activeSegment.speaker}:
                          </span>
                        )}
                        {tokenizeTurkish(activeSegment.tr).map((tok, i) => {
                          if (/^\s+$/.test(tok)) return <span key={i}>{tok}</span>;
                          return (
                            <button
                              key={i}
                              onClick={() => handleWordClick(tok, activeSegment)}
                              className="hover:text-[#d4a259] hover:underline decoration-[#d4a259]/60 underline-offset-4 transition-colors cursor-pointer"
                            >
                              {tok}
                            </button>
                          );
                        })}
                      </p>
                    )}
                    {(subMode === 'both' || subMode === 'uz') && activeSegment.uz && (
                      <p className="text-xs sm:text-sm text-[#c8cfdc] leading-snug">
                        {activeSegment.uz}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Control Bar */}
            <div className="bg-gradient-to-t from-[#090b12] via-[#090b12]/95 to-transparent px-3 sm:px-4 pt-3 pb-3 space-y-2">
              {/* Timeline with checkpoint markers */}
              <div
                className="relative h-2 rounded-full bg-white/15 cursor-pointer group"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pct = (e.clientX - rect.left) / rect.width;
                  seekTo(pct * duration, true);
                }}
              >
                <div
                  className="progress-shine absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#9b1d3a] to-[#e6bd6b]"
                  style={{ width: `${progressPct}%` }}
                />
                {checkpointSchedule.map((cp) => {
                  const left = duration > 0 ? (cp.triggerTime / duration) * 100 : 0;
                  const done =
                    completedCheckpoints.includes(cp.question.id) ||
                    triggeredRef.current.has(cp.question.id);
                  return (
                    <button
                      key={cp.question.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        seekTo(cp.prevPauseTime, true);
                      }}
                      title={`${uiLang === 'uz' ? 'Test' : 'Test'} #${cp.orderIdx + 1} (${formatTime(cp.triggerTime)})`}
                      className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full border border-[#090b12] transition-transform hover:scale-125 cursor-pointer ${
                        done ? 'bg-emerald-400' : 'bg-[#d4a259]'
                      }`}
                      style={{ left: `${Math.min(99, Math.max(1, left))}%` }}
                    />
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    onClick={togglePlay}
                    className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-2 rounded-lg bg-white/10 hover:bg-white/20 text-[#f3f0ea] cursor-pointer"
                    aria-label={isPlaying ? 'Pauza' : 'O‘ynatish'}
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => activeSegment && seekTo(activeSegment.start)}
                    title={uiLang === 'uz' ? 'Joriy gapni qaytarish (R)' : 'Cümleyi tekrarla (R)'}
                    className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-2 rounded-lg hover:bg-white/10 text-[#9da6b8] hover:text-[#f3f0ea] cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setMuted((m) => !m)}
                    className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-2 rounded-lg hover:bg-white/10 text-[#9da6b8] hover:text-[#f3f0ea] cursor-pointer"
                  >
                    {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <span className="font-mono tabular-nums text-[11px] sm:text-xs text-[#c8cfdc]">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => setAutoPause((v) => !v)}
                    className={`min-h-[38px] sm:min-h-0 px-2.5 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      autoPause
                        ? 'bg-[#d4a259]/20 text-[#d4a259] border border-[#d4a259]/40'
                        : 'bg-white/5 text-[#9da6b8] border border-white/10'
                    }`}
                  >
                    {uiLang === 'uz' ? 'Avto-pauza' : 'Oto-duraklat'}
                  </button>

                  <select
                    value={subMode}
                    onChange={(e) => setSubMode(e.target.value as SubtitleMode)}
                    aria-label="Subtitr rejimi"
                    className="min-h-[38px] sm:min-h-0 px-2 py-1.5 rounded-md bg-white/10 text-[#f3f0ea] border border-white/10 outline-none cursor-pointer"
                  >
                    <option value="both" className="bg-[#0e1320]">TR + UZ</option>
                    <option value="tr" className="bg-[#0e1320]">TR</option>
                    <option value="uz" className="bg-[#0e1320]">UZ</option>
                    <option value="off" className="bg-[#0e1320]">{uiLang === 'uz' ? 'O‘chiq' : 'Kapalı'}</option>
                  </select>

                  <select
                    value={playbackRate}
                    onChange={(e) => {
                      const r = Number(e.target.value);
                      setPlaybackRate(r);
                      if (mediaRef.current) mediaRef.current.playbackRate = r;
                    }}
                    aria-label="Tezlik"
                    className="min-h-[38px] sm:min-h-0 px-2 py-1.5 rounded-md bg-white/10 text-[#f3f0ea] border border-white/10 outline-none font-mono cursor-pointer"
                  >
                    <option value={0.75} className="bg-[#0e1320]">0.75x</option>
                    <option value={1} className="bg-[#0e1320]">1x</option>
                    <option value={1.25} className="bg-[#0e1320]">1.25x</option>
                  </select>

                  <button
                    onClick={() => setShowSettings((v) => !v)}
                    className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-2 rounded-lg hover:bg-white/10 text-[#9da6b8] hover:text-[#f3f0ea] cursor-pointer"
                    title={uiLang === 'uz' ? 'Subtitr sozlamalari' : 'Altyazı ayarları'}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {showSettings && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10 text-xs text-[#9da6b8]">
                  <div className="flex items-center gap-2">
                    <span>{uiLang === 'uz' ? 'Subtitr o‘lchami:' : 'Boyut:'}</span>
                    {(['sm', 'md', 'lg'] as const).map((sz) => (
                      <button
                        key={sz}
                        onClick={() => setSubSize(sz)}
                        className={`px-2 py-1 rounded uppercase cursor-pointer ${
                          subSize === sz ? 'bg-[#d4a259] text-[#090b12] font-semibold' : 'bg-white/5 text-[#c8cfdc]'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <span>{uiLang === 'uz' ? 'Vaqt siljishi:' : 'Kaydırma:'}</span>
                    <button
                      onClick={() => setSubOffset((o) => Math.round((o - 0.5) * 10) / 10)}
                      className="px-2 py-1 rounded bg-white/10 text-[#f3f0ea] cursor-pointer"
                    >
                      -0.5s
                    </button>
                    <span className="font-mono tabular-nums text-[#d4a259] w-10 text-center">
                      {subOffset > 0 ? `+${subOffset}s` : `${subOffset}s`}
                    </span>
                    <button
                      onClick={() => setSubOffset((o) => Math.round((o + 0.5) * 10) / 10)}
                      className="px-2 py-1 rounded bg-white/10 text-[#f3f0ea] cursor-pointer"
                    >
                      +0.5s
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Clicked Word Local Dictionary Panel (No AI) */}
          {selectedWord && (
            <div
              key={selectedWord.word}
              className="animate-tab-in rounded-xl bg-[#141a29] border border-[#d4a259]/30 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="font-display text-2xl text-[#f3f0ea]">{selectedWord.word}</h3>
                  <p className="text-sm text-[#d4a259] font-medium">
                    {localLex?.uz || selectedWord.sentenceUz}
                  </p>
                  {(localLex?.pronunciation || localLex?.partOfSpeech) && (
                    <p className="text-xs text-[#9da6b8] font-mono">
                      {localLex?.pronunciation ? `[${localLex.pronunciation}]` : ''}
                      {localLex?.pronunciation && localLex?.partOfSpeech ? ' · ' : ''}
                      {localLex?.partOfSpeech || ''}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => setSelectedWord(null)}
                  className="text-[#9da6b8] hover:text-[#f3f0ea] p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-lg bg-[#090b12]/60 p-3 text-xs space-y-0.5">
                <p className="text-[#f3f0ea] font-medium">
                  {localLex?.exampleTr || selectedWord.sentenceTr}
                </p>
                <p className="text-[#9da6b8]">
                  {localLex?.exampleUz || selectedWord.sentenceUz}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  disabled={isWordSaved}
                  onClick={() =>
                    onSaveWord({
                      turkish: selectedWord.word,
                      uzbek: localLex?.uz || selectedWord.sentenceUz || selectedWord.word,
                      exampleTr: localLex?.exampleTr || selectedWord.sentenceTr,
                      exampleUz: localLex?.exampleUz || selectedWord.sentenceUz,
                      pronunciation: localLex?.pronunciation,
                      partOfSpeech: localLex?.partOfSpeech,
                      level: scene.level,
                      contentId: content.id,
                      sceneId: scene.id,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#9b1d3a] hover:bg-[#b52346] disabled:opacity-60 text-xs font-semibold text-[#f3f0ea] cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  {isWordSaved
                    ? uiLang === 'uz'
                      ? 'Lug‘atda saqlangan'
                      : 'Kaydedildi'
                    : uiLang === 'uz'
                      ? 'Lug‘atga saqlash'
                      : 'Sözlüğe kaydet'}
                </button>
              </div>
            </div>
          )}

          {/* Scene summary */}
          <div className="space-y-1.5 px-1">
            <h1 className="font-display text-2xl sm:text-3xl text-[#f3f0ea]">{scene.title}</h1>
            <p className="text-sm text-[#9da6b8] leading-relaxed">{scene.summaryUz}</p>
          </div>
        </div>

        {/* Right Side Learning Panel */}
        <aside className="lg:col-span-4 rounded-xl bg-[#111726] border border-white/10 overflow-hidden flex flex-col lg:max-h-[78vh]">
          <div className="grid grid-cols-3 border-b border-white/10 text-xs font-medium">
            {[
              { key: 'subtitles' as SideTab, icon: Subtitles, uz: 'Subtitr', tr: 'Altyazı' },
              { key: 'dictation' as SideTab, icon: Headphones, uz: 'Diktant', tr: 'Dikte' },
              { key: 'tasks' as SideTab, icon: BookOpen, uz: 'Testlar', tr: 'Testler' },
            ].map((t) => {
              const Icon = t.icon;
              const active = sideTab === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => setSideTab(t.key)}
                  className={`min-h-[44px] flex items-center justify-center gap-1.5 py-3 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#d4a259] text-[#f3f0ea] bg-white/[0.04]'
                      : 'border-transparent text-[#9da6b8] hover:text-[#f3f0ea]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {uiLang === 'uz' ? t.uz : t.tr}
                </button>
              );
            })}
          </div>

          <div key={sideTab} className="animate-tab-in flex-1 overflow-y-auto p-3 space-y-2">
            {/* Subtitles Tab */}
            {sideTab === 'subtitles' &&
              scene.subtitles.map((seg, idx) => {
                const isCurrent = activeSegment?.id === seg.id;
                const cp = checkpointSchedule.find((c) => c.segmentIndex === idx);
                const cpDone = cp && completedCheckpoints.includes(cp.question.id);
                return (
                  <div
                    key={seg.id}
                    onClick={() => seekTo(seg.start, true)}
                    className={`rounded-lg p-3 border transition-colors cursor-pointer space-y-1 ${
                      isCurrent
                        ? 'bg-[#9b1d3a]/15 border-[#d4a259]/50'
                        : 'bg-[#141a29]/70 border-white/[0.06] hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#9da6b8]">
                      <span>
                        {formatTime(seg.start)}
                        {seg.speaker ? ` · ${seg.speaker}` : ''}
                      </span>
                      {cp && (
                        <span
                          className={`inline-flex items-center gap-1 ${
                            cpDone ? 'text-emerald-400' : 'text-[#d4a259]'
                          }`}
                        >
                          {cpDone ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              {uiLang === 'uz' ? 'Bajarildi' : 'Tamamlandı'}
                            </>
                          ) : (
                            <>
                              <Circle className="w-3 h-3" />
                              {uiLang === 'uz' ? 'Pauza test' : 'Test'}
                            </>
                          )}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#f3f0ea] leading-snug">
                      {tokenizeTurkish(seg.tr).map((tok, i) => {
                        if (/^\s+$/.test(tok)) return <span key={i}>{tok}</span>;
                        return (
                          <button
                            key={i}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleWordClick(tok, seg);
                            }}
                            className="hover:text-[#d4a259] hover:underline underline-offset-2 cursor-pointer"
                          >
                            {tok}
                          </button>
                        );
                      })}
                    </p>
                    {seg.uz && <p className="text-xs text-[#9da6b8] leading-snug">{seg.uz}</p>}
                  </div>
                );
              })}

            {/* Dictation Tab */}
            {sideTab === 'dictation' && dictSeg && (
              <div key={`dict-${dictIdx}`} className="animate-tab-in p-2 space-y-4">
                <div className="flex items-center justify-between text-xs text-[#9da6b8]">
                  <span className="font-mono tabular-nums">
                    {dictIdx + 1} / {scene.subtitles.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      disabled={dictIdx === 0}
                      onClick={() => {
                        setDictIdx((i) => Math.max(0, i - 1));
                        setDictInput('');
                        setDictResult(null);
                      }}
                      className="px-2 py-1 rounded bg-white/5 disabled:opacity-40 cursor-pointer"
                    >
                      {uiLang === 'uz' ? 'Oldingi' : 'Önceki'}
                    </button>
                    <button
                      disabled={dictIdx >= scene.subtitles.length - 1}
                      onClick={() => {
                        setDictIdx((i) => Math.min(scene.subtitles.length - 1, i + 1));
                        setDictInput('');
                        setDictResult(null);
                      }}
                      className="px-2 py-1 rounded bg-white/5 disabled:opacity-40 cursor-pointer"
                    >
                      {uiLang === 'uz' ? 'Keyingi' : 'Sonraki'}
                    </button>
                  </div>
                </div>

                <button
                  onClick={() => {
                    const el = mediaRef.current;
                    if (!el) return;
                    setVideoEnded(false);
                    replayStopAtRef.current = dictSeg.end;
                    el.currentTime = dictSeg.start;
                    setCurrentTime(dictSeg.start);
                    el.play().catch(() => {});
                  }}
                  className="w-full py-2.5 rounded-lg bg-[#1b2336] hover:bg-[#25304a] border border-white/10 text-sm text-[#f3f0ea] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 text-[#d4a259]" />
                  {uiLang === 'uz'
                    ? `Shu qismni tinglash (${formatTime(dictSeg.start)}–${formatTime(dictSeg.end)})`
                    : `Bu bölümü dinle (${formatTime(dictSeg.start)}–${formatTime(dictSeg.end)})`}
                </button>

                {dictSeg.uz && (
                  <p className="text-xs text-[#9da6b8] bg-[#090b12]/60 rounded-lg p-3">
                    {uiLang === 'uz' ? 'Ma’nosi:' : 'Anlamı:'} {dictSeg.uz}
                  </p>
                )}

                <textarea
                  ref={dictInputRef}
                  rows={3}
                  value={dictInput}
                  onChange={(e) => setDictInput(e.target.value)}
                  placeholder={
                    uiLang === 'uz'
                      ? 'Eshitgan turkcha gapingizni shu yerga yozing...'
                      : 'Duyduğunuz Türkçe cümleyi yazın...'
                  }
                  className="w-full rounded-lg bg-[#090b12] border border-white/15 focus:border-[#d4a259] outline-none p-3 text-base sm:text-sm text-[#f3f0ea]"
                />

                <TurkishCharsBar
                  uiLang={uiLang}
                  onInsert={(ch) => {
                    const el = dictInputRef.current;
                    if (!el) {
                      setDictInput((prev) => prev + ch);
                      return;
                    }
                    const start = el.selectionStart ?? dictInput.length;
                    const end = el.selectionEnd ?? dictInput.length;
                    const next = dictInput.slice(0, start) + ch + dictInput.slice(end);
                    setDictInput(next);
                    requestAnimationFrame(() => {
                      el.focus();
                      el.setSelectionRange(start + ch.length, start + ch.length);
                    });
                  }}
                />

                <button
                  onClick={() => setDictResult(checkDictationAgainstReference(dictInput, dictSeg.tr))}
                  disabled={!dictInput.trim()}
                  className="w-full py-2.5 rounded-lg bg-[#9b1d3a] hover:bg-[#b52346] disabled:opacity-40 text-sm font-semibold text-[#f3f0ea] cursor-pointer"
                >
                  {uiLang === 'uz' ? 'Tekshirish' : 'Kontrol et'}
                </button>

                {dictResult && (
                  <div className="animate-modal-pop rounded-lg bg-[#090b12]/70 border border-white/10 p-3 space-y-2">
                    <p className="text-xs font-mono text-[#d4a259]">
                      {uiLang === 'uz' ? 'Aniqlik' : 'Doğruluk'}: {dictResult.accuracyPercent}% (
                      {dictResult.correctCount}/{dictResult.totalCount})
                    </p>
                    <div className="flex flex-wrap gap-1.5 text-sm">
                      {dictResult.tokens.map((tok, i) => (
                        <span
                          key={i}
                          className={`px-1.5 py-0.5 rounded ${
                            tok.status === 'correct'
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : tok.status === 'typo'
                                ? 'bg-amber-500/20 text-amber-200'
                                : 'bg-rose-500/20 text-rose-200 line-through'
                          }`}
                        >
                          {tok.expected || tok.actual}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tasks Tab */}
            {sideTab === 'tasks' && (
              <div className="p-1">
                <ExerciseRunner
                  title={scene.title}
                  questions={scene.exercises}
                  uiLang={uiLang}
                  onComplete={onQuizComplete}
                  onReplaySegment={(segIdx) => {
                    const cp = checkpointSchedule.find((c) => c.segmentIndex === segIdx);
                    const el = mediaRef.current;
                    if (cp && el) {
                      setVideoEnded(false);
                      replayStopAtRef.current = cp.triggerTime;
                      el.currentTime = cp.prevPauseTime;
                      setCurrentTime(cp.prevPauseTime);
                      el.play().catch(() => {});
                    }
                  }}
                />
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
