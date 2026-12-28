import { useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import type { ExerciseQuestion } from '../types';
import { InteractiveCheckpointCard } from './InteractiveCheckpointCard';

interface ExerciseRunnerProps {
  title: string;
  questions: ExerciseQuestion[];
  onComplete: (score: number, total: number, percentage: number, pointsEarned: number) => void;
}

export function ExerciseRunner({ title, questions, onComplete }: ExerciseRunnerProps) {
  const [attemptSeed, setAttemptSeed] = useState(1);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  if (!questions.length) {
    return (
      <div className="rounded-2xl bg-[#141a29] border border-white/10 p-8 text-center">
        <p className="text-sm text-[#9da6b8]">Ushbu sahna uchun hozircha tasdiqlangan mashqlar mavjud emas.</p>
      </div>
    );
  }

  const restart = () => {
    setAttemptSeed((s) => s + 1);
    setCurrentIdx(0);
    setScore(0);
    setFinished(false);
  };

  if (finished) {
    const percentage = Math.round((score / questions.length) * 100);
    const points = score * 15 + (percentage >= 80 ? 25 : 0);
    return (
      <div className="rounded-2xl bg-[#141a29] border border-white/10 p-8 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-full bg-[#d4a259]/15 flex items-center justify-center text-[#d4a259]">
          <Trophy className="w-7 h-7" />
        </div>
        <div>
          <h3 className="font-display text-2xl font-semibold text-[#f3f0ea]">Barcha topshiriqlar yakunlandi!</h3>
          <p className="mt-1 text-sm text-[#9da6b8]">{title}</p>
        </div>
        <div className="grid grid-cols-3 gap-4 max-w-md mx-auto border-y border-white/10 py-4 tabular-nums">
          <div>
            <p className="text-2xl font-bold text-[#f3f0ea]">
              {score}/{questions.length}
            </p>
            <p className="text-xs text-[#9da6b8]">To‘g‘ri javob</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-[#d4a259]">{percentage}%</p>
            <p className="text-xs text-[#9da6b8]">Natija</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-emerald-400">+{points}</p>
            <p className="text-xs text-[#9da6b8]">Ball</p>
          </div>
        </div>
        <p className="text-sm text-[#d4dce9]">
          {percentage >= 80
            ? 'Ajoyib natija! Ushbu sahnadagi dialog va iboralarni juda yaxshi o‘zlashtirdingiz.'
            : percentage >= 50
            ? 'Yaxshi urinish! Subtitrlarni yana bir bor ko‘rib chiqib, yuqoriroq natijaga erishing.'
            : 'Boshlanishi yaxshi. Sahna dialogini qayta tinglang va notanish so‘zlarni lug‘atga saqlang.'}
        </p>
        <button
          type="button"
          onClick={restart}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-sm font-semibold transition-colors"
        >
          <RotateCcw className="w-4 h-4" /> Qayta ishlash
        </button>
      </div>
    );
  }

  const current = questions[currentIdx];

  return (
    <InteractiveCheckpointCard
      question={current}
      indexLabel={`${currentIdx + 1} / ${questions.length}`}
      seed={attemptSeed}
      continueLabel={currentIdx + 1 >= questions.length ? 'Natijani ko‘rish' : 'Keyingi topshiriq'}
      onAnswerChecked={(ok) => {
        if (ok) setScore((s) => s + 1);
      }}
      onContinue={() => {
        if (currentIdx + 1 >= questions.length) {
          const pct = Math.round((score / questions.length) * 100);
          const pts = score * 15 + (pct >= 80 ? 25 : 0);
          setFinished(true);
          onComplete(score, questions.length, pct, pts);
          return;
        }
        setCurrentIdx((i) => i + 1);
      }}
    />
  );
}
