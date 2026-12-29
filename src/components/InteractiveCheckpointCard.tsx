import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Link2,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { ExerciseQuestion, UiLang } from '../types';
import { TurkishCharsBar } from './TurkishCharsBar';

interface InteractiveCheckpointCardProps {
  question: ExerciseQuestion;
  index: number;
  total: number;
  uiLang: UiLang;
  onReplaySegment: () => void;
  onAnswer: (isCorrect: boolean) => void;
  onContinue: () => void;
}

const TYPE_LABEL: Record<string, { uz: string; tr: string }> = {
  listening: { uz: 'Tinglab tushunish', tr: 'Dinleme' },
  fill_blank: { uz: 'Bo‘sh joyni to‘ldiring', tr: 'Boşluk doldurma' },
  multiple_choice: { uz: 'Test savoli', tr: 'Çoktan seçmeli' },
  true_false: { uz: 'To‘g‘ri / Noto‘g‘ri', tr: 'Doğru / Yanlış' },
  word_order: { uz: 'Gapni tuzing', tr: 'Cümle kurma' },
  matching: { uz: 'Juftlash', tr: 'Eşleştirme' },
  vocabulary: { uz: 'Lug‘at', tr: 'Kelime' },
  meaning: { uz: 'Ma’nosi', tr: 'Anlam' },
  who_said: { uz: 'Kim aytdi?', tr: 'Kim söyledi?' },
  complete_sentence: { uz: 'Gapni davom ettiring', tr: 'Cümle tamamlama' },
  order_dialogue: { uz: 'Dialog tartibi', tr: 'Diyalog sırası' },
  dictation: { uz: 'Diktant', tr: 'Dikte' },
};

