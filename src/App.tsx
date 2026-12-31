import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Play,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { isSceneCompleted, LevelsPage } from './components/LevelsPage';
import { Reveal } from './components/Reveal';
import { StatsPage } from './components/StatsPage';
import { VideoLearningPlayer } from './components/VideoLearningPlayer';
import { VocabularySection } from './components/VocabularySection';
import {
  HERO_IMAGE,
  INITIAL_CATALOG,
  INITIAL_SCENES,
  LEVEL_INFO,
} from './data/catalog';
import {
  trackSceneCompleted,
  trackSceneView,
  trackSiteVisit,
} from './lib/analytics';
import {
  computeNextStreak,
  loadAttempts,
  loadProfile,
  loadProgressMap,
  loadSavedWords,
  saveAttempts,
  saveProfile,
  saveProgressMap,
  saveSavedWords,
} from './lib/localStore';
import { formatTime } from './lib/subtitles';
import type {
  CefrLevel,
  ExerciseAttempt,
  RouteKey,
  SavedWord,
  SceneItem,
  SceneProgress,
  UserProfile,
} from './types';

const LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1'];
const ATMOSPHERE_PHOTO = '/assets/aistudio/poster_bosphorus_romance_1798468294535_d8544ff0.jpg';
const TELEGRAM_URL = 'https://t.me/turkdili_multilevel';
const OTHER_PROJECTS_URL =
  'https://turktilimarkazi.ai.studio/#/loyihalar/turk-tili-multilevel-kitoblari';

// Curated floating stage motes for subtle theatrical hero ambiance (pure CSS transform/opacity)
const STAGE_MOTES = [
  { left: '12%', bottom: '8%', size: 4, duration: '11s', delay: '0s', driftX: '28px' },
  { left: '24%', bottom: '4%', size: 3, duration: '13s', delay: '2s', driftX: '-20px' },
  { left: '38%', bottom: '12%', size: 5, duration: '10s', delay: '1.2s', driftX: '18px' },
  { left: '52%', bottom: '6%', size: 3, duration: '14s', delay: '3.5s', driftX: '-30px' },
  { left: '66%', bottom: '10%', size: 4, duration: '12s', delay: '0.8s', driftX: '22px' },
  { left: '78%', bottom: '5%', size: 3, duration: '11.5s', delay: '2.8s', driftX: '-16px' },
  { left: '88%', bottom: '14%', size: 5, duration: '13.5s', delay: '4.2s', driftX: '-26px' },
  { left: '46%', bottom: '2%', size: 4, duration: '15s', delay: '5s', driftX: '14px' },
];

// Curated popular clips showcase (diverse real scenes across levels & series)
const POPULAR_CLIP_IDS = [
  'muhtesem-yuzyil-matrakci',
  'cukur-duygusal-anlar',
  'cukur-kafayi-kirdi',
  'sahane-hayatim-kahya',
  'kardeslerim-sarma-yetenekleri',
  'pepee-kustu',
];

function TelegramIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
    </svg>
  );
}

