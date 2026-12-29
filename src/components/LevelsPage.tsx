import React from 'react';
import { ArrowRight, CheckCircle2, Clock, Play } from 'lucide-react';
import { INITIAL_CATALOG, INITIAL_SCENES, LEVEL_INFO } from '../data/catalog';
import { formatTime } from '../lib/subtitles';
import type { CefrLevel, SceneItem, SceneProgress, UiLang } from '../types';

const LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1'];

export function isSceneCompleted(scene: SceneItem, prog?: SceneProgress): boolean {
  if (!prog) return false;
  if (prog.completed) return true;
  if ((prog.attemptsCount || 0) > 0) return true;
  if (
    scene.exercises.length > 0 &&
    (prog.completedCheckpoints?.length || 0) >= scene.exercises.length
  ) {
    return true;
  }
  return false;
}

interface LevelsPageProps {
  uiLang: UiLang;
  selectedLevel: CefrLevel;
  progressMap: Record<string, SceneProgress>;
  onSelectLevel: (level: CefrLevel) => void;
  onOpenScene: (sceneId: string) => void;
}

export const LevelsPage: React.FC<LevelsPageProps> = ({
  uiLang,
  selectedLevel,
  progressMap,
  onSelectLevel,
  onOpenScene,
}) => {
  const levelScenes = INITIAL_SCENES.filter((s) => s.level === selectedLevel);
  const selectedCompletedCount = levelScenes.filter((s) =>
    isSceneCompleted(s, progressMap[s.id]),
  ).length;
  const targetWpm =
    uiLang === 'uz'
      ? LEVEL_INFO[selectedLevel].targetWpm
      : LEVEL_INFO[selectedLevel].targetWpm.replace('so‘z/daq', 'kelime/dk');

  return (
    <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8 sm:py-14 space-y-7 sm:space-y-10">
      {/* Page Title & Segmented Tabs */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/[0.08] pb-8">
        <div className="space-y-2">
          <p className="text-xs font-mono uppercase tracking-[0.22em] text-[#d4a259]">
            {uiLang === 'uz' ? 'A1 dan C1 gacha' : 'A1’den C1’e'}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl text-[#f3f0ea]">
            {uiLang === 'uz' ? 'Darajalar' : 'Seviyeler'}
          </h1>
          <p className="text-sm sm:text-base text-[#9da6b8] max-w-xl">
            {uiLang === 'uz'
              ? 'O‘zingizga mos darajani tanlang va uning ichidagi barcha video darslarni tomosha qilib o‘rganing.'
              : 'Seviyenizi seçin ve içindeki tüm video dersleri izleyerek öğrenin.'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-[#111726] border border-white/10 rounded-full p-1.5 overflow-x-auto no-scrollbar max-w-full flex-nowrap sm:flex-wrap">
          {LEVELS.map((lv) => {
            const scenes = INITIAL_SCENES.filter((s) => s.level === lv);
            const count = scenes.length;
            const completed = scenes.filter((s) => isSceneCompleted(s, progressMap[s.id])).length;
            const allDone = count > 0 && completed === count;
            const active = selectedLevel === lv;
            return (
              <button
                key={lv}
                onClick={() => onSelectLevel(lv)}
                className={`shrink-0 min-h-[40px] px-3.5 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-mono font-semibold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#d4a259] text-[#090b12] shadow-md'
                    : 'text-[#c8cfdc] hover:text-[#f3f0ea] hover:bg-white/[0.06]'
                }`}
              >
                {allDone && (
                  <CheckCircle2
                    className={`w-3.5 h-3.5 ${active ? 'text-emerald-900' : 'text-emerald-400'}`}
                  />
                )}
                <span>{lv}</span>
                {count > 0 && (
                  <span
                    className={`text-[11px] tabular-nums ${
                      active ? 'text-[#090b12]/70' : 'text-[#d4a259]'
                    }`}
                  >
                    · {completed > 0 ? `${completed}/${count}` : count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Level Summary Strip (Real Counts & Progress) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
        {LEVELS.map((lv, idx) => {
          const scenes = INITIAL_SCENES.filter((s) => s.level === lv);
          const completed = scenes.filter((s) => isSceneCompleted(s, progressMap[s.id])).length;
          const allDone = scenes.length > 0 && completed === scenes.length;
          const pct = scenes.length > 0 ? Math.round((completed / scenes.length) * 100) : 0;
          const active = selectedLevel === lv;
          return (
            <button
              key={lv}
              onClick={() => onSelectLevel(lv)}
              style={{ animationDelay: `${idx * 55}ms` }}
              className={`animate-card-reveal text-left rounded-xl p-3 sm:p-4 border transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer space-y-2 ${
                active
                  ? 'bg-[#141a29] border-[#d4a259]/60 shadow-[0_10px_28px_-10px_rgba(212,162,89,0.35)]'
                  : allDone
                    ? 'bg-[#0e1320] border-emerald-500/40 hover:border-emerald-400/60'
                    : 'bg-[#0e1320] border-white/[0.08] hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-lg font-bold text-[#d4a259] inline-flex items-center gap-1.5">
                  {lv}
                  {allDone && <CheckCircle2 className="w-4 h-4 text-emerald-400 animate-correct-pop" />}
                </span>
                <span className="text-[11px] font-mono text-[#9da6b8] tabular-nums">
                  {scenes.length} {uiLang === 'uz' ? 'video' : 'video'}
                </span>
              </div>
              <p className="text-sm font-medium text-[#f3f0ea] truncate">
                {uiLang === 'uz' ? LEVEL_INFO[lv].nameUz : LEVEL_INFO[lv].nameTr}
              </p>
              {scenes.length > 0 && (
                <div className="space-y-1.5">
                  <p
                    className={`text-[11px] font-mono tabular-nums inline-flex items-center gap-1 ${
                      allDone ? 'text-emerald-400' : 'text-[#9da6b8]'
                    }`}
                  >
                    {completed}/{scenes.length} {uiLang === 'uz' ? 'bajarilgan' : 'tamamlandı'}
                  </p>
                  <div className="h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ease-out ${
                        pct > 0 ? 'progress-shine' : ''
                      } ${allDone ? 'bg-emerald-500' : 'bg-[#d4a259]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Level Heading & Video Cards Grid */}
      <div className="space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl sm:text-3xl text-[#f3f0ea] inline-flex items-center gap-2.5 flex-wrap">
              <span>
                {selectedLevel} —{' '}
                {uiLang === 'uz'
                  ? LEVEL_INFO[selectedLevel].nameUz
                  : LEVEL_INFO[selectedLevel].nameTr}
              </span>
              {levelScenes.length > 0 && selectedCompletedCount > 0 && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-xs font-mono font-medium text-emerald-300 tabular-nums align-middle">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {selectedCompletedCount}/{levelScenes.length}{' '}
                  {uiLang === 'uz' ? 'bajarilgan' : 'tamamlandı'}
                </span>
              )}
            </h2>
            <p className="text-sm text-[#9eb0cc]">
              {uiLang === 'uz'
                ? LEVEL_INFO[selectedLevel].descUz
                : LEVEL_INFO[selectedLevel].descTr}
            </p>
          </div>
          <span className="text-xs font-mono text-[#9eb0cc] tabular-nums">{targetWpm}</span>
        </div>

        {levelScenes.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-4">
            {levelScenes.map((scene, idx) => {
              const content =
                INITIAL_CATALOG.find((c) => c.id === scene.contentId) || INITIAL_CATALOG[0];
              const prog = progressMap[scene.id];
              const done = isSceneCompleted(scene, prog);
              const doneCp = prog?.completedCheckpoints?.length || 0;
              const watchPct =
                prog && prog.durationSeconds > 0
                  ? Math.min(100, Math.round((prog.watchedSeconds / prog.durationSeconds) * 100))
                  : 0;
              const inProgress = !done && (doneCp > 0 || watchPct >= 5);
              return (
                <article
                  key={`${selectedLevel}-${scene.id}`}
                  onClick={() => onOpenScene(scene.id)}
                  style={{ animationDelay: `${Math.min(idx * 55, 380)}ms` }}
                  className={`animate-card-reveal cinema-card-glow group rounded-md overflow-hidden bg-[#0b1630] border transition-all duration-300 hover:-translate-y-1.5 cursor-pointer flex flex-col ${
                    done
                      ? 'border-emerald-500/55 hover:border-emerald-400/80 shadow-[0_0_0_1px_rgba(16,185,129,0.18)]'
                      : 'border-white/15 hover:border-[#e6bd6b]/60'
                  }`}
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#0e1320]">
                    <img
                      src={scene.posterUrl || content.posterUrl}
                      alt={scene.title}
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#090b12]/90 via-transparent to-transparent" />
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                      <span className="w-11 h-11 rounded-full bg-[#9b1d3a]/95 text-[#f3f0ea] flex items-center justify-center shadow-lg">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </span>
                    </div>
                    <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-[#090b12]/75 backdrop-blur-sm text-[10px] font-mono tabular-nums text-[#f3f0ea] inline-flex items-center gap-1">
                      <Clock className="w-2.5 h-2.5 text-[#d4a259]" />
                      {formatTime(scene.durationSeconds)}
                    </span>
                    {done ? (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-emerald-600/95 backdrop-blur-sm text-[10px] font-mono font-semibold text-white inline-flex items-center gap-1 shadow-md">
                        <CheckCircle2 className="w-3 h-3" />
                        {uiLang === 'uz' ? 'Bajarildi' : 'Tamamlandı'}
                        {prog?.bestScore ? ` · ${prog.bestScore}%` : ''}
                      </span>
                    ) : inProgress && doneCp > 0 ? (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#090b12]/80 border border-[#d4a259]/50 backdrop-blur-sm text-[10px] font-mono text-[#d4a259] tabular-nums">
                        {doneCp}/{scene.exercises.length}
                      </span>
                    ) : null}
                    <div className="absolute bottom-0 inset-x-0 p-2.5 sm:p-3 space-y-0.5">
                      <p className="text-[10px] font-mono text-[#d4a259] truncate">
                        {content.title}
                      </p>
                      <h3 className="text-xs sm:text-sm font-semibold text-[#f3f0ea] leading-snug line-clamp-2">
                        {scene.title}
                      </h3>
                      <p className="text-[11px] text-[#9da6b8] tabular-nums">
                        {scene.subtitles.length} {uiLang === 'uz' ? 'subtitr' : 'altyazı'} ·{' '}
                        {scene.exercises.length} {uiLang === 'uz' ? 'test' : 'test'}
                      </p>
                    </div>
                    {(done || inProgress) && (
                      <div className="absolute bottom-0 inset-x-0 h-1 bg-white/10">
                        <div
                          className={`h-full transition-all ${
                            done ? 'bg-emerald-500' : 'bg-[#d4a259]'
                          }`}
                          style={{ width: `${done ? 100 : Math.max(12, watchPct)}%` }}
                        />
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="animate-modal-pop rounded-2xl bg-[#111726]/70 border border-dashed border-white/15 px-6 py-16 text-center space-y-3">
            <p className="font-display text-2xl text-[#f3f0ea]">
              {uiLang === 'uz'
                ? `${selectedLevel} darajasi tayyorlanmoqda`
                : `${selectedLevel} seviyesi hazırlanıyor`}
            </p>
            <p className="text-sm text-[#9da6b8] max-w-md mx-auto">
              {uiLang === 'uz'
                ? 'Tez kunda ushbu darajaga ham yangi videolar va pauzali testlar qo‘shiladi. Hozircha A2, B1, B2 va C1 darajalaridagi darslarni sinab ko‘rishingiz mumkin.'
                : 'Yakında bu seviyeye de yeni videolar ve testler eklenecek. Şimdilik A2, B1, B2 ve C1 seviyelerindeki dersleri deneyebilirsiniz.'}
            </p>
            <div className="pt-2">
              <button
                onClick={() => onSelectLevel('B1')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#9b1d3a] hover:bg-[#b52346] text-sm font-semibold text-[#f3f0ea] cursor-pointer"
              >
                {uiLang === 'uz' ? 'B1 darajasiga o‘tish' : 'B1 seviyesine git'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
