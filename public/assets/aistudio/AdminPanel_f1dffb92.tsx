import { useState, type ChangeEvent } from 'react';
import {
  Check,
  Download,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  CefrLevel,
  ContentItem,
  ContentKind,
  DifficultyKey,
  ExerciseQuestion,
  LeaderboardEntry,
  SceneItem,
  SubtitleSegment,
} from '../types';
import { exportToVtt, parseSrtOrVtt } from '../lib/subtitles';
import { sanitizeId } from '../lib/firebase';
import { adminSaveContent, adminSaveExercises, adminSaveScene } from '../lib/firestoreService';

interface AdminPanelProps {
  adminUid: string;
  isAdmin: boolean;
  catalog: ContentItem[];
  scenes: SceneItem[];
  leaderboard: LeaderboardEntry[];
  onAddOrUpdateContent: (item: ContentItem) => void;
  onUpdateScene: (scene: SceneItem) => void;
}

type AdminTab = 'content' | 'subtitles' | 'ai_exercises' | 'stats';

interface YoutubeSearchItem {
  youtubeId: string;
  title: string;
  description: string;
  channelTitle: string;
  thumbnail: string;
  sourceUrl: string;
  embeddable: boolean;
}

export function AdminPanel({
  adminUid,
  isAdmin,
  catalog,
  scenes,
  leaderboard,
  onAddOrUpdateContent,
  onUpdateScene,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('content');
  const [notice, setNotice] = useState('');

  // Content form state
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<ContentKind>('series');
  const [genre, setGenre] = useState('Drama');
  const [level, setLevel] = useState<CefrLevel>('A2');
  const [difficulty, setDifficulty] = useState<DifficultyKey>('medium');
  const [durationMinutes, setDurationMinutes] = useState(5);
  const [youtubeId, setYoutubeId] = useState('');
  const [sourceName, setSourceName] = useState('YouTube Official Channel');
  const [description, setDescription] = useState('');
  const [embeddable, setEmbeddable] = useState(true);
  const [saving, setSaving] = useState(false);

  // YouTube search state
  const [ytQuery, setYtQuery] = useState('');
  const [ytDuration, setYtDuration] = useState<'any' | 'short' | 'medium' | 'long'>('short');
  const [ytLoading, setYtLoading] = useState(false);
  const [ytMessage, setYtMessage] = useState('');
  const [ytResults, setYtResults] = useState<YoutubeSearchItem[]>([]);

  // Subtitle editor state
  const [selectedSceneId, setSelectedSceneId] = useState(scenes[0]?.id || '');
  const activeScene = scenes.find((s) => s.id === selectedSceneId) || scenes[0];
  const [rawSrt, setRawSrt] = useState('');
  const [draftSegments, setDraftSegments] = useState<SubtitleSegment[]>(activeScene?.segments || []);

  // AI Exercise generator state
  const [genCount, setGenCount] = useState<5 | 10 | 15>(5);
  const [genLevel, setGenLevel] = useState<CefrLevel>(activeScene?.level || 'B1');
  const [genLoading, setGenLoading] = useState(false);
  const [draftQuestions, setDraftQuestions] = useState<ExerciseQuestion[]>([]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 3500);
  };

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-3">
        <ShieldCheck className="w-10 h-10 text-[#9b1d3a] mx-auto" />
        <h2 className="font-display text-2xl font-semibold text-[#f3f0ea]">Ruxsat cheklangan</h2>
        <p className="text-sm text-[#9da6b8]">
          Admin panel faqat vakolatli administrator hisobi uchun ochiq.
        </p>
      </div>
    );
  }

  const runYoutubeSearch = async () => {
    if (!ytQuery.trim()) return;
    setYtLoading(true);
    setYtMessage('');
    try {
      const res = await fetch(
        `/api/youtube/search?q=${encodeURIComponent(ytQuery.trim())}&duration=${ytDuration}`,
      );
      const data = await res.json();
      if (!data.configured) {
        setYtResults([]);
        setYtMessage(
          data.message ||
            'YOUTUBE_API_KEY sozlanmagan. YouTube video ID ni chapdagi formada qo‘lda kiritishingiz mumkin.',
        );
      } else if (!res.ok) {
        setYtMessage(data.error || 'YouTube qidiruvida xatolik.');
      } else {
        setYtResults(data.items || []);
        if (!data.items?.length) setYtMessage('Mos embeddable videolar topilmadi.');
      }
    } catch {
      setYtMessage('Server bilan aloqa o‘rnatib bo‘lmadi.');
    } finally {
      setYtLoading(false);
    }
  };

  const handleSaveContent = async () => {
    if (!title.trim() || !description.trim()) {
      showNotice('Sarlavha va tavsif kiritilishi shart.');
      return;
    }
    setSaving(true);
    const id = sanitizeId(title);
    const item: ContentItem = {
      id,
      kind,
      title: title.trim(),
      genre: genre.trim() || 'Drama',
      level,
      difficulty,
      durationMinutes: Number(durationMinutes) || 5,
      year: new Date().getFullYear(),
      description: description.trim(),
      posterTheme: kind === 'movie' ? 'anatolia' : 'istanbul',
      youtubeId: youtubeId.trim(),
      sourceUrl: youtubeId.trim() ? `https://www.youtube.com/watch?v=${youtubeId.trim()}` : '',
      sourceName: sourceName.trim() || 'YouTube Official',
      embeddable,
      published: true,
      popularity: 600,
      exerciseCount: 0,
      vocabTopics: [genre],
      learningObjectives: ['Tinglab tushunish va yangi so‘zlar'],
      newlyAdded: true,
    };
    try {
      await adminSaveContent(adminUid, item);
      onAddOrUpdateContent(item);
      setTitle('');
      setDescription('');
      setYoutubeId('');
      showNotice('Kontent Firestore bazasiga muvaffaqiyatli saqlandi.');
    } catch {
      showNotice('Saqlashda xatolik: admin huquqini tekshiring.');
    } finally {
      setSaving(false);
    }
  };

  const handleSrtFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawSrt(text);
    const parsed = parseSrtOrVtt(text);
    if (parsed.length) {
      setDraftSegments(parsed);
      showNotice(`${parsed.length} ta subtitr qatori yuklandi.`);
    } else {
      showNotice('Fayl formatini tekshiring (.srt yoki .vtt).');
    }
  };

  const handleSaveSubtitles = async () => {
    if (!activeScene) return;
    const updated: SceneItem = {
      ...activeScene,
      segments: draftSegments.length ? draftSegments : activeScene.segments,
    };
    try {
      await adminSaveScene(adminUid, updated);
      onUpdateScene(updated);
      showNotice('Subtitrlar saqlandi.');
    } catch {
      showNotice('Subtitrlarni saqlashda xatolik.');
    }
  };

  const handleGenerateAiExercises = async () => {
    if (!activeScene) return;
    const transcript = activeScene.segments
      .map((s) => `${s.speaker ? `${s.speaker}: ` : ''}${s.tr} (${s.uz})`)
      .join('\n');
    setGenLoading(true);
    try {
      const res = await fetch('/api/ai/generate-exercises', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript,
          title: activeScene.title,
          level: genLevel,
          count: genCount,
          types: ['listening', 'fill_blank', 'multiple_choice', 'vocabulary', 'true_false'],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice(data.error || 'AI savollarni yaratishda xatolik.');
      } else {
        setDraftQuestions(data.questions || []);
        showNotice(`${(data.questions || []).length} ta savol tayyorlandi. Tasdiqlab nashr eting.`);
      }
    } catch {
      showNotice('Server bilan aloqa o‘rnatib bo‘lmadi.');
    } finally {
      setGenLoading(false);
    }
  };

  const handlePublishApprovedQuestions = async () => {
    if (!activeScene) return;
    const approved = draftQuestions.filter((q) => q.approved);
    if (!approved.length) {
      showNotice('Nashr etishdan oldin kamida 1 ta savolni tasdiqlang.');
      return;
    }
    try {
      const merged = [...activeScene.exercises, ...approved];
      await adminSaveExercises(
        adminUid,
        activeScene.id,
        activeScene.contentId,
        activeScene.title,
        activeScene.level,
        merged,
      );
      onUpdateScene({ ...activeScene, exercises: merged });
      setDraftQuestions([]);
      showNotice(`${approved.length} ta tasdiqlangan savol nashr etildi!`);
    } catch {
      showNotice('Savollarni saqlashda xatolik yuz berdi.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#f3f0ea]">Admin Panel</h1>
          <p className="mt-1 text-sm text-[#9da6b8]">
            Kontent, YouTube qidiruv, SRT/VTT subtitrlar va Gemini AI mashq boshqaruvi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#141a29] border border-white/10">
          {(
            [
              { id: 'content', label: 'Kontent va YouTube' },
              { id: 'subtitles', label: 'Subtitrlar (SRT/VTT)' },
              { id: 'ai_exercises', label: 'AI Mashq yaratuvchi' },
              { id: 'stats', label: 'Statistika' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === t.id ? 'bg-[#9b1d3a] text-white' : 'text-[#9da6b8] hover:text-[#f3f0ea]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="px-4 py-3 rounded-xl bg-[#d4a259]/15 border border-[#d4a259]/40 text-xs font-medium text-[#f3f0ea]">
          {notice}
        </div>
      )}

      {tab === 'content' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Add Content Form */}
          <div className="lg:col-span-5 rounded-2xl bg-[#141a29] border border-white/10 p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#f3f0ea]">
              Yangi serial yoki film qo‘shish
            </h2>
            <div className="space-y-3 text-sm">
              <input
                type="text"
                placeholder="Sarlavha"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-[#f3f0ea]"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as ContentKind)}
                  className="px-3 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-[#f3f0ea]"
                >
                  <option value="series">Serial</option>
                  <option value="movie">Film</option>
                </select>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as CefrLevel)}
                  className="px-3 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-[#f3f0ea]"
                >
                  {(['A1', 'A2', 'B1', 'B2', 'C1'] as const).map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Janr"
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-[#f3f0ea]"
                />
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as DifficultyKey)}
                  className="px-3 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-[#f3f0ea]"
                >
                  <option value="easy">Oson</option>
                  <option value="medium">O‘rta</option>
                  <option value="hard">Qiyin</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  placeholder="Daq"
                  className="px-3 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-[#f3f0ea]"
                />
              </div>
              <input
                type="text"
                placeholder="YouTube Video ID (ixtiyoriy, faqat ruxsat etilgan)"
                value={youtubeId}
                onChange={(e) => setYoutubeId(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-[#f3f0ea] font-mono text-xs"
              />
              <input
                type="text"
                placeholder="Manba nomi (atributsiya)"
                value={sourceName}
                onChange={(e) => setSourceName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-[#f3f0ea]"
              />
              <textarea
                rows={3}
                placeholder="Qisqacha tavsif..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-[#f3f0ea]"
              />
              <label className="flex items-center gap-2 text-xs text-[#d4dce9]">
                <input
                  type="checkbox"
                  checked={embeddable}
                  onChange={(e) => setEmbeddable(e.target.checked)}
                />
                YouTube embed qilishga ruxsat berilgan
              </label>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveContent}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-sm font-semibold disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                Tasdiqlab nashr etish
              </button>
            </div>
          </div>

          {/* YouTube Data API v3 Search */}
          <div className="lg:col-span-7 rounded-2xl bg-[#141a29] border border-white/10 p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#f3f0ea]">
              YouTube Data API v3 video qidiruvi
            </h2>
            <p className="text-xs text-[#9da6b8]">
              Faqat joylashtirishga ruxsat berilgan (embeddable) videolar qidiriladi. Hech bir video admin tasdig‘isiz avtomatik nashr etilmaydi.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={ytQuery}
                onChange={(e) => setYtQuery(e.target.value)}
                placeholder="Serial yoki film nomi..."
                className="flex-1 min-w-[200px] px-3.5 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-sm text-[#f3f0ea]"
              />
              <select
                value={ytDuration}
                onChange={(e) => setYtDuration(e.target.value as 'any' | 'short' | 'medium' | 'long')}
                className="px-3 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-xs text-[#f3f0ea]"
              >
                <option value="any">Istalgan</option>
                <option value="short">Qisqa (&lt;4 daq)</option>
                <option value="medium">O‘rta (4–20 daq)</option>
                <option value="long">Uzun (&gt;20 daq)</option>
              </select>
              <button
                type="button"
                disabled={ytLoading}
                onClick={runYoutubeSearch}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#d4a259] text-[#090b12] text-xs font-semibold"
              >
                {ytLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                Qidirish
              </button>
            </div>
            {ytMessage && (
              <div className="p-4 rounded-xl bg-[#0e1320] border border-white/10 text-xs text-[#d4dce9] leading-relaxed">
                {ytMessage}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[380px] overflow-y-auto">
              {ytResults.map((vid) => (
                <div
                  key={vid.youtubeId}
                  className="rounded-xl bg-[#0e1320] border border-white/10 overflow-hidden flex flex-col"
                >
                  {vid.thumbnail && (
                    <img
                      src={vid.thumbnail}
                      alt={vid.title}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-video object-cover"
                    />
                  )}
                  <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="text-xs font-semibold text-[#f3f0ea] line-clamp-2">{vid.title}</p>
                      <p className="text-[11px] text-[#9da6b8] mt-0.5">{vid.channelTitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setTitle(vid.title.slice(0, 80));
                        setYoutubeId(vid.youtubeId);
                        setSourceName(vid.channelTitle || 'YouTube');
                        setDescription(vid.description.slice(0, 260) || vid.title);
                        setEmbeddable(true);
                        showNotice('Video formaga ko‘chirildi. Darajani tanlab nashr eting.');
                      }}
                      className="w-full py-1.5 rounded-md bg-white/5 hover:bg-white/10 text-xs text-[#d4a259] font-medium"
                    >
                      Formaga tanlash
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'subtitles' && activeScene && (
        <div className="rounded-2xl bg-[#141a29] border border-white/10 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={activeScene.id}
              onChange={(e) => {
                setSelectedSceneId(e.target.value);
                const found = scenes.find((s) => s.id === e.target.value);
                setDraftSegments(found?.segments || []);
              }}
              className="px-3.5 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-sm text-[#f3f0ea]"
            >
              {scenes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.level})
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-[#f3f0ea]">
                <Upload className="w-3.5 h-3.5" /> SRT/VTT yuklash
                <input type="file" accept=".srt,.vtt,.txt" onChange={handleSrtFile} className="hidden" />
              </label>
              <button
                type="button"
                onClick={() => {
                  const vtt = exportToVtt(draftSegments);
                  const blob = new Blob([vtt], { type: 'text/vtt' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${activeScene.id}.vtt`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-[#f3f0ea]"
              >
                <Download className="w-3.5 h-3.5" /> VTT eksport
              </button>
              <button
                type="button"
                onClick={handleSaveSubtitles}
                className="px-4 py-2 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-xs font-semibold"
              >
                Saqlash
              </button>
            </div>
          </div>

          <textarea
            rows={4}
            value={rawSrt}
            onChange={(e) => setRawSrt(e.target.value)}
            placeholder="SRT yoki VTT matnini bu yerga joylashtirib, 'Ajratish' tugmasini bosing (har bir blokda TR || UZ formatidan foydalanish mumkin)..."
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0e1320] border border-white/10 text-xs font-mono text-[#f3f0ea]"
          />
          {rawSrt.trim() && (
            <button
              type="button"
              onClick={() => {
                const parsed = parseSrtOrVtt(rawSrt);
                if (parsed.length) {
                  setDraftSegments(parsed);
                  showNotice(`${parsed.length} ta qator ajratildi.`);
                }
              }}
              className="px-3.5 py-1.5 rounded-lg bg-[#d4a259] text-[#090b12] text-xs font-semibold"
            >
              Matnni ajratish
            </button>
          )}

          <div className="space-y-2 max-h-[380px] overflow-y-auto">
            {draftSegments.map((seg, i) => (
              <div
                key={`${seg.id}_${i}`}
                className="grid grid-cols-1 md:grid-cols-12 gap-2 p-3 rounded-xl bg-[#0e1320] border border-white/5 items-center"
              >
                <input
                  type="number"
                  value={seg.start}
                  onChange={(e) => {
                    const copy = [...draftSegments];
                    copy[i] = { ...seg, start: Number(e.target.value) };
                    setDraftSegments(copy);
                  }}
                  className="md:col-span-1 px-2 py-1.5 rounded bg-[#141a29] border border-white/10 text-xs font-mono text-[#d4a259]"
                />
                <input
                  type="number"
                  value={seg.end}
                  onChange={(e) => {
                    const copy = [...draftSegments];
                    copy[i] = { ...seg, end: Number(e.target.value) };
                    setDraftSegments(copy);
                  }}
                  className="md:col-span-1 px-2 py-1.5 rounded bg-[#141a29] border border-white/10 text-xs font-mono text-[#9da6b8]"
                />
                <input
                  type="text"
                  value={seg.tr}
                  onChange={(e) => {
                    const copy = [...draftSegments];
                    copy[i] = { ...seg, tr: e.target.value };
                    setDraftSegments(copy);
                  }}
                  className="md:col-span-5 px-2.5 py-1.5 rounded bg-[#141a29] border border-white/10 text-xs text-[#f3f0ea]"
                />
                <input
                  type="text"
                  value={seg.uz}
                  onChange={(e) => {
                    const copy = [...draftSegments];
                    copy[i] = { ...seg, uz: e.target.value };
                    setDraftSegments(copy);
                  }}
                  className="md:col-span-4 px-2.5 py-1.5 rounded bg-[#141a29] border border-white/10 text-xs text-[#d4dce9]"
                />
                <button
                  type="button"
                  onClick={() => setDraftSegments(draftSegments.filter((_, idx) => idx !== i))}
                  aria-label="O‘chirish"
                  className="md:col-span-1 flex justify-center text-[#9da6b8] hover:text-rose-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'ai_exercises' && activeScene && (
        <div className="rounded-2xl bg-[#141a29] border border-white/10 p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={activeScene.id}
              onChange={(e) => setSelectedSceneId(e.target.value)}
              className="px-3.5 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-sm text-[#f3f0ea]"
            >
              {scenes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
            <select
              value={genLevel}
              onChange={(e) => setGenLevel(e.target.value as CefrLevel)}
              className="px-3 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-xs text-[#f3f0ea]"
            >
              {(['A1', 'A2', 'B1', 'B2', 'C1'] as const).map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <select
              value={genCount}
              onChange={(e) => setGenCount(Number(e.target.value) as 5 | 10 | 15)}
              className="px-3 py-2 rounded-lg bg-[#0e1320] border border-white/10 text-xs text-[#f3f0ea]"
            >
              <option value={5}>5 savol</option>
              <option value={10}>10 savol</option>
              <option value={15}>15 savol</option>
            </select>
            <button
              type="button"
              disabled={genLoading}
              onClick={handleGenerateAiExercises}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#d4a259] text-[#090b12] text-xs font-semibold disabled:opacity-50"
            >
              {genLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Gemini AI bilan yaratish
            </button>
          </div>

          {draftQuestions.length > 0 && (
            <div className="space-y-4">
              {draftQuestions.map((q, i) => (
                <div
                  key={q.id}
                  className="p-4 rounded-xl bg-[#0e1320] border border-white/10 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#d4a259]">{q.type}</p>
                      <p className="text-sm font-medium text-[#f3f0ea]">{q.promptUz}</p>
                      {q.sentenceTr && (
                        <p className="text-xs text-[#9da6b8] mt-0.5">“{q.sentenceTr}”</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const copy = [...draftQuestions];
                        copy[i] = { ...q, approved: !q.approved };
                        setDraftQuestions(copy);
                      }}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        q.approved
                          ? 'bg-emerald-950/60 border border-emerald-500/50 text-emerald-300'
                          : 'bg-white/5 text-[#9da6b8] hover:text-[#f3f0ea]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {q.approved ? 'Tasdiqlandi' : 'Tasdiqlash'}
                    </button>
                  </div>
                  <p className="text-xs text-[#d4dce9]">
                    To‘g‘ri javob: {q.options[q.correctIndex] || '—'} · {q.explanationUz}
                  </p>
                </div>
              ))}

              <button
                type="button"
                onClick={handlePublishApprovedQuestions}
                className="px-5 py-2.5 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-sm font-semibold"
              >
                Tasdiqlangan savollarni nashr etish
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'stats' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
          <div className="rounded-xl bg-[#141a29] border border-white/10 p-5">
            <p className="text-xs text-[#9da6b8]">Jami seriallar va filmlar</p>
            <p className="mt-1 font-display text-3xl font-semibold text-[#f3f0ea]">{catalog.length}</p>
          </div>
          <div className="rounded-xl bg-[#141a29] border border-white/10 p-5">
            <p className="text-xs text-[#9da6b8]">Jami sahnalar</p>
            <p className="mt-1 font-display text-3xl font-semibold text-[#f3f0ea]">{scenes.length}</p>
          </div>
          <div className="rounded-xl bg-[#141a29] border border-white/10 p-5">
            <p className="text-xs text-[#9da6b8]">Faol o‘rganuvchilar (reyting)</p>
            <p className="mt-1 font-display text-3xl font-semibold text-[#d4a259]">
              {leaderboard.length}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
