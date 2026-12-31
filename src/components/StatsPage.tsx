import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Eye,
  Film,
  Play,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react';
import { INITIAL_CATALOG, INITIAL_SCENES } from '../data/catalog';
import { fetchAnalyticsSnapshot, type AnalyticsSnapshot } from '../lib/analytics';
import type { CefrLevel, UiLang } from '../types';

interface StatsPageProps {
  uiLang: UiLang;
  onOpenLevel: (level: CefrLevel) => void;
  onOpenScene: (sceneId: string) => void;
}

const LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1'];
const LEVEL_COLORS: Record<CefrLevel, string> = {
  A1: '#38bdf8',
  A2: '#34d399',
  B1: '#e6bd6b',
  B2: '#f97316',
  C1: '#9b1d3a',
};

function formatDateLabel(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}.${parts[1]}`;
}

function getLocalDateKey(daysAgo = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const StatsPage: React.FC<StatsPageProps> = ({
  uiLang,
  onOpenLevel,
  onOpenScene,
}) => {
  const [snapshot, setSnapshot] = useState<AnalyticsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(14);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchAnalyticsSnapshot();
      setSnapshot(data);
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      const lower = raw.toLowerCase();
      if (lower.includes('quota exceeded')) {
        setErrorMsg(
          uiLang === 'uz'
            ? 'Kunlik ma’lumotlar bazasi limiti tugagan. Limit ertaga yangilanadi.'
            : 'Günlük veritabanı kotası doldu. Kota yarın yenilenecek.',
        );
      } else if (lower.includes('client is offline') || lower.includes('unavailable')) {
        setErrorMsg(
          uiLang === 'uz'
            ? 'Internet yoki server bilan aloqa vaqtincha uzildi. Birozdan so‘ng qayta urinib ko‘ring.'
            : 'İnternet veya sunucu bağlantısı geçici olarak kesildi. Lütfen biraz sonra tekrar deneyin.',
        );
      } else {
        setErrorMsg(
          uiLang === 'uz'
            ? 'Statistika ma’lumotlarini yuklab bo‘lmadi. Qayta urinib ko‘ring.'
            : 'İstatistik verileri yüklenemedi. Lütfen tekrar deneyin.',
        );
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [uiLang]);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const dailySeries = useMemo(() => {
    const byDate = new Map<string, { visits: number; videoViews: number }>();
    for (const item of snapshot?.daily || []) {
      byDate.set(item.date, { visits: item.visits, videoViews: item.videoViews });
    }
    const result: Array<{ date: string; label: string; visits: number; videoViews: number }> = [];
    for (let i = rangeDays - 1; i >= 0; i--) {
      const key = getLocalDateKey(i);
      const found = byDate.get(key);
      result.push({
        date: key,
        label: formatDateLabel(key),
        visits: found?.visits ?? 0,
        videoViews: found?.videoViews ?? 0,
      });
    }
    return result;
  }, [snapshot, rangeDays]);

  const todayStats = useMemo(() => {
    const key = getLocalDateKey(0);
    const found = snapshot?.daily.find((d) => d.date === key);
    return {
      visits: found?.visits ?? 0,
      videoViews: found?.videoViews ?? 0,
    };
  }, [snapshot]);

  const totalExercises = useMemo(
    () => INITIAL_SCENES.reduce((acc, s) => acc + s.exercises.length, 0),
    [],
  );

  const mergedSeries = useMemo(() => {
    const map = new Map((snapshot?.series || []).map((s) => [s.seriesId, s]));
    const catalogOrder = new Map(INITIAL_CATALOG.map((item, idx) => [item.id, idx]));
    return INITIAL_CATALOG.map((item) => {
      const stat = map.get(item.id);
      const seriesScenes = INITIAL_SCENES.filter((s) => s.contentId === item.id);
      const sceneCount = seriesScenes.length;
      const exerciseCount = seriesScenes.reduce((acc, s) => acc + s.exercises.length, 0);
      return {
        seriesId: item.id,
        title: item.title,
        level: item.level,
        posterUrl: item.posterUrl,
        sceneCount,
        exerciseCount,
        views: stat?.views ?? 0,
        completedCount: stat?.completedCount ?? 0,
        isNew: (catalogOrder.get(item.id) ?? 0) >= Math.max(0, INITIAL_CATALOG.length - 4),
      };
    }).sort(
      (a, b) =>
        b.views - a.views ||
        b.completedCount - a.completedCount ||
        (catalogOrder.get(b.seriesId) ?? 0) - (catalogOrder.get(a.seriesId) ?? 0),
    );
  }, [snapshot]);

  const topSeries = mergedSeries[0] || null;
  const maxSeriesViews = Math.max(1, ...mergedSeries.map((s) => s.views));
  const totalSeriesViews = mergedSeries.reduce((acc, s) => acc + s.views, 0);

  const levelBreakdown = useMemo(() => {
    const counts: Record<CefrLevel, { views: number; completed: number }> = {
      A1: { views: 0, completed: 0 },
      A2: { views: 0, completed: 0 },
      B1: { views: 0, completed: 0 },
      B2: { views: 0, completed: 0 },
      C1: { views: 0, completed: 0 },
    };
    for (const sc of snapshot?.scenes || []) {
      if (counts[sc.level]) {
        counts[sc.level].views += sc.views;
        counts[sc.level].completed += sc.completedCount;
      }
    }
    return LEVELS.map((lv) => ({
      level: lv,
      views: counts[lv].views,
      completed: counts[lv].completed,
      color: LEVEL_COLORS[lv],
    }));
  }, [snapshot]);

  const topScenes = useMemo(() => {
    const raw = snapshot?.scenes || [];
    const seen = new Set<string>();
    const combined = raw.map((sc) => {
      seen.add(sc.sceneId);
      const sceneObj = INITIAL_SCENES.find((s) => s.id === sc.sceneId);
      const contentObj = INITIAL_CATALOG.find((c) => c.id === (sceneObj?.contentId || sc.seriesId));
      return {
        ...sc,
        seriesTitle: contentObj?.title || sc.seriesId,
        posterUrl: sceneObj?.posterUrl || contentObj?.posterUrl || '',
        exerciseCount: sceneObj?.exercises.length ?? 0,
        existsInCatalog: Boolean(sceneObj),
      };
    });

    if (combined.length < 15) {
      const newestFirst = [...INITIAL_SCENES].reverse();
      for (const sceneObj of newestFirst) {
        if (combined.length >= 15) break;
        if (seen.has(sceneObj.id)) continue;
        const contentObj = INITIAL_CATALOG.find((c) => c.id === sceneObj.contentId);
        combined.push({
          sceneId: sceneObj.id,
          seriesId: sceneObj.contentId,
          title: sceneObj.title,
          level: sceneObj.level,
          views: 0,
          completedCount: 0,
          seriesTitle: contentObj?.title || sceneObj.contentId,
          posterUrl: sceneObj.posterUrl || contentObj?.posterUrl || '',
          exerciseCount: sceneObj.exercises.length,
          existsInCatalog: true,
        });
      }
    }

    return combined.slice(0, 15);
  }, [snapshot]);

  const totalVisits = snapshot?.site.totalVisits ?? 0;
  const totalVideoViews = snapshot?.site.totalVideoViews ?? 0;
  const lastUpdated = snapshot?.site.updatedAt
    ? snapshot.site.updatedAt.toLocaleString(uiLang === 'uz' ? 'uz-UZ' : 'tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
      })
    : null;

  return (
    <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8 sm:py-14 space-y-7 sm:space-y-9">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 border-b border-white/[0.08] pb-6 sm:pb-8">
        <div className="space-y-2">
          <p className="text-xs font-mono uppercase tracking-[0.22em] text-[#e6bd6b] inline-flex items-center gap-2">
            <BarChart3 className="w-3.5 h-3.5" />
            {uiLang === 'uz' ? 'Jonli analitika' : 'Canlı analitik'}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl text-[#f3f0ea]">
            {uiLang === 'uz' ? 'Statistika' : 'İstatistikler'}
          </h1>
          <p className="text-sm sm:text-base text-[#9eb0cc] max-w-2xl">
            {uiLang === 'uz'
              ? 'Sayt tashriflari, kunlik faollik va foydalanuvchilar eng ko‘p tomosha qilayotgan seriallar bo‘yicha haqiqiy ko‘rsatkichlar.'
              : 'Site ziyaretleri, günlük etkinlik ve kullanıcıların en çok izlediği dizilere ait gerçek veriler.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-full bg-[#0b1630] border border-white/12 p-1">
            {([7, 14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setRangeDays(days)}
                className={`min-h-[36px] px-3 py-1 rounded-full text-xs font-mono font-semibold transition-colors cursor-pointer ${
                  rangeDays === days
                    ? 'bg-[#e6bd6b] text-[#03060f]'
                    : 'text-[#c9d6eb] hover:text-[#f3f0ea]'
                }`}
              >
                {days} {uiLang === 'uz' ? 'kun' : 'gün'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadData(true)}
            disabled={refreshing || loading}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0b1630] hover:bg-[#13254f] border border-white/15 hover:border-[#e6bd6b]/55 text-xs sm:text-sm font-medium text-[#f3f0ea] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#e6bd6b] ${refreshing ? 'animate-spin' : ''}`} />
            {uiLang === 'uz' ? 'Yangilash' : 'Yenile'}
          </button>
        </div>
      </div>

      {/* Error Notice */}
      {errorMsg && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/40 px-4 py-3.5 flex items-center gap-3 text-sm text-rose-100">
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
          <span className="flex-1">{errorMsg}</span>
          <button
            type="button"
            onClick={() => void loadData(true)}
            className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-xs font-semibold cursor-pointer"
          >
            {uiLang === 'uz' ? 'Qayta urinish' : 'Tekrar dene'}
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !snapshot ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-28 rounded-xl bg-[#0b1630]/80 border border-white/10 animate-pulse"
              />
            ))}
          </div>
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 h-80 rounded-xl bg-[#0b1630]/80 border border-white/10 animate-pulse" />
            <div className="lg:col-span-4 h-80 rounded-xl bg-[#0b1630]/80 border border-white/10 animate-pulse" />
          </div>
        </div>
      ) : (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="animate-card-reveal rounded-xl bg-gradient-to-br from-[#0e1b3b] to-[#081229] border border-white/12 p-4 sm:p-5 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#9eb0cc]">
                <span>{uiLang === 'uz' ? 'Jami tashriflar' : 'Toplam ziyaret'}</span>
                <Users className="w-4 h-4 text-[#e6bd6b]" />
              </div>
              <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#f3f0ea]">
                {totalVisits.toLocaleString()}
              </p>
              <p className="text-[11px] font-mono text-[#9eb0cc] tabular-nums">
                {uiLang === 'uz' ? 'Bugun:' : 'Bugün:'}{' '}
                <span className="text-[#e6bd6b] font-semibold">+{todayStats.visits}</span>
              </p>
            </div>

            <div
              style={{ animationDelay: '60ms' }}
              className="animate-card-reveal rounded-xl bg-gradient-to-br from-[#0e1b3b] to-[#081229] border border-white/12 p-4 sm:p-5 space-y-2"
            >
              <div className="flex items-center justify-between text-xs text-[#9eb0cc]">
                <span>{uiLang === 'uz' ? 'Video ko‘rishlar' : 'Video izlenme'}</span>
                <Eye className="w-4 h-4 text-[#38bdf8]" />
              </div>
              <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#f3f0ea]">
                {totalVideoViews.toLocaleString()}
              </p>
              <p className="text-[11px] font-mono text-[#9eb0cc] tabular-nums">
                {uiLang === 'uz' ? 'Bugun:' : 'Bugün:'}{' '}
                <span className="text-[#38bdf8] font-semibold">+{todayStats.videoViews}</span>
              </p>
            </div>

            <div
              style={{ animationDelay: '120ms' }}
              className="animate-card-reveal rounded-xl bg-gradient-to-br from-[#0e1b3b] to-[#081229] border border-white/12 p-4 sm:p-5 space-y-2"
            >
              <div className="flex items-center justify-between text-xs text-[#9eb0cc]">
                <span>{uiLang === 'uz' ? 'Faol seriallar' : 'Aktif diziler'}</span>
                <Film className="w-4 h-4 text-[#f5d88f]" />
              </div>
              <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#f3f0ea]">
                {mergedSeries.filter((s) => s.views > 0).length} / {INITIAL_CATALOG.length}
              </p>
              <p className="text-[11px] font-mono text-[#9eb0cc] tabular-nums">
                {INITIAL_SCENES.length} {uiLang === 'uz' ? 'video' : 'video'} · {totalExercises}{' '}
                {uiLang === 'uz' ? 'topshiriq' : 'soru'}
              </p>
            </div>

            <div
              style={{ animationDelay: '180ms' }}
              className="animate-card-reveal rounded-xl bg-gradient-to-br from-[#211328] to-[#0a1328] border border-[#9b1d3a]/45 p-4 sm:p-5 space-y-2"
            >
              <div className="flex items-center justify-between text-xs text-[#c9d6eb]">
                <span>{uiLang === 'uz' ? 'Top serial' : 'En popüler dizi'}</span>
                <TrendingUp className="w-4 h-4 text-[#f5d88f]" />
              </div>
              <p className="font-display text-lg sm:text-xl font-bold text-[#f5d88f] truncate">
                {topSeries && topSeries.views > 0 ? topSeries.title : '—'}
              </p>
              <p className="text-[11px] font-mono text-[#c9d6eb] tabular-nums">
                {topSeries && topSeries.views > 0
                  ? `${topSeries.views} ${uiLang === 'uz' ? 'marta ko‘rilgan' : 'izlenme'}`
                  : uiLang === 'uz'
                    ? 'Hali ko‘rishlar yo‘q'
                    : 'Henüz izlenme yok'}
              </p>
            </div>
          </div>

          {/* Daily Visits Chart + Level Popularity Chart */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 rounded-xl bg-[#0b1630]/90 border border-white/12 p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl text-[#f3f0ea]">
                    {uiLang === 'uz'
                      ? `So‘nggi ${rangeDays} kunlik tashriflar va ko‘rishlar`
                      : `Son ${rangeDays} günlük ziyaret ve izlenmeler`}
                  </h2>
                  {lastUpdated && (
                    <p className="text-[11px] font-mono text-[#9eb0cc]">
                      {uiLang === 'uz' ? 'Oxirgi yangilanish:' : 'Son güncelleme:'} {lastUpdated}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3 text-[11px] font-mono text-[#c9d6eb]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#e6bd6b]" />
                    {uiLang === 'uz' ? 'Tashriflar' : 'Ziyaret'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#38bdf8]" />
                    {uiLang === 'uz' ? 'Video ko‘rishlar' : 'İzlenme'}
                  </span>
                </div>
              </div>

              <div className="h-64 sm:h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailySeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="visitsGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#e6bd6b" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#e6bd6b" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="viewsGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#9eb0cc', fontSize: 11 }}
                      axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#9eb0cc', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#071330',
                        border: '1px solid rgba(230,189,107,0.45)',
                        borderRadius: 8,
                        color: '#f3f0ea',
                        fontSize: 12,
                      }}
                      labelStyle={{ color: '#e6bd6b', marginBottom: 4, fontFamily: 'monospace' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="visits"
                      name={uiLang === 'uz' ? 'Tashriflar' : 'Ziyaret'}
                      stroke="#e6bd6b"
                      strokeWidth={2.5}
                      fill="url(#visitsGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="videoViews"
                      name={uiLang === 'uz' ? 'Video ko‘rishlar' : 'İzlenme'}
                      stroke="#38bdf8"
                      strokeWidth={2.5}
                      fill="url(#viewsGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-4 rounded-xl bg-[#0b1630]/90 border border-white/12 p-4 sm:p-6 space-y-4">
              <div>
                <h2 className="font-display text-xl sm:text-2xl text-[#f3f0ea]">
                  {uiLang === 'uz' ? 'Darajalar kesimida' : 'Seviye dağılımı'}
                </h2>
                <p className="text-xs text-[#9eb0cc]">
                  {uiLang === 'uz'
                    ? 'A1–C1 bo‘yicha video ko‘rishlar soni'
                    : 'A1–C1 seviyelerine göre izlenmeler'}
                </p>
              </div>

              <div className="h-56 sm:h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={levelBreakdown} margin={{ top: 8, right: 6, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis
                      dataKey="level"
                      tick={{ fill: '#c9d6eb', fontSize: 12, fontFamily: 'monospace' }}
                      axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#9eb0cc', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#071330',
                        border: '1px solid rgba(230,189,107,0.45)',
                        borderRadius: 8,
                        color: '#f3f0ea',
                        fontSize: 12,
                      }}
                    />
                    <Bar
                      dataKey="views"
                      name={uiLang === 'uz' ? 'Ko‘rishlar' : 'İzlenme'}
                      radius={[6, 6, 0, 0]}
                    >
                      {levelBreakdown.map((entry) => (
                        <Cell key={entry.level} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Series Watch Ranking */}
          <div className="rounded-xl bg-[#0b1630]/90 border border-white/12 p-4 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="space-y-1">
                <h2 className="font-display text-2xl text-[#f3f0ea]">
                  {uiLang === 'uz' ? 'Qaysi seriallar ko‘proq ko‘rilmoqda?' : 'Hangi diziler daha çok izleniyor?'}
                </h2>
                <p className="text-xs sm:text-sm text-[#9eb0cc]">
                  {uiLang === 'uz'
                    ? 'Barcha seriallar bo‘yicha jami ko‘rishlar va yakunlangan darslar.'
                    : 'Tüm dizilere ait toplam izlenme ve tamamlanan ders sayıları.'}
                </p>
              </div>
              <span className="text-xs font-mono text-[#e6bd6b] tabular-nums">
                {uiLang === 'uz' ? 'Jami:' : 'Toplam:'} {totalSeriesViews}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              {mergedSeries.map((series, idx) => {
                const widthPct = series.views > 0 ? Math.max(6, Math.round((series.views / maxSeriesViews) * 100)) : 0;
                const sharePct =
                  totalSeriesViews > 0 ? Math.round((series.views / totalSeriesViews) * 100) : 0;
                return (
                  <button
                    key={series.seriesId}
                    type="button"
                    onClick={() => onOpenLevel(series.level)}
                    style={{ animationDelay: `${Math.min(idx * 45, 320)}ms` }}
                    className="animate-card-reveal group text-left rounded-lg bg-[#071330]/85 hover:bg-[#102046] border border-white/10 hover:border-[#e6bd6b]/50 p-3 sm:p-3.5 flex items-center gap-3.5 transition-all cursor-pointer"
                  >
                    <span className="w-6 shrink-0 text-center font-mono text-sm font-bold text-[#e6bd6b] tabular-nums">
                      #{idx + 1}
                    </span>

                    <div className="w-12 h-16 sm:w-14 sm:h-[74px] shrink-0 rounded overflow-hidden bg-[#040a18] border border-white/15">
                      <img
                        src={series.posterUrl}
                        alt={series.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>

                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-base font-semibold text-[#f3f0ea] group-hover:text-[#f5d88f] truncate">
                            {series.title}
                          </h3>
                          <p className="text-[11px] font-mono text-[#9eb0cc]">
                            {series.level} · {series.sceneCount}{' '}
                            {uiLang === 'uz' ? 'video' : 'video'} · {series.exerciseCount}{' '}
                            {uiLang === 'uz' ? 'topshiriq' : 'soru'}
                            {series.completedCount > 0 && (
                              <span className="text-emerald-400 ml-1.5 inline-flex items-center gap-0.5">
                                <CheckCircle2 className="w-3 h-3" />
                                {series.completedCount}
                              </span>
                            )}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-sm sm:text-base font-bold text-[#f3f0ea] tabular-nums">
                            {series.views}
                          </p>
                          <p className="text-[10px] font-mono text-[#e6bd6b] tabular-nums">
                            {sharePct}%
                          </p>
                        </div>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#9b1d3a] via-[#e6bd6b] to-[#f5d88f] transition-all duration-700"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Most Watched Individual Scenes */}
          <div className="rounded-xl bg-[#0b1630]/90 border border-white/12 p-4 sm:p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#f3f0ea]">
              {uiLang === 'uz' ? 'Eng ko‘p ko‘rilgan sahnalar' : 'En çok izlenen sahneler'}
            </h2>

            {topScenes.length === 0 ? (
              <div className="rounded-lg border border-dashed border-white/15 bg-[#071330]/50 px-5 py-10 text-center space-y-2">
                <Play className="w-8 h-8 text-[#e6bd6b]/60 mx-auto" />
                <p className="text-sm text-[#c9d6eb]">
                  {uiLang === 'uz'
                    ? 'Hali birorta sahna ko‘rilmagan. Video darslarni ochishingiz bilan statistika avtomatik to‘lib boradi.'
                    : 'Henüz bir sahne izlenmedi. Video dersleri açtığınızda istatistikler otomatik olarak dolacak.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto no-scrollbar">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] font-mono uppercase tracking-wider text-[#9eb0cc]">
                      <th className="py-2.5 pr-3 w-10">#</th>
                      <th className="py-2.5 pr-3">{uiLang === 'uz' ? 'Sahna' : 'Sahne'}</th>
                      <th className="py-2.5 pr-3">{uiLang === 'uz' ? 'Serial' : 'Dizi'}</th>
                      <th className="py-2.5 pr-3">{uiLang === 'uz' ? 'Daraja' : 'Seviye'}</th>
                      <th className="py-2.5 pr-3 text-right">{uiLang === 'uz' ? 'Topshiriq' : 'Soru'}</th>
                      <th className="py-2.5 pr-3 text-right">{uiLang === 'uz' ? 'Ko‘rishlar' : 'İzlenme'}</th>
                      <th className="py-2.5 text-right">{uiLang === 'uz' ? 'Tugatildi' : 'Tamamlandı'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {topScenes.map((sc, idx) => (
                      <tr
                        key={sc.sceneId}
                        onClick={() => sc.existsInCatalog && onOpenScene(sc.sceneId)}
                        className={`transition-colors ${
                          sc.existsInCatalog ? 'hover:bg-white/[0.04] cursor-pointer' : ''
                        }`}
                      >
                        <td className="py-3 pr-3 font-mono text-xs text-[#e6bd6b] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-3">
                            {sc.posterUrl && (
                              <img
                                src={sc.posterUrl}
                                alt={sc.title}
                                referrerPolicy="no-referrer"
                                className="w-10 h-12 rounded object-cover object-top border border-white/10 shrink-0"
                              />
                            )}
                            <span className="font-medium text-[#f3f0ea] line-clamp-1">
                              {sc.title}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-xs text-[#c9d6eb]">{sc.seriesTitle}</td>
                        <td className="py-3 pr-3 font-mono text-xs text-[#e6bd6b]">{sc.level}</td>
                        <td className="py-3 pr-3 text-right font-mono text-xs text-[#c9d6eb] tabular-nums">
                          {sc.exerciseCount}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono font-semibold text-[#f3f0ea] tabular-nums">
                          {sc.views}
                        </td>
                        <td className="py-3 text-right font-mono text-emerald-400 tabular-nums">
                          {sc.completedCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
};
