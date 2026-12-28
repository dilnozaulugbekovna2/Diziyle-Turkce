import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { ContentItem, SavedWord, SceneItem } from '../types';
import { WORD_LEXICON } from '../data/catalog';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  catalog: ContentItem[];
  scenes: SceneItem[];
  savedWords: SavedWord[];
  onSelectContent: (item: ContentItem) => void;
  onSelectScene: (content: ContentItem, scene: SceneItem) => void;
}

export function GlobalSearchModal({
  open,
  onClose,
  catalog,
  scenes,
  savedWords,
  onSelectContent,
  onSelectScene,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        contents: catalog.slice(0, 4),
        scenes: [] as SceneItem[],
        words: [] as Array<{ tr: string; uz: string }>,
      };
    }
    const contents = catalog.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.genre.toLowerCase().includes(q) ||
        c.level.toLowerCase().includes(q) ||
        c.vocabTopics.some((t) => t.toLowerCase().includes(q)),
    );
    const matchedScenes = scenes.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.summaryUz.toLowerCase().includes(q) ||
        s.segments.some((seg) => seg.tr.toLowerCase().includes(q) || seg.uz.toLowerCase().includes(q)),
    );
    const lexiconHits = Object.values(WORD_LEXICON)
      .filter((w) => w.turkish.toLowerCase().includes(q) || w.uzbek.toLowerCase().includes(q))
      .map((w) => ({ tr: w.turkish, uz: w.uzbek }));
    const savedHits = savedWords
      .filter((w) => w.turkish.toLowerCase().includes(q) || w.uzbek.toLowerCase().includes(q))
      .map((w) => ({ tr: w.turkish, uz: w.uzbek }));
    return {
      contents,
      scenes: matchedScenes.slice(0, 5),
      words: [...savedHits, ...lexiconHits].slice(0, 6),
    };
  }, [query, catalog, scenes, savedWords]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-16 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#141a29] border border-white/10 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10">
          <Search className="w-5 h-5 text-[#9da6b8]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Serial, film, sahna, turkcha so‘z yoki mavzu qidiring..."
            className="flex-1 bg-transparent text-sm text-[#f3f0ea] placeholder:text-[#9da6b8]/70 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="p-1.5 rounded-lg text-[#9da6b8] hover:text-[#f3f0ea]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
          {results.contents.length > 0 && (
            <div>
              <p className="text-xs font-medium text-[#9da6b8] mb-2">Seriallar va filmlar</p>
              <div className="space-y-1">
                {results.contents.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectContent(item);
                      onClose();
                    }}
                    className="w-full text-left flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#f3f0ea]">{item.title}</p>
                      <p className="text-xs text-[#9da6b8]">
                        {item.level} · {item.genre} · {item.kind === 'series' ? 'Serial' : 'Film'}
                      </p>
                    </div>
                    <span className="text-xs text-[#d4a259]">Ochish</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.scenes.length > 0 && (
            <div>
              <p className="text-xs font-medium text-[#9da6b8] mb-2">Topilgan sahnalar</p>
              <div className="space-y-1">
                {results.scenes.map((sc) => {
                  const parent = catalog.find((c) => c.id === sc.contentId);
                  if (!parent) return null;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        onSelectScene(parent, sc);
                        onClose();
                      }}
                      className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors"
                    >
                      <p className="text-sm font-medium text-[#f3f0ea]">{sc.title}</p>
                      <p className="text-xs text-[#9da6b8]">
                        {parent.title} · {sc.level}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {results.words.length > 0 && (
            <div>
              <p className="text-xs font-medium text-[#9da6b8] mb-2">So‘zlar</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {results.words.map((w, i) => (
                  <div key={`${w.tr}_${i}`} className="px-3 py-2 rounded-lg bg-[#0e1320] border border-white/5">
                    <p className="text-sm font-semibold text-[#f3f0ea]">{w.tr}</p>
                    <p className="text-xs text-[#d4a259]">{w.uz}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {results.contents.length === 0 && results.scenes.length === 0 && results.words.length === 0 && (
            <p className="text-sm text-center text-[#9da6b8] py-8">
              “{query}” bo‘yicha natija topilmadi.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
