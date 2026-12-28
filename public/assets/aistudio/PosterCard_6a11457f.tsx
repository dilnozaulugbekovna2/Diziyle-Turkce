import { useState } from 'react';
import { Film, Play, Bookmark } from 'lucide-react';
import type { ContentItem } from '../types';

interface PosterCardProps {
  item: ContentItem;
  onSelect: (item: ContentItem) => void;
  bookmarked?: boolean;
  onToggleBookmark?: (item: ContentItem) => void;
  progressPercent?: number;
}

const THEME_GRADIENTS: Record<ContentItem['posterTheme'], string> = {
  istanbul: 'from-[#1a1626] via-[#2b1420] to-[#0c111d]',
  anatolia: 'from-[#221a1e] via-[#131d32] to-[#090c14]',
  bosphorus: 'from-[#2c1522] via-[#161c2e] to-[#090b12]',
  kadikoy: 'from-[#1b1a19] via-[#131b2b] to-[#0a0c12]',
  ottoman: 'from-[#241b16] via-[#181725] to-[#090b12]',
  default: 'from-[#1c1626] via-[#101626] to-[#090b12]',
};

export function PosterCard({
  item,
  onSelect,
  bookmarked = false,
  onToggleBookmark,
  progressPercent,
}: PosterCardProps) {
  const [imgStage, setImgStage] = useState<0 | 1 | 2>(0);
  const ytFallback = item.youtubeId
    ? `https://i.ytimg.com/vi/${item.youtubeId}/oardefault.jpg`
    : undefined;
  const currentSrc = imgStage === 0 ? item.posterUrl : imgStage === 1 ? ytFallback : undefined;

  return (
    <article
      className="group relative flex flex-col cursor-pointer focus-within:ring-2 focus-within:ring-[#d4a259]/60 rounded-xl"
      onClick={() => onSelect(item)}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-[#141a29] border border-white/10">
        {currentSrc ? (
          <img
            src={currentSrc}
            alt={item.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgStage((s) => (s === 0 && ytFallback ? 1 : 2))}
            className="h-full w-full object-cover object-[center_22%] transition-transform duration-300 ease-out group-hover:scale-105"
          />
        ) : (
          <div
            className={`h-full w-full bg-gradient-to-br ${THEME_GRADIENTS[item.posterTheme]} flex flex-col items-center justify-center p-6 text-center`}
          >
            <Film className="w-8 h-8 text-[#d4a259]/70 mb-3" />
            <span className="font-display text-lg font-semibold text-[#f3f0ea]/90 leading-snug">
              {item.title}
            </span>
          </div>
        )}

        {/* Measured bottom scrim for legibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#090b12] via-[#090b12]/25 to-transparent opacity-90" />

        {/* Subtle hover play action */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-black/30">
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9b1d3a] text-white text-xs font-semibold shadow-lg">
            <Play className="w-3.5 h-3.5 fill-current" />
            O‘rganish
          </span>
        </div>

        {/* Bookmark toggle button (functional affordance) */}
        {onToggleBookmark && (
          <button
            type="button"
            aria-label={bookmarked ? 'Saqlangandan olib tashlash' : 'Saqlab qo‘yish'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleBookmark(item);
            }}
            className={`absolute top-3 right-3 p-2 rounded-lg backdrop-blur-md transition-colors ${
              bookmarked
                ? 'bg-[#9b1d3a] text-white'
                : 'bg-[#090b12]/65 text-[#f3f0ea]/80 hover:bg-[#090b12]/90 hover:text-white'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${bookmarked ? 'fill-current' : ''}`} />
          </button>
        )}

        {/* Bottom title & quiet unboxed metadata (zero pills) */}
        <div className="absolute inset-x-0 bottom-0 p-4">
          <h3 className="font-display text-lg font-semibold text-[#f3f0ea] leading-tight line-clamp-1">
            {item.title}
          </h3>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[#f3f0ea]/75 tabular-nums">
            <span className="font-semibold text-[#d4a259]">{item.level}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{item.genre}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{item.durationMinutes} daq</span>
          </p>
          {typeof progressPercent === 'number' && progressPercent > 0 && (
            <div className="mt-2.5 h-1 w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-[#9b1d3a] transition-all duration-300"
                style={{ width: `${Math.min(100, progressPercent)}%` }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Compact description and exercise count below poster */}
      <p className="mt-2.5 text-xs text-[#9da6b8] line-clamp-2 leading-relaxed">
        {item.description}
      </p>
      <div className="mt-1 text-xs text-[#9da6b8]/80 tabular-nums">
        {item.exerciseCount} ta mashq · {item.kind === 'series' ? 'Serial' : 'Film'}
      </div>
    </article>
  );
}
