import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Headphones,
  HelpCircle,
  Play,
  Subtitles,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { VideoLearningPlayer } from './components/VideoLearningPlayer';
import { VocabularySection } from './components/VocabularySection';
import {
  HERO_IMAGE,
  INITIAL_CATALOG,
  INITIAL_SCENES,
  LEVEL_INFO,
} from './data/catalog';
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

function AppContent() {
  const [route, setRoute] = useState<RouteKey>('home');
  const [selectedLevel, setSelectedLevel] = useState<CefrLevel>('B1');
  const [activeSceneId, setActiveSceneId] = useState<string>(INITIAL_SCENES[0].id);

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

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3000);
  }, []);

  useEffect(() => saveProfile(profile), [profile]);
  useEffect(() => saveSavedWords(savedWords), [savedWords]);
  useEffect(() => saveProgressMap(progressMap), [progressMap]);
  useEffect(() => saveAttempts(attempts), [attempts]);

  const openScene = (sceneId: string) => {
    setActiveSceneId(sceneId);
    setRoute('watch');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToLevels = () => {
    const el = document.getElementById('darajalar');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
      return {
        ...prev,
        [activeScene.id]: {
          ...existing,
          completedCheckpoints: Array.from(set),
          lastWatchedAt: new Date().toISOString(),
        },
      };
    });
    if (isCorrect) {
      setProfile((prev) => ({ ...prev, points: prev.points + 15, ...computeNextStreak(prev) }));
    }
  };

  const handleQuizComplete = (correct: number, total: number, durationSeconds: number) => {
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

  const levelScenes = INITIAL_SCENES.filter((s) => s.level === selectedLevel);

  return (
    <div className="min-h-screen bg-[#090b12] text-[#f3f0ea] flex flex-col">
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
        {/* HOME PAGE: Editorial Cinema-Learning Website */}
        {route === 'home' && (
          <div>
            {/* 1. Full-Bleed Cinema Hero */}
            <section className="relative overflow-hidden border-b border-white/[0.06]">
              <img
                src={HERO_IMAGE}
                alt="İstanbul Boğazı"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-center opacity-50 scale-[1.02]"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#090b12] via-[#090b12]/80 to-[#090b12]/35" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#090b12] via-transparent to-[#090b12]/45" />

              <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-32 grid lg:grid-cols-12 gap-12 items-center">
                <div className="lg:col-span-7 space-y-7">
                  <p className="text-xs font-mono uppercase tracking-[0.26em] text-[#d4a259]">
                    {uiLang === 'uz'
                      ? 'İzle · Dinle · Anla · Öğren'
                      : 'İzle · Dinle · Anla · Öğren'}
                  </p>

                  <h1 className="font-display text-5xl sm:text-7xl lg:text-[5.25rem] font-semibold tracking-tight leading-[0.98] text-[#f3f0ea]">
                    DİZİYLE{' '}
                    <span className="italic font-normal text-[#d4a259] block sm:inline">
                      TÜRKÇE
                    </span>
                  </h1>

                  <p className="text-base sm:text-lg text-[#d6dce7] max-w-xl leading-relaxed font-normal">
                    {uiLang === 'uz'
                      ? 'Turk seriallari orqali jonli tilni o‘rganish uchun yaratilgan platforma. Subtitr bilan tomosha qiling, video pauza bo‘lganida ekranda chiqadigan testlarni bajaring va yangi so‘zlarni lug‘atingizda mustahkamlang.'
                      : 'Türk dizileriyle canlı dili öğrenmek için tasarlanan platform. Altyazıyla izleyin, video durduğunda ekranda açılan testleri çözün ve yeni kelimeleri sözlüğünüzde pekiştirin.'}
                  </p>

                  <div className="flex flex-wrap items-center gap-3.5 pt-2">
                    <button
                      onClick={scrollToLevels}
                      className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#9b1d3a] hover:bg-[#b52346] text-sm font-semibold text-[#f3f0ea] shadow-xl shadow-[#9b1d3a]/25 transition-all cursor-pointer"
                    >
                      {uiLang === 'uz' ? 'Darajalarni ko‘rish' : 'Seviyeleri keşfet'}
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        setRoute('vocabulary');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 backdrop-blur-md text-sm font-medium text-[#f3f0ea] transition-colors cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4 text-[#d4a259]" />
                      {uiLang === 'uz' ? 'Mening lug‘atim' : 'Sözlüğüm'}
                    </button>
                  </div>

                  {/* Quiet inline feature summary */}
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-4 text-xs sm:text-sm text-[#a8b2c5] border-t border-white/10 max-w-xl">
                    <span className="inline-flex items-center gap-2">
                      <Subtitles className="w-4 h-4 text-[#d4a259]" />
                      {uiLang === 'uz' ? 'TR + UZ subtitr' : 'TR + UZ altyazı'}
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <HelpCircle className="w-4 h-4 text-[#d4a259]" />
                      {uiLang === 'uz' ? 'Pauzali testlar' : 'Duraklamalı test'}
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <Headphones className="w-4 h-4 text-[#d4a259]" />
                      {uiLang === 'uz' ? 'Diktant mashqi' : 'Dikte çalışması'}
                    </span>
                  </div>
                </div>

                {/* Right atmospheric Istanbul editorial frame */}
                <div className="lg:col-span-5 hidden lg:flex justify-end">
                  <div className="relative w-[340px] aspect-[3/4] rounded-2xl overflow-hidden border border-[#d4a259]/30 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]">
                    <img
                      src={ATMOSPHERE_PHOTO}
                      alt="Istanbul oqshomi"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#090b12]/90 via-transparent to-[#090b12]/15" />
                    <div className="absolute bottom-0 inset-x-0 p-6 space-y-1.5">
                      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#d4a259]">
                        {uiLang === 'uz' ? 'Haqiqiy dialoglar' : 'Gerçek diyaloglar'}
                      </p>
                      <p className="font-display text-2xl leading-snug text-[#f3f0ea]">
                        {uiLang === 'uz'
                          ? 'Eshitib, ko‘rib va tushunib o‘rganing.'
                          : 'Duyarak, izleyerek ve anlayarak öğrenin.'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 2. Platform Overview Band (What's inside) */}
            <section className="bg-[#0d121d] border-b border-white/[0.06]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-12">
                <div className="max-w-2xl space-y-3">
                  <p className="text-xs font-mono uppercase tracking-[0.22em] text-[#d4a259]">
                    {uiLang === 'uz' ? 'Saytda nimalar bor?' : 'Platformda neler var?'}
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl text-[#f3f0ea] leading-tight">
                    {uiLang === 'uz'
                      ? 'Har bir video sahnasi — to‘liq interaktiv dars'
                      : 'Her video sahnesi — eksiksiz bir interaktif ders'}
                  </h2>
                </div>

                <div className="grid md:grid-cols-3 gap-8 lg:gap-12">
                  {[
                    {
                      num: '01',
                      titleUz: 'Sinxron subtitrlar va so‘z tahlili',
                      titleTr: 'Senkron altyazı ve kelime analizi',
                      descUz:
                        'Turkcha va o‘zbekcha subtitrlarni xohlagan rejimda (TR, UZ yoki ikkalasi) yoqing. Notanish so‘zni bossangiz, uning tarjimasi va grammatik izohi shu yerda ochiladi.',
                      descTr:
                        'Türkçe ve Özbekçe altyazıları dilediğiniz modda açın. Bilmediğiniz kelimeye tıkladığınızda anlamı ve dilbilgisi açıklaması anında görünür.',
                    },
                    {
                      num: '02',
                      titleUz: 'Video pauza bo‘lganda chiqadigan testlar',
                      titleTr: 'Video durduğunda açılan testler',
                      descUz:
                        'Muhim gap tugashi bilan video avtomatik to‘xtaydi va o‘sha joyda test paydo bo‘ladi. To‘g‘ri javobni tanlaganingizdan so‘ng video yana davom etadi.',
                      descTr:
                        'Önemli cümle bittiğinde video otomatik duraklar ve doğrudan video ekranında test açılır. Cevapladıktan sonra video kaldığı yerden devam eder.',
                    },
                    {
                      num: '03',
                      titleUz: 'Diktant va shaxsiy lug‘at',
                      titleTr: 'Dikte ve kişisel sözlük',
                      descUz:
                        'Eshitgan gapingizni yozib tekshiring, yangi so‘zlarni lug‘atingizga saqlang va kartochkalar orqali takrorlab yodda saqlang.',
                      descTr:
                        'Duyduğunuz cümleyi yazarak kontrol edin, yeni kelimeleri sözlüğünüze ekleyin ve kartlarla tekrar ederek pekiştirin.',
                    },
                  ].map((item) => (
                    <div
                      key={item.num}
                      className="space-y-3 pt-5 border-t border-white/15"
                    >
                      <span className="font-mono text-xs tracking-widest text-[#d4a259]">
                        {item.num}
                      </span>
                      <h3 className="font-display text-2xl text-[#f3f0ea] leading-snug">
                        {uiLang === 'uz' ? item.titleUz : item.titleTr}
                      </h3>
                      <p className="text-sm text-[#9da6b8] leading-relaxed">
                        {uiLang === 'uz' ? item.descUz : item.descTr}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* 3. Levels (Darajalar) & Videos Inside */}
            <section
              id="darajalar"
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-10 scroll-mt-16"
            >
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/[0.08] pb-8">
                <div className="space-y-2">
                  <p className="text-xs font-mono uppercase tracking-[0.22em] text-[#d4a259]">
                    {uiLang === 'uz' ? 'A1 dan C1 gacha' : 'A1’den C1’e'}
                  </p>
                  <h2 className="font-display text-3xl sm:text-5xl text-[#f3f0ea]">
                    {uiLang === 'uz' ? 'Darajalar' : 'Seviyeler'}
                  </h2>
                  <p className="text-sm sm:text-base text-[#9da6b8] max-w-xl">
                    {uiLang === 'uz'
                      ? 'O‘zingizga mos darajani tanlang va uning ichidagi video darslarni boshlang.'
                      : 'Seviyenizi seçin ve içindeki video derslere başlayın.'}
                  </p>
                </div>

                {/* Clean horizontal segmented level tabs */}
                <div className="flex flex-wrap items-center gap-1.5 bg-[#111726] border border-white/10 rounded-full p-1.5">
                  {LEVELS.map((lv) => {
                    const count = INITIAL_SCENES.filter((s) => s.level === lv).length;
                    const active = selectedLevel === lv;
                    return (
                      <button
                        key={lv}
                        onClick={() => setSelectedLevel(lv)}
                        className={`px-4 py-2 rounded-full text-xs sm:text-sm font-mono font-semibold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                          active
                            ? 'bg-[#d4a259] text-[#090b12] shadow-md'
                            : 'text-[#c8cfdc] hover:text-[#f3f0ea] hover:bg-white/[0.06]'
                        }`}
                      >
                        <span>{lv}</span>
                        {count > 0 && (
                          <span
                            className={`text-[11px] tabular-nums ${
                              active ? 'text-[#090b12]/70' : 'text-[#d4a259]'
                            }`}
                          >
                            · {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected level details & videos inside */}
              <div className="space-y-6">
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-2xl sm:text-3xl text-[#f3f0ea]">
                      {selectedLevel} —{' '}
                      {uiLang === 'uz'
                        ? LEVEL_INFO[selectedLevel].nameUz
                        : LEVEL_INFO[selectedLevel].nameTr}
                    </h3>
                    <p className="text-sm text-[#9da6b8]">
                      {uiLang === 'uz'
                        ? LEVEL_INFO[selectedLevel].descUz
                        : LEVEL_INFO[selectedLevel].descTr}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[#9da6b8] tabular-nums">
                    {LEVEL_INFO[selectedLevel].targetWpm}
                  </span>
                </div>

                {levelScenes.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                    {levelScenes.map((scene) => {
                      const content =
                        INITIAL_CATALOG.find((c) => c.id === scene.contentId) || INITIAL_CATALOG[0];
                      const prog = progressMap[scene.id];
                      return (
                        <article
                          key={scene.id}
                          onClick={() => openScene(scene.id)}
                          className="group rounded-xl overflow-hidden bg-[#111726] border border-white/10 hover:border-[#d4a259]/50 transition-all duration-200 cursor-pointer flex flex-col"
                        >
                          <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#0e1320]">
                            <img
                              src={scene.posterUrl || content.posterUrl}
                              alt={scene.title}
                              className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#090b12]/90 via-transparent to-transparent" />
                            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                              <span className="w-11 h-11 rounded-full bg-[#9b1d3a]/95 text-[#f3f0ea] flex items-center justify-center shadow-lg">
                                <Play className="w-5 h-5 fill-current ml-0.5" />
                              </span>
                            </div>
                            <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-[#090b12]/75 backdrop-blur-sm text-[10px] font-mono tabular-nums text-[#f3f0ea] inline-flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5 text-[#d4a259]" />
                              {formatTime(scene.durationSeconds)}
                            </span>
                            {prog?.bestScore ? (
                              <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-emerald-600/90 text-[10px] font-mono text-white inline-flex items-center gap-1">
                                <CheckCircle2 className="w-2.5 h-2.5" />
                                {prog.bestScore}%
                              </span>
                            ) : null}
                            <div className="absolute bottom-0 inset-x-0 p-3 space-y-0.5">
                              <p className="text-[10px] font-mono text-[#d4a259] truncate">
                                {content.title}
                              </p>
                              <h4 className="text-sm font-semibold text-[#f3f0ea] leading-snug line-clamp-2">
                                {scene.title}
                              </h4>
                              <p className="text-[11px] text-[#9da6b8] tabular-nums">
                                {scene.subtitles.length} {uiLang === 'uz' ? 'subtitr' : 'altyazı'} ·{' '}
                                {scene.exercises.length} {uiLang === 'uz' ? 'test' : 'test'}
                              </p>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#111726]/70 border border-dashed border-white/15 px-6 py-16 text-center space-y-3">
                    <p className="font-display text-2xl text-[#f3f0ea]">
                      {uiLang === 'uz'
                        ? `${selectedLevel} darajasi tayyorlanmoqda`
                        : `${selectedLevel} seviyesi hazırlanıyor`}
                    </p>
                    <p className="text-sm text-[#9da6b8] max-w-md mx-auto">
                      {uiLang === 'uz'
                        ? 'Tez kunda ushbu darajaga ham yangi videolar va pauzali testlar qo‘shiladi. Hozircha A2, B1, B2 va C1 darajalaridagi darslarni sinab ko‘rishingiz mumkin.'
                        : 'Yakında bu seviyeye de yeni videolar ve testler eklenecek. Şimdilik A2, B1, B2 ve C1 seviyelerindeki dersleri deneyebilirsiniz.'}
                    </p>
                    <div className="pt-2">
                      <button
                        onClick={() => setSelectedLevel('B1')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#9b1d3a] hover:bg-[#b52346] text-sm font-semibold text-[#f3f0ea] cursor-pointer"
                      >
                        {uiLang === 'uz' ? 'B1 darajasiga o‘tish' : 'B1 seviyesine git'}
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* WATCH PAGE */}
        {route === 'watch' && (
          <VideoLearningPlayer
            content={activeContent}
            scene={activeScene}
            uiLang={uiLang}
            initialSubMode={profile.preferredSubMode}
            autoPauseDefault={profile.autoPauseCheckpoints}
            savedWords={savedWords}
            completedCheckpoints={progressMap[activeScene.id]?.completedCheckpoints || []}
            nextScene={(() => {
              const idx = INITIAL_SCENES.findIndex((s) => s.id === activeScene.id);
              return idx >= 0 && idx + 1 < INITIAL_SCENES.length ? INITIAL_SCENES[idx + 1] : null;
            })()}
            onSelectNextScene={(nextId) => openScene(nextId)}
            onBack={() => {
              setRoute('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSaveWord={handleSaveWord}
            onCheckpointCompleted={handleCheckpointCompleted}
            onProgressUpdate={handleProgressUpdate}
            onQuizComplete={handleQuizComplete}
          />
        )}

        {/* VOCABULARY PAGE */}
        {route === 'vocabulary' && (
          <VocabularySection
            words={savedWords}
            uiLang={uiLang}
            defaultLevel={profile.level}
            onAddWord={handleSaveWord}
            onReviewWord={handleReviewWord}
            onDeleteWord={(id) => setSavedWords((prev) => prev.filter((w) => w.id !== id))}
          />
        )}
      </main>

      {/* Clean Website Footer */}
      {route !== 'watch' && (
        <footer className="border-t border-white/[0.08] bg-[#07090f]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9da6b8]">
            <div className="flex items-center gap-3">
              <span className="font-display text-base text-[#f3f0ea] tracking-wide">
                DİZİYLE <span className="text-[#d4a259]">TÜRKÇE</span>
              </span>
              <span className="text-white/20">·</span>
              <span>İzle. Dinle. Anla. Öğren!</span>
            </div>
            <div className="flex items-center gap-5">
              <button
                onClick={() => {
                  setRoute('home');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-[#f3f0ea] transition-colors cursor-pointer"
              >
                {uiLang === 'uz' ? 'Bosh sahifa' : 'Ana sayfa'}
              </button>
              <button
                onClick={() => {
                  setRoute('home');
                  setTimeout(scrollToLevels, 50);
                }}
                className="hover:text-[#f3f0ea] transition-colors cursor-pointer"
              >
                {uiLang === 'uz' ? 'Darajalar' : 'Seviyeler'}
              </button>
              <button
                onClick={() => {
                  setRoute('vocabulary');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-[#f3f0ea] transition-colors cursor-pointer"
              >
                {uiLang === 'uz' ? 'Lug‘at' : 'Sözlük'}
              </button>
            </div>
          </div>
        </footer>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-[#141a29] border border-[#d4a259]/50 px-4 py-3 text-sm text-[#f3f0ea] shadow-2xl">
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
