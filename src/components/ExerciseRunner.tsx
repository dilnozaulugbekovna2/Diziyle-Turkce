import React, { useState } from 'react';
import { Award, CheckCircle2, RotateCcw } from 'lucide-react';
import type { ExerciseQuestion, UiLang } from '../types';
import { InteractiveCheckpointCard } from './InteractiveCheckpointCard';

interface ExerciseRunnerProps {
  title: string;
  questions: ExerciseQuestion[];
  uiLang: UiLang;
  onComplete: (correct: number, total: number, durationSeconds: number) => void;
  onReplaySegment?: (segmentIndex: number) => void;
}

export const ExerciseRunner: React.FC<ExerciseRunnerProps> = ({
  title,
  questions,
  uiLang,
  onComplete,
  onReplaySegment,
}) => {
  const [cursor, setCursor] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const [round, setRound] = useState(0);
  const [startedAt] = useState(() => Date.now());

  if (questions.length === 0) {
    return (
      <div className="rounded-xl bg-[#141a29] border border-white/10 p-6 text-center text-sm text-[#9da6b8]">
        {uiLang === 'uz'
          ? 'Bu sahna uchun hali topshiriqlar qo‘shilmagan.'
          : 'Bu sahne için henüz görev eklenmedi.'}
      </div>
    );
  }

  const handleReset = () => {
    setCursor(0);
    setCorrectCount(0);
    setFinished(false);
    setRound((r) => r + 1);
  };

  if (finished) {
    const percent = Math.round((correctCount / questions.length) * 100);
    return (
      <div className="rounded-xl bg-[#141a29] border border-[#d4a259]/35 p-6 text-center space-y-4">
        <Award className="w-10 h-10 text-[#d4a259] mx-auto" />
        <h3 className="font-display text-2xl text-[#f3f0ea]">{title}</h3>
        <div className="flex items-center justify-center gap-6 text-sm">
          <div>
            <p className="text-2xl font-mono font-bold tabular-nums text-[#d4a259]">{percent}%</p>
            <p className="text-xs text-[#9da6b8]">{uiLang === 'uz' ? 'Natija' : 'Skor'}</p>
          </div>
          <div>
            <p className="text-2xl font-mono font-bold tabular-nums text-[#f3f0ea]">
              {correctCount}/{questions.length}
            </p>
            <p className="text-xs text-[#9da6b8]">{uiLang === 'uz' ? 'To‘g‘ri' : 'Doğru'}</p>
          </div>
        </div>
        <button
          onClick={handleReset}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9b1d3a] hover:bg-[#b52346] text-sm font-semibold text-[#f3f0ea] cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          {uiLang === 'uz' ? 'Qayta bajarish' : 'Tekrar çöz'}
        </button>
      </div>
    );
  }

  const current = questions[cursor];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-[#9da6b8]">
        <span className="flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#d4a259]" />
          {title}
        </span>
        <span className="font-mono tabular-nums">
          {cursor + 1} / {questions.length}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full bg-[#d4a259] transition-all duration-300"
          style={{ width: `${((cursor + 1) / questions.length) * 100}%` }}
        />
      </div>

      <InteractiveCheckpointCard
        key={`${current.id}_${round}`}
        question={current}
        index={cursor}
        total={questions.length}
        uiLang={uiLang}
        onReplaySegment={() => {
          if (onReplaySegment && typeof current.triggerSegmentIndex === 'number') {
            onReplaySegment(current.triggerSegmentIndex);
          }
        }}
        onAnswer={(isCorrect) => {
          if (isCorrect) setCorrectCount((c) => c + 1);
        }}
        onContinue={() => {
          if (cursor + 1 < questions.length) {
            setCursor((c) => c + 1);
          } else {
            setFinished(true);
            const dur = Math.max(5, Math.round((Date.now() - startedAt) / 1000));
            onComplete(correctCount, questions.length, dur);
          }
        }}
      />
    </div>
  );
};
