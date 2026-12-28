import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import {
  BookmarkPlus,
  Check,
  Eye,
  EyeOff,
  ListChecks,
  Loader2,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Repeat,
  Settings2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AiExplanationResult,
  CefrLevel,
  ContentItem,
  ExerciseQuestion,
  SceneItem,
  SubtitleSegment,
} from '../types';
import { WORD_LEXICON } from '../data/catalog';
import { formatTime, tokenizeTurkish } from '../lib/subtitles';
import {
  checkDictationAgainstReference,
  type DictationCheckResult,
} from '../lib/dictation';
import { getVideoBlob } from '../lib/videoStore';
import { EXERCISE_TYPE_LABELS, InteractiveCheckpointCard } from './InteractiveCheckpointCard';

type SubtitleMode = 'both' | 'tr' | 'uz' | 'off';

interface VideoLearningPlayerProps {
  content: ContentItem;
  scene: SceneItem;
  userLevel: CefrLevel;
  onSaveWord: (payload: {
    turkish: string;
    uzbek: string;
    exampleTr?: string;
    exampleUz?: string;
    pronunciation?: string;
    root?: string;
    suffixes?: string;
    grammarNote?: string;
    partOfSpeech?: string;
    sourceTitle: string;
    level: CefrLevel;
  }) => Promise<void> | void;
  onProgressUpdate: (watchedSeconds: number, completed: boolean) => void;
  onJumpToExercises: () => void;
  onCheckpointComplete?: (score: number, total: number, percentage: number, pointsEarned: number) => void;
}

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5];

