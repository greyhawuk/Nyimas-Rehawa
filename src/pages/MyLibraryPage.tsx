import { useState } from 'react';
import { BookOpen, Heart, RefreshCw, RotateCcw } from 'lucide-react';
import {
  CATEGORY_LABELS,
  type CollectionItem,
  type FavoriteBook,
  type LibraryPolicy,
  type LoanRecord,
  type PageRoute,
  type ReadingProgress,
} from '../types/library';
import { categorizeMyLibraryItems } from '../utils/catalogLogic';

interface MyLibraryPageProps {
  loans: LoanRecord[];
  books: CollectionItem[];
  progressList: ReadingProgress[];
  favorites: FavoriteBook[];
  policy: LibraryPolicy;
  onReturnLoan: (loan: LoanRecord) => Promise<void>;
  onRenewLoan: (loan: LoanRecord) => Promise<void>;
  onRequestRenewal?: (loan: LoanRecord, reason: string) => Promise<void>;
  onToggleFavorite: (book: CollectionItem) => Promise<void>;
  onOpenReader: (book: CollectionItem) => void;
  onSelectBook: (book: CollectionItem) => void;
  onNavigate: (route: PageRoute) => void;
}

type ShelfTab =
  | 'borrowed'
  | 'reading'
  | 'unfinished'
  | 'completed'
  | 'returned'
  | 'favorites';

