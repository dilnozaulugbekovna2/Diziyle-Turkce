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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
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
        className="rounded-xl bg-[#111726] border border-white/10 p-4 grid sm:grid-cols-12 gap-2.5"
      >
        <input
          type="text"
          value={newTr}
          onChange={(e) => setNewTr(e.target.value)}
          placeholder={uiLang === 'uz' ? 'Turkcha so‘z' : 'Türkçe kelime'}
          className="sm:col-span-3 rounded-lg bg-[#090b12] border border-white/15 px-3 py-2 text-sm text-[#f3f0ea] outline-none focus:border-[#d4a259]"
        />
        <input
          type="text"
          value={newUz}
          onChange={(e) => setNewUz(e.target.value)}
          placeholder={uiLang === 'uz' ? 'O‘zbekcha ma’nosi' : 'Özbekçe anlamı'}
          className="sm:col-span-3 rounded-lg bg-[#090b12] border border-white/15 px-3 py-2 text-sm text-[#f3f0ea] outline-none focus:border-[#d4a259]"
        />
        <input
          type="text"
          value={newEx}
          onChange={(e) => setNewEx(e.target.value)}
          placeholder={uiLang === 'uz' ? 'Misol gap (ixtiyoriy)' : 'Örnek cümle'}
          className="sm:col-span-4 rounded-lg bg-[#090b12] border border-white/15 px-3 py-2 text-sm text-[#f3f0ea] outline-none focus:border-[#d4a259]"
        />
        <button
          type="submit"
          className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#9b1d3a] hover:bg-[#b52346] text-sm font-semibold text-[#f3f0ea] py-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {uiLang === 'uz' ? 'Qo‘shish' : 'Ekle'}
        </button>
      </form>

      {/* Filter */}
      <div className="flex flex-wrap gap-2 text-xs">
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
            className={`px-3 py-1.5 rounded-lg border cursor-pointer ${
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
        <div className="rounded-xl bg-[#111726] border border-white/10 p-10 text-center space-y-2">
          <BookOpen className="w-10 h-10 text-[#9da6b8]/50 mx-auto" />
          <p className="text-sm text-[#9da6b8]">
            {uiLang === 'uz'
              ? 'Video subtitridagi istalgan so‘zni bosib shu yerga saqlashingiz mumkin.'
              : 'Video altyazısındaki herhangi bir kelimeyi tıklayıp kaydedebilirsiniz.'}
          </p>
        </div>
      ) : mode === 'flashcards' && activeCard ? (
        <div className="max-w-lg mx-auto space-y-4">
          <div
            onClick={() => setFlipped((f) => !f)}
            className="min-h-[240px] rounded-xl bg-[#141a29] border border-[#d4a259]/35 p-8 flex flex-col items-center justify-center text-center space-y-3 cursor-pointer hover:bg-[#192136] transition-colors"
          >
            <span className="text-xs font-mono text-[#d4a259]">{activeCard.level}</span>
            <p className="font-display text-4xl text-[#f3f0ea]">
              {flipped ? activeCard.uzbek : activeCard.turkish}
            </p>
            {flipped && activeCard.exampleTr && (
              <p className="text-sm text-[#c8cfdc]">{activeCard.exampleTr}</p>
            )}
            <p className="text-xs text-[#9da6b8] flex items-center gap-1 pt-2">
              <RotateCw className="w-3.5 h-3.5" />
              {uiLang === 'uz' ? 'Aylantirish uchun bosing' : 'Çevirmek için tıklayın'}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => {
                onReviewWord(activeCard.id, false);
                setFlipped(false);
                setCardIdx((i) => i + 1);
              }}
              className="py-3 rounded-lg bg-[#1b2336] border border-white/10 text-sm text-[#f3f0ea] cursor-pointer"
            >
              {uiLang === 'uz' ? 'Yana takrorlash' : 'Tekrar et'}
            </button>
            <button
              onClick={() => {
                onReviewWord(activeCard.id, true);
                setFlipped(false);
                setCardIdx((i) => i + 1);
              }}
              className="py-3 rounded-lg bg-emerald-600/80 hover:bg-emerald-600 text-sm font-semibold text-white cursor-pointer"
            >
              {uiLang === 'uz' ? 'Bildim!' : 'Bildim!'}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((w) => (
            <div
              key={w.id}
              className="rounded-xl bg-[#111726] border border-white/10 p-4 flex flex-col justify-between gap-3"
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
                  className="inline-flex items-center gap-1 text-[#c8cfdc] hover:text-emerald-400 cursor-pointer"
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
                  className="text-[#9da6b8] hover:text-rose-400 p-1 cursor-pointer"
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
