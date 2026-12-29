import React, { useState } from 'react';
import type { UiLang } from '../types';

const LOWER_CHARS = ['ç', 'ğ', 'ı', 'ö', 'ş', 'ü', 'â', 'î', 'û'];
const UPPER_CHARS = ['Ç', 'Ğ', 'I', 'İ', 'Ö', 'Ş', 'Ü', 'Â', 'Î', 'Û'];

interface TurkishCharsBarProps {
  uiLang: UiLang;
  disabled?: boolean;
  onInsert: (char: string) => void;
}

export const TurkishCharsBar: React.FC<TurkishCharsBarProps> = ({
  uiLang,
  disabled = false,
  onInsert,
}) => {
  const [uppercase, setUppercase] = useState(false);
  const chars = uppercase ? UPPER_CHARS : LOWER_CHARS;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] text-[#9eb0cc]">
        <span>
          {uiLang === 'uz' ? 'Turkcha maxsus harflar:' : 'Türkçe özel harfler:'}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setUppercase((u) => !u)}
          title={uiLang === 'uz' ? 'Katta / kichik harflar' : 'Büyük / küçük harfler'}
          className={`min-w-[38px] h-10 sm:min-w-[32px] sm:h-8 px-2 rounded border text-sm sm:text-xs font-mono font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default ${
            uppercase
              ? 'bg-[#e6bd6b] border-[#e6bd6b] text-[#03060f]'
              : 'bg-[#0b1630] border-white/15 text-[#c9d6eb] hover:border-[#e6bd6b]/60 hover:text-[#f3f0ea]'
          }`}
        >
          ⇧
        </button>

        {chars.map((ch, idx) => (
          <button
            key={ch}
            type="button"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert(ch)}
            style={{ animationDelay: `${idx * 22}ms` }}
            className="animate-key-pop min-w-[36px] h-10 sm:min-w-[32px] sm:h-8 px-1.5 rounded bg-[#112042] hover:bg-[#1a3369] hover:-translate-y-0.5 border border-white/15 hover:border-[#e6bd6b]/70 text-base sm:text-sm font-medium text-[#f3f0ea] transition-all duration-150 active:scale-90 cursor-pointer disabled:opacity-40 disabled:cursor-default"
          >
            {ch}
          </button>
        ))}
      </div>
    </div>
  );
};
