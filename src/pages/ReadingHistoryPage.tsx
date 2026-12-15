import { BookOpen } from 'lucide-react';
import {
  CATEGORY_LABELS,
  type CollectionItem,
  type LoanRecord,
  type PageRoute,
  type ReadingActivity,
  type ReadingProgress,
} from '../types/library';

interface ReadingHistoryPageProps {
  loans: LoanRecord[];
  progressList: ReadingProgress[];
  activities: ReadingActivity[];
  books: CollectionItem[];
  onOpenReader: (book: CollectionItem) => void;
  onSelectBook: (book: CollectionItem) => void;
  onNavigate: (route: PageRoute) => void;
}

const ACTION_LABELS: Record<ReadingActivity['actionType'], string> = {
  borrow: 'Peminjaman Baru',
  return: 'Pengembalian',
  renew: 'Perpanjangan',
  read: 'Sesi Membaca',
  complete: 'Menuntaskan Buku',
};

function formatDate(raw: unknown): string {
  if (!raw) return '—';
  const dt =
    raw instanceof Date
      ? raw
      : typeof raw === 'object' && 'toDate' in raw
      ? (raw as { toDate: () => Date }).toDate()
      : null;
  return dt
    ? dt.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—';
}

export function ReadingHistoryPage({
  loans,
  progressList,
  activities,
  books,
  onOpenReader,
  onSelectBook,
  onNavigate,
}: ReadingHistoryPageProps) {
  const activeBookIds = new Set(loans.filter((l) => l.status === 'active').map((l) => l.bookId));

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-10">
      <div className="border-b border-[#E5D9EC] pb-6 space-y-1">
        <p className="text-xs uppercase tracking-widest text-[#655576]">
          Catatan Sirkulasi & Bacaan Anggota
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#2A173B]">
          Reading History
        </h1>
        <p className="text-sm text-[#5E4D6E]">
          Riwayat lengkap transaksi peminjaman, pengembalian, serta aktivitas membaca halaman PDF Anda.
        </p>
      </div>

      {/* Section 1: Progres Halaman Terakhir */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#2A173B]">
          Riwayat Progres Membaca ({progressList.length})
        </h2>
        {progressList.length === 0 ? (
          <div className="bg-white border border-[#E5D9EC] rounded-xl p-10 text-center space-y-3">
            <p className="text-sm text-[#5E4D6E]">
              Belum ada riwayat pembacaan yang tercatat.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('katalog')}
              className="px-4 py-2 bg-[#48246A] text-white text-xs font-medium rounded-lg cursor-pointer"
            >
              Pilih Buku untuk Dibaca
            </button>
          </div>
        ) : (
          <div className="bg-white border border-[#E5D9EC] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E5D9EC] text-xs text-[#655576]">
                  <th className="py-3 px-5">Judul Koleksi</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Halaman Terakhir</th>
                  <th className="py-3 px-4">Progres</th>
                  <th className="py-3 px-4">Durasi</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5D9EC]">
                {progressList.map((item) => {
                  const book = books.find((b) => b.id === item.bookId);
                  const canRead = activeBookIds.has(item.bookId);
                  return (
                    <tr key={item.id}>
                      <td className="py-3.5 px-5 font-medium text-[#2A173B]">
                        {item.bookTitle}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#5E4D6E]">
                        {CATEGORY_LABELS[item.bookCategory]}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[#4A385C]">
                        Hlm. {item.lastPage} / {item.totalPages}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[#48246A]">
                        {item.percentComplete}%
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[#5E4D6E]">
                        {item.minutesRead} mnt
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        {book && (
                          canRead ? (
                            <button
                              type="button"
                              onClick={() => onOpenReader(book)}
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#48246A] hover:underline cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              Lanjutkan
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onSelectBook(book)}
                              className="text-xs font-medium text-[#8F6314] hover:underline cursor-pointer"
                            >
                              Detail / Pinjam
                            </button>
                          )
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Section 2: Riwayat Transaksi Pinjam & Pengembalian */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#2A173B]">
          Riwayat Transaksi Peminjaman & Pengembalian ({loans.length})
        </h2>
        {loans.length === 0 ? (
          <div className="bg-white border border-[#E5D9EC] rounded-xl p-8 text-sm text-[#5E4D6E]">
            Belum ada catatan transaksi peminjaman.
          </div>
        ) : (
          <div className="bg-white border border-[#E5D9EC] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E5D9EC] text-xs text-[#655576]">
                  <th className="py-3 px-5">ID Transaksi</th>
                  <th className="py-3 px-4">Judul Buku</th>
                  <th className="py-3 px-4">Tanggal Pinjam</th>
                  <th className="py-3 px-4">Jatuh Tempo</th>
                  <th className="py-3 px-4">Tanggal Kembali</th>
                  <th className="py-3 px-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5D9EC]">
                {loans.map((loan) => (
                  <tr key={loan.id}>
                    <td className="py-3 px-5 font-mono text-xs text-[#655576]">
                      {loan.transactionId}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#2A173B]">{loan.bookTitle}</td>
                    <td className="py-3 px-4 text-xs text-[#5E4D6E]">
                      {formatDate(loan.borrowedAt)}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#5E4D6E]">
                      {formatDate(loan.dueAt)}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#5E4D6E]">
                      {loan.status === 'returned' ? formatDate(loan.returnedAt) : '—'}
                    </td>
                    <td className="py-3 px-5 text-xs font-medium">
                      <span className={loan.status === 'active' ? 'text-[#48246A]' : 'text-[#5E4D6E]'}>
                        {loan.status === 'active' ? 'Dipinjam' : 'Dikembalikan'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Section 3: Feed Aktivitas */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#2A173B]">
          Log Aktivitas Membaca ({activities.length})
        </h2>
        {activities.length === 0 ? (
          <div className="bg-white border border-[#E5D9EC] rounded-xl p-8 text-sm text-[#5E4D6E]">
            Log aktivitas akan terisi otomatis saat Anda meminjam, membaca, atau mengembalikan koleksi.
          </div>
        ) : (
          <div className="bg-white border border-[#E5D9EC] rounded-xl divide-y divide-[#E5D9EC]">
            {activities.slice(0, 25).map((act) => (
              <div key={act.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <span className="font-medium text-[#48246A]">{ACTION_LABELS[act.actionType]}</span>
                  <span className="mx-2 text-[#A8A095]">·</span>
                  <span className="text-[#2A173B]">{act.bookTitle}</span>
                </div>
                <span className="font-mono text-xs text-[#655576] tabular-nums">
                  {act.dateKey}
                  {act.pagesRead > 0 ? ` · +${act.pagesRead} hlm` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
