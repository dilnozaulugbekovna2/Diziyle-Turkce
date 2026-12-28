import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, Flame, Trophy } from 'lucide-react';
import type { ContentItem, ExerciseAttempt, LeaderboardEntry, UserProfile } from '../types';
import { ACHIEVEMENTS_LIST } from '../data/catalog';
import { PosterCard } from './PosterCard';

interface DashboardSectionProps {
  userProfile: UserProfile | null;
  attempts: ExerciseAttempt[];
  savedWordsCount: number;
  leaderboard: LeaderboardEntry[];
  recommendations: ContentItem[];
  onSelectContent: (item: ContentItem) => void;
  onSignIn: () => void;
}

export function DashboardSection({
  userProfile,
  attempts,
  savedWordsCount,
  leaderboard,
  recommendations,
  onSelectContent,
  onSignIn,
}: DashboardSectionProps) {
  if (!userProfile) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-4">
        <Trophy className="w-10 h-10 text-[#d4a259] mx-auto" />
        <h2 className="font-display text-2xl font-semibold text-[#f3f0ea]">Natijalaringizni kuzatib boring</h2>
        <p className="text-sm text-[#9da6b8]">
          Ko‘rilgan videolar, mashq natijalari, kunlik seriya va reyting jadvalini ko‘rish uchun tizimga kiring.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-6 py-2.5 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-sm font-semibold"
        >
          Google orqali kirish
        </button>
      </div>
    );
  }

  const chartData =
    attempts.length > 0
      ? attempts
          .slice(0, 7)
          .reverse()
          .map((a, i) => ({
            name: `${i + 1}-mashq`,
            score: a.percentage,
          }))
      : [
          { name: '1-mashq', score: 0 },
          { name: '2-mashq', score: 0 },
          { name: '3-mashq', score: 0 },
        ];

  const motivation =
    userProfile.exercisesCompleted >= 5
      ? 'Ajoyib sur’at! Siz turk tilini muntazam va chuqur o‘rganmoqdasiz.'
      : userProfile.streakDays >= 3
      ? 'Zo‘r seriya! Har kuni 1 ta sahna tomosha qilish natijani ikki baravar oshiradi.'
      : 'Bugun 1 ta qisqa sahna va mashq bajaring — ilk ballaringizni qo‘lga kiriting.';

  return (
    <div className="space-y-10">
      <div className="border-b border-white/10 pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl md:text-4xl font-semibold text-[#f3f0ea]">
            Natijalarim
          </h1>
          <p className="mt-1 text-sm text-[#9da6b8]">{motivation}</p>
        </div>
        <div className="flex items-center gap-2 text-sm text-[#d4a259] font-medium tabular-nums">
          <Flame className="w-4 h-4" />
          {userProfile.streakDays} kunlik seriya · {userProfile.level} darajasi
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 tabular-nums">
        {[
          { label: 'Joriy daraja', value: userProfile.level },
          { label: 'Tomosha qilingan', value: String(userProfile.videosWatched) },
          { label: 'Bajarilgan mashqlar', value: String(userProfile.exercisesCompleted) },
          { label: 'O‘rtacha natija', value: `${userProfile.avgScore}%` },
          { label: 'Saqlangan so‘zlar', value: String(savedWordsCount) },
          { label: 'Umumiy ball', value: String(userProfile.totalPoints) },
          { label: 'Haftalik maqsad', value: `${userProfile.weeklyGoalMinutes} daq` },
          { label: 'Kunlik seriya', value: `${userProfile.streakDays} kun` },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl bg-[#141a29] border border-white/10 p-4">
            <p className="text-xs text-[#9da6b8]">{stat.label}</p>
            <p className="mt-1 font-display text-2xl font-semibold text-[#f3f0ea]">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Progress Chart & Recent Attempts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-[#141a29] border border-white/10 p-6">
          <h2 className="font-display text-xl font-semibold text-[#f3f0ea] mb-4">
            Mashq natijalari dinamikasi (%)
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" stroke="#9da6b8" fontSize={12} />
                <YAxis stroke="#9da6b8" fontSize={12} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0e1320',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '8px',
                    color: '#f3f0ea',
                  }}
                />
                <Bar dataKey="score" fill="#9b1d3a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-[#141a29] border border-white/10 p-6 flex flex-col">
          <h2 className="font-display text-xl font-semibold text-[#f3f0ea] mb-4">
            So‘nggi faoliyatlar
          </h2>
          {attempts.length === 0 ? (
            <p className="text-sm text-[#9da6b8] my-auto">
              Hali yakunlangan mashqlar yo‘q. Birinchi sahnani tomosha qilib testni yeching.
            </p>
          ) : (
            <div className="divide-y divide-white/5">
              {attempts.slice(0, 6).map((a) => (
                <div key={a.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#f3f0ea] truncate">{a.title}</p>
                    <p className="text-xs text-[#9da6b8] tabular-nums">
                      {a.score}/{a.totalQuestions} to‘g‘ri · +{a.pointsEarned} ball
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-[#d4a259] tabular-nums">
                    {a.percentage}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Achievements & Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-[#141a29] border border-white/10 p-6">
          <h2 className="font-display text-xl font-semibold text-[#f3f0ea] mb-4 flex items-center gap-2">
            <Award className="w-5 h-5 text-[#d4a259]" /> Yutuqlar (Nishonlar)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ACHIEVEMENTS_LIST.map((ach) => {
              const currentVal =
                ach.metric === 'words'
                  ? savedWordsCount
                  : ach.metric === 'exercises'
                  ? userProfile.exercisesCompleted
                  : ach.metric === 'streak'
                  ? userProfile.streakDays
                  : ach.metric === 'points'
                  ? userProfile.totalPoints
                  : userProfile.videosWatched;
              const unlocked = currentVal >= ach.threshold;
              return (
                <div
                  key={ach.id}
                  className={`p-4 rounded-xl border ${
                    unlocked
                      ? 'bg-[#d4a259]/10 border-[#d4a259]/40 text-[#f3f0ea]'
                      : 'bg-[#0e1320] border-white/5 text-[#9da6b8]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold">{ach.titleUz}</p>
                    <span className="text-xs font-mono tabular-nums">
                      {unlocked ? 'Ochilgan' : `${currentVal}/${ach.threshold}`}
                    </span>
                  </div>
                  <p className="mt-1 text-xs opacity-80">{ach.descUz}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-[#141a29] border border-white/10 p-6">
          <h2 className="font-display text-xl font-semibold text-[#f3f0ea] mb-4">
            Peshqadamlar jadvali
          </h2>
          {leaderboard.length === 0 ? (
            <p className="text-sm text-[#9da6b8]">Reyting ma’lumotlari yuklanmoqda...</p>
          ) : (
            <div className="divide-y divide-white/5 tabular-nums">
              {leaderboard.slice(0, 8).map((entry, idx) => (
                <div key={entry.uid} className="py-2.5 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs text-[#9da6b8] w-5">{idx + 1}.</span>
                    <span className="text-[#f3f0ea] truncate">{entry.displayName}</span>
                    <span className="text-xs text-[#9da6b8]">{entry.level}</span>
                  </div>
                  <span className="font-semibold text-[#d4a259]">{entry.totalPoints} ball</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recommendations */}
      <div className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#f3f0ea]">
          Sizning darajangiz ({userProfile.level}) uchun tavsiyalar
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
          {recommendations.slice(0, 4).map((item) => (
            <PosterCard key={item.id} item={item} onSelect={onSelectContent} />
          ))}
        </div>
      </div>
    </div>
  );
}
