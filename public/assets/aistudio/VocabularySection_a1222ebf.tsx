import { useMemo, useState } from 'react';
import { BookOpen, Check, RotateCcw, Search, Trash2, Volume2 } from 'lucide-react';
import type { CefrLevel, SavedWord } from '../types';

interface VocabularySectionProps {
  words: SavedWord[];
  onToggleLearned: (word: SavedWord) => void;
  onDelete: (wordId: string) => void;
  onReview: (word: SavedWord, remembered: boolean) => void;
  onGoToCatalog: () => void;
  isSignedIn: boolean;
  onSignIn: () => void;
}

type VocabTab = 'list' | 'review' | 'quiz';
type QuizMode = 'tr_uz' | 'uz_tr' | 'fill' | 'match' | 'example';

export function VocabularySection({
  words,
  onToggleLearned,
  onDelete,
  onReview,
  onGoToCatalog,
  isSignedIn,
  onSignIn,
}: VocabularySectionProps) {
  const [tab, setTab] = useState<VocabTab>('list');
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<CefrLevel | 'ALL'>('ALL');
  const [seriesFilter, setSeriesFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'LEARNED' | 'LEARNING'>('ALL');

  // Spaced repetition review state
  const [reviewIdx, setReviewIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Vocabulary quiz state
  const [quizMode, setQuizMode] = useState<QuizMode>('tr_uz');
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  // Match mode state
  const [matchSelectedTr, setMatchSelectedTr] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);

  const seriesOptions = useMemo(() => {
    const set = new Set(words.map((w) => w.sourceTitle).filter(Boolean) as string[]);
    return ['ALL', ...Array.from(set)];
  }, [words]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return words.filter((w) => {
      if (levelFilter !== 'ALL' && w.level !== levelFilter) return false;
      if (seriesFilter !== 'ALL' && w.sourceTitle !== seriesFilter) return false;
      if (statusFilter === 'LEARNED' && !w.learned) return false;
      if (statusFilter === 'LEARNING' && w.learned) return false;
      if (!q) return true;
      return (
        w.turkish.toLowerCase().includes(q) ||
        w.uzbek.toLowerCase().includes(q) ||
        (w.sourceTitle || '').toLowerCase().includes(q)
      );
    });
  }, [words, search, levelFilter, seriesFilter, statusFilter]);

  const dueWords = useMemo(
    () => words.filter((w) => !w.learned || !w.nextReviewAt || w.nextReviewAt <= Date.now()),
    [words],
  );

  const speak = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'tr-TR';
    u.rate = 0.85;
    window.speechSynthesis.speak(u);
  };

  // Current quiz word & options
  const activeQuizWord = words[quizIdx % Math.max(1, words.length)];
  const quizOptions = useMemo(() => {
    if (!activeQuizWord || words.length < 2) return [];
    const others = words.filter((w) => w.id !== activeQuizWord.id).slice(0, 3);
    const list = [activeQuizWord, ...others];
    // Deterministic pseudo-shuffle by idx so options rotate cleanly
    return list
      .map((item, i) => ({ item, rank: ((i + quizIdx * 7) * 13) % 17 }))
      .sort((a, b) => a.rank - b.rank)
      .map((x) => x.item);
  }, [activeQuizWord, words, quizIdx]);

  const matchSubset = useMemo(() => words.slice(0, 4), [words]);
  const matchShuffledUz = useMemo(
    () => [...matchSubset].reverse(),
    [matchSubset],
  );

  if (!isSignedIn) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-4">
        <BookOpen className="w-10 h-10 text-[#d4a259] mx-auto" />
        <h2 className="font-display text-2xl font-semibold text-[#f3f0ea]">Shaxsiy lug‘atingizni saqlang</h2>
        <p className="text-sm text-[#9da6b8]">
          Videolardan saqlagan barcha turkcha so‘zlaringiz, ularning talaffuzi va takrorlash jadvali hisobingizda xavfsiz saqlanadi.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-6 py-2.5 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-sm font-semibold transition-colors"
        >
          Google orqali kirish
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-3xl md:text-4xl font-semibold text-[#f3f0ea]">Mening lug‘atim</h1>
          <p className="mt-1 text-sm text-[#9da6b8] tabular-nums">
            Jami: {words.length} so‘z · Yodlangan: {words.filter((w) => w.learned).length} · Takrorlash kerak:{' '}
            {dueWords.length}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#141a29] border border-white/10">
          {(
            [
              { id: 'list', label: 'So‘zlar ro‘yxati' },
              { id: 'review', label: 'Takrorlash' },
              { id: 'quiz', label: 'Lug‘at mashqlari' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setFlipped(false);
                setQuizDone(false);
                setQuizIdx(0);
                setQuizScore(0);
                setQuizPicked(null);
              }}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === t.id ? 'bg-[#9b1d3a] text-white' : 'text-[#9da6b8] hover:text-[#f3f0ea]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {words.length === 0 ? (
        <div className="rounded-2xl bg-[#141a29] border border-white/10 p-12 text-center space-y-4">
          <BookOpen className="w-9 h-9 text-[#d4a259]/70 mx-auto" />
          <h3 className="font-display text-xl font-semibold text-[#f3f0ea]">Lug‘atingiz hozircha bo‘sh</h3>
          <p className="text-sm text-[#9da6b8] max-w-md mx-auto">
            Istalgan serial yoki film sahnasini oching va turkcha subtitr ichidagi so‘zga bosib “Saqlash” tugmasini bosing.
          </p>
          <button
            type="button"
            onClick={onGoToCatalog}
            className="px-5 py-2.5 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-sm font-semibold"
          >
            Seriallarni ko‘rish
          </button>
        </div>
      ) : tab === 'list' ? (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#9da6b8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="So‘z yoki tarjima qidiring..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#141a29] border border-white/10 text-sm text-[#f3f0ea] focus:outline-none focus:border-[#d4a259]"
              />
            </div>
            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value as CefrLevel | 'ALL')}
              className="px-3 py-2 rounded-lg bg-[#141a29] border border-white/10 text-xs text-[#f3f0ea]"
            >
              <option value="ALL">Barcha darajalar</option>
              {(['A1', 'A2', 'B1', 'B2', 'C1'] as const).map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
            <select
              value={seriesFilter}
              onChange={(e) => setSeriesFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#141a29] border border-white/10 text-xs text-[#f3f0ea]"
            >
              <option value="ALL">Barcha seriallar</option>
              {seriesOptions
                .filter((s) => s !== 'ALL')
                .map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'LEARNED' | 'LEARNING')}
              className="px-3 py-2 rounded-lg bg-[#141a29] border border-white/10 text-xs text-[#f3f0ea]"
            >
              <option value="ALL">Barchasi</option>
              <option value="LEARNING">O‘rganilmoqda</option>
              <option value="LEARNED">Yodlangan</option>
            </select>
          </div>

          {/* Table-like clean rows */}
          <div className="rounded-2xl bg-[#141a29] border border-white/10 divide-y divide-white/5 overflow-hidden">
            {filtered.map((w) => (
              <div
                key={w.id}
                className="p-4 md:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-white/[0.02]"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className="font-display text-lg font-semibold text-[#f3f0ea]">{w.turkish}</span>
                    <button
                      type="button"
                      onClick={() => speak(w.turkish)}
                      aria-label="Talaffuz"
                      className="text-[#9da6b8] hover:text-[#d4a259]"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-xs text-[#d4a259]">{w.level}</span>
                    {w.sourceTitle && (
                      <span className="text-xs text-[#9da6b8]">· {w.sourceTitle}</span>
                    )}
                  </div>
                  <p className="text-sm text-[#d4dce9]">{w.uzbek}</p>
                  {w.exampleTr && (
                    <p className="text-xs text-[#9da6b8]">“{w.exampleTr}”</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleLearned(w)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      w.learned
                        ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                        : 'bg-white/5 border-white/10 text-[#f3f0ea] hover:border-[#d4a259]/50'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {w.learned ? 'Yodlangan' : 'Yodladim'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(w.id)}
                    aria-label="O‘chirish"
                    className="p-2 rounded-lg text-[#9da6b8] hover:text-rose-400 hover:bg-white/5"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : tab === 'review' ? (
        /* Spaced Repetition Flashcard Review */
        <div className="max-w-xl mx-auto space-y-5">
          {dueWords.length === 0 ? (
            <div className="rounded-2xl bg-[#141a29] border border-white/10 p-10 text-center">
              <p className="font-display text-xl text-[#f3f0ea]">Bugungi takrorlash yakunlandi!</p>
              <p className="text-sm text-[#9da6b8] mt-1">Barcha so‘zlar o‘z vaqtida mustahkamlangan.</p>
            </div>
          ) : (
            (() => {
              const card = dueWords[reviewIdx % dueWords.length];
              return (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={() => setFlipped((f) => !f)}
                    className="w-full min-h-[260px] rounded-2xl bg-[#141a29] border border-white/10 p-8 text-center flex flex-col items-center justify-center gap-3 hover:border-[#d4a259]/40 transition-colors"
                  >
                    <p className="text-xs text-[#9da6b8] tabular-nums">
                      {reviewIdx + 1} / {dueWords.length} · {card.level}
                    </p>
                    <h3 className="font-display text-4xl font-semibold text-[#f3f0ea]">{card.turkish}</h3>
                    {flipped ? (
                      <div className="mt-3 pt-4 border-t border-white/10 space-y-1.5 max-w-md">
                        <p className="text-xl text-[#d4a259] font-medium">{card.uzbek}</p>
                        {card.root && (
                          <p className="text-xs font-mono text-[#9da6b8]">O‘zak: {card.root} · {card.suffixes}</p>
                        )}
                        {card.exampleTr && (
                          <p className="text-xs text-[#d4dce9] mt-2">“{card.exampleTr}”</p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-[#9da6b8] mt-4">Tarjimasini ko‘rish uchun bosing</p>
                    )}
                  </button>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        onReview(card, false);
                        setFlipped(false);
                        setReviewIdx((i) => i + 1);
                      }}
                      className="py-3 rounded-xl bg-white/5 hover:bg-white/10 text-sm font-medium text-[#f3f0ea]"
                    >
                      Qiyin — ertaga takrorlash
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onReview(card, true);
                        setFlipped(false);
                        setReviewIdx((i) => i + 1);
                      }}
                      className="py-3 rounded-xl bg-[#9b1d3a] hover:bg-[#b82447] text-sm font-semibold text-white"
                    >
                      Esda qoldi
                    </button>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      ) : (
        /* 5 Vocabulary Exercise Modes */
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'tr_uz', label: '1. Turkcha → O‘zbekcha' },
                { id: 'uz_tr', label: '2. O‘zbekcha → Turkcha' },
                { id: 'fill', label: '3. Bo‘sh joyni to‘ldir' },
                { id: 'match', label: '4. Juftlash' },
                { id: 'example', label: '5. To‘g‘ri misol' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setQuizMode(m.id);
                  setQuizIdx(0);
                  setQuizPicked(null);
                  setQuizDone(false);
                  setQuizScore(0);
                  setMatchedIds([]);
                  setMatchSelectedTr(null);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                  quizMode === m.id
                    ? 'bg-[#d4a259]/15 border-[#d4a259] text-[#d4a259]'
                    : 'bg-[#141a29] border-white/10 text-[#9da6b8] hover:text-[#f3f0ea]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {words.length < 2 ? (
            <p className="text-sm text-[#9da6b8]">
              Mashq boshlash uchun kamida 2 ta so‘zni lug‘atingizga saqlang.
            </p>
          ) : quizMode === 'match' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl">
              <div className="space-y-2">
                {matchSubset.map((w) => {
                  const done = matchedIds.includes(w.id);
                  const active = matchSelectedTr === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      disabled={done}
                      onClick={() => setMatchSelectedTr(w.id)}
                      className={`w-full text-left px-4 py-3 rounded-xl border text-sm font-medium transition-colors ${
                        done
                          ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300'
                          : active
                          ? 'bg-[#9b1d3a]/25 border-[#9b1d3a] text-white'
                          : 'bg-[#141a29] border-white/10 text-[#f3f0ea]'
                      }`}
                    >
                      {w.turkish}
                    </button>
                  );
                })}
              </div>
              <div className="space-y-2">
                {matchShuffledUz.map((w) => {
                  const done = matchedIds.includes(w.id);
                  return (
                    <button
                      key={w.id}
                      type="button"
                      disabled={done || !matchSelectedTr}
                      onClick={() => {
                        if (matchSelectedTr === w.id) {
                          setMatchedIds((prev) => [...prev, w.id]);
                        }
                        setMatchSelectedTr(null);
                      }}
                      className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition-colors ${
                        done
                          ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300'
                          : 'bg-[#141a29] border-white/10 text-[#d4dce9] hover:border-[#d4a259]/50'
                      }`}
                    >
                      {w.uzbek}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : quizDone ? (
            <div className="rounded-2xl bg-[#141a29] border border-white/10 p-8 text-center space-y-3 max-w-lg">
              <p className="font-display text-2xl text-[#f3f0ea]">
                Natija: {quizScore} / {Math.min(words.length, 5)}
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuizDone(false);
                  setQuizIdx(0);
                  setQuizScore(0);
                  setQuizPicked(null);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9b1d3a] text-white text-xs font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Qayta boshlash
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#141a29] border border-white/10 p-6 max-w-xl space-y-5">
              <p className="text-xs text-[#9da6b8] tabular-nums">
                Savol {quizIdx + 1} / {Math.min(words.length, 5)}
              </p>
              <h3 className="font-display text-2xl font-semibold text-[#f3f0ea]">
                {quizMode === 'tr_uz' && activeQuizWord.turkish}
                {quizMode === 'uz_tr' && activeQuizWord.uzbek}
                {quizMode === 'fill' &&
                  (activeQuizWord.exampleTr
                    ? activeQuizWord.exampleTr.replace(new RegExp(activeQuizWord.turkish, 'i'), '________')
                    : `“${activeQuizWord.uzbek}” ma’nosini beruvchi turkcha so‘zni tanlang:`)}
                {quizMode === 'example' && `“${activeQuizWord.turkish}” so‘ziga mos misol jumlani tanlang:`}
              </h3>

              <div className="grid grid-cols-1 gap-2.5">
                {quizOptions.map((opt) => {
                  const isSelected = quizPicked === opt.id;
                  const isRight = opt.id === activeQuizWord.id;
                  let cls = 'bg-[#0e1320] border-white/10 text-[#f3f0ea] hover:border-[#d4a259]/50';
                  if (quizPicked) {
                    if (isRight) cls = 'bg-emerald-950/50 border-emerald-500/60 text-emerald-100';
                    else if (isSelected) cls = 'bg-rose-950/50 border-rose-500/60 text-rose-100';
                  }
                  const label =
                    quizMode === 'tr_uz'
                      ? opt.uzbek
                      : quizMode === 'example'
                      ? opt.exampleTr || opt.uzbek
                      : opt.turkish;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(quizPicked)}
                      onClick={() => {
                        setQuizPicked(opt.id);
                        if (opt.id === activeQuizWord.id) setQuizScore((s) => s + 1);
                      }}
                      className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition-colors ${cls}`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {quizPicked && (
                <button
                  type="button"
                  onClick={() => {
                    if (quizIdx + 1 >= Math.min(words.length, 5)) setQuizDone(true);
                    else {
                      setQuizIdx((i) => i + 1);
                      setQuizPicked(null);
                    }
                  }}
                  className="px-5 py-2.5 rounded-lg bg-[#d4a259] text-[#090b12] text-xs font-semibold"
                >
                  Keyingi
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