export function VideoLearningPlayer({
  content,
  scene,
  userLevel,
  onSaveWord,
  onProgressUpdate,
  onJumpToExercises,
  onCheckpointComplete,
}: VideoLearningPlayerProps) {
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [videoMissing, setVideoMissing] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState<number>(Math.max(10, scene.durationSeconds || 30));
  const [playbackRate, setPlaybackRate] = useState(1);
  const [subtitleMode, setSubtitleMode] = useState<SubtitleMode>('both');
  const [subFontSize, setSubFontSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [subOpacity, setSubOpacity] = useState<number>(82);
  const [subOffset, setSubOffset] = useState<number>(0);
  const [showSettings, setShowSettings] = useState(false);

  // Sidebar tabs: 1. Diktant | 2. Topshiriqlar
  const [panelTab, setPanelTab] = useState<'dictation' | 'tasks'>('tasks');
  const [studentDictation, setStudentDictation] = useState('');
  const [dictationResult, setDictationResult] = useState<DictationCheckResult | null>(null);
  const [revealRef, setRevealRef] = useState(false);

  // Interactive Pause -> Task -> Resume state
  const [pauseModeEnabled, setPauseModeEnabled] = useState(true);
  const [activeCheckpoint, setActiveCheckpoint] = useState<{
    question: ExerciseQuestion;
    checkpointOrder: number;
    triggerTimeSeconds: number;
  } | null>(null);
  const [resolvedCheckpoints, setResolvedCheckpoints] = useState<Record<string, boolean>>({});
  const [sessionFinished, setSessionFinished] = useState(false);
  const [attemptSeed, setAttemptSeed] = useState(1);

  // Clickable word translation popup
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [selectedSentence, setSelectedSentence] = useState<SubtitleSegment | null>(null);
  const [aiResult, setAiResult] = useState<AiExplanationResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const progressReportedRef = useRef(false);
  const quizReportedRef = useRef(false);
  const pauseModeRef = useRef(pauseModeEnabled);
  const resolvedRef = useRef(resolvedCheckpoints);

  useEffect(() => {
    pauseModeRef.current = pauseModeEnabled;
  }, [pauseModeEnabled]);

  useEffect(() => {
    resolvedRef.current = resolvedCheckpoints;
  }, [resolvedCheckpoints]);

  // Load real video source directly (or from IndexedDB if needed)
  useEffect(() => {
    let active = true;
    let objectUrl = '';
    setVideoUrl('');
    setVideoMissing(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setVideoDuration(Math.max(10, scene.durationSeconds || 30));
    setPanelTab('tasks');
    setStudentDictation('');
    setDictationResult(null);
    setRevealRef(false);
    setSelectedWord(null);
    setActiveCheckpoint(null);
    setResolvedCheckpoints({});
    resolvedRef.current = {};
    setSessionFinished(false);
    setAttemptSeed((s) => s + 1);
    progressReportedRef.current = false;
    quizReportedRef.current = false;

    if (scene.sourceUrl) {
      setVideoUrl(scene.sourceUrl);
      return () => {
        active = false;
      };
    }

    getVideoBlob(scene.id)
      .then((blob) => {
        if (!active) return;
        if (!blob) {
          setVideoMissing(true);
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setVideoUrl(objectUrl);
      })
      .catch(() => {
        if (active) setVideoMissing(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [scene.id, scene.durationSeconds, scene.sourceUrl]);

  const activeSegments = useMemo(() => scene.segments || [], [scene.segments]);
  const hasSubs = activeSegments.length > 0;

  // Anchor interactive pause tasks right at the end of the exact video sentence they test
  const checkpoints = useMemo(() => {
    const total = Math.max(1, scene.exercises.length);
    return scene.exercises.map((q, idx) => {
      const ratio = (idx + 1) / total;
      const defaultTime = Math.max(2, Math.round(videoDuration * ratio));
      const segIdx =
        typeof q.triggerSegmentIndex === 'number' &&
        q.triggerSegmentIndex >= 0 &&
        q.triggerSegmentIndex < activeSegments.length
          ? q.triggerSegmentIndex
          : -1;
      const matchedSeg = segIdx >= 0 ? activeSegments[segIdx] : null;
      const triggerTimeSeconds = matchedSeg
        ? Math.min(videoDuration, Math.max(1, matchedSeg.end))
        : defaultTime;
      return {
        question: q,
        checkpointOrder: idx + 1,
        triggerTimeSeconds,
      };
    });
  }, [scene.exercises, videoDuration, activeSegments]);

  const activeSegment = useMemo(() => {
    if (!hasSubs) return null;
    const adjusted = Math.max(0, currentTime + subOffset);
    return activeSegments.find((s) => adjusted >= s.start && adjusted < s.end) || null;
  }, [currentTime, subOffset, hasSubs, activeSegments]);

  const completeSceneProgress = useCallback(() => {
    videoElRef.current?.pause();
    setIsPlaying(false);
    if (!progressReportedRef.current) {
      progressReportedRef.current = true;
      onProgressUpdate(videoDuration, true);
    }
    if (checkpoints.length > 0) {
      setSessionFinished(true);
      if (!quizReportedRef.current && onCheckpointComplete) {
        quizReportedRef.current = true;
        const vals = Object.values(resolvedRef.current);
        const correct = vals.filter(Boolean).length;
        const total = checkpoints.length;
        const pct = Math.round((correct / total) * 100);
        const pts = correct * 15 + (pct >= 80 ? 25 : 0);
        onCheckpointComplete(correct, total, pct, pts);
      }
    }
  }, [videoDuration, onProgressUpdate, checkpoints.length, onCheckpointComplete]);

  const handleTimeUpdate = () => {
    const v = videoElRef.current;
    if (!v) return;
    const t = v.currentTime;
    setCurrentTime(t);

    if (pauseModeRef.current && !activeCheckpoint && checkpoints.length > 0) {
      for (const cp of checkpoints) {
        if (
          t >= cp.triggerTimeSeconds - 0.2 &&
          t <= cp.triggerTimeSeconds + 1.5 &&
          !(cp.question.id in resolvedRef.current)
        ) {
          v.pause();
          setIsPlaying(false);
          setActiveCheckpoint(cp);
          break;
        }
      }
    }
  };

  const handleCheckDictation = () => {
    if (!activeSegments.length || !studentDictation.trim()) return;
    const result = checkDictationAgainstReference(studentDictation, activeSegments);
    setDictationResult(result);
    if (onCheckpointComplete && result.totalExpected > 0) {
      const pts = Math.round(result.accuracyPercent * 0.4);
      onCheckpointComplete(result.correctCount, result.totalExpected, result.accuracyPercent, pts);
    }
  };

  const togglePlay = useCallback(() => {
    const v = videoElRef.current;
    if (!v || activeCheckpoint) return;
    if (v.paused) {
      void v.play();
    } else {
      v.pause();
    }
  }, [activeCheckpoint]);

  const handleContinueAfterCheckpoint = () => {
    const completed = activeCheckpoint;
    setActiveCheckpoint(null);
    if (!completed) return;
    const v = videoElRef.current;
    if (completed.checkpointOrder >= checkpoints.length) {
      if (v && v.currentTime >= videoDuration - 1) {
        completeSceneProgress();
        return;
      }
    }
    if (v) {
      const nextTime = Math.min(videoDuration, Math.max(v.currentTime, completed.triggerTimeSeconds + 0.35));
      v.currentTime = nextTime;
      setCurrentTime(nextTime);
      void v.play();
    }
  };

  const handleSkipCheckpoint = () => {
    if (!activeCheckpoint) return;
    const qid = activeCheckpoint.question.id;
    setResolvedCheckpoints((prev) => (qid in prev ? prev : { ...prev, [qid]: false }));
    resolvedRef.current = qid in resolvedRef.current ? resolvedRef.current : { ...resolvedRef.current, [qid]: false };
    handleContinueAfterCheckpoint();
  };

  const jumpToSegment = (idx: number) => {
    const seg = activeSegments[idx];
    const v = videoElRef.current;
    if (!seg || !v) return;
    setActiveCheckpoint(null);
    setSessionFinished(false);
    v.currentTime = seg.start;
    setCurrentTime(seg.start);
    void v.play();
  };

  const handleSeekBarClick = (e: MouseEvent<HTMLDivElement>) => {
    const v = videoElRef.current;
    if (!v || !videoDuration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const target = ratio * videoDuration;
    v.currentTime = target;
    setCurrentTime(target);
  };

  const restartLesson = () => {
    const v = videoElRef.current;
    setActiveCheckpoint(null);
    setSessionFinished(false);
    setResolvedCheckpoints({});
    resolvedRef.current = {};
    setAttemptSeed((s) => s + 1);
    progressReportedRef.current = false;
    quizReportedRef.current = false;
    setCurrentTime(0);
    if (v) {
      v.currentTime = 0;
      void v.play();
    }
  };

  const changeSpeed = (rate: number) => {
    setPlaybackRate(rate);
    if (videoElRef.current) videoElRef.current.playbackRate = rate;
  };

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    if (videoElRef.current) videoElRef.current.muted = next;
  };

  const rewindFive = useCallback(() => {
    const v = videoElRef.current;
    if (!v) return;
    const target = Math.max(0, v.currentTime - 5);
    v.currentTime = target;
    setCurrentTime(target);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (activeCheckpoint) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'r' || e.key === 'R') {
        rewindFive();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeCheckpoint, togglePlay, rewindFive]);

  const handleWordClick = (rawWord: string, seg: SubtitleSegment) => {
    videoElRef.current?.pause();
    setIsPlaying(false);
    setSelectedWord(rawWord.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''));
    setSelectedSentence(seg);
    setAiResult(null);
    setAiError('');
    setSavedNotice(false);
  };

  const localLexiconMatch = useMemo(() => {
    if (!selectedWord) return null;
    return WORD_LEXICON[selectedWord.toLocaleLowerCase('tr-TR')] || null;
  }, [selectedWord]);

  const askGeminiExplain = async (textToExplain: string, sentenceText: string) => {
    setAiLoading(true);
    setAiError('');
    try {
      const res = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word: textToExplain, sentence: sentenceText, level: userLevel }),
      });
      const data = await res.json();
      if (!res.ok) setAiError(data?.error || 'Tahlilni olishda xatolik.');
      else setAiResult(data);
    } catch {
      setAiError('Server bilan aloqa o‘rnatib bo‘lmadi.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveCurrentWord = async () => {
    if (!selectedWord || !selectedSentence) return;
    await onSaveWord({
      turkish: aiResult?.turkish || localLexiconMatch?.turkish || selectedWord,
      uzbek: aiResult?.uzbek || localLexiconMatch?.uzbek || selectedSentence.uz,
      exampleTr: aiResult?.exampleTr || localLexiconMatch?.exampleTr || selectedSentence.tr,
      exampleUz: aiResult?.exampleUz || localLexiconMatch?.exampleUz || selectedSentence.uz,
      pronunciation: aiResult?.pronunciation || localLexiconMatch?.pronunciation,
      root: aiResult?.root || localLexiconMatch?.root,
      suffixes: aiResult?.suffixes || localLexiconMatch?.suffixes,
      grammarNote: aiResult?.grammarExplanation,
      partOfSpeech: aiResult?.partOfSpeech || localLexiconMatch?.partOfSpeech,
      sourceTitle: content.title,
      level: scene.level,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const fontSizeClass =
    subFontSize === 'sm' ? 'text-sm md:text-base' : subFontSize === 'lg' ? 'text-xl md:text-2xl' : 'text-base md:text-xl';

  const progressPct = sessionFinished
    ? 100
    : Math.min(100, Math.max(0, (currentTime / Math.max(1, videoDuration)) * 100));

  const solvedCount = Object.keys(resolvedCheckpoints).length;
  const correctCount = Object.values(resolvedCheckpoints).filter(Boolean).length;
  const finalPct = checkpoints.length ? Math.round((correctCount / checkpoints.length) * 100) : 100;
  const finalPoints = correctCount * 15 + (finalPct >= 80 ? 25 : 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 space-y-4">
        {/* Clean Minimal Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-medium text-[#d4a259]">
            {content.title} · {scene.level}
          </div>

          <button
            type="button"
            onClick={() => setPauseModeEnabled((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
              pauseModeEnabled
                ? 'border-[#d4a259]/60 bg-[#d4a259]/15 text-[#d4a259]'
                : 'border-white/10 bg-[#141a29] text-[#9da6b8] hover:text-[#f3f0ea]'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            Pauza topshiriqlari: {pauseModeEnabled ? 'Yoniq' : 'O‘chiq'}
          </button>
        </div>

        {/* Native HTML5 Video Stage with Live Subtitles */}
        <div
          ref={stageRef}
          className="relative aspect-video min-h-[360px] w-full overflow-hidden rounded-2xl bg-[#090b12] border border-white/10 shadow-2xl"
        >
          {videoUrl ? (
            <video
              ref={videoElRef}
              src={videoUrl}
              poster={scene.posterUrl}
              playsInline
              onClick={togglePlay}
              onLoadedMetadata={(e) => {
                const dur = e.currentTarget.duration;
                if (Number.isFinite(dur) && dur > 1) setVideoDuration(dur);
                e.currentTarget.playbackRate = playbackRate;
                e.currentTarget.muted = isMuted;
              }}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onTimeUpdate={handleTimeUpdate}
              onEnded={completeSceneProgress}
              className="w-full h-full object-contain bg-black cursor-pointer"
            />
          ) : videoMissing ? (
            <div className="w-full h-full flex items-center justify-center p-8 text-center bg-[#0e1320]">
              <p className="text-sm text-[#9da6b8]">Video topilmadi.</p>
            </div>
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-[#0e1320] text-[#9da6b8] text-xs gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#d4a259]" /> Video ochilmoqda...
            </div>
          )}

          {/* Live TR + UZ Subtitle Overlay */}
          {videoUrl &&
            hasSubs &&
            subtitleMode !== 'off' &&
            activeSegment &&
            !activeCheckpoint &&
            !sessionFinished && (
              <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center px-4 z-20">
                <div
                  className="pointer-events-auto max-w-2xl rounded-xl px-4 py-2.5 text-center border border-white/10 backdrop-blur-sm"
                  style={{ backgroundColor: `rgba(9, 11, 18, ${subOpacity / 100})` }}
                >
                  {(subtitleMode === 'tr' || subtitleMode === 'both') && (
                    <p className={`${fontSizeClass} font-semibold text-[#f3f0ea]`}>
                      {tokenizeTurkish(activeSegment.tr).map((tok, i) =>
                        tok.isWord ? (
                          <button
                            key={i}
                            type="button"
                            onClick={() => handleWordClick(tok.raw, activeSegment)}
                            className="hover:text-[#d4a259] hover:underline underline-offset-4 cursor-pointer"
                          >
                            {tok.raw}
                          </button>
                        ) : (
                          <span key={i}>{tok.raw}</span>
                        ),
                      )}
                    </p>
                  )}
                  {(subtitleMode === 'uz' || subtitleMode === 'both') && activeSegment.uz && (
                    <p className="mt-1 text-xs md:text-sm text-[#d4dce9]">{activeSegment.uz}</p>
                  )}
                </div>
              </div>
            )}

          {/* Automatic Pause Checkpoint Overlay */}
          {activeCheckpoint && (
            <div className="absolute inset-0 z-30 bg-[#090b12]/84 backdrop-blur-sm p-3 sm:p-5 flex items-center justify-center">
              <div className="w-full max-w-2xl max-h-full">
                <InteractiveCheckpointCard
                  question={activeCheckpoint.question}
                  indexLabel={`${activeCheckpoint.checkpointOrder} / ${checkpoints.length}`}
                  seed={attemptSeed}
                  compact
                  continueLabel={
                    activeCheckpoint.checkpointOrder < checkpoints.length
                      ? 'Davom etish'
                      : 'Natija'
                  }
                  onAnswerChecked={(ok) => {
                    const qid = activeCheckpoint.question.id;
                    setResolvedCheckpoints((prev) => ({ ...prev, [qid]: ok }));
                    resolvedRef.current = { ...resolvedRef.current, [qid]: ok };
                  }}
                  onContinue={handleContinueAfterCheckpoint}
                  onSkip={handleSkipCheckpoint}
                />
              </div>
            </div>
          )}

          {/* Completion Overlay */}
          {sessionFinished && !activeCheckpoint && (
            <div className="absolute inset-0 z-30 bg-[#090b12]/88 backdrop-blur-md p-6 flex items-center justify-center">
              <div className="max-w-md w-full rounded-2xl bg-[#141a29] border border-[#d4a259]/40 p-6 text-center space-y-4 shadow-2xl">
                <div className="w-12 h-12 mx-auto rounded-full bg-[#d4a259]/15 flex items-center justify-center text-[#d4a259]">
                  <Trophy className="w-6 h-6" />
                </div>
                <h3 className="font-display text-2xl font-semibold text-[#f3f0ea]">Parcha yakunlandi!</h3>
                <div className="grid grid-cols-3 gap-3 border-y border-white/10 py-3 tabular-nums">
                  <div>
                    <p className="text-xl font-bold text-[#f3f0ea]">
                      {correctCount}/{checkpoints.length}
                    </p>
                    <p className="text-[11px] text-[#9da6b8]">To‘g‘ri</p>
                  </div>
                  <div>
                    <p className="text-xl font-bold text-[#d4a259]">{finalPct}%</p>
                    <p className="text-[11px] text-[#9da6b8]">Natija</p>
                  </div>
                  <div>
                    <p className="text-xl font-bold text-emerald-400">+{finalPoints}</p>
                    <p className="text-[11px] text-[#9da6b8]">Ball</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={restartLesson}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-xs font-semibold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Qayta
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSessionFinished(false);
                      onJumpToExercises();
                    }}
                    className="px-4 py-2 rounded-lg bg-[#d4a259] hover:bg-[#e0b26d] text-[#090b12] text-xs font-semibold"
                  >
                    Topshiriqlar
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Clean Controls */}
        <div className="bg-[#141a29] border border-white/10 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={togglePlay}
                disabled={Boolean(activeCheckpoint) || !videoUrl}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-xs font-semibold transition-colors disabled:opacity-40"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                {isPlaying ? 'Pauza' : 'Ijro'}
              </button>
              <button
                type="button"
                onClick={rewindFive}
                title="5 soniya orqaga (R)"
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-[#f3f0ea]"
              >
                <Repeat className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={restartLesson}
                title="Boshidan"
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-[#f3f0ea]"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={toggleMute}
                title="Ovoz"
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-[#f3f0ea]"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => stageRef.current?.requestFullscreen?.()}
                title="To‘liq ekran"
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-[#f3f0ea]"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>

            {hasSubs && (
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0e1320] border border-white/10">
                {(
                  [
                    { id: 'off', label: 'O‘chiq' },
                    { id: 'tr', label: 'TR' },
                    { id: 'uz', label: 'UZ' },
                    { id: 'both', label: 'TR + UZ' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSubtitleMode(m.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      subtitleMode === m.id
                        ? 'bg-[#9b1d3a] text-white'
                        : 'text-[#9da6b8] hover:text-[#f3f0ea]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2">
              <select
                value={playbackRate}
                onChange={(e) => changeSpeed(Number(e.target.value))}
                aria-label="Tezlik"
                className="px-2.5 py-1.5 rounded-lg bg-[#0e1320] border border-white/10 text-xs text-[#f3f0ea] font-mono tabular-nums"
              >
                {SPEEDS.map((s) => (
                  <option key={s} value={s}>
                    {s}x
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowSettings((v) => !v)}
                aria-label="Subtitr sozlamalari"
                className={`p-2 rounded-lg transition-colors ${
                  showSettings ? 'bg-[#d4a259]/20 text-[#d4a259]' : 'bg-white/5 hover:bg-white/10 text-[#f3f0ea]'
                }`}
              >
                <Settings2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {showSettings && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-white/10 text-xs">
              <label className="space-y-1">
                <span className="text-[#9da6b8]">Shrift</span>
                <div className="flex gap-1">
                  {(['sm', 'md', 'lg'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSubFontSize(sz)}
                      className={`px-2.5 py-1 rounded ${
                        subFontSize === sz ? 'bg-[#d4a259] text-[#090b12] font-semibold' : 'bg-white/5 text-[#f3f0ea]'
                      }`}
                    >
                      {sz.toUpperCase()}
                    </button>
                  ))}
                </div>
              </label>
              <label className="space-y-1">
                <span className="text-[#9da6b8]">Fon ({subOpacity}%)</span>
                <input
                  type="range"
                  min={30}
                  max={95}
                  value={subOpacity}
                  onChange={(e) => setSubOpacity(Number(e.target.value))}
                  className="w-full accent-[#d4a259]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#9da6b8]">Vaqt siljishi ({subOffset >= 0 ? `+${subOffset}` : subOffset}s)</span>
                <input
                  type="range"
                  min={-3}
                  max={3}
                  step={0.5}
                  value={subOffset}
                  onChange={(e) => setSubOffset(Number(e.target.value))}
                  className="w-full accent-[#d4a259]"
                />
              </label>
            </div>
          )}

          {/* Seek Timeline with Pause Task Dots */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#9da6b8] tabular-nums">
              <span>{formatTime(currentTime)}</span>
              {checkpoints.length > 0 && (
                <span className="text-[#d4a259] font-medium">
                  {solvedCount} / {checkpoints.length}
                </span>
              )}
              <span>{formatTime(videoDuration)}</span>
            </div>
            <div
              onClick={handleSeekBarClick}
              className="relative h-2.5 rounded-full bg-white/10 overflow-visible cursor-pointer"
            >
              <div
                className="h-full rounded-full bg-[#9b1d3a] transition-[width] duration-150"
                style={{ width: `${progressPct}%` }}
              />
              {pauseModeEnabled &&
                checkpoints.map((cp) => {
                  const pct = Math.min(98, Math.max(2, (cp.triggerTimeSeconds / Math.max(1, videoDuration)) * 100));
                  const done = cp.question.id in resolvedCheckpoints;
                  const ok = resolvedCheckpoints[cp.question.id];
                  return (
                    <button
                      key={cp.question.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        videoElRef.current?.pause();
                        setIsPlaying(false);
                        setSessionFinished(false);
                        setActiveCheckpoint(cp);
                      }}
                      title={`${cp.checkpointOrder}-topshiriq (${formatTime(cp.triggerTimeSeconds)})`}
                      style={{ left: `${pct}%` }}
                      className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-[#090b12] transition-transform hover:scale-125 ${
                        done ? (ok ? 'bg-emerald-400' : 'bg-rose-400') : 'bg-[#d4a259]'
                      }`}
                    />
                  );
                })}
            </div>
          </div>
        </div>

        {/* Clickable Word Translation Popup */}
        {selectedWord && selectedSentence && (
          <div className="bg-[#141a29] border border-[#d4a259]/30 rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-2xl font-semibold text-[#f3f0ea]">
                  {aiResult?.turkish || localLexiconMatch?.turkish || selectedWord}
                </h3>
                <p className="mt-1 text-base font-medium text-[#d4a259]">
                  {aiResult?.uzbek || localLexiconMatch?.uzbek || selectedSentence.uz}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWord(null)}
                aria-label="Yopish"
                className="p-1.5 rounded-lg text-[#9da6b8] hover:text-[#f3f0ea]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {aiError && <p className="text-xs text-rose-400">{aiError}</p>}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleSaveCurrentWord}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-xs font-semibold"
              >
                {savedNotice ? <Check className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                {savedNotice ? 'Saqlandi' : 'Lug‘atga saqlash'}
              </button>
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => askGeminiExplain(selectedWord, selectedSentence.tr)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#d4a259]/15 hover:bg-[#d4a259]/25 text-[#d4a259] text-xs font-semibold disabled:opacity-60"
              >
                {aiLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Tahlil
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Right Sidebar: Subtitr & Topshiriqlar / Diktant */}
      <aside className="lg:col-span-4 bg-[#141a29] border border-white/10 rounded-2xl overflow-hidden flex flex-col max-h-[680px]">
        <div className="grid grid-cols-2 border-b border-white/10 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setPanelTab('tasks')}
            className={`px-3 py-3 text-center transition-colors border-b-2 ${
              panelTab === 'tasks'
                ? 'border-[#d4a259] text-[#d4a259] bg-[#d4a259]/10'
                : 'border-transparent text-[#9da6b8] hover:bg-white/[0.03]'
            }`}
          >
            Subtitr ({activeSegments.length})
          </button>
          <button
            type="button"
            onClick={() => setPanelTab('dictation')}
            className={`px-3 py-3 text-center transition-colors border-b-2 ${
              panelTab === 'dictation'
                ? 'border-[#d4a259] text-[#d4a259] bg-[#d4a259]/10'
                : dictationResult
                ? 'border-transparent text-emerald-300 hover:bg-white/[0.03]'
                : 'border-transparent text-[#9da6b8] hover:bg-white/[0.03]'
            }`}
          >
            {dictationResult ? `Diktant (${dictationResult.accuracyPercent}%)` : 'Diktant'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-white/5">
          {panelTab === 'dictation' ? (
            <div className="p-4 space-y-3">
              <textarea
                rows={6}
                value={studentDictation}
                onChange={(e) => {
                  setStudentDictation(e.target.value);
                  if (dictationResult) setDictationResult(null);
                }}
                placeholder="Videodagi turkcha gaplarni shu yerga yozing..."
                className="w-full rounded-xl bg-[#0e1320] border border-white/10 p-3 text-xs text-[#f3f0ea] placeholder:text-[#6f7889] focus:outline-none focus:border-[#d4a259] resize-y leading-relaxed"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!studentDictation.trim()}
                  onClick={handleCheckDictation}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] disabled:opacity-50 text-white text-xs font-semibold"
                >
                  <Check className="w-3.5 h-3.5" />
                  Tekshirish
                </button>
                <button
                  type="button"
                  onClick={() => setRevealRef((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-[#d4dce9]"
                >
                  {revealRef ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {revealRef ? 'Yashirish' : 'Asl matn'}
                </button>
              </div>

              {dictationResult && (
                <div className="rounded-xl bg-[#0e1320] border border-white/10 p-3.5 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#f3f0ea]">Natija</span>
                    <span
                      className={`font-bold tabular-nums ${
                        dictationResult.accuracyPercent >= 80
                          ? 'text-emerald-400'
                          : dictationResult.accuracyPercent >= 50
                          ? 'text-[#d4a259]'
                          : 'text-rose-400'
                      }`}
                    >
                      {dictationResult.accuracyPercent}% ({dictationResult.correctCount}/{dictationResult.totalExpected})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-xs leading-relaxed">
                    {dictationResult.tokens.map((tok, i) => {
                      if (tok.status === 'correct') {
                        return (
                          <span key={i} className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                            {tok.expected}
                          </span>
                        );
                      }
                      if (tok.status === 'wrong') {
                        return (
                          <span key={i} className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300">
                            <span className="line-through opacity-75">{tok.actual}</span> →{' '}
                            <span className="font-semibold text-emerald-300">{tok.expected}</span>
                          </span>
                        );
                      }
                      if (tok.status === 'missing') {
                        return (
                          <span
                            key={i}
                            className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30"
                          >
                            + {tok.expected}
                          </span>
                        );
                      }
                      return (
                        <span
                          key={i}
                          className="px-1.5 py-0.5 rounded bg-white/5 text-[#9da6b8] line-through"
                        >
                          {tok.actual}
                        </span>
                      );
                    })}
                  </div>
                  <div className="text-[11px] text-[#9da6b8] tabular-nums pt-2 border-t border-white/10">
                    To‘g‘ri: {dictationResult.correctCount} · Xato: {dictationResult.wrongCount} · Qolgan: {dictationResult.missingCount}
                  </div>
                </div>
              )}

              {revealRef && (
                <div className="rounded-xl bg-[#0e1320] border border-[#d4a259]/30 p-3 space-y-1.5">
                  {activeSegments.map((s) => (
                    <div key={s.id} className="text-xs leading-relaxed">
                      <p className="text-[#f3f0ea]">{s.tr}</p>
                      {s.uz && <p className="text-[#9da6b8] text-[11px]">{s.uz}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            activeSegments.map((seg, idx) => {
              const isActive = activeSegment?.id === seg.id;
              const segCheckpoints = checkpoints.filter((cp) => cp.question.triggerSegmentIndex === idx);
              return (
                <div
                  key={seg.id}
                  className={`p-4 transition-colors space-y-1.5 ${isActive ? 'bg-[#9b1d3a]/15' : 'hover:bg-white/[0.03]'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => jumpToSegment(idx)}
                      className="text-xs font-mono text-[#d4a259] hover:underline tabular-nums"
                    >
                      {formatTime(seg.start)} · {seg.speaker || `${idx + 1}`}
                    </button>
                    {segCheckpoints.map((cp) => {
                      const cpOk = resolvedCheckpoints[cp.question.id];
                      const cpDone = cp.question.id in resolvedCheckpoints;
                      return (
                        <button
                          key={cp.question.id}
                          type="button"
                          onClick={() => {
                            videoElRef.current?.pause();
                            setIsPlaying(false);
                            setSessionFinished(false);
                            setActiveCheckpoint(cp);
                          }}
                          className={`text-[10px] font-medium px-2 py-0.5 rounded border ${
                            cpDone
                              ? cpOk
                                ? 'border-emerald-500/40 text-emerald-300 bg-emerald-500/10'
                                : 'border-rose-500/40 text-rose-300 bg-rose-500/10'
                              : 'border-[#d4a259]/40 text-[#d4a259] bg-[#d4a259]/10'
                          }`}
                        >
                          {EXERCISE_TYPE_LABELS[cp.question.type]}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-sm font-medium text-[#f3f0ea] leading-relaxed">
                    {tokenizeTurkish(seg.tr).map((tok, i) =>
                      tok.isWord ? (
                        <button
                          key={i}
                          type="button"
                          onClick={() => handleWordClick(tok.raw, seg)}
                          className="hover:text-[#d4a259] hover:underline underline-offset-2 cursor-pointer"
                        >
                          {tok.raw}
                        </button>
                      ) : (
                        <span key={i}>{tok.raw}</span>
                      ),
                    )}
                  </p>
                  {seg.uz && <p className="text-xs text-[#9da6b8] leading-relaxed">{seg.uz}</p>}
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
