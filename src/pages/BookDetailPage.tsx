import { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  BookmarkCheck,
  Heart,
  Lock,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { BookCoverArt } from '../components/BookCard';
import {
  CATEGORY_LABELS,
  type CollectionItem,
  type LibraryPolicy,
  type LoanRecord,
  type PageRoute,
  type ReadingProgress,
  type UserRole,
} from '../types/library';
import { canBorrowOrRead, getAvailableCopies } from '../utils/catalogLogic';

interface BookDetailPageProps {
  book: CollectionItem;
  role: UserRole;
  policy: LibraryPolicy;
  activeLoan?: LoanRecord;
  progress?: ReadingProgress;
  isFavorite: boolean;
  onBack: () => void;
  onNavigate: (route: PageRoute) => void;
  onBorrow: (book: CollectionItem) => Promise<void>;
  onReturnLoan: (loan: LoanRecord) => Promise<void>;
  onRenewLoan: (loan: LoanRecord) => Promise<void>;
  onToggleFavorite: (book: CollectionItem) => Promise<void>;
  onOpenReader: (book: CollectionItem) => void;
}

function formatDueDate(raw: unknown): string {
  if (!raw) return '—';
  const dt =
    raw instanceof Date
      ? raw
      : typeof raw === 'object' && 'toDate' in raw
      ? (raw as { toDate: () => Date }).toDate()
      : null;
  return dt ? dt.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
}

export function BookDetailPage({
  book,
  role,
  policy,
  activeLoan,
  progress,
  isFavorite,
  onBack,
  onNavigate,
  onBorrow,
  onReturnLoan,
  onRenewLoan,
  onToggleFavorite,
  onOpenReader,
}: BookDetailPageProps) {
  const [confirmBorrow, setConfirmBorrow] = useState(false);
  const [busyAction, setBusyAction] = useState<'borrow' | 'return' | 'renew' | 'fav' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const memberAllowed = canBorrowOrRead(role);
  const isOwner = role === 'owner';
  const canReadNow = Boolean(activeLoan) || isOwner;
  const availableCopies = getAvailableCopies(book);
  const quota = book.loanQuota ?? 5;
  const isQuotaFull = availableCopies <= 0 || book.availabilityStatus !== 'available';

  const handleBorrowClick = async () => {
    setActionError(null);
    setActionSuccess(null);
    setBusyAction('borrow');
    try {
      await onBorrow(book);
      setConfirmBorrow(false);
      setActionSuccess(
        'Peminjaman tercatat! Buku telah masuk ke My Library dan berkas PDF siap dibaca di Digital Reader.'
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal memproses peminjaman koleksi.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleReturnClick = async () => {
    if (!activeLoan) return;
    setActionError(null);
    setActionSuccess(null);
    setBusyAction('return');
    try {
      await onReturnLoan(activeLoan);
      setActionSuccess('Buku berhasil dikembalikan dan kuota koleksi telah diperbarui.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal mengembalikan koleksi.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRenewClick = async () => {
    if (!activeLoan) return;
    setActionError(null);
    setActionSuccess(null);
    setBusyAction('renew');
    try {
      await onRenewLoan(activeLoan);
      setActionSuccess(`Masa peminjaman diperpanjang ${policy.renewalDays} hari.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal memperpanjang peminjaman.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleFavoriteClick = async () => {
    setActionError(null);
    setActionSuccess(null);
    setBusyAction('fav');
    try {
      await onToggleFavorite(book);
      setActionSuccess(
        isFavorite ? 'Dihapus dari daftar Buku Favorit.' : 'Ditambahkan ke daftar Buku Favorit.'
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal memperbarui favorit.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-[#496356] hover:text-[#1D352B] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Kembali ke Katalog
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Cover Presentation */}
        <div className="lg:col-span-4 space-y-4">
          <BookCoverArt book={book} className="shadow-sm" />
          {memberAllowed && (
            <button
              type="button"
              disabled={busyAction === 'fav'}
              onClick={handleFavoriteClick}
              className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                isFavorite
                  ? 'bg-[#FDF2F0] border-[#E8C5BE] text-[#8C2D19]'
                  : 'bg-white border-[#DDD0E6] text-[#1D352B] hover:bg-[#EEF3EB]'
              }`}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-[#8C2D19]' : ''}`} />
              {isFavorite ? 'Tersimpan di Favorit' : 'Simpan ke Buku Favorit'}
            </button>
          )}
        </div>

        {/* Right: Accession Metadata & Borrowing/Reading Gate */}
        <div className="lg:col-span-8 space-y-8">
          <div className="space-y-3 border-b border-[#DCE3D7] pb-6">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#655576] uppercase tracking-wider">
              <span className="font-mono tabular-nums">{book.accessionNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{CATEGORY_LABELS[book.category]}</span>
              <span aria-hidden="true">·</span>
              <span>{book.genre}</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1D352B] text-balance">
              {book.title}
            </h1>
            <p className="text-base text-[#4A385C]">
              Ditulis oleh <span className="font-medium text-[#1D352B]">{book.authorName}</span>
            </p>
          </div>

          {/* Synopsis */}
          <div className="space-y-3">
            <h2 className="text-xs font-medium uppercase tracking-widest text-[#655576]">
              Sinopsis Kuratorial
            </h2>
            <p className="font-reading text-base sm:text-lg text-[#292524] leading-relaxed">
              {book.synopsis}
            </p>
          </div>

          {/* Accession Metadata Grid */}
          <dl className="grid grid-cols-2 sm:grid-cols-5 gap-4 border-y border-[#DCE3D7] py-5">
            <div>
              <dt className="text-xs text-[#655576]">Bahasa</dt>
              <dd className="text-sm font-medium text-[#1D352B] mt-1">{book.language}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#655576]">Halaman</dt>
              <dd className="text-sm font-mono tabular-nums font-medium text-[#1D352B] mt-1">
                {book.pageCount} hlm
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#655576]">Total Bab</dt>
              <dd className="text-sm font-mono tabular-nums font-medium text-[#1D352B] mt-1">
                {book.totalChapters} bab
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#655576]">Tahun Terbit</dt>
              <dd className="text-sm font-mono tabular-nums font-medium text-[#1D352B] mt-1">
                {book.publishedYear}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#655576]">Kuota Tersedia</dt>
              <dd className="text-sm font-mono tabular-nums font-medium text-[#285442] mt-1">
                {availableCopies} / {quota} eksemplar
              </dd>
            </div>
          </dl>

          {/* Role-Based Borrowing & Reading Gate */}
          <div className="bg-white border border-[#DCE3D7] rounded-xl p-6 space-y-4">
            {!memberAllowed ? (
              <>
                <div className="flex items-start gap-3">
                  <Lock className="w-5 h-5 text-[#8F6314] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-semibold text-[#1D352B]">
                      Akses Baca Khusus Anggota Terdaftar
                    </h3>
                    <p className="text-sm text-[#496356] leading-relaxed">
                      Sebagai pengunjung (Guest), Anda dapat melihat sampul, sinopsis, dan informasi
                      kuota koleksi. Masuk dengan akun anggota untuk meminjam buku ke My Library dan
                      membaca PDF lengkap di Digital Reader.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigate('auth')}
                    className="px-5 py-2.5 bg-[#285442] text-white text-sm font-medium rounded-lg hover:bg-[#1E4032] transition-colors cursor-pointer"
                  >
                    Masuk / Daftar untuk Meminjam
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-semibold text-[#1D352B]">
                      {activeLoan
                        ? 'Peminjaman Aktif di My Library'
                        : isOwner
                        ? 'Akses Kuratorial Administrator Utama'
                        : 'Pinjam Koleksi untuk Membaca PDF'}
                    </h3>
                    <p className="text-sm text-[#496356]">
                      {activeLoan
                        ? `ID Transaksi: ${activeLoan.transactionId} · Jatuh tempo ${formatDueDate(
                            activeLoan.dueAt
                          )} · Perpanjangan ${activeLoan.renewalCount}/${policy.maxRenewals}x`
                        : `Durasi pinjam standar ${policy.defaultLoanDays} hari · Maksimal ${policy.maxBooksPerMember} buku aktif per anggota.`}
                    </p>
                  </div>
                </div>

                {progress && (
                  <div className="bg-[#F6F3EA] border border-[#DCE3D7] rounded-lg px-4 py-3 flex items-center justify-between text-xs">
                    <span className="text-[#4A385C]">
                      Progres terakhir Anda: <strong className="font-mono">Halaman {progress.lastPage}</strong> dari{' '}
                      <span className="font-mono">{progress.totalPages}</span>
                    </span>
                    <span className="font-mono text-[#285442] font-medium tabular-nums">
                      {progress.percentComplete}% selesai
                    </span>
                  </div>
                )}

                {actionError && (
                  <p className="text-sm text-[#8C2D19] bg-[#FDF2F0] border border-[#E8C5BE] rounded-lg px-4 py-2.5">
                    {actionError}
                  </p>
                )}
                {actionSuccess && (
                  <p className="text-sm text-[#285442] bg-[#EEF3EB] border border-[#D4BEE4] rounded-lg px-4 py-2.5">
                    {actionSuccess}
                  </p>
                )}

                {confirmBorrow && !activeLoan && (
                  <div className="bg-[#F6F3EA] border border-[#DDD0E6] rounded-lg p-4 space-y-3">
                    <p className="text-sm text-[#1D352B]">
                      Konfirmasi peminjaman <strong>{book.title}</strong> selama{' '}
                      <span className="font-mono">{policy.defaultLoanDays}</span> hari?
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyAction === 'borrow'}
                        onClick={handleBorrowClick}
                        className="px-4 py-2 bg-[#285442] text-white text-xs font-medium rounded-lg hover:bg-[#1E4032] disabled:opacity-50 cursor-pointer"
                      >
                        {busyAction === 'borrow' ? 'Memproses Transaksi...' : 'Ya, Konfirmasi Pinjam'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmBorrow(false)}
                        className="px-4 py-2 bg-white border border-[#DDD0E6] text-[#4A385C] text-xs font-medium rounded-lg cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-3 pt-1">
                  {canReadNow && (
                    <button
                      type="button"
                      onClick={() => onOpenReader(book)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#285442] text-white text-sm font-medium rounded-lg hover:bg-[#1E4032] transition-colors cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4" />
                      {progress && progress.lastPage > 1
                        ? `Lanjutkan Membaca (Hlm. ${progress.lastPage})`
                        : 'Baca PDF di Digital Reader'}
                    </button>
                  )}

                  {!activeLoan && !confirmBorrow && (
                    <button
                      type="button"
                      disabled={isQuotaFull || busyAction === 'borrow'}
                      onClick={() => setConfirmBorrow(true)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#285442] text-white text-sm font-medium rounded-lg hover:bg-[#1E4032] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <BookmarkCheck className="w-4 h-4" />
                      {isQuotaFull ? 'Kuota Peminjaman Penuh' : 'Pinjam Buku'}
                    </button>
                  )}

                  {activeLoan && (
                    <>
                      {activeLoan.renewalCount < policy.maxRenewals && (
                        <button
                          type="button"
                          disabled={busyAction === 'renew'}
                          onClick={handleRenewClick}
                          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-[#DDD0E6] text-[#1D352B] text-sm font-medium rounded-lg hover:bg-[#EEF3EB] disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-4 h-4" />
                          {busyAction === 'renew' ? 'Memperpanjang...' : 'Perpanjang'}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyAction === 'return'}
                        onClick={handleReturnClick}
                        className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-[#E8C5BE] text-[#8C2D19] text-sm font-medium rounded-lg hover:bg-[#FDF2F0] disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        {busyAction === 'return' ? 'Mengembalikan...' : 'Kembalikan Buku'}
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