function AppContent() {
  const [route, setRoute] = useState<RouteKey>('home');
  const [selectedLevel, setSelectedLevel] = useState<CefrLevel>('B1');
  const [activeSceneId, setActiveSceneId] = useState<string>(INITIAL_SCENES[0].id);

  // Homepage interactive carousel & fanned series showcase state
  const [clipOffset, setClipOffset] = useState(0);
  const [featuredSeriesIdx, setFeaturedSeriesIdx] = useState(1); // default Çukur

  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [savedWords, setSavedWords] = useState<SavedWord[]>(() => loadSavedWords());
  const [progressMap, setProgressMap] = useState<Record<string, SceneProgress>>(() =>
    loadProgressMap(),
  );
  const [attempts, setAttempts] = useState<ExerciseAttempt[]>(() => loadAttempts());
  const [toast, setToast] = useState<string | null>(null);

  const uiLang = profile.uiLang;

  const activeScene: SceneItem =
    INITIAL_SCENES.find((s) => s.id === activeSceneId) || INITIAL_SCENES[0];
  const activeContent =
    INITIAL_CATALOG.find((c) => c.id === activeScene.contentId) || INITIAL_CATALOG[0];

  const popularClips = useMemo(() => {
    const picked = POPULAR_CLIP_IDS.map((id) => INITIAL_SCENES.find((s) => s.id === id)).filter(
      (s): s is SceneItem => Boolean(s),
    );
    return picked.length >= 3 ? picked : INITIAL_SCENES.slice(0, 6);
  }, []);

  const visibleClips = useMemo(() => {
    const len = popularClips.length;
    if (len === 0) return [];
    const count = Math.min(3, len);
    return Array.from({ length: count }, (_, i) => popularClips[(clipOffset + i) % len]);
  }, [popularClips, clipOffset]);

  const spotlightClip = popularClips[clipOffset % popularClips.length] || INITIAL_SCENES[0];
  const spotlightClipContent =
    INITIAL_CATALOG.find((c) => c.id === spotlightClip.contentId) || INITIAL_CATALOG[0];

  const activeSeries = INITIAL_CATALOG[featuredSeriesIdx] || INITIAL_CATALOG[0];
  const activeSeriesScenes = INITIAL_SCENES.filter((s) => s.contentId === activeSeries.id);
  const activeSeriesCompleted = activeSeriesScenes.filter((s) =>
    isSceneCompleted(s, progressMap[s.id]),
  ).length;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3000);
  }, []);

  useEffect(() => saveProfile(profile), [profile]);
  useEffect(() => saveSavedWords(savedWords), [savedWords]);
  useEffect(() => saveProgressMap(progressMap), [progressMap]);
  useEffect(() => saveAttempts(attempts), [attempts]);

  useEffect(() => {
    document.documentElement.lang = uiLang;
  }, [uiLang]);

  useEffect(() => {
    void trackSiteVisit().catch(() => {});
  }, []);

  const openScene = (sceneId: string) => {
    const targetScene = INITIAL_SCENES.find((s) => s.id === sceneId);
    if (targetScene) {
      const targetContent =
        INITIAL_CATALOG.find((c) => c.id === targetScene.contentId) || INITIAL_CATALOG[0];
      void trackSceneView(targetContent, targetScene).catch(() => {});
    }
    setActiveSceneId(sceneId);
    setRoute('watch');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openLevelsPage = (level?: CefrLevel) => {
    if (level) setSelectedLevel(level);
    setRoute('levels');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrevClips = () => {
    setClipOffset((prev) => (prev - 1 + popularClips.length) % popularClips.length);
  };

  const handleNextClips = () => {
    setClipOffset((prev) => (prev + 1) % popularClips.length);
  };

  const handleSaveWord = (
    payload: Omit<SavedWord, 'id' | 'status' | 'reviewCount' | 'nextReviewAt' | 'addedAt'>,
  ) => {
    const lower = payload.turkish.toLocaleLowerCase('tr-TR');
    if (savedWords.some((w) => w.turkish.toLocaleLowerCase('tr-TR') === lower)) return;
    const now = new Date().toISOString();
    const newWord: SavedWord = {
      ...payload,
      id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      status: 'new',
      reviewCount: 0,
      nextReviewAt: now,
      addedAt: now,
    };
    setSavedWords((prev) => [newWord, ...prev]);
    setProfile((prev) => ({
      ...prev,
      points: prev.points + 5,
      ...computeNextStreak(prev),
    }));
    showToast(
      uiLang === 'uz'
        ? `"${payload.turkish}" lug‘atga saqlandi`
        : `"${payload.turkish}" sözlüğe kaydedildi`,
    );
  };

  const handleReviewWord = (id: string, remembered: boolean) => {
    setSavedWords((prev) =>
      prev.map((w) => {
        if (w.id !== id) return w;
        const count = w.reviewCount + 1;
        return {
          ...w,
          reviewCount: count,
          status: remembered ? (count >= 2 ? 'learned' : 'learning') : 'learning',
          nextReviewAt: new Date(Date.now() + (remembered ? 86400000 * 3 : 3600000)).toISOString(),
        };
      }),
    );
    if (remembered) {
      setProfile((prev) => ({ ...prev, points: prev.points + 5, ...computeNextStreak(prev) }));
    }
  };

  const handleProgressUpdate = (
    watchedSeconds: number,
    durationSeconds: number,
    completed: boolean,
  ) => {
    if (completed) {
      void trackSceneCompleted(activeContent, activeScene).catch(() => {});
    }
    setProgressMap((prev) => {
      const existing = prev[activeScene.id];
      return {
        ...prev,
        [activeScene.id]: {
          sceneId: activeScene.id,
          contentId: activeScene.contentId,
          watchedSeconds: Math.max(existing?.watchedSeconds || 0, watchedSeconds),
          durationSeconds: Math.max(1, durationSeconds),
          completed: Boolean(existing?.completed || completed),
          bestScore: existing?.bestScore || 0,
          attemptsCount: existing?.attemptsCount || 0,
          lastWatchedAt: new Date().toISOString(),
          completedCheckpoints: existing?.completedCheckpoints || [],
        },
      };
    });
  };

  const handleCheckpointCompleted = (checkpointId: string, isCorrect: boolean) => {
    setProgressMap((prev) => {
      const existing = prev[activeScene.id] || {
        sceneId: activeScene.id,
        contentId: activeScene.contentId,
        watchedSeconds: 0,
        durationSeconds: activeScene.durationSeconds,
        completed: false,
        bestScore: 0,
        attemptsCount: 0,
        lastWatchedAt: new Date().toISOString(),
        completedCheckpoints: [],
      };
      const set = new Set(existing.completedCheckpoints || []);
      set.add(checkpointId);
      const allCheckpointsDone =
        activeScene.exercises.length > 0 && set.size >= activeScene.exercises.length;
      return {
        ...prev,
        [activeScene.id]: {
          ...existing,
          completed: Boolean(existing.completed || allCheckpointsDone),
          completedCheckpoints: Array.from(set),
          lastWatchedAt: new Date().toISOString(),
        },
      };
    });
    if (isCorrect) {
      setProfile((prev) => ({ ...prev, points: prev.points + 15, ...computeNextStreak(prev) }));
    }
  };

  const handleToggleSceneCompleted = () => {
    const currentlyDone = isSceneCompleted(activeScene, progressMap[activeScene.id]);
    const nextDone = !currentlyDone;
    if (nextDone) {
      void trackSceneCompleted(activeContent, activeScene).catch(() => {});
    }
    setProgressMap((prev) => {
      const existing = prev[activeScene.id];
      return {
        ...prev,
        [activeScene.id]: {
          sceneId: activeScene.id,
          contentId: activeScene.contentId,
          watchedSeconds: existing?.watchedSeconds || 0,
          durationSeconds: existing?.durationSeconds || activeScene.durationSeconds,
          completed: nextDone,
          bestScore: existing?.bestScore || 0,
          attemptsCount: nextDone ? existing?.attemptsCount || 0 : 0,
          lastWatchedAt: new Date().toISOString(),
          completedCheckpoints: nextDone ? existing?.completedCheckpoints || [] : [],
        },
      };
    });
    showToast(
      nextDone
        ? uiLang === 'uz'
          ? 'Dars bajarildi deb belgilandi'
          : 'Ders tamamlandı olarak işaretlendi'
        : uiLang === 'uz'
          ? 'Bajarildi belgisi olib tashlandi'
          : 'Tamamlandı işareti kaldırıldı',
    );
  };

  const handleQuizComplete = (correct: number, total: number, durationSeconds: number) => {
    void trackSceneCompleted(activeContent, activeScene).catch(() => {});
    const scorePercent = total > 0 ? Math.round((correct / total) * 100) : 0;
    const attempt: ExerciseAttempt = {
      id: `att_${Date.now()}`,
      sceneId: activeScene.id,
      contentId: activeScene.contentId,
      level: activeScene.level,
      difficulty: activeScene.difficulty,
      correctCount: correct,
      totalCount: total,
      scorePercent,
      durationSeconds,
      createdAt: new Date().toISOString(),
    };
    setAttempts((prev) => [attempt, ...prev]);
    setProgressMap((prev) => {
      const existing = prev[activeScene.id];
      return {
        ...prev,
        [activeScene.id]: {
          sceneId: activeScene.id,
          contentId: activeScene.contentId,
          watchedSeconds: existing?.watchedSeconds || activeScene.durationSeconds,
          durationSeconds: existing?.durationSeconds || activeScene.durationSeconds,
          completed: true,
          bestScore: Math.max(existing?.bestScore || 0, scorePercent),
          attemptsCount: (existing?.attemptsCount || 0) + 1,
          lastWatchedAt: new Date().toISOString(),
          completedCheckpoints: existing?.completedCheckpoints || [],
        },
      };
    });
    setProfile((prev) => ({
      ...prev,
      points: prev.points + correct * 10 + 20,
      ...computeNextStreak(prev),
    }));
    showToast(
      uiLang === 'uz'
        ? `Test yakunlandi: ${scorePercent}% (${correct}/${total})`
        : `Test tamamlandı: ${scorePercent}% (${correct}/${total})`,
    );
  };

  // Fanned card tilt angles matching the theatrical character deck (17 items)
  const fanStyles = [
    { rotate: -17, tx: 0, ty: 58, scale: 0.70, z: 1 },
    { rotate: -15.2, tx: 0, ty: 49, scale: 0.74, z: 3 },
    { rotate: -13.4, tx: 0, ty: 40, scale: 0.78, z: 6 },
    { rotate: -11.5, tx: 0, ty: 32, scale: 0.82, z: 9 },
    { rotate: -9.5, tx: 0, ty: 24, scale: 0.86, z: 13 },
    { rotate: -7.5, tx: 0, ty: 17, scale: 0.90, z: 17 },
    { rotate: -5.4, tx: 0, ty: 11, scale: 0.93, z: 22 },
    { rotate: -3.2, tx: 0, ty: 6, scale: 0.96, z: 28 },
    { rotate: -1.1, tx: 0, ty: 2, scale: 1.0, z: 38 },
    { rotate: 1.1, tx: 0, ty: 2, scale: 1.0, z: 38 },
    { rotate: 3.2, tx: 0, ty: 6, scale: 0.96, z: 28 },
    { rotate: 5.4, tx: 0, ty: 11, scale: 0.93, z: 22 },
    { rotate: 7.5, tx: 0, ty: 17, scale: 0.90, z: 17 },
    { rotate: 9.5, tx: 0, ty: 24, scale: 0.86, z: 13 },
    { rotate: 11.5, tx: 0, ty: 32, scale: 0.82, z: 9 },
    { rotate: 13.4, tx: 0, ty: 40, scale: 0.78, z: 6 },
    { rotate: 15.2, tx: 0, ty: 49, scale: 0.74, z: 3 },
    { rotate: 17, tx: 0, ty: 58, scale: 0.70, z: 1 },
  ];

  return (
    <div className="min-h-screen bg-[#03060f] text-[#f3f0ea] flex flex-col">
      <Header
        route={route}
        uiLang={uiLang}
        vocabCount={savedWords.length}
        onNavigate={(r) => {
          setRoute(r);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onToggleLang={() =>
          setProfile((p) => ({ ...p, uiLang: p.uiLang === 'uz' ? 'tr' : 'uz' }))
        }
      />

      <main className="flex-1">
        {/* HOME PAGE: Theatrical Spotlight Cinema Experience */}
        {route === 'home' && (
          <div key="home" className="animate-page-enter">
            {/* 1. THEATRICAL SPOTLIGHT HERO */}
            <section className="relative min-h-[68svh] sm:min-h-[78svh] flex items-center justify-center overflow-hidden bg-[#02040a]">
              {/* Slow Ken Burns cinema background */}
              <img
                src={HERO_IMAGE}
                alt="İstanbul Boğazı"
                referrerPolicy="no-referrer"
                className="animate-ken-burns absolute inset-0 w-full h-full object-cover object-center opacity-50"
              />

              {/* Theatrical royal-blue & gold stage spotlight glows */}
              <div
                aria-hidden="true"
                className="animate-stage-pulse pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[780px] h-[520px] rounded-full bg-[radial-gradient(circle,rgba(37,86,184,0.48)_0%,rgba(7,19,48,0.18)_48%,transparent_72%)] blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 w-[620px] h-[220px] rounded-full bg-[radial-gradient(circle,rgba(230,189,107,0.22)_0%,transparent_70%)] blur-2xl"
              />

              {/* Measured scrim blending into obsidian */}
              <div className="absolute inset-0 bg-gradient-to-b from-[#071330]/75 via-[#03060f]/55 to-[#02040a]" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_25%,rgba(2,4,10,0.88)_100%)]" />

              {/* Subtle sweeping theatrical stage beams */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                <div className="animate-beam-sweep absolute -top-1/3 left-0 w-72 h-[170%] bg-gradient-to-b from-[#e6bd6b]/18 via-[#4d8dff]/10 to-transparent blur-2xl" />
                <div className="animate-beam-sweep-alt absolute -top-1/3 right-0 w-64 h-[170%] bg-gradient-to-b from-[#4d8dff]/16 via-[#e6bd6b]/8 to-transparent blur-2xl" />
              </div>

              {/* Floating golden dust motes */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                {STAGE_MOTES.map((m, idx) => (
                  <span
                    key={idx}
                    className="float-mote absolute rounded-full bg-[#f5d88f]"
                    style={{
                      left: m.left,
                      bottom: m.bottom,
                      width: m.size,
                      height: m.size,
                      boxShadow: '0 0 10px 2px rgba(245, 216, 143, 0.6)',
                      ['--duration' as string]: m.duration,
                      ['--delay' as string]: m.delay,
                      ['--drift-x' as string]: m.driftX,
                    }}
                  />
                ))}
              </div>

              {/* Centered theatrical title lockup */}
              <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-24 lg:py-28 text-center space-y-5 sm:space-y-6">
                <p className="animate-hero-up-1 text-[11px] sm:text-sm font-mono tracking-[0.24em] sm:tracking-[0.34em] uppercase text-[#c9d6eb]">
                  {uiLang === 'uz'
                    ? 'İzle · Dinle · Anla · Öğren'
                    : 'İzle · Dinle · Anla · Öğren'}
                </p>

                <h1 className="animate-hero-up-2 font-display text-[2rem] sm:text-5xl lg:text-[4.45rem] font-bold tracking-tight leading-[1.08] sm:leading-[1.06] [text-wrap:balance] drop-shadow-[0_12px_36px_rgba(0,0,0,0.85)]">
                  {uiLang === 'uz' ? (
                    <>
                      <span className="animate-gold-text">
                        Turk tilini seriallar bilan o‘rganing,
                      </span>
                      <br />
                      <span className="italic font-medium text-[#f3f0ea]">
                        hayot ichida kashf eting!
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="animate-gold-text">
                        Türkçeyi Dizilerle Öğren,
                      </span>
                      <br />
                      <span className="italic font-medium text-[#f3f0ea]">
                        Hayatın İçinde Keşfet!
                      </span>
                    </>
                  )}
                </h1>

                <p className="animate-hero-up-3 mx-auto max-w-2xl text-sm sm:text-lg text-[#d8e1f0] leading-relaxed font-normal drop-shadow-[0_4px_18px_rgba(0,0,0,0.8)]">
                  {uiLang === 'uz'
                    ? 'Sevimli turk seriallaringizni tomosha qilar ekansiz, turk tilini rivojlantiring. Haqiqiy dialoglarni kashf eting, yangi so‘zlarni o‘rganing va interaktiv mashqlar bilan bilimingizni mustahkamlang.'
                    : 'Sevdiğiniz Türk dizilerini izlerken Türkçenizi geliştirin. Gerçek diyalogları keşfedin, yeni kelimeler öğrenin ve interaktif alıştırmalarla bilginizi pekiştirin.'}
                </p>

                {/* Strictly ONE main hero button with theatrical sheen sweep */}
                <div className="animate-hero-up-4 pt-2 sm:pt-3 flex justify-center">
                  <button
                    onClick={() => openLevelsPage()}
                    className="btn-sheen min-h-[46px] inline-flex items-center justify-center gap-2.5 px-7 sm:px-8 py-3.5 rounded-full bg-[#9b1d3a] hover:bg-[#be2549] text-sm sm:text-base font-semibold text-[#f3f0ea] shadow-[0_14px_40px_-8px_rgba(155,29,58,0.75)] ring-1 ring-white/20 transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
                  >
                    {uiLang === 'uz' ? 'Seriallarni kashf etish' : 'Dizileri keşfet'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </section>

            {/* 2. ATMOSPHERIC SYNOPSIS BAND (matching reference SINOPSIS) */}
            <section className="relative overflow-hidden py-16 sm:py-24 lg:py-32 bg-[#02040a]">
              <img
                src={ATMOSPHERE_PHOTO}
                alt="Istanbul oqshomi"
                referrerPolicy="no-referrer"
                className="animate-ken-burns absolute inset-0 w-full h-full object-cover object-center opacity-45"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#02040a] via-[#061129]/60 to-[#02040a]" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(3,6,15,0.45)_0%,rgba(2,4,10,0.92)_100%)]" />

              <Reveal className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-5 sm:space-y-6">
                <h2 className="font-display text-3xl sm:text-5xl font-semibold tracking-[0.18em] sm:tracking-[0.26em] text-[#f3f0ea] uppercase">
                  HİKÂYE
                </h2>
                <div className="animate-line-expand w-24 h-[1px] mx-auto bg-gradient-to-r from-transparent via-[#e6bd6b] to-transparent" />
                <p className="text-sm sm:text-lg text-[#e0e6f2] leading-relaxed sm:leading-loose">
                  {uiLang === 'uz'
                    ? 'DİZİYLE TÜRKÇE — sevimli turk seriallari va multfilmlarining qisqa sahnalari orqali jonli nutqni o‘rganish platformasi. Har bir videoda sinxron turkcha-o‘zbekcha subtitrlar, gapni bosib so‘z ma’nosini ko‘rish, avtomatik pauza bo‘ladigan interaktiv testlar va eshitib yozish diktanti jamlangan.'
                    : 'DİZİYLE TÜRKÇE — sevilen Türk dizileri ve çizgi filmlerin kısa sahneleriyle canlı Türkçeyi öğrenme platformu. Her videoda senkron Türkçe-Özbekçe altyazılar, kelime analizi, otomatik duraklamalı testler ve dikte çalışması bir aradadır.'}
                </p>

                <div className="pt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs sm:text-sm font-mono text-[#c9d6eb]">
                  <span>{uiLang === 'uz' ? 'TR + UZ subtitr' : 'TR + UZ altyazı'}</span>
                  <span className="text-[#e6bd6b]" aria-hidden="true">·</span>
                  <span>{uiLang === 'uz' ? 'Pauzali testlar' : 'Duraklamalı test'}</span>
                  <span className="text-[#e6bd6b]" aria-hidden="true">·</span>
                  <span>{uiLang === 'uz' ? 'Diktant va lug‘at' : 'Dikte ve sözlük'}</span>
                </div>
              </Reveal>
            </section>

            {/* 3. POPULAR CLIPS CAROUSEL (matching reference POPULAR CLIP) */}
            <section className="relative overflow-hidden py-14 sm:py-24 lg:py-28 bg-[#02040a]">
              {/* Backlit stage image & royal-blue halo behind spotlight play button */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[360px] sm:h-[420px] flex items-center justify-center overflow-hidden">
                <img
                  key={spotlightClip.id}
                  src={spotlightClip.posterUrl || spotlightClipContent.posterUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="animate-spotlight-swap h-[320px] sm:h-[390px] w-auto object-cover opacity-50 [mask-image:radial-gradient(ellipse_at_center,black_22%,transparent_72%)]"
                />
                <div className="absolute w-[340px] sm:w-[520px] h-[260px] sm:h-[340px] rounded-full bg-[radial-gradient(circle,rgba(37,86,184,0.48)_0%,transparent_70%)] blur-3xl animate-stage-pulse" />
              </div>

              <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 space-y-10 sm:space-y-12">
                {/* Centered POPULAR CLIP Banner + Pulsing Spotlight Play Button */}
                <Reveal className="flex flex-col items-center text-center gap-5 sm:gap-6 pt-4 sm:pt-8">
                  <div className="px-5 sm:px-7 py-2 sm:py-2.5 bg-white/15 backdrop-blur-md border border-white/25 rounded-sm shadow-[0_12px_35px_rgba(0,0,0,0.65)]">
                    <h2 className="font-mono text-xs sm:text-base font-semibold tracking-[0.22em] sm:tracking-[0.28em] text-[#f3f0ea] uppercase">
                      {uiLang === 'uz' ? 'MASHHUR LAVHALAR' : 'POPÜLER SAHNELER'}
                    </h2>
                  </div>

                  {/* Animated Play trigger with expanding stage ripple rings */}
                  <button
                    onClick={() => openScene(spotlightClip.id)}
                    aria-label={spotlightClip.title}
                    className="relative group w-20 h-20 rounded-full flex items-center justify-center cursor-pointer"
                  >
                    <span className="animate-play-ripple absolute inset-0 rounded-full border-2 border-[#4d8dff]/80" />
                    <span className="animate-play-ripple-delayed absolute inset-0 rounded-full border border-[#e6bd6b]/70" />
                    <span className="relative w-16 h-16 rounded-full bg-gradient-to-br from-[#1d4ed8] to-[#0b235a] border-2 border-white/90 flex items-center justify-center shadow-[0_0_32px_rgba(59,130,246,0.75)] group-hover:scale-110 transition-transform duration-200">
                      <Play className="w-7 h-7 text-white fill-white ml-1" />
                    </span>
                  </button>

                  <p className="text-xs sm:text-sm text-[#c9d6eb] font-medium px-2">
                    — {spotlightClip.title} ({spotlightClipContent.title}) —
                  </p>
                </Reveal>

                {/* 3-Card Interactive Carousel (side arrows on sm+, bottom arrows on phone) */}
                <Reveal delayMs={120} className="relative space-y-5 sm:space-y-0">
                  <div className="flex items-center gap-3 sm:gap-5">
                    <button
                      onClick={handlePrevClips}
                      aria-label={uiLang === 'uz' ? 'Oldingi' : 'Önceki'}
                      className="hidden sm:flex shrink-0 w-11 h-11 md:w-12 md:h-12 rounded-full items-center justify-center text-[#c9d6eb] hover:text-[#f5d88f] hover:bg-white/[0.08] transition-all duration-200 hover:-translate-x-0.5 cursor-pointer"
                    >
                      <ChevronLeft className="w-7 h-7 sm:w-8 sm:h-8 stroke-[1.75]" />
                    </button>

                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                      {visibleClips.map((scene, idx) => {
                        const content =
                          INITIAL_CATALOG.find((c) => c.id === scene.contentId) || INITIAL_CATALOG[0];
                        const done = isSceneCompleted(scene, progressMap[scene.id]);
                        return (
                          <article
                            key={`${scene.id}_${clipOffset}`}
                            onClick={() => openScene(scene.id)}
                            style={{ animationDelay: `${idx * 75}ms` }}
                            className={`animate-card-reveal group cursor-pointer flex-col items-center text-center space-y-3 ${
                              idx === 2 ? 'hidden lg:flex' : 'flex'
                            }`}
                          >
                            <div className="cinema-card-glow relative w-full aspect-[16/10] rounded-sm overflow-hidden bg-[#0a1428] border border-white/25 transition-all duration-300 group-hover:-translate-y-1.5">
                              <img
                                src={scene.posterUrl || content.posterUrl}
                                alt={scene.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover object-top group-hover:scale-110 transition-transform duration-500"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-[#02040a]/85 via-black/15 to-transparent" />
                              <div className="absolute inset-0 flex items-center justify-center">
                                <span className="w-11 h-11 rounded-full bg-white/20 backdrop-blur-sm border border-white/80 flex items-center justify-center text-white group-hover:bg-[#9b1d3a] group-hover:border-[#f5d88f] group-hover:scale-110 transition-all duration-250 shadow-lg">
                                  <Play className="w-4 h-4 fill-current ml-0.5" />
                                </span>
                              </div>
                              {done && (
                                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-sm bg-emerald-600/95 text-[10px] font-mono font-semibold text-white inline-flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" />
                                  {uiLang === 'uz' ? 'Bajarildi' : 'Tamamlandı'}
                                </span>
                              )}
                            </div>

                            <div className="space-y-0.5 px-1">
                              <h3 className="text-sm sm:text-base font-semibold text-[#f3f0ea] group-hover:text-[#f5d88f] transition-colors line-clamp-1">
                                -{scene.title}-
                              </h3>
                              <p className="text-xs text-[#9eb0cc]">{content.title}</p>
                            </div>

                            <div className="w-3/4 h-[1px] bg-white/25" />

                            <div className="flex items-center gap-2 text-[11px] font-mono text-[#c9d6eb] tabular-nums">
                              <span className="text-[#e6bd6b] font-semibold">{scene.level}</span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3 opacity-80" />
                                {formatTime(scene.durationSeconds)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {scene.exercises.length} {uiLang === 'uz' ? 'test' : 'test'}
                              </span>
                            </div>
                          </article>
                        );
                      })}
                    </div>

                    <button
                      onClick={handleNextClips}
                      aria-label={uiLang === 'uz' ? 'Keyingi' : 'Sonraki'}
                      className="hidden sm:flex shrink-0 w-11 h-11 md:w-12 md:h-12 rounded-full items-center justify-center text-[#c9d6eb] hover:text-[#f5d88f] hover:bg-white/[0.08] transition-all duration-200 hover:translate-x-0.5 cursor-pointer"
                    >
                      <ChevronRight className="w-7 h-7 sm:w-8 sm:h-8 stroke-[1.75]" />
                    </button>
                  </div>

                  {/* Mobile prev/next controls centered below cards */}
                  <div className="flex sm:hidden items-center justify-center gap-4 pt-1">
                    <button
                      onClick={handlePrevClips}
                      aria-label={uiLang === 'uz' ? 'Oldingi' : 'Önceki'}
                      className="w-11 h-11 rounded-full bg-white/[0.06] border border-white/15 flex items-center justify-center text-[#f3f0ea] active:scale-95 transition-transform cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <span className="text-xs font-mono text-[#9eb0cc] tabular-nums">
                      {(clipOffset % popularClips.length) + 1} / {popularClips.length}
                    </span>
                    <button
                      onClick={handleNextClips}
                      aria-label={uiLang === 'uz' ? 'Keyingi' : 'Sonraki'}
                      className="w-11 h-11 rounded-full bg-white/[0.06] border border-white/15 flex items-center justify-center text-[#f3f0ea] active:scale-95 transition-transform cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                </Reveal>
              </div>
            </section>

            {/* 4. FANNED SERIES SHOWCASE DECK (matching reference CHARACTERS section) */}
            <section className="relative overflow-hidden py-16 sm:py-24 lg:py-32 bg-[#040a18] border-y border-white/[0.08]">
              {/* Blurred dynamic backdrop from active selected series */}
              <img
                key={`bg-${activeSeries.id}`}
                src={activeSeries.bannerUrl || activeSeries.posterUrl}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="animate-spotlight-swap absolute inset-0 w-full h-full object-cover object-center opacity-20 blur-sm scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#040a18]/92 via-[#040a18]/78 to-[#071330]/92" />

              <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-10 lg:gap-10 items-center">
                {/* Left: Outlined Label + Mobile Snap Strip / Desktop Fanned Deck */}
                <Reveal className="lg:col-span-7 space-y-6 sm:space-y-10 min-w-0">
                  <div className="inline-block px-5 py-2 border border-white/65 bg-[#040a18]/60 backdrop-blur-sm">
                    <h2 className="font-mono text-sm sm:text-base font-semibold tracking-[0.26em] text-[#f3f0ea] uppercase">
                      {uiLang === 'uz' ? 'SERIALLAR' : 'DİZİLER'}
                    </h2>
                  </div>

                  {/* Mobile: crisp horizontal snap-scrolling poster strip */}
                  <div className="flex sm:hidden items-center gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory py-2 -mx-4 px-4">
                    {INITIAL_CATALOG.map((item, idx) => {
                      const isActive = idx === featuredSeriesIdx;
                      return (
                        <button
                          key={`m-${item.id}`}
                          onClick={() => setFeaturedSeriesIdx(idx)}
                          aria-label={item.title}
                          className={`relative shrink-0 snap-center w-24 aspect-[3/4] rounded-md overflow-hidden border transition-all duration-200 cursor-pointer ${
                            isActive
                              ? 'border-[#e6bd6b] scale-105 shadow-[0_14px_30px_rgba(0,0,0,0.9),0_0_20px_rgba(230,189,107,0.4)]'
                              : 'border-white/20 opacity-75'
                          }`}
                        >
                          <img
                            src={item.posterUrl}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/90 to-transparent" />
                          <span className="absolute bottom-1.5 inset-x-1 text-[10px] font-medium text-[#f3f0ea] truncate text-center">
                            {item.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Tablet / Desktop: iconic fanned overlapping deck */}
                  <div className="hidden sm:flex items-end justify-center pt-8 pb-10 px-6 overflow-x-auto no-scrollbar">
                    {INITIAL_CATALOG.map((item, idx) => {
                      const isActive = idx === featuredSeriesIdx;
                      const style = fanStyles[idx % fanStyles.length];
                      return (
                        <button
                          key={item.id}
                          onClick={() => setFeaturedSeriesIdx(idx)}
                          onMouseEnter={() => setFeaturedSeriesIdx(idx)}
                          aria-label={item.title}
                          style={{
                            transform: isActive
                              ? 'rotate(0deg) translate3d(0, -18px, 0) scale(1.08)'
                              : `rotate(${style.rotate}deg) translate3d(0, ${style.ty}px, 0) scale(${style.scale})`,
                            zIndex: isActive ? 60 : style.z,
                            marginLeft: idx === 0 ? 0 : '-1.6rem',
                          }}
                          className={`relative shrink-0 w-24 md:w-28 lg:w-30 aspect-[3/4] rounded-md overflow-hidden border transition-all duration-300 ease-out cursor-pointer focus:outline-none ${
                            isActive
                              ? 'border-[#e6bd6b] shadow-[0_24px_48px_-10px_rgba(0,0,0,0.95),0_0_32px_rgba(230,189,107,0.45)]'
                              : 'border-white/25 opacity-75 hover:opacity-100 shadow-[0_14px_30px_rgba(0,0,0,0.75)]'
                          }`}
                        >
                          <img
                            src={item.posterUrl}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/85 to-transparent" />
                          <span className="absolute bottom-1.5 inset-x-1 text-[10px] font-medium text-[#f3f0ea] truncate text-center">
                            {item.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-xs sm:text-sm text-[#9eb0cc]">
                    {uiLang === 'uz'
                      ? 'Serial ustiga bosing yoki kursingizni olib boring — batafsil ma’lumot ochiladi.'
                      : 'Bir diziye tıklayın veya üzerine gelin — detayları görünür.'}
                  </p>
                </Reveal>

                {/* Right: Spotlight Active Series Portrait */}
                <Reveal delayMs={140} className="lg:col-span-5 flex flex-col items-center text-center space-y-4">
                  <div className="animate-card-float w-full flex justify-center">
                    <div
                      key={activeSeries.id}
                      onClick={() => openLevelsPage(activeSeries.level)}
                      className="animate-spotlight-swap group relative w-full max-w-[260px] sm:max-w-[300px] aspect-[3/4] rounded-lg overflow-hidden border border-[#e6bd6b]/45 shadow-[0_28px_70px_-14px_rgba(0,0,0,0.92),0_0_46px_-8px_rgba(37,86,184,0.45)] cursor-pointer"
                    >
                    <img
                      src={activeSeries.posterUrl}
                      alt={activeSeries.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#03060f]/95 via-transparent to-transparent" />
                    <div className="absolute bottom-0 inset-x-0 p-5 text-left space-y-1.5">
                      <p className="text-xs font-mono text-[#e6bd6b]">
                        {activeSeries.level} · {activeSeriesScenes.length}{' '}
                        {uiLang === 'uz' ? 'video' : 'video'}
                        {activeSeriesCompleted > 0
                          ? ` · ${activeSeriesCompleted}/${activeSeriesScenes.length} ✓`
                          : ''}
                      </p>
                      <p className="text-xs text-[#d6e0f0] line-clamp-2 leading-relaxed">
                        {uiLang === 'uz' ? activeSeries.descriptionUz : activeSeries.descriptionTr}
                      </p>
                    </div>
                  </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="font-display text-2xl sm:text-3xl text-[#f3f0ea]">
                      - {activeSeries.title} -
                    </h3>
                    <button
                      onClick={() => openLevelsPage(activeSeries.level)}
                      className="btn-sheen inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#10234d] hover:bg-[#1a397a] border border-white/20 text-xs sm:text-sm font-semibold text-[#f3f0ea] transition-colors cursor-pointer"
                    >
                      {uiLang === 'uz'
                        ? `${activeSeries.level} darslarini ochish`
                        : `${activeSeries.level} derslerini aç`}
                      <ArrowRight className="w-3.5 h-3.5 text-[#e6bd6b]" />
                    </button>
                  </div>
                </Reveal>
              </div>
            </section>

            {/* 5. COMPACT LEVELS STRIP (A1–C1) */}
            <section
              id="darajalar"
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-8 scroll-mt-16"
            >
              <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.1] pb-6">
                <div className="space-y-2">
                  <p className="text-xs font-mono uppercase tracking-[0.22em] text-[#e6bd6b]">
                    {uiLang === 'uz' ? 'A1 dan C1 gacha' : 'A1’den C1’e'}
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl text-[#f3f0ea]">
                    {uiLang === 'uz' ? 'Darajalar' : 'Seviyeler'}
                  </h2>
                </div>

                <button
                  onClick={() => openLevelsPage()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0b1630] hover:bg-[#13254f] border border-[#e6bd6b]/40 text-sm font-semibold text-[#f3f0ea] transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap"
                >
                  {uiLang === 'uz' ? 'Barcha darajalar' : 'Tüm seviyeler'}
                  <ArrowRight className="w-4 h-4 text-[#e6bd6b]" />
                </button>
              </Reveal>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
                {LEVELS.map((lv, idx) => {
                  const scenes = INITIAL_SCENES.filter((s) => s.level === lv);
                  const completed = scenes.filter((s) =>
                    isSceneCompleted(s, progressMap[s.id]),
                  ).length;
                  const allDone = scenes.length > 0 && completed === scenes.length;
                  return (
                    <Reveal key={lv} delayMs={idx * 65}>
                      <button
                        onClick={() => openLevelsPage(lv)}
                        className={`group w-full h-full text-left rounded-md bg-[#0b1630]/85 border p-5 transition-all duration-300 hover:-translate-y-1 cursor-pointer flex flex-col justify-between gap-4 ${
                          allDone
                            ? 'border-emerald-500/45 hover:border-emerald-400/75'
                            : 'border-white/12 hover:border-[#e6bd6b]/55'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-2xl font-bold text-[#e6bd6b] inline-flex items-center gap-1.5">
                              {lv}
                              {allDone && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                            </span>
                            <span
                              className={`text-xs font-mono tabular-nums ${
                                allDone ? 'text-emerald-400' : 'text-[#9eb0cc]'
                              }`}
                            >
                              {scenes.length > 0
                                ? completed > 0
                                  ? `${completed}/${scenes.length}`
                                  : `${scenes.length} ${uiLang === 'uz' ? 'video' : 'video'}`
                                : uiLang === 'uz'
                                  ? 'Tez kunda'
                                  : 'Yakında'}
                            </span>
                          </div>
                          <h3 className="font-display text-lg text-[#f3f0ea]">
                            {uiLang === 'uz' ? LEVEL_INFO[lv].nameUz : LEVEL_INFO[lv].nameTr}
                          </h3>
                          <p className="text-xs text-[#9eb0cc] leading-relaxed">
                            {uiLang === 'uz' ? LEVEL_INFO[lv].descUz : LEVEL_INFO[lv].descTr}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#e6bd6b] group-hover:translate-x-1 transition-transform">
                          {uiLang === 'uz' ? 'Darslarni ko‘rish' : 'Dersleri gör'}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    </Reveal>
                  );
                })}
              </div>
            </section>

            {/* 6. TELEGRAM, OTHER PROJECTS & PROJECT OWNER */}
            <section className="bg-[#050c1f] border-t border-white/[0.08]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-6">
                <div className="grid md:grid-cols-2 gap-6">
                  <Reveal>
                    <div className="h-full rounded-md bg-[#0b1630] border border-white/12 p-6 sm:p-7 flex flex-col justify-between gap-5 transition-colors hover:border-[#e6bd6b]/40">
                      <div className="space-y-2">
                        <p className="text-xs font-mono uppercase tracking-[0.22em] text-[#e6bd6b]">
                          {uiLang === 'uz' ? 'Telegram kanal' : 'Telegram kanalı'}
                        </p>
                        <h3 className="font-display text-2xl text-[#f3f0ea]">
                          {uiLang === 'uz'
                            ? 'O‘rganishda birga davom etaylik!'
                            : 'Öğrenmeye Birlikte Devam Edelim!'}
                        </h3>
                        <p className="text-sm text-[#9eb0cc] leading-relaxed">
                          {uiLang === 'uz'
                            ? 'Yangi video darslar, foydali iboralar va muntazam turk tili materiallaridan xabardor bo‘lish uchun Telegram kanalimizga qo‘shiling.'
                            : 'Yeni video dersler, faydalı ifadeler ve düzenli Türkçe içeriklerden haberdar olmak için Telegram kanalımıza katılın.'}
                        </p>
                      </div>
                      <div>
                        <a
                          href={TELEGRAM_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-sheen w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#9b1d3a] hover:bg-[#be2549] text-sm font-semibold text-[#f3f0ea] transition-colors text-center"
                        >
                          <TelegramIcon className="w-4 h-4 shrink-0" />
                          {uiLang === 'uz' ? 'Telegram kanaliga qo‘shiling' : 'Telegram Kanalına Katıl'}
                        </a>
                      </div>
                    </div>
                  </Reveal>

                  <Reveal delayMs={110}>
                    <div className="h-full rounded-md bg-[#0b1630] border border-white/12 p-6 sm:p-7 flex flex-col justify-between gap-5 transition-colors hover:border-[#e6bd6b]/40">
                      <div className="space-y-2">
                        <p className="text-xs font-mono uppercase tracking-[0.22em] text-[#e6bd6b]">
                          {uiLang === 'uz' ? 'Boshqa loyihalar' : 'Diğer projeler'}
                        </p>
                        <h3 className="font-display text-2xl text-[#f3f0ea]">
                          {uiLang === 'uz'
                            ? 'Boshqa ta’lim loyihalarimiz'
                            : 'Diğer Eğitim Projelerimiz'}
                        </h3>
                        <p className="text-sm text-[#9eb0cc] leading-relaxed">
                          {uiLang === 'uz'
                            ? 'Turk tili va Multilevel imtihonlariga tayyorgarlik uchun yaratilgan kitoblar va qo‘shimcha ta’lim loyihalari bilan tanishing.'
                            : 'Türkçe ve Multilevel sınavlarına hazırlık için hazırlanan kitapları ve ek eğitim projelerimizi inceleyin.'}
                        </p>
                      </div>
                      <div>
                        <a
                          href={OTHER_PROJECTS_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-sheen w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#13254f] hover:bg-[#1c3673] border border-[#e6bd6b]/40 text-sm font-semibold text-[#f3f0ea] transition-colors text-center"
                        >
                          {uiLang === 'uz' ? 'Barcha loyihalarni ko‘rish' : 'Tüm projeleri gör'}
                          <ArrowUpRight className="w-4 h-4 text-[#e6bd6b] shrink-0" />
                        </a>
                      </div>
                    </div>
                  </Reveal>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* DEDICATED LEVELS PAGE */}
        {route === 'levels' && (
          <div key="levels" className="animate-page-enter">
            <LevelsPage
              uiLang={uiLang}
              selectedLevel={selectedLevel}
              progressMap={progressMap}
              onSelectLevel={setSelectedLevel}
              onOpenScene={openScene}
            />
          </div>
        )}

        {/* WATCH PAGE */}
        {route === 'watch' && (
          <div key={`watch-${activeScene.id}`} className="animate-page-enter">
            <VideoLearningPlayer
              content={activeContent}
              scene={activeScene}
              uiLang={uiLang}
              initialSubMode={profile.preferredSubMode}
              autoPauseDefault={profile.autoPauseCheckpoints}
              savedWords={savedWords}
              completedCheckpoints={progressMap[activeScene.id]?.completedCheckpoints || []}
              isCompleted={isSceneCompleted(activeScene, progressMap[activeScene.id])}
              onToggleCompleted={handleToggleSceneCompleted}
              nextScene={(() => {
                const idx = INITIAL_SCENES.findIndex((s) => s.id === activeScene.id);
                return idx >= 0 && idx + 1 < INITIAL_SCENES.length ? INITIAL_SCENES[idx + 1] : null;
              })()}
              onSelectNextScene={(nextId) => openScene(nextId)}
              onBack={() => openLevelsPage(activeScene.level)}
              onSaveWord={handleSaveWord}
              onCheckpointCompleted={handleCheckpointCompleted}
              onProgressUpdate={handleProgressUpdate}
              onQuizComplete={handleQuizComplete}
            />
          </div>
        )}

        {/* VOCABULARY PAGE */}
        {route === 'vocabulary' && (
          <div key="vocabulary" className="animate-page-enter">
            <VocabularySection
              words={savedWords}
              uiLang={uiLang}
              defaultLevel={profile.level}
              onAddWord={handleSaveWord}
              onReviewWord={handleReviewWord}
              onDeleteWord={(id) => setSavedWords((prev) => prev.filter((w) => w.id !== id))}
            />
          </div>
        )}

        {/* STATISTICS PAGE */}
        {route === 'stats' && (
          <div key="stats" className="animate-page-enter">
            <StatsPage
              uiLang={uiLang}
              onOpenLevel={(lv) => openLevelsPage(lv)}
              onOpenScene={(id) => openScene(id)}
            />
          </div>
        )}
      </main>

      {/* Polished Theatrical Midnight-Navy Footer */}
      {route !== 'watch' && (
        <footer className="relative bg-[#071330] border-t border-white/[0.1] overflow-hidden">
          {/* Subtle top gold stage hairline */}
          <div
            aria-hidden="true"
            className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#e6bd6b]/60 to-transparent"
          />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-14 pb-8 pb-safe space-y-10 sm:space-y-12">
            {/* Upper 4-Column Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 sm:gap-10">
              {/* Brand & Author */}
              <div className="lg:col-span-4 space-y-4">
                <button
                  onClick={() => {
                    setRoute('home');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="btn-sheen inline-flex items-center px-3.5 py-2 rounded-sm bg-[#9b1d3a] hover:bg-[#be2549] shadow-[0_0_24px_-8px_rgba(155,29,58,0.85)] transition-colors cursor-pointer"
                >
                  <span className="font-display text-sm sm:text-base font-bold tracking-[0.06em] text-[#f3f0ea]">
                    DİZİYLE <span className="text-[#f5d88f]">TÜRKÇE</span>
                  </span>
                </button>
                <p className="text-sm text-[#c9d6eb] leading-relaxed max-w-sm">
                  {uiLang === 'uz'
                    ? 'Sevimli turk seriallari va multfilmlari orqali jonli turk tilini subtitr, diktant va interaktiv testlar bilan o‘rganing.'
                    : 'Sevilen Türk dizileri ve çizgi filmlerle canlı Türkçeyi altyazı, dikte ve interaktif testlerle öğrenin.'}
                </p>
                <p className="text-xs font-mono text-[#e6bd6b] tracking-wider">
                  İzle. Dinle. Anla. Öğren!
                </p>
              </div>

              {/* Navigation Links */}
              <div className="lg:col-span-2 space-y-4">
                <h3 className="text-xs font-mono uppercase tracking-[0.2em] text-[#e6bd6b]">
                  {uiLang === 'uz' ? 'Bo‘limlar' : 'Bölümler'}
                </h3>
                <ul className="space-y-2.5 text-sm text-[#c9d6eb]">
                  <li>
                    <button
                      onClick={() => {
                        setRoute('home');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="hover:text-[#f5d88f] hover:translate-x-0.5 transition-all cursor-pointer"
                    >
                      {uiLang === 'uz' ? 'Bosh sahifa' : 'Ana sayfa'}
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => openLevelsPage()}
                      className="hover:text-[#f5d88f] hover:translate-x-0.5 transition-all cursor-pointer"
                    >
                      {uiLang === 'uz' ? 'Darajalar' : 'Seviyeler'}
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => {
                        setRoute('vocabulary');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="hover:text-[#f5d88f] hover:translate-x-0.5 transition-all cursor-pointer"
                    >
                      {uiLang === 'uz' ? 'Lug‘at' : 'Sözlük'}
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => {
                        setRoute('stats');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="hover:text-[#f5d88f] hover:translate-x-0.5 transition-all cursor-pointer"
                    >
                      {uiLang === 'uz' ? 'Statistika' : 'İstatistik'}
                    </button>
                  </li>
                </ul>
              </div>

              {/* Level Shortcuts */}
              <div className="lg:col-span-2 space-y-4">
                <h3 className="text-xs font-mono uppercase tracking-[0.2em] text-[#e6bd6b]">
                  {uiLang === 'uz' ? 'Darajalar' : 'Seviyeler'}
                </h3>
                <ul className="space-y-2 text-sm text-[#c9d6eb]">
                  {LEVELS.map((lv) => {
                    const count = INITIAL_SCENES.filter((s) => s.level === lv).length;
                    return (
                      <li key={lv}>
                        <button
                          onClick={() => openLevelsPage(lv)}
                          className="inline-flex items-center gap-2 hover:text-[#f5d88f] hover:translate-x-0.5 transition-all cursor-pointer"
                        >
                          <span className="font-mono text-xs text-[#e6bd6b] w-6 text-left">
                            {lv}
                          </span>
                          <span className="text-xs text-[#9eb0cc] tabular-nums">
                            {count} {uiLang === 'uz' ? 'video' : 'video'}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Community & Other Projects */}
              <div className="lg:col-span-4 space-y-4">
                <h3 className="text-xs font-mono uppercase tracking-[0.2em] text-[#e6bd6b]">
                  {uiLang === 'uz' ? 'Aloqa va loyihalar' : 'Topluluk ve projeler'}
                </h3>
                <p className="text-sm text-[#c9d6eb] leading-relaxed">
                  {uiLang === 'uz'
                    ? 'Yangi video darslar va foydali materiallar uchun Telegram kanalimizga qo‘shiling.'
                    : 'Yeni video dersler ve faydalı içerikler için Telegram kanalımıza katılın.'}
                </p>
                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
                  <a
                    href={TELEGRAM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-sheen min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-sm bg-[#9b1d3a] hover:bg-[#be2549] text-xs font-semibold text-[#f3f0ea] transition-colors text-center"
                  >
                    <TelegramIcon className="w-3.5 h-3.5 shrink-0" />
                    {uiLang === 'uz' ? 'Telegram kanaliga qo‘shiling' : 'Telegram Kanalına Katıl'}
                  </a>
                  <a
                    href={OTHER_PROJECTS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-sheen min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 border border-white/75 hover:border-[#e6bd6b] text-xs font-medium text-[#f3f0ea] transition-colors text-center"
                  >
                    <span>{uiLang === 'uz' ? 'Barcha loyihalarni ko‘rish' : 'Tüm projeleri gör'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#e6bd6b] shrink-0" />
                  </a>
                </div>
              </div>
            </div>

            {/* Bottom Legal & Copyright Strip */}
            <div className="pt-6 border-t border-white/[0.1] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9eb0cc]">
              <p className="text-center sm:text-left">
                © {new Date().getFullYear()} <span className="text-[#f3f0ea] font-medium">DİZİYLE TÜRKÇE</span>.{' '}
                {uiLang === 'uz' ? 'Barcha huquqlar himoyalangan.' : 'Tüm hakları saklıdır.'}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-4">
                <span>
                  <span className="text-[#e6bd6b] mr-1.5">
                    {uiLang === 'uz' ? 'Loyiha muallifi:' : 'Proje sahibi:'}
                  </span>
                  <span className="text-[#f3f0ea] font-medium">Dilnoza Sabirova</span>
                </span>
                <button
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="text-xs font-mono text-[#c9d6eb] hover:text-[#f5d88f] transition-colors cursor-pointer"
                >
                  ↑ {uiLang === 'uz' ? 'Yuqoriga' : 'Yukarı'}
                </button>
              </div>
            </div>
          </div>
        </footer>
      )}

      {toast && (
        <div className="animate-toast-in fixed bottom-4 inset-x-4 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:max-w-sm z-50 rounded-md bg-[#0b1630]/95 backdrop-blur-md border border-[#e6bd6b]/55 px-4 py-3 text-sm text-[#f3f0ea] text-center sm:text-left shadow-[0_14px_40px_rgba(0,0,0,0.75)]">
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
