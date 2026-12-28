import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  Play,
  Search,
} from 'lucide-react';
import type {
  CefrLevel,
  ContentItem,
  DifficultyKey,
  ExerciseAttempt,
  LeaderboardEntry,
  RouteKey,
  SavedWord,
  SceneItem,
  SceneProgress,
  UiLang,
  UserProfile,
} from './types';
import {
  DIFFICULTY_LABELS,
  HERO_IMAGE,
  INITIAL_CATALOG,
  INITIAL_SCENES,
  LEVEL_INFO,
} from './data/catalog';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  googleProvider,
  testConnection,
} from './lib/firebase';
import {
  deleteVocabularyWord,
  ensureUserProfile,
  fetchLeaderboard,
  fetchUserAttempts,
  fetchUserBookmarks,
  fetchUserProgress,
  fetchUserVocabulary,
  recordExerciseAttempt,
  saveSceneProgress,
  saveVocabularyWord,
  toggleBookmarkDoc,
  updateUserProfileStats,
  updateVocabularyReview,
} from './lib/firestoreService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { PosterCard } from './components/PosterCard';
import { VideoLearningPlayer } from './components/VideoLearningPlayer';
import { ExerciseRunner } from './components/ExerciseRunner';
import { VocabularySection } from './components/VocabularySection';
import { DashboardSection } from './components/DashboardSection';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { AdminPanel } from './components/AdminPanel';