function normalizeTr(s: string): string {
  return s
    .toLocaleLowerCase('tr-TR')
    .replace(/[.,!?;:"'()…—-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const InteractiveCheckpointCard: React.FC<InteractiveCheckpointCardProps> = ({
  question,
  index,
  total,
  uiLang,
  onReplaySegment,
  onAnswer,
  onContinue,
}) => {
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const typedInputRef = useRef<HTMLInputElement | null>(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [pickedWords, setPickedWords] = useState<number[]>([]);
  const [selectedLeft, setSelectedLeft] = useState<number | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);

  const pairs = question.pairs || [];
  const shuffledRight = useMemo(() => {
    return shuffleArray(pairs.map((_, i) => i));
  }, [question.id, pairs.length]);

  const wordBank = question.wordBank || [];
  const shuffledWordIndices = useMemo(() => {
    return shuffleArray(wordBank.map((_, i) => i));
  }, [question.id, wordBank.length]);

  const rawOptions = question.options || [];
  const shuffledOptions = useMemo(() => {
    const indexed = rawOptions.map((text, origIndex) => ({ text, origIndex }));
    if (question.type === 'true_false' || indexed.length <= 1) return indexed;
    return shuffleArray(indexed);
  }, [question.id, question.type, rawOptions.length]);

  const isChoice =
    rawOptions.length > 0 &&
    question.type !== 'word_order' &&
    question.type !== 'matching' &&
    question.type !== 'dictation';

  const handleCheckChoice = (origIdx: number) => {
    if (submitted) return;
    setSelectedOption(origIdx);
    const correct = origIdx === (question.correctIndex ?? 0);
    setIsCorrect(correct);
    setSubmitted(true);
    onAnswer(correct);
  };

  const handleCheckWordOrder = () => {
    if (submitted || pickedWords.length === 0) return;
    const built = pickedWords.map((i) => wordBank[i]).join(' ');
    const expected = question.answerText || wordBank.join(' ');
    const correct = normalizeTr(built) === normalizeTr(expected);
    setIsCorrect(correct);
    setSubmitted(true);
    onAnswer(correct);
  };

  const handleCheckTyped = () => {
    if (submitted || !typedAnswer.trim()) return;
    const expected = question.answerText || '';
    const correct = normalizeTr(typedAnswer) === normalizeTr(expected);
    setIsCorrect(correct);
    setSubmitted(true);
    onAnswer(correct);
  };

  const handleMatchRight = (rightOrigIdx: number) => {
    if (submitted || selectedLeft === null) return;
    const next = { ...matchedPairs, [selectedLeft]: rightOrigIdx };
    setMatchedPairs(next);
    setSelectedLeft(null);
    if (Object.keys(next).length === pairs.length && pairs.length > 0) {
      const allRight = pairs.every((_, leftIdx) => next[leftIdx] === leftIdx);
      setIsCorrect(allRight);
      setSubmitted(true);
      onAnswer(allRight);
    }
  };

  const label = TYPE_LABEL[question.type] || { uz: 'Topshiriq', tr: 'Görev' };

  return (
    <div className="rounded-xl bg-[#111726]/95 border border-[#d4a259]/45 backdrop-blur-xl p-4 sm:p-5 shadow-2xl space-y-3.5">
      {/* Top row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-[#d4a259]">
          <HelpCircle className="w-3.5 h-3.5" />
          <span className="font-semibold">{uiLang === 'uz' ? label.uz : label.tr}</span>
          <span className="text-[#9da6b8]">·</span>
          <span className="font-mono tabular-nums text-[#9da6b8]">
            {index + 1}/{total}
          </span>
        </div>
        <button
          onClick={onReplaySegment}
          className="inline-flex items-center gap-1.5 text-xs text-[#c8cfdc] hover:text-[#d4a259] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {uiLang === 'uz' ? 'Qayta eshitish' : 'Tekrar dinle'}
        </button>
      </div>

      {/* Prompt */}
      <div className="space-y-2">
        <h3 className="text-base sm:text-lg font-semibold text-[#f3f0ea] leading-snug">
          {question.promptUz}
        </h3>
        {question.sentenceTr && (
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#090b12]/70 border border-white/[0.08] text-sm sm:text-base text-[#f3f0ea] font-medium">
            <Volume2 className="w-4 h-4 text-[#d4a259] shrink-0" />
            <span>{question.sentenceTr}</span>
          </div>
        )}
      </div>

      {/* Choice questions */}
      {isChoice && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {shuffledOptions.map((item) => {
            const isPicked = selectedOption === item.origIndex;
            const isRight = item.origIndex === (question.correctIndex ?? 0);
            let cls =
              'bg-[#1b2336] border-white/10 text-[#f3f0ea] hover:border-[#d4a259]/50 hover:bg-[#222c44] hover:-translate-y-0.5 active:scale-[0.98]';
            if (submitted) {
              if (isRight) cls = 'animate-correct-pop bg-emerald-500/15 border-emerald-400/60 text-emerald-100';
              else if (isPicked && !isRight) cls = 'animate-shake bg-rose-500/15 border-rose-400/60 text-rose-100';
              else cls = 'bg-[#141a29] border-white/5 text-[#9da6b8] opacity-65';
            }
            return (
              <button
                key={item.origIndex}
                disabled={submitted}
                onClick={() => handleCheckChoice(item.origIndex)}
                className={`min-h-[44px] text-left px-4 py-3 rounded-lg border text-sm font-medium transition-all duration-150 flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default ${cls}`}
              >
                <span className="break-words">{item.text}</span>
                {submitted && isRight && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                {submitted && isPicked && !isRight && <XCircle className="w-4 h-4 text-rose-400 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Word order */}
      {question.type === 'word_order' && (
        <div className="space-y-3">
          <div className="min-h-[52px] rounded-lg bg-[#090b12]/70 border border-white/10 p-2.5 flex flex-wrap gap-2">
            {pickedWords.length === 0 ? (
              <span className="text-xs text-[#9da6b8] self-center px-1">
                {uiLang === 'uz'
                  ? 'Quyidagi bo‘laklarni bosib gapni yig‘ing...'
                  : 'Aşağıdaki kelimeleri tıklayarak cümleyi kurun...'}
              </span>
            ) : (
              pickedWords.map((wordIdx, pos) => (
                <button
                  key={`${wordIdx}-${pos}`}
                  disabled={submitted}
                  onClick={() => setPickedWords((prev) => prev.filter((_, i) => i !== pos))}
                  className="animate-key-pop px-3 py-1.5 rounded-md bg-[#9b1d3a]/85 hover:bg-[#b52346] text-[#f3f0ea] text-sm font-medium active:scale-95 transition-all cursor-pointer disabled:cursor-default"
                >
                  {wordBank[wordIdx]}
                </button>
              ))
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {shuffledWordIndices.map((wordIdx) => {
              const word = wordBank[wordIdx];
              const used = pickedWords.includes(wordIdx);
              return (
                <button
                  key={wordIdx}
                  disabled={used || submitted}
                  onClick={() => setPickedWords((prev) => [...prev, wordIdx])}
                  className={`px-3 py-1.5 rounded-md border text-sm transition-colors cursor-pointer disabled:cursor-default ${
                    used
                      ? 'bg-[#0e1320] border-white/5 text-[#9da6b8]/40'
                      : 'bg-[#1b2336] border-white/15 text-[#f3f0ea] hover:border-[#d4a259]/60'
                  }`}
                >
                  {word}
                </button>
              );
            })}
          </div>
          {!submitted && (
            <button
              onClick={handleCheckWordOrder}
              disabled={pickedWords.length === 0}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-5 py-2.5 rounded-lg bg-[#9b1d3a] hover:bg-[#b52346] disabled:opacity-40 text-sm font-semibold text-[#f3f0ea] transition-colors cursor-pointer"
            >
              {uiLang === 'uz' ? 'Tekshirish' : 'Kontrol et'}
            </button>
          )}
        </div>
      )}

      {/* Matching */}
      {question.type === 'matching' && pairs.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs text-[#9da6b8] flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5" />
            {uiLang === 'uz'
              ? 'Avval chapdagi turkcha iborani, keyin o‘ngdagi o‘zbekcha ma’noni tanlang.'
              : 'Önce soldaki Türkçe ifadeyi, sonra sağdaki anlamı seçin.'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              {pairs.map((p, leftIdx) => {
                const isDone = matchedPairs[leftIdx] !== undefined;
                const isActive = selectedLeft === leftIdx;
                const pairCorrect = submitted && matchedPairs[leftIdx] === leftIdx;
                const pairWrong = submitted && matchedPairs[leftIdx] !== leftIdx;
                return (
                  <button
                    key={leftIdx}
                    disabled={submitted || isDone}
                    onClick={() => setSelectedLeft(leftIdx)}
                    className={`min-h-[44px] w-full text-left px-3.5 py-2.5 rounded-lg border text-sm transition-colors cursor-pointer disabled:cursor-default ${
                      pairCorrect
                        ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-100'
                        : pairWrong
                          ? 'bg-rose-500/15 border-rose-400/60 text-rose-100'
                          : isDone
                            ? 'bg-[#d4a259]/15 border-[#d4a259]/40 text-[#f3f0ea]'
                            : isActive
                              ? 'bg-[#9b1d3a]/30 border-[#d4a259] text-[#f3f0ea]'
                              : 'bg-[#1b2336] border-white/10 text-[#f3f0ea] hover:border-white/25'
                    }`}
                  >
                    {p.tr}
                  </button>
                );
              })}
            </div>
            <div className="space-y-2">
              {shuffledRight.map((origIdx) => {
                const usedBy = Object.entries(matchedPairs).find(([, v]) => v === origIdx);
                const isUsed = Boolean(usedBy);
                return (
                  <button
                    key={origIdx}
                    disabled={submitted || isUsed || selectedLeft === null}
                    onClick={() => handleMatchRight(origIdx)}
                    className={`min-h-[44px] w-full text-left px-3.5 py-2.5 rounded-lg border text-sm transition-colors cursor-pointer disabled:cursor-default ${
                      isUsed
                        ? 'bg-[#d4a259]/10 border-[#d4a259]/30 text-[#c8cfdc]'
                        : selectedLeft !== null
                          ? 'bg-[#1b2336] border-white/20 text-[#f3f0ea] hover:border-[#d4a259]'
                          : 'bg-[#141a29] border-white/10 text-[#9da6b8]'
                    }`}
                  >
                    {pairs[origIdx].uz}
                  </button>
                );
              })}
            </div>
          </div>
          {!submitted && Object.keys(matchedPairs).length > 0 && (
            <button
              onClick={() => {
                setMatchedPairs({});
                setSelectedLeft(null);
              }}
              className="text-xs text-[#9da6b8] hover:text-[#f3f0ea] underline cursor-pointer"
            >
              {uiLang === 'uz' ? 'Qayta juftlash' : 'Sıfırla'}
            </button>
          )}
        </div>
      )}

      {/* Typed dictation / open input */}
      {(question.type === 'dictation' || (!isChoice && question.type !== 'word_order' && question.type !== 'matching')) && (
        <div className="space-y-2.5">
          <input
            ref={typedInputRef}
            type="text"
            value={typedAnswer}
            disabled={submitted}
            onChange={(e) => setTypedAnswer(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCheckTyped();
            }}
            placeholder={uiLang === 'uz' ? 'Javobni turkcha yozing...' : 'Cevabı Türkçe yazın...'}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg bg-[#090b12] border border-white/15 focus:border-[#d4a259] outline-none text-base sm:text-sm text-[#f3f0ea]"
          />
          {!submitted && (
            <TurkishCharsBar
              uiLang={uiLang}
              onInsert={(ch) => {
                const el = typedInputRef.current;
                if (!el) {
                  setTypedAnswer((prev) => prev + ch);
                  return;
                }
                const start = el.selectionStart ?? typedAnswer.length;
                const end = el.selectionEnd ?? typedAnswer.length;
                const next = typedAnswer.slice(0, start) + ch + typedAnswer.slice(end);
                setTypedAnswer(next);
                requestAnimationFrame(() => {
                  el.focus();
                  el.setSelectionRange(start + ch.length, start + ch.length);
                });
              }}
            />
          )}
          {!submitted && (
            <button
              onClick={handleCheckTyped}
              disabled={!typedAnswer.trim()}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-5 py-2.5 rounded-lg bg-[#9b1d3a] hover:bg-[#b52346] disabled:opacity-40 text-sm font-semibold text-[#f3f0ea] cursor-pointer"
            >
              {uiLang === 'uz' ? 'Tekshirish' : 'Kontrol et'}
            </button>
          )}
        </div>
      )}

      {/* Feedback + Continue */}
      {submitted && (
        <div
          className={`rounded-lg p-4 border space-y-2 ${
            isCorrect
              ? 'animate-modal-pop bg-emerald-500/10 border-emerald-400/30'
              : 'animate-shake bg-rose-500/10 border-rose-400/30'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            {isCorrect ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-200">
                  {uiLang === 'uz' ? 'Barakalla, to‘g‘ri!' : 'Harika, doğru!'}
                </span>
              </>
            ) : (
              <>
                <XCircle className="w-4 h-4 text-rose-400" />
                <span className="text-rose-200">
                  {uiLang === 'uz' ? 'Yana bir bor e’tibor bering' : 'Bir daha bakalım'}
                  {question.answerText ? ` — "${question.answerText}"` : ''}
                </span>
              </>
            )}
          </div>
          {question.explanationUz && (
            <p className="text-xs sm:text-sm text-[#d9dee8] leading-relaxed">
              {question.explanationUz}
            </p>
          )}
          <div className="pt-1 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <button
              onClick={onReplaySegment}
              className="min-h-[40px] sm:min-h-0 text-xs text-[#9da6b8] hover:text-[#f3f0ea] text-center sm:text-left cursor-pointer"
            >
              {uiLang === 'uz' ? 'Shu qismni qayta ko‘rish' : 'Bu bölümü tekrar izle'}
            </button>
            <button
              onClick={onContinue}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#d4a259] hover:bg-[#e1b169] text-[#090b12] text-sm font-semibold transition-colors cursor-pointer"
            >
              {uiLang === 'uz' ? 'Videoni davom ettirish' : 'Videoya devam et'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
