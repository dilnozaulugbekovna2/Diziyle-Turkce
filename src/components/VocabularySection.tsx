import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Plus, RotateCw, Trash2 } from 'lucide-react';
import type { CefrLevel, SavedWord, UiLang } from '../types';

interface VocabularySectionProps {
  words: SavedWord[];
  uiLang: UiLang;
  defaultLevel: CefrLevel;
  onAddWord: (word: Omit<SavedWord, 'id' | 'status' | 'reviewCount' | 'nextReviewAt' | 'addedAt'>) => void;
  onReviewWord: (id: string, remembered: boolean) => void;
  onDeleteWord: (id: string) => void;
}

export const VocabularySection: React.FC<VocabularySectionProps> = ({
  words,
  uiLang,
  defaultLevel,
  onAddWord,
  onReviewWord,
  onDeleteWord,
}) => {
  const [filter, setFilter] = useState<'all' | 'new' | 'learning' | 'learned'>('all');
  const [mode, setMode] = useState<'list' | 'flashcards'>('list');
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const [newTr, setNewTr] = useState('');
  const [newUz, setNewUz] = useState('');
  const [newEx, setNewEx] = useState('');

  const filtered = useMemo(
    () => (filter === 'all' ? words : words.filter((w) => w.status === filter)),
    [words, filter],
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTr.trim() || !newUz.trim()) return;
    onAddWord({
      turkish: newTr.trim(),
      uzbek: newUz.trim(),
      exampleTr: newEx.trim(),
      exampleUz: '',
      level: defaultLevel,
    });
    setNewTr('');
    setNewUz('');
    setNewEx('');
  };

  const activeCard = filtered[cardIdx % Math.max(1, filtered.length)] || null;

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl text-[#f3f0ea]">
            {uiLang === 'uz' ? 'Mening lug‘atim' : 'Sözlüğüm'}
          </h1>
          <p className="text-sm text-[#9da6b8] tabular-nums">
            {words.length} {uiLang === 'uz' ? 'ta saqlangan so‘z' : 'kayıtlı kelime'} ·{' '}
            {words.filter((w) => w.status === 'learned').length}{' '}
            {uiLang === 'uz' ? 'ta yodlangan' : 'öğrenildi'}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            onClick={() => setMode('list')}
            className={`px-3.5 py-2 rounded-lg font-medium cursor-pointer ${
              mode === 'list' ? 'bg-[#d4a259] text-[#090b12]' : 'bg-[#141a29] text-[#9da6b8]'
            }`}
          >
            {uiLang === 'uz' ? 'Ro‘yxat' : 'Liste'}
          </button>
          <button
            onClick={() => {
              setMode('flashcards');
              setFlipped(false);
              setCardIdx(0);
            }}
            className={`px-3.5 py-2 rounded-lg font-medium cursor-pointer ${
              mode === 'flashcards' ? 'bg-[#d4a259] text-[#090b12]' : 'bg-[#141a29] text-[#9da6b8]'
            }`}
          >
            {uiLang === 'uz' ? 'Kartochkalar' : 'Kartlar'}
          </button>
        </div>
      </div>

      {/* Add new word form */}
      <form
        onSubmit={handleAdd}
        className="rounded-xl bg-[#111726] border border-white/10 p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5"
      >
        <input
          type="text"
          value={newTr}
          onChange={(e) => setNewTr(e.target.value)}
          placeholder={uiLang === 'uz' ? 'Turkcha so‘z' : 'Türkçe kelime'}
          className="min-h-[44px] sm:col-span-3 rounded-lg bg-[#090b12] border border-white/15 px-3 py-2 text-base sm:text-sm text-[#f3f0ea] outline-none focus:border-[#d4a259]"
        />
        <input
          type="text"
          value={newUz}
          onChange={(e) => setNewUz(e.target.value)}
          placeholder={uiLang === 'uz' ? 'O‘zbekcha ma’nosi' : 'Özbekçe anlamı'}
          className="min-h-[44px] sm:col-span-3 rounded-lg bg-[#090b12] border border-white/15 px-3 py-2 text-base sm:text-sm text-[#f3f0ea] outline-none focus:border-[#d4a259]"
        />
        <input
          type="text"
          value={newEx}
          onChange={(e) => setNewEx(e.target.value)}
          placeholder={uiLang === 'uz' ? 'Misol gap (ixtiyoriy)' : 'Örnek cümle'}
          className="min-h-[44px] sm:col-span-4 rounded-lg bg-[#090b12] border border-white/15 px-3 py-2 text-base sm:text-sm text-[#f3f0ea] outline-none focus:border-[#d4a259]"
        />
        <button
          type="submit"
          className="min-h-[44px] sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#9b1d3a] hover:bg-[#b52346] text-sm font-semibold text-[#f3f0ea] py-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {uiLang === 'uz' ? 'Qo‘shish' : 'Ekle'}
        </button>
      </form>

      {/* Filter */}
      <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar gap-2 text-xs pb-0.5">
        {(
          [
            { k: 'all', uz: 'Barchasi', tr: 'Tümü' },
            { k: 'new', uz: 'Yangi', tr: 'Yeni' },
            { k: 'learning', uz: 'O‘rganilmoqda', tr: 'Öğreniliyor' },
            { k: 'learned', uz: 'Yodlangan', tr: 'Öğrenildi' },
          ] as const
        ).map((f) => (
          <button
            key={f.k}
            onClick={() => setFilter(f.k)}
            className={`shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-lg border whitespace-nowrap cursor-pointer ${
              filter === f.k
                ? 'bg-white/10 border-[#d4a259] text-[#f3f0ea]'
                : 'border-white/10 text-[#9da6b8]'
            }`}
          >
            {uiLang === 'uz' ? f.uz : f.tr}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="animate-tab-in rounded-xl bg-[#111726] border border-white/10 p-10 text-center space-y-2">
          <BookOpen className="w-10 h-10 text-[#9da6b8]/50 mx-auto" />
          <p className="text-sm text-[#9da6b8]">
            {uiLang === 'uz'
              ? 'Video subtitridagi istalgan so‘zni bosib shu yerga saqlashingiz mumkin.'
              : 'Video altyazısındaki herhangi bir kelimeyi tıklayıp kaydedebilirsiniz.'}
          </p>
        </div>
      ) : mode === 'flashcards' && activeCard ? (
        <div key={`fc-${activeCard.id}`} className="animate-modal-pop max-w-lg mx-auto space-y-4">
          <div
            onClick={() => setFlipped((f) => !f)}
            className="flashcard-scene cursor-pointer group"
          >
            <div className={`flashcard-card min-h-[260px] sm:min-h-[250px] w-full ${flipped ? 'is-flipped' : ''}`}>
              {/* Front Face */}
              <div className="flashcard-face absolute inset-0 rounded-xl bg-gradient-to-br from-[#141d35] to-[#0d1426] border border-[#e6bd6b]/35 group-hover:border-[#e6bd6b]/65 shadow-[0_18px_45px_-12px_rgba(0,0,0,0.8)] p-5 sm:p-8 flex flex-col items-center justify-center text-center space-y-3 transition-colors">
                <span className="text-xs font-mono text-[#d4a259]">{activeCard.level}</span>
                <p className="font-display text-3xl sm:text-4xl text-[#f3f0ea] break-words max-w-full">{activeCard.turkish}</p>
                <p className="text-xs text-[#9da6b8] flex items-center gap-1 pt-2">
                  <RotateCw className="w-3.5 h-3.5 group-hover:rotate-45 transition-transform duration-300" />
                  {uiLang === 'uz' ? 'Aylantirish uchun bosing' : 'Çevirmek için tıklayın'}
                </p>
              </div>
              {/* Back Face */}
              <div className="flashcard-face flashcard-back absolute inset-0 rounded-xl bg-gradient-to-br from-[#1d1630] to-[#0d1426] border border-[#9b1d3a]/60 shadow-[0_18px_45px_-12px_rgba(0,0,0,0.8)] p-5 sm:p-8 flex flex-col items-center justify-center text-center space-y-3 overflow-y-auto">
                <span className="text-xs font-mono text-[#e6bd6b]">{activeCard.level}</span>
                <p className="font-display text-2xl sm:text-4xl text-[#f5d88f] break-words max-w-full">{activeCard.uzbek}</p>
                {activeCard.exampleTr && (
                  <p className="text-xs sm:text-sm text-[#d8e1f0] max-w-sm leading-relaxed">
                    {activeCard.exampleTr}
                  </p>
                )}
                <p className="text-xs text-[#9da6b8] flex items-center gap-1 pt-2">
                  <RotateCw className="w-3.5 h-3.5" />
                  {uiLang === 'uz' ? 'Orqaga aylantirish' : 'Geri çevir'}
                </p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => {
                onReviewWord(activeCard.id, false);
                setFlipped(false);
                setCardIdx((i) => i + 1);
              }}
              className="py-3 rounded-lg bg-[#1b2336] hover:bg-[#25304a] border border-white/10 text-sm text-[#f3f0ea] transition-all active:scale-[0.97] cursor-pointer"
            >
              {uiLang === 'uz' ? 'Yana takrorlash' : 'Tekrar et'}
            </button>
            <button
              onClick={() => {
                onReviewWord(activeCard.id, true);
                setFlipped(false);
                setCardIdx((i) => i + 1);
              }}
              className="btn-sheen py-3 rounded-lg bg-emerald-600/85 hover:bg-emerald-600 text-sm font-semibold text-white transition-all active:scale-[0.97] cursor-pointer"
            >
              {uiLang === 'uz' ? 'Bildim!' : 'Bildim!'}
            </button>
          </div>
        </div>
      ) : (
        <div key={`list-${filter}`} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((w, idx) => (
            <div
              key={w.id}
              style={{ animationDelay: `${Math.min(idx * 40, 320)}ms` }}
              className="animate-card-reveal cinema-card-glow rounded-xl bg-[#111726] border border-white/10 hover:border-[#e6bd6b]/45 p-4 flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5"
            >
              <div className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-xl text-[#f3f0ea]">{w.turkish}</h3>
                  <span className="text-[11px] font-mono text-[#d4a259]">{w.level}</span>
                </div>
                <p className="text-sm text-[#d4a259] font-medium">{w.uzbek}</p>
                {w.exampleTr && <p className="text-xs text-[#9da6b8] pt-1">{w.exampleTr}</p>}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-xs">
                <button
                  onClick={() => onReviewWord(w.id, true)}
                  className="inline-flex items-center gap-1 text-[#c8cfdc] hover:text-emerald-400 active:scale-95 transition-all cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {w.status === 'learned'
                    ? uiLang === 'uz'
                      ? 'Yodlangan'
                      : 'Öğrenildi'
                    : uiLang === 'uz'
                      ? 'Yodladim'
                      : 'Öğrendim'}
                </button>
                <button
                  onClick={() => onDeleteWord(w.id)}
                  className="text-[#9da6b8] hover:text-rose-400 p-1 active:scale-90 transition-all cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
