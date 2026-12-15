import {
  CATEGORY_LABELS,
  type LoanRecord,
  type ReadingActivity,
  type ReadingProgress,
} from '../types/library';
import { computeExtendedReadingRecap } from '../utils/catalogLogic';

interface ReadingRecapPageProps {
  loans: LoanRecord[];
  progressList: ReadingProgress[];
  activities: ReadingActivity[];
}

export function ReadingRecapPage({
  loans,
  progressList,
  activities,
}: ReadingRecapPageProps) {
  const recap = computeExtendedReadingRecap(loans, progressList, activities);
  const maxCategoryCount = Math.max(
    1,
    recap.byCategory['e-novel'],
    recap.byCategory['meta-pop'],
    recap.byCategory.komik
  );
  const maxDailyActivity = Math.max(
    1,
    ...recap.dailyActivitySeries.map((d) => Math.max(d.pagesRead, d.sessionsCount))
  );

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-10">
      <div className="border-b border-[#E5D9EC] pb-6 space-y-1">
        <p className="text-xs uppercase tracking-widest text-[#655576]">
          Rekapitulasi Literasi Pribadi
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#2A173B]">
          Reading Recap
        </h1>
        <p className="text-sm text-[#5E4D6E]">
          Statistik nyata berdasarkan catatan peminjaman, progres halaman PDF, dan aktivitas harian Anda.
        </p>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E5D9EC] rounded-xl bg-white divide-y lg:divide-y-0 lg:divide-x divide-[#E5D9EC]">
        <div className="p-6 space-y-1">
          <p className="text-xs text-[#655576]">Total Buku Dipinjam</p>
          <p className="font-mono text-3xl font-semibold tabular-nums text-[#2A173B]">
            {recap.totalBorrowed}
          </p>
          <p className="text-[11px] text-[#655576] font-mono tabular-nums">
            {recap.activeBorrowed} aktif · {recap.returnedBooks} kembali
          </p>
        </div>
        <div className="p-6 space-y-1">
          <p className="text-xs text-[#655576]">Buku Selesai Dibaca</p>
          <p className="font-mono text-3xl font-semibold tabular-nums text-[#48246A]">
            {recap.completedBooks}
          </p>
          <p className="text-[11px] text-[#655576] font-mono tabular-nums">
            Rata-rata {recap.averageCompletion}% tuntas
          </p>
        </div>
        <div className="p-6 space-y-1">
          <p className="text-xs text-[#655576]">Total Halaman Dibaca</p>
          <p className="font-mono text-3xl font-semibold tabular-nums text-[#2A173B]">
            {recap.totalPagesRead}
          </p>
          <p className="text-[11px] text-[#655576] font-mono tabular-nums">
            {recap.totalMinutesRead} menit membaca
          </p>
        </div>
        <div className="p-6 space-y-1">
          <p className="text-xs text-[#655576]">Kategori Favorit</p>
          <p className="font-display text-2xl font-semibold text-[#8F6314] leading-tight pt-1">
            {recap.favoriteCategory ? CATEGORY_LABELS[recap.favoriteCategory] : 'Belum Ada'}
          </p>
          <p className="text-[11px] text-[#655576]">Berdasarkan pinjaman & bacaan</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 7-Day Activity Chart */}
        <div className="bg-white border border-[#E5D9EC] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-[#2A173B]">
              Grafik Aktivitas Membaca (7 Hari)
            </h2>
            <p className="text-xs text-[#655576]">
              Jumlah halaman & sesi yang tercatat per tanggal dari log aktivitas Anda.
            </p>
          </div>
          <div className="grid grid-cols-7 gap-3 items-end h-44 pt-4 border-b border-[#E5D9EC] pb-2">
            {recap.dailyActivitySeries.map((pt) => {
              const metric = pt.pagesRead > 0 ? pt.pagesRead : pt.sessionsCount;
              const heightPct = metric > 0 ? Math.max(12, Math.round((metric / maxDailyActivity) * 100)) : 4;
              return (
                <div key={pt.dateKey} className="flex flex-col items-center justify-end h-full gap-2">
                  <span className="font-mono text-[11px] text-[#4A385C] tabular-nums">
                    {metric > 0 ? metric : ''}
                  </span>
                  <div className="w-full max-w-[34px] flex-1 flex items-end">
                    <div
                      className={`w-full rounded-t-md transition-all ${
                        metric > 0 ? 'bg-[#48246A]' : 'bg-[#EAE0F2]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                      title={`${pt.dateKey}: ${pt.pagesRead} halaman, ${pt.sessionsCount} aktivitas`}
                    />
                  </div>
                  <span className="font-mono text-[11px] text-[#655576] tabular-nums">
                    {pt.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Category Distribution */}
        <div className="bg-white border border-[#E5D9EC] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-[#2A173B]">
              Distribusi Bacaan per Kategori
            </h2>
            <p className="text-xs text-[#655576]">
              Jumlah judul unik yang dibuka pada masing-masing koleksi Perpustakaan Meliorema.
            </p>
          </div>
          <div className="space-y-5 pt-2">
            {[
              { label: 'E-Novel', count: recap.byCategory['e-novel'] },
              { label: 'Novel Meta Pop', count: recap.byCategory['meta-pop'] },
              { label: 'Komik', count: recap.byCategory.komik },
            ].map((row) => (
              <div key={row.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-[#2A173B]">{row.label}</span>
                  <span className="font-mono text-xs tabular-nums text-[#5E4D6E]">
                    {row.count} judul
                  </span>
                </div>
                <div className="h-2.5 w-full bg-[#F3EBF8] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#48246A] rounded-full transition-all"
                    style={{ width: `${Math.round((row.count / maxCategoryCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