function AppInner() {
  const [route, setRoute] = useState<RouteKey>('home');
  const [uiLang, setUiLang] = useState<UiLang>('uz');
  const [catalog, setCatalog] = useState<ContentItem[]>(INITIAL_CATALOG);
  const [scenes, setScenes] = useState<SceneItem[]>(INITIAL_SCENES);

  const [selectedContentId, setSelectedContentId] = useState<string>(
    INITIAL_CATALOG[0]?.id || '',
  );
  const [selectedSceneId, setSelectedSceneId] = useState<string>(
    INITIAL_SCENES[0]?.id || '',
  );

  // Filters for Series / Movies catalogs
  const [catalogQuery, setCatalogQuery] = useState('');
  const [filterLevel, setFilterLevel] = useState<CefrLevel | 'ALL'>('ALL');
  const [filterGenre, setFilterGenre] = useState('ALL');
  const [filterDifficulty, setFilterDifficulty] = useState<DifficultyKey | 'ALL'>('ALL');
  const [filterDuration, setFilterDuration] = useState<'ALL' | 'SHORT' | 'MEDIUM'>('ALL');
  const [sortBy, setSortBy] = useState<'popular' | 'new'>('popular');

  // Filters & pagination for Clips / Exercises Hub
  const CLIPS_PER_PAGE = 12;
  const [clipSeriesFilter, setClipSeriesFilter] = useState<string>('ALL');
  const [clipLevelFilter, setClipLevelFilter] = useState<CefrLevel | 'ALL'>('ALL');
  const [clipSearchQuery, setClipSearchQuery] = useState('');
  const [clipPage, setClipPage] = useState(1);

  // Auth & persisted learner state
  const [, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [savedWords, setSavedWords] = useState<SavedWord[]>([]);
  const [progressList, setProgressList] = useState<SceneProgress[]>([]);
  const [attempts, setAttempts] = useState<ExerciseAttempt[]>([]);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  // Overlays & notices
  const [searchOpen, setSearchOpen] = useState(false);
  const [toast, setToast] = useState('');

  // Profile editor state
  const [editName, setEditName] = useState('');
  const [editGoal, setEditGoal] = useState(90);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3200);
  };

  // Boot Firestore connection check + leaderboard
  useEffect(() => {
    void testConnection();
    fetchLeaderboard().then(setLeaderboard);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUserProfile(null);
        setSavedWords([]);
        setProgressList([]);
        setAttempts([]);
        setBookmarks([]);
        setAuthReady(true);
        return;
      }
      try {
        const profile = await ensureUserProfile(fbUser);
        setUserProfile(profile);
        setUiLang(profile.uiLang || 'uz');
        setEditName(profile.displayName);
        setEditGoal(profile.weeklyGoalMinutes);

        const [words, prog, atts, bms] = await Promise.all([
          fetchUserVocabulary(fbUser.uid),
          fetchUserProgress(fbUser.uid),
          fetchUserAttempts(fbUser.uid),
          fetchUserBookmarks(fbUser.uid),
        ]);
        setSavedWords(words);
        setProgressList(prog);
        setAttempts(atts);
        setBookmarks(bms);
      } catch (err) {
        console.error('Failed to hydrate profile:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const isAdmin = Boolean(
    userProfile &&
      auth.currentUser?.emailVerified &&
      userProfile.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase(),
  );

  const activeLevel: CefrLevel = userProfile?.level || 'A2';

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Xush kelibsiz! Hisobingizga muvaffaqiyatli kirdingiz.');
    } catch {
      showToast('Kirish amalga oshmadi. Qayta urinib ko‘ring.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setRoute('home');
    showToast('Hisobdan chiqdingiz.');
  };

  const selectedContent =
    catalog.find((c) => c.id === selectedContentId) || catalog[0];

  const contentScenes = useMemo(
    () => (selectedContent ? scenes.filter((s) => s.contentId === selectedContent.id) : []),
    [scenes, selectedContent],
  );

  const selectedScene =
    scenes.find((s) => s.id === selectedSceneId) ||
    contentScenes[0] ||
    scenes[0];

  const openContentDetail = (item: ContentItem) => {
    setSelectedContentId(item.id);
    const matchingScene = scenes.find((s) => s.contentId === item.id);
    if (matchingScene) setSelectedSceneId(matchingScene.id);
    setRoute('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSceneWatch = (item: ContentItem, scene: SceneItem) => {
    setSelectedContentId(item.id);
    setSelectedSceneId(scene.id);
    setRoute('watch');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleBookmark = async (item: ContentItem) => {
    if (!userProfile) {
      showToast('Saqlash uchun tizimga kiring.');
      return;
    }
    const isBm = bookmarks.includes(item.id);
    await toggleBookmarkDoc(userProfile.uid, item, isBm);
    setBookmarks((prev) => (isBm ? prev.filter((id) => id !== item.id) : [...prev, item.id]));
    showToast(isBm ? 'Saqlanganlardan olib tashlandi.' : 'Ro‘yxatingizga saqlandi!');
  };

  const handleSaveWord = async (wordData: {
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
  }) => {
    if (!userProfile) {
      showToast('So‘zni saqlash uchun Google orqali kiring.');
      return;
    }
    const saved = await saveVocabularyWord(userProfile.uid, {
      ...wordData,
      learned: false,
      reviewCount: 0,
      intervalDays: 1,
    });
    setSavedWords((prev) => {
      const others = prev.filter((w) => w.id !== saved.id);
      return [saved, ...others];
    });
    showToast(`“${wordData.turkish}” shaxsiy lug‘atingizga saqlandi.`);
  };

  const handleProgressUpdate = async (watchedSeconds: number, completed: boolean) => {
    if (!userProfile || !selectedScene || !selectedContent) return;
    await saveSceneProgress(
      userProfile.uid,
      selectedScene.id,
      selectedContent.id,
      watchedSeconds,
      selectedScene.durationSeconds,
      completed,
    );
    const prevCompleted = progressList.some((p) => p.sceneId === selectedScene.id && p.completed);
    setProgressList((prev) => {
      const rest = prev.filter((p) => p.sceneId !== selectedScene.id);
      return [
        {
          sceneId: selectedScene.id,
          contentId: selectedContent.id,
          watchedSeconds,
          durationSeconds: selectedScene.durationSeconds,
          completed,
          updatedAtMs: Date.now(),
        },
        ...rest,
      ];
    });
    if (completed && !prevCompleted) {
      const nextWatched = userProfile.videosWatched + 1;
      const nextPts = userProfile.totalPoints + 20;
      await updateUserProfileStats(userProfile.uid, {
        videosWatched: nextWatched,
        totalPoints: nextPts,
      });
      setUserProfile((p) => (p ? { ...p, videosWatched: nextWatched, totalPoints: nextPts } : p));
      showToast('Sahna yakunlandi! +20 ball qo‘shildi.');
    }
  };

  const handleExerciseComplete = async (
    score: number,
    total: number,
    percentage: number,
    pointsEarned: number,
  ) => {
    if (!userProfile || !selectedScene || !selectedContent) return;
    const att = await recordExerciseAttempt(userProfile.uid, {
      sceneId: selectedScene.id,
      contentId: selectedContent.id,
      title: selectedScene.title,
      score,
      totalQuestions: total,
      percentage,
      pointsEarned,
    });
    const nextAttempts = [att, ...attempts];
    setAttempts(nextAttempts);
    const nextCount = userProfile.exercisesCompleted + 1;
    const avg = Math.round(
      nextAttempts.reduce((acc, a) => acc + a.percentage, 0) / nextAttempts.length,
    );
    const nextPts = userProfile.totalPoints + pointsEarned;
    await updateUserProfileStats(userProfile.uid, {
      exercisesCompleted: nextCount,
      avgScore: avg,
      totalPoints: nextPts,
    });
    setUserProfile((p) =>
      p
        ? {
            ...p,
            exercisesCompleted: nextCount,
            avgScore: avg,
            totalPoints: nextPts,
          }
        : p,
    );
    fetchLeaderboard().then(setLeaderboard);
  };

  const handleLevelChange = async (newLevel: CefrLevel) => {
    if (!userProfile) {
      showToast('Darajangizni saqlash uchun tizimga kiring.');
      return;
    }
    await updateUserProfileStats(userProfile.uid, { level: newLevel });
    setUserProfile((p) => (p ? { ...p, level: newLevel } : p));
    showToast(`O‘rganish darajangiz ${newLevel} ga o‘zgartirildi.`);
  };

  const dueReviewCount = useMemo(
    () => savedWords.filter((w) => !w.learned || !w.nextReviewAt || w.nextReviewAt <= Date.now()).length,
    [savedWords],
  );

  // Filtered catalogs
  const genres = useMemo(() => ['ALL', ...Array.from(new Set(catalog.map((c) => c.genre)))], [catalog]);

  const filterCatalog = (kindFilter?: 'series' | 'movie') => {
    const q = catalogQuery.trim().toLowerCase();
    return catalog
      .filter((item) => {
        if (kindFilter && item.kind !== kindFilter) return false;
        if (filterLevel !== 'ALL' && item.level !== filterLevel) return false;
        if (filterGenre !== 'ALL' && item.genre !== filterGenre) return false;
        if (filterDifficulty !== 'ALL' && item.difficulty !== filterDifficulty) return false;
        if (filterDuration === 'SHORT' && item.durationMinutes > 4) return false;
        if (filterDuration === 'MEDIUM' && item.durationMinutes <= 4) return false;
        if (q && !item.title.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (sortBy === 'popular' ? b.popularity - a.popularity : b.year - a.year));
  };

  const featuredHero = catalog.find((c) => c.featured) || catalog[0];
  const dailyPick = catalog.find((c) => c.dailyPick) || catalog[0];
  const seriesItems = catalog.filter((c) => c.kind === 'series');
  const movieItems = catalog.filter((c) => c.kind === 'movie');
  const recommendedByLevel = useMemo(
    () =>
      [...catalog].sort((a, b) => {
        const aMatch = a.level === activeLevel ? 1 : 0;
        const bMatch = b.level === activeLevel ? 1 : 0;
        return bMatch - aMatch || b.popularity - a.popularity;
      }),
    [catalog, activeLevel],
  );
  const newlyAdded = catalog.filter((c) => c.newlyAdded);

  const getProgressPercent = (contentId: string) => {
    const hit = progressList.find((p) => p.contentId === contentId);
    if (!hit || hit.durationSeconds <= 0) return 0;
    return Math.round((hit.watchedSeconds / hit.durationSeconds) * 100);
  };

  const filteredClips = useMemo(() => {
    const q = clipSearchQuery.trim().toLowerCase();
    return scenes.filter((sc) => {
      if (clipSeriesFilter !== 'ALL' && sc.contentId !== clipSeriesFilter) return false;
      if (clipLevelFilter !== 'ALL' && sc.level !== clipLevelFilter) return false;
      if (q) {
        const parentTitle = catalog.find((c) => c.id === sc.contentId)?.title.toLowerCase() || '';
        const matches =
          sc.title.toLowerCase().includes(q) ||
          sc.summaryUz.toLowerCase().includes(q) ||
          parentTitle.includes(q) ||
          sc.vocabTopics.some((t) => t.toLowerCase().includes(q));
        if (!matches) return false;
      }
      return true;
    });
  }, [scenes, catalog, clipSeriesFilter, clipLevelFilter, clipSearchQuery]);

  const totalClipPages = Math.max(1, Math.ceil(filteredClips.length / CLIPS_PER_PAGE));
  const safeClipPage = Math.min(clipPage, totalClipPages);
  const paginatedClips = useMemo(() => {
    const start = (safeClipPage - 1) * CLIPS_PER_PAGE;
    return filteredClips.slice(start, start + CLIPS_PER_PAGE);
  }, [filteredClips, safeClipPage]);

  return (
    <div className="min-h-screen bg-[#090b12] text-[#f3f0ea] flex flex-col">
      <Header
        route={route}
        onNavigate={(r) => {
          setRoute(r);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenSearch={() => setSearchOpen(true)}
        userProfile={userProfile}
        isAdmin={isAdmin}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        uiLang={uiLang}
        onToggleLang={() => setUiLang((l) => (l === 'uz' ? 'tr' : 'uz'))}
        dueReviewCount={dueReviewCount}
      />

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-xl bg-[#1b2336] border border-[#d4a259]/40 text-xs font-medium text-[#f3f0ea] shadow-2xl">
          {toast}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full">
        {route === 'home' && (
          <div>
            {/* Cinematic Hero Banner */}
            <section className="relative min-h-[76vh] md:min-h-[82vh] w-full flex items-end overflow-hidden border-b border-white/10">
              <img
                src={HERO_IMAGE}
                alt="Şahane Hayatım rasmiy afishasi"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#090b12] via-[#090b12]/75 to-[#090b12]/20" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#090b12] via-transparent to-[#090b12]/40" />

              <div className="relative z-10 max-w-[1440px] mx-auto w-full px-4 md:px-8 pb-16 md:pb-24 pt-28">
                <div className="max-w-2xl space-y-5">
                  <p className="text-xs md:text-sm font-medium tracking-wide text-[#d4a259]">
                    İzle. Dinle. Anla. Öğren! · Created by Dilnoza Sabirova
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-[#f3f0ea] leading-[1.08] [text-wrap:balance]">
                    Turk tilini sevimli seriallaringiz orqali o‘rganing!
                  </h1>
                  <p className="text-base md:text-lg text-[#d4dce9] max-w-xl leading-relaxed">
                    Videoni subtitrlari bilan ko‘rib, diktant va pauzali topshiriqlarni bajaring.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    {scenes.length > 0 && featuredHero && (
                      <button
                        type="button"
                        onClick={() => {
                          const firstScene = scenes[0];
                          const firstParent =
                            catalog.find((c) => c.id === firstScene?.contentId) || featuredHero;
                          openSceneWatch(firstParent, firstScene);
                        }}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-sm font-semibold transition-colors"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        Boshlash
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Curated Homepage Shelves */}
            <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-14 space-y-16">

              {/* Continue Learning (if user has progress) */}
              {progressList.length > 0 && catalog.length > 0 && (
                <section className="space-y-5">
                  <div className="flex items-end justify-between">
                    <h2 className="font-display text-2xl md:text-3xl font-semibold">Davom ettirish</h2>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
                    {progressList.slice(0, 5).map((p) => {
                      const item = catalog.find((c) => c.id === p.contentId);
                      if (!item) return null;
                      return (
                        <PosterCard
                          key={p.sceneId}
                          item={item}
                          onSelect={openContentDetail}
                          progressPercent={Math.round((p.watchedSeconds / Math.max(1, p.durationSeconds)) * 100)}
                          bookmarked={bookmarks.includes(item.id)}
                          onToggleBookmark={handleToggleBookmark}
                        />
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Today's Featured Scene Spotlight */}
              {dailyPick && (
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch rounded-2xl bg-[#141a29] border border-white/10 overflow-hidden">
                  <div className="lg:col-span-5 relative min-h-[260px]">
                    {dailyPick.posterUrl && (
                      <img
                        src={dailyPick.posterUrl}
                        alt={dailyPick.title}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover object-[center_26%]"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-transparent to-[#141a29]" />
                  </div>
                  <div className="lg:col-span-7 p-8 md:p-10 flex flex-col justify-center space-y-4">
                    <p className="text-xs font-medium text-[#d4a259]">{dailyPick.level}</p>
                    <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#f3f0ea]">
                      {dailyPick.title}
                    </h2>
                    <p className="text-sm md:text-base text-[#d4dce9] max-w-xl leading-relaxed">
                      {dailyPick.description}
                    </p>
                    <p className="text-xs text-[#9da6b8] tabular-nums">
                      {dailyPick.genre} · {dailyPick.durationMinutes} daqiqa · {dailyPick.exerciseCount} ta topshiriq
                    </p>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => openContentDetail(dailyPick)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-sm font-semibold transition-colors"
                      >
                        <Play className="w-4 h-4 fill-current" /> Boshlash
                      </button>
                    </div>
                  </div>
                </section>
              )}

              {/* Popular Series */}
              {seriesItems.length > 0 && (
                <section className="space-y-5">
                  <div className="flex items-end justify-between">
                    <h2 className="font-display text-2xl md:text-3xl font-semibold">Seriallar</h2>
                    <button
                      type="button"
                      onClick={() => setRoute('series')}
                      className="text-xs font-medium text-[#d4a259] hover:underline"
                    >
                      Barchasi →
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
                    {seriesItems.map((item) => (
                      <PosterCard
                        key={item.id}
                        item={item}
                        onSelect={openContentDetail}
                        bookmarked={bookmarks.includes(item.id)}
                        onToggleBookmark={handleToggleBookmark}
                        progressPercent={getProgressPercent(item.id)}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* Popular Movies */}
              {movieItems.length > 0 && (
                <section className="space-y-5">
                  <div className="flex items-end justify-between">
                    <h2 className="font-display text-2xl md:text-3xl font-semibold">Filmlar</h2>
                    <button
                      type="button"
                      onClick={() => setRoute('movies')}
                      className="text-xs font-medium text-[#d4a259] hover:underline"
                    >
                      Barchasi →
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
                    {movieItems.map((item) => (
                      <PosterCard
                        key={item.id}
                        item={item}
                        onSelect={openContentDetail}
                        bookmarked={bookmarks.includes(item.id)}
                        onToggleBookmark={handleToggleBookmark}
                        progressPercent={getProgressPercent(item.id)}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* A1 - C1 Level Strip */}
              <section className="space-y-5">
                <div className="flex items-end justify-between">
                  <h2 className="font-display text-2xl md:text-3xl font-semibold">
                    A1 dan C1 gacha tavsiyalar
                  </h2>
                  <button
                    type="button"
                    onClick={() => setRoute('levels')}
                    className="text-xs font-medium text-[#d4a259] hover:underline"
                  >
                    Darajalar →
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  {(['A1', 'A2', 'B1', 'B2', 'C1'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        setFilterLevel(lvl);
                        setRoute('series');
                      }}
                      className={`text-left p-5 rounded-xl border transition-colors ${
                        activeLevel === lvl
                          ? 'bg-[#9b1d3a]/15 border-[#9b1d3a]'
                          : 'bg-[#141a29] border-white/10 hover:border-[#d4a259]/50'
                      }`}
                    >
                      <p className="font-display text-2xl font-bold text-[#d4a259]">{lvl}</p>
                      <p className="mt-1 text-sm font-semibold text-[#f3f0ea]">
                        {LEVEL_INFO[lvl].nameUz}
                      </p>
                      <p className="mt-1.5 text-xs text-[#9da6b8] leading-relaxed">
                        {LEVEL_INFO[lvl].descUz}
                      </p>
                    </button>
                  ))}
                </div>
              </section>

              {/* Newly Added */}
              {newlyAdded.length > 0 && (
                <section className="space-y-5">
                  <h2 className="font-display text-2xl md:text-3xl font-semibold">
                    Yangi qo‘shilgan qismlar
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
                    {newlyAdded.map((item) => (
                      <PosterCard
                        key={item.id}
                        item={item}
                        onSelect={openContentDetail}
                        bookmarked={bookmarks.includes(item.id)}
                        onToggleBookmark={handleToggleBookmark}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* Learner Results Snapshot */}
              <section className="rounded-2xl bg-[#0e1320] border border-white/10 p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div className="space-y-2 max-w-xl">
                  <h2 className="font-display text-2xl font-semibold text-[#f3f0ea]">
                    Foydalanuvchi natijalari va shaxsiy lug‘at
                  </h2>
                  <p className="text-sm text-[#9da6b8]">
                    {userProfile
                      ? `Sizda ${userProfile.totalPoints} ball, ${userProfile.streakDays} kunlik seriya va ${savedWords.length} ta saqlangan so‘z bor.`
                      : 'Har bir yakunlangan video va mashq uchun ball to‘plang, kunlik seriyangizni saqlang va o‘z lug‘atingizni shakllantiring.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRoute(userProfile ? 'results' : 'profile')}
                  className="px-5 py-2.5 rounded-lg bg-[#d4a259] hover:bg-[#e0b26d] text-[#090b12] text-sm font-semibold whitespace-nowrap shrink-0"
                >
                  {userProfile ? 'Natijalarimni ko‘rish' : 'Profilga o‘tish'}
                </button>
              </section>
            </div>
          </div>
        )}

        {/* Series & Movies Catalog View */}
        {(route === 'series' || route === 'movies') && (
          <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-10 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <h1 className="font-display text-3xl md:text-4xl font-semibold text-[#f3f0ea]">
                  {route === 'series' ? 'Seriallar katalogi' : 'Filmlar katalogi'}
                </h1>
                <p className="mt-1 text-sm text-[#9da6b8]">
                  Daraja, janr va davomiylik bo‘yicha mos sahnalarni tanlang
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#9da6b8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={catalogQuery}
                  onChange={(e) => setCatalogQuery(e.target.value)}
                  placeholder="Nom bo‘yicha qidirish..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#141a29] border border-white/10 text-sm text-[#f3f0ea] focus:outline-none focus:border-[#d4a259]"
                />
              </div>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={filterLevel}
                onChange={(e) => setFilterLevel(e.target.value as CefrLevel | 'ALL')}
                className="px-3 py-2 rounded-lg bg-[#141a29] border border-white/10 text-xs text-[#f3f0ea]"
              >
                <option value="ALL">Barcha darajalar</option>
                {(['A1', 'A2', 'B1', 'B2', 'C1'] as const).map((l) => (
                  <option key={l} value={l}>
                    {l} — {LEVEL_INFO[l].nameUz}
                  </option>
                ))}
              </select>
              <select
                value={filterGenre}
                onChange={(e) => setFilterGenre(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#141a29] border border-white/10 text-xs text-[#f3f0ea]"
              >
                <option value="ALL">Barcha janrlar</option>
                {genres
                  .filter((g) => g !== 'ALL')
                  .map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
              </select>
              <select
                value={filterDifficulty}
                onChange={(e) => setFilterDifficulty(e.target.value as DifficultyKey | 'ALL')}
                className="px-3 py-2 rounded-lg bg-[#141a29] border border-white/10 text-xs text-[#f3f0ea]"
              >
                <option value="ALL">Qiyinlik</option>
                <option value="easy">{DIFFICULTY_LABELS.easy.uz}</option>
                <option value="medium">{DIFFICULTY_LABELS.medium.uz}</option>
                <option value="hard">{DIFFICULTY_LABELS.hard.uz}</option>
              </select>
              <select
                value={filterDuration}
                onChange={(e) => setFilterDuration(e.target.value as 'ALL' | 'SHORT' | 'MEDIUM')}
                className="px-3 py-2 rounded-lg bg-[#141a29] border border-white/10 text-xs text-[#f3f0ea]"
              >
                <option value="ALL">Davomiylik</option>
                <option value="SHORT">Qisqa (≤ 4 daq)</option>
                <option value="MEDIUM">O‘rta (&gt; 4 daq)</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'popular' | 'new')}
                className="px-3 py-2 rounded-lg bg-[#141a29] border border-white/10 text-xs text-[#f3f0ea]"
              >
                <option value="popular">Eng ommabop</option>
                <option value="new">Yaqinda qo‘shilgan</option>
              </select>
            </div>

            {filterCatalog(route === 'series' ? 'series' : 'movie').length === 0 ? (
              <div className="py-16 text-center text-sm text-[#9da6b8]">
                Tanlangan filtrlar bo‘yicha kontent topilmadi.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6">
                {filterCatalog(route === 'series' ? 'series' : 'movie').map((item) => (
                  <PosterCard
                    key={item.id}
                    item={item}
                    onSelect={openContentDetail}
                    bookmarked={bookmarks.includes(item.id)}
                    onToggleBookmark={handleToggleBookmark}
                    progressPercent={getProgressPercent(item.id)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Detail Page */}
        {route === 'detail' && selectedContent && (
          <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-10 space-y-10">
            <button
              type="button"
              onClick={() => setRoute(selectedContent.kind === 'series' ? 'series' : 'movies')}
              className="inline-flex items-center gap-1.5 text-xs text-[#9da6b8] hover:text-[#f3f0ea]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Katalogga qaytish
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-4">
                <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-[#141a29] border border-white/10">
                  {selectedContent.posterUrl ? (
                    <img
                      src={selectedContent.posterUrl}
                      alt={selectedContent.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-6 text-center">
                      <span className="font-display text-2xl">{selectedContent.title}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-8 space-y-6">
                <div>
                  <p className="text-xs font-medium text-[#d4a259]">
                    {selectedContent.level} · {LEVEL_INFO[selectedContent.level].nameUz} · {selectedContent.genre} ·{' '}
                    {selectedContent.year}
                  </p>
                  <h1 className="mt-1 font-display text-4xl md:text-5xl font-bold text-[#f3f0ea]">
                    {selectedContent.title}
                  </h1>
                  <p className="mt-3 text-base text-[#d4dce9] leading-relaxed max-w-2xl">
                    {selectedContent.description}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-white/10 pt-6">
                  <div>
                    <h3 className="text-xs font-semibold text-[#9da6b8] mb-2">O‘rganish maqsadlari</h3>
                    <ul className="space-y-2 text-sm text-[#f3f0ea]">
                      {selectedContent.learningObjectives.map((obj, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#d4a259] shrink-0 mt-0.5" />
                          <span>{obj}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-[#9da6b8] mb-2">Lug‘at mavzulari</h3>
                    <p className="text-sm text-[#f3f0ea]">
                      {selectedContent.vocabTopics.join(' · ')}
                    </p>
                    <p className="mt-4 text-xs text-[#9da6b8]">
                      Manba: {selectedContent.sourceName}
                    </p>
                  </div>
                </div>

                {/* Available Short Scenes */}
                <div className="space-y-4 pt-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-display text-2xl font-semibold text-[#f3f0ea]">
                      Mavjud sahnalar
                    </h2>
                    <span className="text-xs text-[#d4a259] font-medium tabular-nums">
                      {contentScenes.length} ta qisqa parcha
                    </span>
                  </div>
                  {contentScenes.length === 0 ? (
                    <p className="text-sm text-[#9da6b8]">
                      Ushbu kontent uchun sahnalar tez orada admin tomonidan qo‘shiladi.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[560px] overflow-y-auto pr-1">
                      {contentScenes.map((sc) => {
                        const done = progressList.some((p) => p.sceneId === sc.id && p.completed);
                        return (
                          <div
                            key={sc.id}
                            className="p-4 rounded-xl bg-[#141a29] border border-white/10 hover:border-[#d4a259]/40 transition-colors flex flex-col justify-between gap-3"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="text-sm font-semibold text-[#f3f0ea] leading-snug">
                                  {sc.title}
                                </h3>
                                {done && (
                                  <span className="text-[11px] text-emerald-400 font-medium shrink-0">
                                    Yakunlangan
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-xs text-[#9da6b8] line-clamp-2">{sc.summaryUz}</p>
                            </div>
                            <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/5">
                              <p className="text-[11px] text-[#d4a259] tabular-nums">
                                {sc.durationSeconds} son · {sc.segments.length} subtitr · {sc.exercises.length} mashq
                              </p>
                              <button
                                type="button"
                                onClick={() => openSceneWatch(selectedContent, sc)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                              >
                                <Play className="w-3 h-3 fill-current" /> Boshlash
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Watch & Learn Interactive Page */}
        {route === 'watch' && selectedScene && selectedContent && (
          <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-8 space-y-12">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <button
                  type="button"
                  onClick={() => setRoute('detail')}
                  className="inline-flex items-center gap-1.5 text-xs text-[#9da6b8] hover:text-[#f3f0ea] mb-2"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> {selectedContent.title} sahifasiga qaytish
                </button>
                <h1 className="font-display text-2xl md:text-3xl font-semibold text-[#f3f0ea]">
                  {selectedScene.title}
                </h1>
              </div>
              <span className="text-xs font-medium text-[#d4a259]">
                Daraja: {selectedScene.level} · {selectedScene.exercises.length} mashq
              </span>
            </div>

            <VideoLearningPlayer
              content={selectedContent}
              scene={selectedScene}
              userLevel={activeLevel}
              onSaveWord={handleSaveWord}
              onProgressUpdate={handleProgressUpdate}
              onJumpToExercises={() => {
                document.getElementById('scene-exercises')?.scrollIntoView({ behavior: 'smooth' });
              }}
              onCheckpointComplete={handleExerciseComplete}
            />

            <section id="scene-exercises" className="space-y-4 pt-4 border-t border-white/10">
              <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#f3f0ea]">
                Topshiriqlar
              </h2>
              <ExerciseRunner
                title={selectedScene.title}
                questions={selectedScene.exercises}
                onComplete={handleExerciseComplete}
              />
            </section>
          </div>
        )}

        {/* Levels Page */}
        {route === 'levels' && (
          <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-10 space-y-8">
            <div className="border-b border-white/10 pb-5">
              <h1 className="font-display text-3xl md:text-4xl font-semibold text-[#f3f0ea]">
                O‘rganish darajalari (A1 – C1)
              </h1>
              <p className="mt-1 text-sm text-[#9da6b8]">
                O‘zingizga mos darajani tanlang — tizim tavsiyalarni shunga qarab moslashtiradi.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {(['A1', 'A2', 'B1', 'B2', 'C1'] as const).map((lvl) => {
                const count = catalog.filter((c) => c.level === lvl).length;
                const isSelected = activeLevel === lvl;
                return (
                  <div
                    key={lvl}
                    className={`rounded-2xl p-6 border space-y-4 ${
                      isSelected ? 'bg-[#9b1d3a]/15 border-[#9b1d3a]' : 'bg-[#141a29] border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-3xl font-bold text-[#d4a259]">{lvl}</span>
                      <span className="text-xs text-[#9da6b8] tabular-nums">{count} ta material</span>
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-[#f3f0ea]">
                        {LEVEL_INFO[lvl].nameUz} ({LEVEL_INFO[lvl].nameTr})
                      </h3>
                      <p className="mt-1 text-sm text-[#d4dce9]">{LEVEL_INFO[lvl].descUz}</p>
                      <p className="mt-2 text-xs text-[#9da6b8]">{LEVEL_INFO[lvl].skillsUz}</p>
                    </div>
                    <div className="flex items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => handleLevelChange(lvl)}
                        className="px-4 py-2 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-xs font-semibold"
                      >
                        {isSelected ? 'Joriy daraja' : 'Shu darajani tanlash'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFilterLevel(lvl);
                          setRoute('series');
                        }}
                        className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-[#f3f0ea]"
                      >
                        Videolarni ko‘rish
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Exercises Hub */}
        {route === 'exercises' && (
          <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-10 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <h1 className="font-display text-3xl md:text-4xl font-semibold text-[#f3f0ea]">
                  Serial parchalari va mashqlar
                </h1>
                <p className="mt-1 text-sm text-[#9da6b8] tabular-nums">
                  Jami {scenes.length} ta haqiqiy parcha · {filteredClips.length} ta natija ko‘rsatilmoqda
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#9da6b8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={clipSearchQuery}
                  onChange={(e) => {
                    setClipSearchQuery(e.target.value);
                    setClipPage(1);
                  }}
                  placeholder="Parcha yoki mavzu qidirish..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#141a29] border border-white/10 text-sm text-[#f3f0ea] focus:outline-none focus:border-[#d4a259]"
                />
              </div>
            </div>

            {/* Clip Library Filters */}
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={clipSeriesFilter}
                onChange={(e) => {
                  setClipSeriesFilter(e.target.value);
                  setClipPage(1);
                }}
                className="px-3 py-2 rounded-lg bg-[#141a29] border border-white/10 text-xs text-[#f3f0ea]"
              >
                <option value="ALL">Barcha seriallar va filmlar ({scenes.length})</option>
                {catalog.map((c) => {
                  const cnt = scenes.filter((s) => s.contentId === c.id).length;
                  return (
                    <option key={c.id} value={c.id}>
                      {c.title} ({cnt})
                    </option>
                  );
                })}
              </select>
              <select
                value={clipLevelFilter}
                onChange={(e) => {
                  setClipLevelFilter(e.target.value as CefrLevel | 'ALL');
                  setClipPage(1);
                }}
                className="px-3 py-2 rounded-lg bg-[#141a29] border border-white/10 text-xs text-[#f3f0ea]"
              >
                <option value="ALL">Barcha darajalar</option>
                {(['A1', 'A2', 'B1', 'B2', 'C1'] as const).map((l) => (
                  <option key={l} value={l}>
                    {l} — {LEVEL_INFO[l].nameUz}
                  </option>
                ))}
              </select>
              {(clipSeriesFilter !== 'ALL' || clipLevelFilter !== 'ALL' || clipSearchQuery.trim()) && (
                <button
                  type="button"
                  onClick={() => {
                    setClipSeriesFilter('ALL');
                    setClipLevelFilter('ALL');
                    setClipSearchQuery('');
                    setClipPage(1);
                  }}
                  className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-[#d4a259]"
                >
                  Filtrlarni tozalash
                </button>
              )}
            </div>

            {paginatedClips.length === 0 ? (
              <div className="py-16 text-center text-sm text-[#9da6b8]">
                Tanlangan filtrlar bo‘yicha parcha topilmadi.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {paginatedClips.map((sc) => {
                    const parent = catalog.find((c) => c.id === sc.contentId);
                    if (!parent) return null;
                    const done = progressList.some((p) => p.sceneId === sc.id && p.completed);
                    return (
                      <div
                        key={sc.id}
                        className="rounded-2xl bg-[#141a29] border border-white/10 hover:border-[#d4a259]/40 transition-colors p-6 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-medium text-[#d4a259]">
                              {parent.title} · {sc.level}
                            </p>
                            {done && (
                              <span className="text-[11px] font-medium text-emerald-400">
                                Yakunlangan
                              </span>
                            )}
                          </div>
                          <h3 className="font-display text-xl font-semibold text-[#f3f0ea] leading-snug">
                            {sc.title}
                          </h3>
                          <p className="text-xs text-[#9da6b8] leading-relaxed">{sc.summaryUz}</p>
                        </div>
                        <div className="flex items-center justify-between pt-3 border-t border-white/5">
                          <span className="text-xs text-[#9da6b8] tabular-nums">
                            {sc.durationSeconds} son · {sc.exercises.length} savol
                          </span>
                          <button
                            type="button"
                            onClick={() => openSceneWatch(parent, sc)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-xs font-semibold"
                          >
                            <Play className="w-3 h-3 fill-current" /> Boshlash
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Pagination */}
                {totalClipPages > 1 && (
                  <div className="flex items-center justify-center gap-3 pt-4">
                    <button
                      type="button"
                      disabled={safeClipPage <= 1}
                      onClick={() => {
                        setClipPage((p) => Math.max(1, p - 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="px-4 py-2 rounded-lg bg-[#141a29] border border-white/10 text-xs font-medium text-[#f3f0ea] disabled:opacity-40 hover:border-[#d4a259]/50"
                    >
                      ← Oldingi
                    </button>
                    <span className="text-xs text-[#9da6b8] tabular-nums px-2">
                      {safeClipPage} / {totalClipPages} sahifa
                    </span>
                    <button
                      type="button"
                      disabled={safeClipPage >= totalClipPages}
                      onClick={() => {
                        setClipPage((p) => Math.min(totalClipPages, p + 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="px-4 py-2 rounded-lg bg-[#141a29] border border-white/10 text-xs font-medium text-[#f3f0ea] disabled:opacity-40 hover:border-[#d4a259]/50"
                    >
                      Keyingi →
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Vocabulary Page */}
        {route === 'vocabulary' && (
          <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-10">
            <VocabularySection
              words={savedWords}
              isSignedIn={Boolean(userProfile)}
              onSignIn={handleSignIn}
              onGoToCatalog={() => setRoute('series')}
              onToggleLearned={async (word) => {
                if (!userProfile) return;
                const nextLearned = !word.learned;
                await updateVocabularyReview(userProfile.uid, word.id, {
                  learned: nextLearned,
                  reviewCount: word.reviewCount + 1,
                  intervalDays: nextLearned ? 7 : 1,
                });
                setSavedWords((prev) =>
                  prev.map((w) => (w.id === word.id ? { ...w, learned: nextLearned } : w)),
                );
              }}
              onDelete={async (wordId) => {
                if (!userProfile) return;
                await deleteVocabularyWord(userProfile.uid, wordId);
                setSavedWords((prev) => prev.filter((w) => w.id !== wordId));
              }}
              onReview={async (word, remembered) => {
                if (!userProfile) return;
                const nextInterval = remembered ? Math.min(30, word.intervalDays * 2) : 1;
                await updateVocabularyReview(userProfile.uid, word.id, {
                  learned: nextInterval >= 7,
                  reviewCount: word.reviewCount + 1,
                  intervalDays: nextInterval,
                });
                setSavedWords((prev) =>
                  prev.map((w) =>
                    w.id === word.id
                      ? {
                          ...w,
                          reviewCount: w.reviewCount + 1,
                          intervalDays: nextInterval,
                          learned: nextInterval >= 7,
                          nextReviewAt: Date.now() + nextInterval * 86400000,
                        }
                      : w,
                  ),
                );
              }}
            />
          </div>
        )}

        {/* Dashboard / Results */}
        {route === 'results' && (
          <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-10">
            <DashboardSection
              userProfile={userProfile}
              attempts={attempts}
              savedWordsCount={savedWords.length}
              leaderboard={leaderboard}
              recommendations={recommendedByLevel}
              onSelectContent={openContentDetail}
              onSignIn={handleSignIn}
            />
          </div>
        )}

        {/* Profile Page */}
        {route === 'profile' && (
          <div className="max-w-2xl mx-auto px-4 md:px-8 py-10 space-y-6">
            <h1 className="font-display text-3xl font-semibold text-[#f3f0ea]">Profil</h1>
            {!userProfile ? (
              <div className="rounded-2xl bg-[#141a29] border border-white/10 p-8 text-center space-y-4">
                <p className="text-sm text-[#9da6b8]">
                  Barcha natijalaringiz, saqlangan so‘zlar va o‘rganish darajangizni sinxronlash uchun Google orqali kiring.
                </p>
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="px-6 py-2.5 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-sm font-semibold"
                >
                  Google orqali kirish
                </button>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#141a29] border border-white/10 p-6 space-y-5">
                <div className="flex items-center gap-4 border-b border-white/10 pb-5">
                  <div className="w-14 h-14 rounded-xl bg-[#9b1d3a] flex items-center justify-center font-display text-2xl font-bold">
                    {userProfile.displayName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-[#f3f0ea]">{userProfile.displayName}</p>
                    <p className="text-xs text-[#9da6b8]">{userProfile.email}</p>
                  </div>
                </div>

                <div className="space-y-3 text-sm">
                  <label className="block space-y-1">
                    <span className="text-xs text-[#9da6b8]">Ism</span>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-[#f3f0ea]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-[#9da6b8]">O‘rganish darajasi</span>
                    <select
                      value={userProfile.level}
                      onChange={(e) => handleLevelChange(e.target.value as CefrLevel)}
                      className="w-full px-3.5 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-[#f3f0ea]"
                    >
                      {(['A1', 'A2', 'B1', 'B2', 'C1'] as const).map((l) => (
                        <option key={l} value={l}>
                          {l} — {LEVEL_INFO[l].nameUz}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-[#9da6b8]">Haftalik maqsad (daqiqa)</span>
                    <input
                      type="number"
                      min={15}
                      max={600}
                      value={editGoal}
                      onChange={(e) => setEditGoal(Number(e.target.value))}
                      className="w-full px-3.5 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-[#f3f0ea] tabular-nums"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await updateUserProfileStats(userProfile.uid, {
                        displayName: editName.trim() || userProfile.displayName,
                        weeklyGoalMinutes: editGoal,
                        uiLang,
                      });
                      setUserProfile((p) =>
                        p
                          ? {
                              ...p,
                              displayName: editName.trim() || p.displayName,
                              weeklyGoalMinutes: editGoal,
                            }
                          : p,
                      );
                      showToast('Profil ma’lumotlari saqlandi.');
                    }}
                    className="px-5 py-2.5 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-xs font-semibold"
                  >
                    O‘zgarishlarni saqlash
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-rose-400 font-medium"
                  >
                    Chiqish
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Admin Panel */}
        {route === 'admin' && (
          <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-10">
            <AdminPanel
              adminUid={userProfile?.uid || ''}
              isAdmin={isAdmin}
              catalog={catalog}
              scenes={scenes}
              leaderboard={leaderboard}
              onAddOrUpdateContent={(item) => {
                setCatalog((prev) => {
                  const others = prev.filter((c) => c.id !== item.id);
                  return [item, ...others];
                });
              }}
              onUpdateScene={(updated) => {
                setScenes((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
              }}
            />
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#07090f] mt-16">
        <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <p className="font-display text-lg font-bold text-[#f3f0ea]">DİZİYLE TÜRKÇE</p>
            <p className="text-xs text-[#d4a259] mt-0.5">İzle. Dinle. Anla. Öğren!</p>
          </div>
          <p className="text-xs text-[#9da6b8]">Created by Dilnoza Sabirova</p>
        </div>
      </footer>

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        catalog={catalog}
        scenes={scenes}
        savedWords={savedWords}
        onSelectContent={openContentDetail}
        onSelectScene={openSceneWatch}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppInner />
    </ErrorBoundary>
  );
}