function formatShortDate(raw: unknown): string {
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

export function MyLibraryPage({
  loans,
  books,
  progressList,
  favorites,
  policy,
  onReturnLoan,
  onRenewLoan,
  onRequestRenewal,
  onToggleFavorite,
  onOpenReader,
  onSelectBook,
  onNavigate,
}: MyLibraryPageProps) {
  const [activeTab, setActiveTab] = useState<ShelfTab>('borrowed');
  const [busyLoanId, setBusyLoanId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const buckets = categorizeMyLibraryItems(books, loans, progressList, favorites);
  const activeBookIds = new Set(buckets.activeBorrowed.map((l) => l.bookId));

  const tabs: { key: ShelfTab; label: string; count: number }[] = [
    { key: 'borrowed', label: 'Sedang Dipinjam', count: buckets.activeBorrowed.length },
    { key: 'reading', label: 'Sedang Dibaca', count: buckets.currentlyReading.length },
    { key: 'unfinished', label: 'Belum Selesai', count: buckets.unfinished.length },
    { key: 'completed', label: 'Selesai Dibaca', count: buckets.completed.length },
    { key: 'returned', label: 'Sudah Dikembalikan', count: buckets.returned.length },
    { key: 'favorites', label: 'Buku Favorit', count: buckets.favorites.length },
  ];

  const handleReturn = async (loan: LoanRecord) => {
    setBusyLoanId(loan.id);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await onReturnLoan(loan);
      setFeedback(`"${loan.bookTitle}" berhasil dikembalikan.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengembalikan koleksi.');
    } finally {
      setBusyLoanId(null);
    }
  };

  const handleRenew = async (loan: LoanRecord) => {
    setBusyLoanId(loan.id);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await onRenewLoan(loan);
      setFeedback(`Masa peminjaman "${loan.bookTitle}" berhasil diperpanjang.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperpanjang peminjaman.');
    } finally {
      setBusyLoanId(null);
    }
  };

  const handleRequestOwnerRenewal = async (loan: LoanRecord) => {
    if (!onRequestRenewal) return;
    setBusyLoanId(loan.id);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await onRequestRenewal(loan, 'Membutuhkan perpanjangan khusus dari Owner.');
      setFeedback(`Permintaan perpanjangan khusus untuk "${loan.bookTitle}" telah dikirim ke Owner.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengajukan perpanjangan.');
    } finally {
      setBusyLoanId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5D9EC] pb-6">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#655576]">
            Rak Pribadi Anggota
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#2A173B]">
            My Library
          </h1>
          <p className="text-sm text-[#5E4D6E]">
            Kelola buku pinjaman, lanjutkan halaman terakhir, dan simpan koleksi favorit Anda.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('katalog')}
          className="px-4 py-2 bg-[#48246A] text-white text-xs font-medium rounded-lg hover:bg-[#371A53] cursor-pointer self-start sm:self-auto"
        >
          Jelajahi Koleksi Lain
        </button>
      </div>

      {/* 6 Filter Shelves */}
      <div className="flex flex-wrap gap-2 bg-[#F3EBF8] p-1.5 rounded-xl">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              activeTab === t.key ? 'bg-white text-[#2A173B] shadow-sm' : 'text-[#5E4D6E]'
            }`}
          >
            {t.label} <span className="font-mono tabular-nums opacity-75">({t.count})</span>
          </button>
        ))}
      </div>

      {feedback && (
        <p className="text-sm text-[#48246A] bg-[#F3EBF8] border border-[#D4BEE4] rounded-lg px-4 py-3">
          {feedback}
        </p>
      )}
      {errorMsg && (
        <p className="text-sm text-[#8C2D19] bg-[#FDF2F0] border border-[#E8C5BE] rounded-lg px-4 py-3">
          {errorMsg}
        </p>
      )}

      {/* 1. Sedang Dipinjam */}
      {activeTab === 'borrowed' && (
        <section className="space-y-4">
          {buckets.activeBorrowed.length === 0 ? (
            <div className="bg-white border border-[#E5D9EC] rounded-xl p-10 text-center space-y-3">
              <p className="text-sm text-[#5E4D6E]">
                Rak pribadi Anda belum memiliki buku pinjaman aktif.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('katalog')}
                className="px-4 py-2 bg-[#48246A] text-white text-xs font-medium rounded-lg cursor-pointer"
              >
                Cari Buku di Katalog
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {buckets.activeBorrowed.map((loan) => {
                const matchedBook = books.find((b) => b.id === loan.bookId);
                const prog = progressList.find((p) => p.bookId === loan.bookId);
                return (
                  <div
                    key={loan.id}
                    className="bg-white border border-[#E5D9EC] rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-[#655576]">
                        <span>{CATEGORY_LABELS[loan.bookCategory]}</span>
                        <span className="font-mono tabular-nums">{loan.transactionId}</span>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-[#2A173B]">
                        {loan.bookTitle}
                      </h3>
                      <p className="text-xs text-[#5E4D6E]">
                        Jatuh tempo: {formatShortDate(loan.dueAt)} · Perpanjangan:{' '}
                        <span className="font-mono">{loan.renewalCount}/{policy.maxRenewals}</span>
                      </p>
                      {loan.renewalStatus === 'pending' && (
                        <p className="text-xs text-[#8F6314]">
                          Permintaan perpanjangan menunggu persetujuan Owner.
                        </p>
                      )}
                      {loan.renewalStatus === 'rejected' && (
                        <p className="text-xs text-[#8C2D19]">
                          Permintaan perpanjangan ditolak Owner.
                        </p>
                      )}
                      {prog && (
                        <div className="pt-1 space-y-1">
                          <div className="flex justify-between text-[11px] font-mono text-[#48246A]">
                            <span>Halaman {prog.lastPage}/{prog.totalPages}</span>
                            <span>{prog.percentComplete}%</span>
                          </div>
                          <div className="h-1.5 bg-[#F3EBF8] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#48246A]"
                              style={{ width: `${prog.percentComplete}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-[#E5D9EC]">
                      {matchedBook && (
                        <button
                          type="button"
                          onClick={() => onOpenReader(matchedBook)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#48246A] text-white text-xs font-medium rounded-lg hover:bg-[#371A53] cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          {prog && prog.lastPage > 1 ? `Lanjutkan (Hlm. ${prog.lastPage})` : 'Baca PDF'}
                        </button>
                      )}
                      {loan.renewalCount < policy.maxRenewals ? (
                        <button
                          type="button"
                          disabled={busyLoanId === loan.id}
                          onClick={() => void handleRenew(loan)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#DDD0E6] text-[#2A173B] text-xs font-medium rounded-lg hover:bg-[#F3EBF8] disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Perpanjang
                        </button>
                      ) : (
                        onRequestRenewal &&
                        loan.renewalStatus !== 'pending' && (
                          <button
                            type="button"
                            disabled={busyLoanId === loan.id}
                            onClick={() => void handleRequestOwnerRenewal(loan)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#DDD0E6] text-[#8F6314] text-xs font-medium rounded-lg hover:bg-[#F3EBF8] disabled:opacity-50 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Ajukan ke Owner
                          </button>
                        )
                      )}
                      <button
                        type="button"
                        disabled={busyLoanId === loan.id}
                        onClick={() => void handleReturn(loan)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E8C5BE] text-[#8C2D19] text-xs font-medium rounded-lg hover:bg-[#FDF2F0] disabled:opacity-50 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Kembalikan
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 2, 3, 4. Progress-based Shelves */}
      {(activeTab === 'reading' || activeTab === 'unfinished' || activeTab === 'completed') && (
        <section className="space-y-4">
          {(() => {
            const list =
              activeTab === 'reading'
                ? buckets.currentlyReading
                : activeTab === 'unfinished'
                ? buckets.unfinished
                : buckets.completed;

            if (list.length === 0) {
              return (
                <div className="bg-white border border-[#E5D9EC] rounded-xl p-10 text-center text-sm text-[#5E4D6E]">
                  Belum ada koleksi pada kategori rak ini.
                </div>
              );
            }

            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {list.map((prog) => {
                  const matchedBook = books.find((b) => b.id === prog.bookId);
                  const canRead = activeBookIds.has(prog.bookId);
                  return (
                    <div
                      key={prog.id}
                      className="bg-white border border-[#E5D9EC] rounded-xl p-5 space-y-3"
                    >
                      <div className="flex items-center justify-between text-xs text-[#655576]">
                        <span>{CATEGORY_LABELS[prog.bookCategory]}</span>
                        <span className="font-mono text-[#48246A] tabular-nums">
                          {prog.percentComplete}% selesai
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-[#2A173B]">
                        {prog.bookTitle}
                      </h3>
                      <p className="text-xs font-mono text-[#5E4D6E] tabular-nums">
                        Halaman {prog.lastPage} / {prog.totalPages} · {prog.minutesRead} menit baca
                      </p>
                      <div className="h-1.5 bg-[#F3EBF8] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#48246A]"
                          style={{ width: `${prog.percentComplete}%` }}
                        />
                      </div>
                      {matchedBook && (
                        <div className="pt-2 flex flex-wrap gap-2">
                          {canRead ? (
                            <button
                              type="button"
                              onClick={() => onOpenReader(matchedBook)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#48246A] text-white text-xs font-medium rounded-lg cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              Lanjutkan Membaca
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onSelectBook(matchedBook)}
                              className="px-3.5 py-2 bg-[#F3EBF8] text-[#2A173B] text-xs font-medium rounded-lg cursor-pointer"
                            >
                              Pinjam Kembali untuk Membaca
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </section>
      )}

      {/* 5. Sudah Dikembalikan */}
      {activeTab === 'returned' && (
        <section className="bg-white border border-[#E5D9EC] rounded-xl overflow-x-auto">
          {buckets.returned.length === 0 ? (
            <p className="p-10 text-center text-sm text-[#5E4D6E]">
              Belum ada koleksi yang dikembalikan.
            </p>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E5D9EC] text-xs text-[#655576]">
                  <th className="py-3 px-5">ID Transaksi</th>
                  <th className="py-3 px-4">Judul Buku</th>
                  <th className="py-3 px-4">Tanggal Pinjam</th>
                  <th className="py-3 px-4">Tanggal Kembali</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5D9EC]">
                {buckets.returned.map((loan) => {
                  const matchedBook = books.find((b) => b.id === loan.bookId);
                  return (
                    <tr key={loan.id}>
                      <td className="py-3 px-5 font-mono text-xs text-[#655576]">{loan.transactionId}</td>
                      <td className="py-3 px-4 font-medium text-[#2A173B]">{loan.bookTitle}</td>
                      <td className="py-3 px-4 text-xs text-[#5E4D6E]">
                        {formatShortDate(loan.borrowedAt)}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#48246A]">
                        {formatShortDate(loan.returnedAt)}
                      </td>
                      <td className="py-3 px-5 text-right">
                        {matchedBook && (
                          <button
                            type="button"
                            onClick={() => onSelectBook(matchedBook)}
                            className="text-xs font-medium text-[#48246A] hover:underline cursor-pointer"
                          >
                            Lihat Detail
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* 6. Buku Favorit */}
      {activeTab === 'favorites' && (
        <section>
          {buckets.favorites.length === 0 ? (
            <div className="bg-white border border-[#E5D9EC] rounded-xl p-10 text-center space-y-3">
              <p className="text-sm text-[#5E4D6E]">
                Belum ada buku favorit tersimpan. Tandai buku favorit dari halaman Detail Buku.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('katalog')}
                className="px-4 py-2 bg-[#48246A] text-white text-xs font-medium rounded-lg cursor-pointer"
              >
                Jelajahi Katalog
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {buckets.favorites.map((book) => (
                <div
                  key={book.id}
                  className="bg-white border border-[#E5D9EC] rounded-xl p-5 flex items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs text-[#655576]">{CATEGORY_LABELS[book.category]}</p>
                    <h3 className="font-display text-lg font-semibold text-[#2A173B] truncate">
                      {book.title}
                    </h3>
                    <p className="text-xs text-[#5E4D6E]">{book.authorName}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectBook(book)}
                      className="px-3 py-1.5 bg-[#48246A] text-white text-xs font-medium rounded-lg cursor-pointer"
                    >
                      Buka
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus ${book.title} dari favorit`}
                      onClick={() => void onToggleFavorite(book)}
                      className="p-2 border border-[#E8C5BE] text-[#8C2D19] rounded-lg hover:bg-[#FDF2F0] cursor-pointer"
                    >
                      <Heart className="w-4 h-4 fill-[#8C2D19]" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
