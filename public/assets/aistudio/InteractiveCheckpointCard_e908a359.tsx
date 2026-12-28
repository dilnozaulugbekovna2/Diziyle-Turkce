import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  HelpCircle,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type { ExerciseQuestion, ExerciseType } from '../types';

export const EXERCISE_TYPE_LABELS: Record<ExerciseType, string> = {
  listening: 'Video mazmuni bo‘yicha savol',
  fill_blank: 'Bo‘sh joyni to‘ldiring',
  multiple_choice: 'To‘g‘ri javobni tanlang',
  order_dialogue: 'Dialog qatorlarini tartiblang',
  who_said: 'Kim aytdi?',
  meaning: 'Ma’nosini toping',
  true_false: 'Doğru / Yanlış',
  vocabulary: 'So‘z boyligi',
  complete_sentence: 'Gapni davom ettiring',
  word_order: 'So‘zlardan gap tuzing',
  dictation: 'Tarjimadan turkcha yozing',
  matching: 'Ibora va tarjimani juftlang',
};

function shuffleItems<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function normalizeTurkish(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface InteractiveCheckpointCardProps {
  question: ExerciseQuestion;
  indexLabel: string;
  /** Called once user checks answer (reports correctness) */
  onAnswerChecked?: (correct: boolean) => void;
  /** Primary button label after checking */
  continueLabel: string;
  /** Triggered when learner clicks continue */
  onContinue: () => void;
  /** Optional skip action for mid-video pause mode */
  onSkip?: () => void;
  /** Compact styling for overlaid pause modal inside video stage */
  compact?: boolean;
  /** Seed to reshuffle when retrying */
  seed?: number;
}

export function InteractiveCheckpointCard({
  question,
  indexLabel,
  onAnswerChecked,
  continueLabel,
  onContinue,
  onSkip,
  compact = false,
  seed = 0,
}: InteractiveCheckpointCardProps) {
  const [checked, setChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [hintShown, setHintShown] = useState(false);

  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [typedText, setTypedText] = useState('');
  const [selectedChunkIndices, setSelectedChunkIndices] = useState<number[]>([]);
  const [dialogueOrder, setDialogueOrder] = useState<string[]>([]);

  const [selectedLeft, setSelectedLeft] = useState<number | null>(null);
  const [matchedLefts, setMatchedLefts] = useState<number[]>([]);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [mistakes, setMistakes] = useState(0);

  const shuffledOptions = useMemo(() => {
    void seed;
    if (question.type === 'true_false' || question.options.length <= 2) {
      return question.options.map((text, idx) => ({ text, ok: idx === question.correctIndex }));
    }
    return shuffleItems(question.options.map((text, idx) => ({ text, ok: idx === question.correctIndex })));
  }, [question, seed]);

  const shuffledChunks = useMemo(() => {
    void seed;
    if (question.type !== 'word_order' || !question.wordBank?.length) return [];
    let out = shuffleItems(question.wordBank);
    if (out.length > 1 && out.every((w, i) => w === question.wordBank![i])) {
      out = [...out.slice(1), out[0]];
    }
    return out;
  }, [question, seed]);

  const initialOrderLines = useMemo(() => {
    void seed;
    if (question.type !== 'order_dialogue' || !question.orderedLines?.length) return [];
    let out = shuffleItems(question.orderedLines);
    if (out.length > 1 && out.every((l, i) => l === question.orderedLines![i])) {
      out = [...out.slice(1), out[0]];
    }
    return out;
  }, [question, seed]);

  const shuffledRightPairs = useMemo(() => {
    void seed;
    if (question.type !== 'matching' || !question.pairs?.length) return [];
    let out = shuffleItems(question.pairs.map((p, idx) => ({ uz: p.uz, idx })));
    if (out.length > 1 && out.every((item, i) => item.idx === i)) {
      out = [...out.slice(1), out[0]];
    }
    return out;
  }, [question, seed]);

  useEffect(() => {
    setChecked(false);
    setIsCorrect(false);
    setHintShown(false);
    setSelectedOption(null);
    setTypedText('');
    setSelectedChunkIndices([]);
    setDialogueOrder(initialOrderLines);
    setSelectedLeft(null);
    setMatchedLefts([]);
    setWrongFlash(false);
    setMistakes(0);
  }, [question.id, seed, initialOrderLines]);

  const finalize = (ok: boolean) => {
    setIsCorrect(ok);
    setChecked(true);
    onAnswerChecked?.(ok);
  };

  const handleCheck = () => {
    if (checked) return;

    if (question.type === 'word_order' && question.wordBank?.length) {
      const built = selectedChunkIndices.map((idx) => shuffledChunks[idx]).join(' ');
      const target = question.answerText || question.wordBank.join(' ');
      finalize(normalizeTurkish(built) === normalizeTurkish(target));
      return;
    }

    if (question.type === 'fill_blank') {
      const target = question.answerText || question.options[question.correctIndex] || '';
      finalize(normalizeTurkish(typedText) === normalizeTurkish(target));
      return;
    }

    if (question.type === 'dictation') {
      const target = question.answerText || '';
      finalize(normalizeTurkish(typedText) === normalizeTurkish(target));
      return;
    }

    if (question.type === 'order_dialogue' && question.orderedLines?.length) {
      const ok = dialogueOrder.every((line, i) => line === question.orderedLines![i]);
      finalize(ok);
      return;
    }

    if (selectedOption === null) return;
    finalize(Boolean(shuffledOptions[selectedOption]?.ok));
  };

  const handlePickPairRight = (targetIdx: number) => {
    if (checked || selectedLeft === null || matchedLefts.includes(targetIdx)) return;
    if (selectedLeft === targetIdx) {
      const next = [...matchedLefts, targetIdx];
      setMatchedLefts(next);
      setSelectedLeft(null);
      if (question.pairs && next.length === question.pairs.length) {
        finalize(mistakes <= 2);
      }
    } else {
      setMistakes((m) => m + 1);
      setWrongFlash(true);
      window.setTimeout(() => {
        setWrongFlash(false);
        setSelectedLeft(null);
      }, 450);
    }
  };

  const moveDialogueLine = (idx: number, delta: -1 | 1) => {
    if (checked) return;
    const target = idx + delta;
    if (target < 0 || target >= dialogueOrder.length) return;
    const next = [...dialogueOrder];
    [next[idx], next[target]] = [next[target], next[idx]];
    setDialogueOrder(next);
  };

  const canCheck = (() => {
    if (question.type === 'word_order') return selectedChunkIndices.length === shuffledChunks.length;
    if (question.type === 'fill_blank' || question.type === 'dictation') return typedText.trim().length > 0;
    if (question.type === 'order_dialogue') return dialogueOrder.length > 0;
    if (question.type === 'matching') return false;
    return selectedOption !== null;
  })();

  const targetWords = (question.answerText || '').trim().split(/\s+/).filter(Boolean);

  return (
    <div
      className={`rounded-2xl bg-[#0e1320]/95 backdrop-blur-xl border border-[#d4a259]/35 shadow-2xl ${
        compact ? 'p-4 sm:p-5 space-y-3.5 max-h-full overflow-y-auto' : 'p-6 md:p-8 space-y-5'
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="space-y-0.5">
          <p className="text-[11px] font-semibold tracking-wide text-[#d4a259]">
            {EXERCISE_TYPE_LABELS[question.type] || 'Topshiriq'}
          </p>
          <h3
            className={`font-display font-semibold text-[#f3f0ea] leading-snug ${
              compact ? 'text-base sm:text-lg' : 'text-xl'
            }`}
          >
            {question.promptUz}
          </h3>
        </div>
        <span className="text-xs font-mono text-[#9da6b8] tabular-nums shrink-0">{indexLabel}</span>
      </div>

      {/* WORD ORDER (Sentence Builder) */}
      {question.type === 'word_order' && (
        <div className="space-y-3">
          <div className="min-h-[48px] rounded-xl bg-[#141a29] border border-dashed border-[#d4a259]/40 p-2.5 flex flex-wrap items-center gap-2">
            {selectedChunkIndices.length === 0 ? (
              <span className="text-xs text-[#9da6b8] px-1">
                Pastdagi so‘zlarga bosib, gapni shu yerga tering…
              </span>
            ) : (
              selectedChunkIndices.map((chunkIdx) => (
                <button
                  key={`sel_${chunkIdx}`}
                  type="button"
                  disabled={checked}
                  onClick={() =>
                    setSelectedChunkIndices((prev) => prev.filter((i) => i !== chunkIdx))
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#9b1d3a] text-white text-xs sm:text-sm font-medium hover:bg-[#b82447] transition-colors"
                >
                  {shuffledChunks[chunkIdx]}
                </button>
              ))
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {shuffledChunks.map((chunk, idx) => {
              const used = selectedChunkIndices.includes(idx);
              return (
                <button
                  key={`bank_${idx}`}
                  type="button"
                  disabled={checked || used}
                  onClick={() => setSelectedChunkIndices((prev) => [...prev, idx])}
                  className={`px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium transition-all ${
                    used
                      ? 'border-white/5 bg-white/[0.02] text-[#9da6b8]/30 cursor-default'
                      : 'border-white/15 bg-[#141a29] text-[#f3f0ea] hover:border-[#d4a259] hover:text-[#d4a259]'
                  }`}
                >
                  {chunk}
                </button>
              );
            })}
            {selectedChunkIndices.length > 0 && !checked && (
              <button
                type="button"
                onClick={() => setSelectedChunkIndices([])}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#9da6b8] hover:text-[#f3f0ea]"
              >
                <RotateCcw className="w-3 h-3" /> Tozalash
              </button>
            )}
          </div>
        </div>
      )}

      {/* FILL BLANK */}
      {question.type === 'fill_blank' && (
        <div className="space-y-3">
          {question.sentenceTr && (
            <div className="rounded-xl bg-[#141a29] border border-white/10 px-4 py-3">
              <p className="text-sm sm:text-base font-medium text-[#f3f0ea]">“{question.sentenceTr}”</p>
            </div>
          )}
          <input
            type="text"
            disabled={checked}
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && typedText.trim()) {
                if (checked) onContinue();
                else handleCheck();
              }
            }}
            placeholder="Tushib qolgan so‘zni yozing..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#141a29] border border-white/15 text-sm text-[#f3f0ea] focus:outline-none focus:border-[#d4a259]"
          />
          {question.options.length > 0 && !checked && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-[#9da6b8]">Variantlar:</span>
              {shuffledOptions.map((opt, i) => (
                <button
                  key={`chip_${i}`}
                  type="button"
                  onClick={() => setTypedText(opt.text)}
                  className={`px-3 py-1 rounded-lg border text-xs font-medium transition-colors ${
                    normalizeTurkish(typedText) === normalizeTurkish(opt.text)
                      ? 'border-[#d4a259] bg-[#d4a259]/20 text-[#d4a259]'
                      : 'border-white/10 bg-[#141a29] text-[#d4dce9] hover:border-[#d4a259]/50'
                  }`}
                >
                  {opt.text}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* WRITTEN TRANSLATION TASK (No synthetic audio) */}
      {question.type === 'dictation' && (
        <div className="space-y-3">
          {question.sentenceTr && (
            <div className="rounded-xl bg-[#141a29] border border-white/10 px-4 py-3 flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-[#f3f0ea]">{question.sentenceTr}</p>
              <button
                type="button"
                onClick={() => setHintShown(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs text-[#d4a259] hover:bg-[#d4a259]/10 shrink-0"
              >
                <HelpCircle className="w-3.5 h-3.5" /> Yordam
              </button>
            </div>
          )}
          {hintShown && targetWords.length > 0 && (
            <p className="text-xs font-mono text-[#d4a259] bg-[#141a29] px-3 py-1.5 rounded-lg border border-[#d4a259]/25">
              Maslahat ({targetWords.length} so‘z):{' '}
              {targetWords.map((w) => `${w.slice(0, 2)}${'_'.repeat(Math.max(1, w.length - 2))}`).join(' ')}
            </p>
          )}
          <input
            type="text"
            disabled={checked}
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && typedText.trim()) {
                if (checked) onContinue();
                else handleCheck();
              }
            }}
            placeholder="Turkcha tarjimasini yozing…"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#141a29] border border-white/15 text-sm text-[#f3f0ea] focus:outline-none focus:border-[#d4a259]"
          />
        </div>
      )}

      {/* MATCHING (Turkish <-> Uzbek pairs) */}
      {question.type === 'matching' && question.pairs && (
        <div className={`grid grid-cols-2 gap-2.5 ${wrongFlash ? 'opacity-80' : ''}`}>
          <div className="space-y-2">
            {question.pairs.map((p, idx) => {
              const matched = matchedLefts.includes(idx);
              const active = selectedLeft === idx;
              return (
                <button
                  key={`left_${idx}`}
                  type="button"
                  disabled={checked || matched}
                  onClick={() => setSelectedLeft(idx)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-medium transition-colors ${
                    matched
                      ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-200'
                      : active
                      ? 'border-[#d4a259] bg-[#d4a259]/20 text-white'
                      : 'border-white/10 bg-[#141a29] text-[#f3f0ea] hover:border-[#d4a259]/50'
                  }`}
                >
                  {p.tr}
                </button>
              );
            })}
          </div>
          <div className="space-y-2">
            {shuffledRightPairs.map((item) => {
              const matched = matchedLefts.includes(item.idx);
              return (
                <button
                  key={`right_${item.idx}`}
                  type="button"
                  disabled={checked || matched || selectedLeft === null}
                  onClick={() => handlePickPairRight(item.idx)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-medium transition-colors ${
                    matched
                      ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-200'
                      : selectedLeft !== null
                      ? 'border-white/15 bg-[#141a29] text-[#d4dce9] hover:border-[#d4a259]'
                      : 'border-white/5 bg-[#141a29]/70 text-[#9da6b8]'
                  }`}
                >
                  {item.uz}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ORDER DIALOGUE */}
      {question.type === 'order_dialogue' && (
        <div className="space-y-2">
          {dialogueOrder.map((line, i) => (
            <div
              key={`${line}_${i}`}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#141a29] border border-white/10"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-xs font-mono text-[#d4a259] tabular-nums w-4 shrink-0">
                  {i + 1}.
                </span>
                <span className="text-xs sm:text-sm text-[#f3f0ea] leading-snug">{line}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={checked || i === 0}
                  onClick={() => moveDialogueLine(i, -1)}
                  aria-label="Yuqoriga surish"
                  className="p-1 rounded-md bg-white/5 hover:bg-white/10 disabled:opacity-30 text-[#f3f0ea]"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={checked || i === dialogueOrder.length - 1}
                  onClick={() => moveDialogueLine(i, 1)}
                  aria-label="Pastga surish"
                  className="p-1 rounded-md bg-white/5 hover:bg-white/10 disabled:opacity-30 text-[#f3f0ea]"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MULTIPLE CHOICE / TRUE-FALSE / VOCABULARY / MEANING */}
      {['multiple_choice', 'true_false', 'vocabulary', 'listening', 'meaning', 'who_said', 'complete_sentence'].includes(
        question.type,
      ) && (
        <div className="space-y-2.5">
          {question.sentenceTr && (
            <div className="rounded-xl bg-[#141a29] border border-white/5 px-3.5 py-2.5">
              <p className="text-sm font-medium text-[#f3f0ea]">“{question.sentenceTr}”</p>
            </div>
          )}
          <div className={`grid ${compact ? 'grid-cols-1 sm:grid-cols-2 gap-2' : 'grid-cols-1 gap-2.5'}`}>
            {shuffledOptions.map((opt, idx) => {
              const isSelected = selectedOption === idx;
              const isRight = opt.ok;
              let cls = 'bg-[#141a29] border-white/10 text-[#f3f0ea] hover:border-[#d4a259]/60';
              if (checked) {
                if (isRight) cls = 'bg-emerald-950/60 border-emerald-500/70 text-emerald-100';
                else if (isSelected && !isRight) cls = 'bg-rose-950/60 border-rose-500/70 text-rose-100';
                else cls = 'bg-[#141a29] border-white/5 text-[#9da6b8]';
              } else if (isSelected) {
                cls = 'bg-[#9b1d3a]/25 border-[#9b1d3a] text-white';
              }
              return (
                <button
                  key={`${question.id}_opt_${idx}`}
                  type="button"
                  disabled={checked}
                  onClick={() => setSelectedOption(idx)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium transition-colors flex items-center justify-between gap-2 ${cls}`}
                >
                  <span>{opt.text}</span>
                  {checked && isRight && <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />}
                  {checked && isSelected && !isRight && <XCircle className="w-4 h-4 text-rose-300 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Feedback Banner */}
      {checked && (
        <div
          className={`rounded-xl px-3.5 py-2.5 border text-xs sm:text-sm ${
            isCorrect
              ? 'bg-emerald-950/45 border-emerald-500/40 text-emerald-100'
              : 'bg-rose-950/45 border-rose-500/40 text-rose-100'
          }`}
        >
          <span className="font-semibold mr-1.5">
            {isCorrect ? 'Ajoyib, to‘g‘ri!' : 'E’tibor bering:'}
          </span>
          <span className="opacity-90">{question.explanationUz}</span>
        </div>
      )}

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div>
          {onSkip && !checked && (
            <button
              type="button"
              onClick={onSkip}
              className="text-xs text-[#9da6b8] hover:text-[#f3f0ea] underline underline-offset-2"
            >
              Keyinroq bajarish
            </button>
          )}
          {question.type === 'matching' && !checked && (
            <span className="text-[11px] text-[#d4a259]">
              Chapdan turkcha, o‘ngdan o‘zbekcha juftini tanlang ({matchedLefts.length}/{question.pairs?.length || 0})
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {!checked && question.type !== 'matching' ? (
            <button
              type="button"
              disabled={!canCheck}
              onClick={handleCheck}
              className="px-4 py-2 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-40"
            >
              Tekshirish
            </button>
          ) : checked ? (
            <button
              type="button"
              onClick={onContinue}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#d4a259] hover:bg-[#e0b26d] text-[#090b12] text-xs sm:text-sm font-semibold transition-colors"
            >
              {continueLabel} <ArrowRight className="w-4 h-4" />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
