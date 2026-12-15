import { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  BellRing,
  BookCopy,
  CheckCircle2,
  Database,
  Edit3,
  Eye,
  EyeOff,
  FileCheck,
  ImagePlus,
  Megaphone,
  Mic,
  Play,
  Power,
  Settings,
  Square,
  Star,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  decideLoanRenewalByOwner,
  deleteCollectionBookByOwner,
  deleteVoiceRecordingByOwner,
  fetchAuthorContributions,
  fetchLibraryPolicy,
  fetchTranslations,
  fetchVoiceRecordings,
  listAllLoansForOwner,
  listAllUsersForOwner,
  moderateContributionByOwner,
  moderateTranslationByOwner,
  moderateVoiceRecordingByOwner,
  returnLoanRecord,
  saveLibraryPolicy,
  seedInitialCatalogByOwner,
  sendAdminBroadcastNotification,
  toggleVoiceEnabledByOwner,
  updateUserRoleByOwner,
  upsertCollectionBookByOwner,
  upsertVoiceRecordingByOwner,
} from '../services/firestoreService';
import {
  fetchProtectedAudioBlobUrl,
  triggerOwnerReminderSweep,
  uploadCollectionFile,
  uploadVoiceAudioFile,
} from '../services/storageAndApiService';
import {
  CATEGORY_LABELS,
  DEFAULT_LIBRARY_POLICY,
  type AuthorContribution,
  type AvailabilityStatus,
  type BookCategory,
  type CollectionItem,
  type LibraryPolicy,
  type LoanRecord,
  type PersistedRole,
  type TranslationSubmission,
  type UserProfile,
  type VoiceRecordingSubmission,
  type VoiceSourceType,
} from '../types/library';
import { sanitizeSlugId } from '../utils/catalogLogic';

interface OwnerDashboardPageProps {
  books: CollectionItem[];
  fromFirestore: boolean;
  onRefreshBooks: () => Promise<void>;
  onRefreshPolicy: () => Promise<void>;
  onRefreshNotifications?: () => Promise<void>;
}

type OwnerTab = 'collections' | 'voices' | 'policy' | 'members' | 'loans' | 'moderation';

export function OwnerDashboardPage({
  books,
  fromFirestore,
  onRefreshBooks,
  onRefreshPolicy,
  onRefreshNotifications,
}: OwnerDashboardPageProps) {
  const { profile } = useAuth();
  const [tab, setTab] = useState<OwnerTab>('collections');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [contributions, setContributions] = useState<AuthorContribution[]>([]);
  const [translations, setTranslations] = useState<TranslationSubmission[]>([]);
  const [voices, setVoices] = useState<VoiceRecordingSubmission[]>([]);
  const [policyForm, setPolicyForm] = useState<LibraryPolicy>(DEFAULT_LIBRARY_POLICY);

  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [savingBook, setSavingBook] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [runningSweep, setRunningSweep] = useState(false);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [uploadingKind, setUploadingKind] = useState<'pdf' | 'cover' | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteVoiceId, setConfirmDeleteVoiceId] = useState<string | null>(null);

  // Collection Form
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [accessionNumber, setAccessionNumber] = useState('MLR-NEW-01');
  const [authorName, setAuthorName] = useState('');
  const [category, setCategory] = useState<BookCategory>('e-novel');
  const [genre, setGenre] = useState('');
  const [language, setLanguage] = useState('Bahasa Indonesia');
  const [synopsis, setSynopsis] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [coverStoragePath, setCoverStoragePath] = useState('');
  const [pdfPath, setPdfPath] = useState('');
  const [audioPath, setAudioPath] = useState('');
  const [pageCount, setPageCount] = useState(200);
  const [totalChapters, setTotalChapters] = useState(5);
  const [publishedYear, setPublishedYear] = useState(2026);
  const [loanQuota, setLoanQuota] = useState(5);
  const [isPublished, setIsPublished] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [availabilityStatus, setAvailabilityStatus] = useState<AvailabilityStatus>('available');

  // Voice Studio Form
  const [editingVoiceId, setEditingVoiceId] = useState<string | null>(null);
  const [voiceSourceType, setVoiceSourceType] = useState<VoiceSourceType>('meliorema_team');
  const [voiceActorName, setVoiceActorName] = useState('Tim Narator Meliorema');
  const [voiceLanguage, setVoiceLanguage] = useState('Bahasa Indonesia');
  const [voiceBookId, setVoiceBookId] = useState(books[0]?.id || '');
  const [voiceChapter, setVoiceChapter] = useState(1);
  const [voicePageStart, setVoicePageStart] = useState(1);
  const [voicePageEnd, setVoicePageEnd] = useState(15);
  const [voiceDuration, setVoiceDuration] = useState(180);
  const [voiceAudioPath, setVoiceAudioPath] = useState('');
  const [voiceNotes, setVoiceNotes] = useState('');
  const [voiceConsentGranted, setVoiceConsentGranted] = useState(true);
  const [voiceConsentNotes, setVoiceConsentNotes] = useState('Lisensi resmi Tim Audio Perpustakaan Meliorema.');
  const [voiceIsEnabled, setVoiceIsEnabled] = useState(true);
  const [uploadingVoice, setUploadingVoice] = useState(false);
  const [savingVoice, setSavingVoice] = useState(false);
  const [previewAudioUrl, setPreviewAudioUrl] = useState<string | null>(null);
  const [previewVoiceId, setPreviewVoiceId] = useState<string | null>(null);

  // Admin Broadcast Form
  const [broadcastTarget, setBroadcastTarget] = useState<string>('all');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');

  const loadOwnerData = useCallback(async () => {
    if (!profile) return;
    try {
      const [u, l, c, t, v, pol] = await Promise.all([
        listAllUsersForOwner(),
        listAllLoansForOwner(),
        fetchAuthorContributions(profile.uid, true),
        fetchTranslations(profile.uid, true),
        fetchVoiceRecordings(profile.uid, true),
        fetchLibraryPolicy(),
      ]);
      setUsers(u);
      setLoans(l);
      setContributions(c);
      setTranslations(t);
      setVoices(v);
      setPolicyForm(pol);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data administratif.');
    }
  }, [profile]);

  useEffect(() => {
    void loadOwnerData();
  }, [loadOwnerData]);

  useEffect(() => {
    if (!voiceBookId && books[0]?.id) setVoiceBookId(books[0].id);
  }, [books, voiceBookId]);

  useEffect(() => {
    return () => {
      if (previewAudioUrl) URL.revokeObjectURL(previewAudioUrl);
    };
  }, [previewAudioUrl]);

  if (!profile) return null;

  const resetBookForm = () => {
    setEditingBookId(null);
    setTitle('');
    setAccessionNumber('MLR-NEW-01');
    setAuthorName('');
    setCategory('e-novel');
    setGenre('');
    setLanguage('Bahasa Indonesia');
    setSynopsis('');
    setCoverUrl('');
    setCoverStoragePath('');
    setPdfPath('');
    setAudioPath('');
    setPageCount(200);
    setTotalChapters(5);
    setPublishedYear(2026);
    setLoanQuota(5);
    setIsPublished(true);
    setIsFeatured(false);
    setAvailabilityStatus('available');
  };

  const resetVoiceForm = () => {
    setEditingVoiceId(null);
    setVoiceSourceType('meliorema_team');
    setVoiceActorName('Tim Narator Meliorema');
    setVoiceLanguage('Bahasa Indonesia');
    setVoiceChapter(1);
    setVoicePageStart(1);
    setVoicePageEnd(15);
    setVoiceDuration(180);
    setVoiceAudioPath('');
    setVoiceNotes('');
    setVoiceConsentGranted(true);
    setVoiceConsentNotes('Lisensi resmi Tim Audio Perpustakaan Meliorema.');
    setVoiceIsEnabled(true);
  };

  const handleLoadEditBook = (book: CollectionItem) => {
    setEditingBookId(book.id);
    setAccessionNumber(book.accessionNumber);
    setTitle(book.title);
    setAuthorName(book.authorName);
    setCategory(book.category);
    setGenre(book.genre);
    setLanguage(book.language);
    setSynopsis(book.synopsis);
    setCoverUrl(book.coverUrl || '');
    setCoverStoragePath(book.coverStoragePath || '');
    setPdfPath(book.pdfStoragePath || '');
    setAudioPath(book.audioStoragePath || '');
    setPageCount(book.pageCount);
    setTotalChapters(book.totalChapters);
    setPublishedYear(book.publishedYear);
    setLoanQuota(book.loanQuota ?? 5);
    setIsPublished(book.isPublished !== false);
    setIsFeatured(Boolean(book.isFeatured));
    setAvailabilityStatus(book.availabilityStatus);
    setNotice(`Mode edit aktif untuk "${book.title}".`);
    setErrorMsg(null);
    window.scrollTo(0, 0);
  };

  const handleFileUpload = async (file: File | undefined, kind: 'pdf' | 'cover') => {
    if (!file) return;
    setUploadingKind(kind);
    setNotice(null);
    setErrorMsg(null);
    try {
      const targetBookId =
        editingBookId ||
        (title.trim() ? sanitizeSlugId(title) : `koleksi-${Date.now().toString(36)}`);
      const uploaded = await uploadCollectionFile(file, kind, targetBookId);
      if (kind === 'pdf') {
        setPdfPath(uploaded.storagePath);
        setNotice(
          `Berkas PDF "${file.name}" (${Math.round(uploaded.byteSize / 1024)} KB) berhasil diunggah ke server.`
        );
      } else {
        setCoverStoragePath(uploaded.storagePath);
        setCoverUrl(uploaded.fileUrl);
        setNotice(`Gambar sampul "${file.name}" berhasil diunggah dan siap ditautkan ke koleksi.`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah berkas.');
    } finally {
      setUploadingKind(null);
    }
  };

  const handleUploadOwnerVoiceFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadingVoice(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const localObj = URL.createObjectURL(file);
      const probe = new Audio(localObj);
      probe.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(probe.duration) && probe.duration > 0) {
          setVoiceDuration(Math.max(1, Math.round(probe.duration)));
        }
        URL.revokeObjectURL(localObj);
      });

      const uploaded = await uploadVoiceAudioFile(file, voiceBookId || 'narasi');
      setVoiceAudioPath(uploaded.storagePath);
      setNotice(`Rekaman suara "${file.name}" berhasil diunggah.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah berkas audio.');
    } finally {
      setUploadingVoice(false);
    }
  };

  const handleSaveOwnerVoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setErrorMsg(null);
    const book = books.find((b) => b.id === voiceBookId);
    if (!book) {
      setErrorMsg('Pilih koleksi buku tujuan terlebih dahulu.');
      return;
    }
    if (!voiceAudioPath.trim()) {
      setErrorMsg('Unggah berkas rekaman audio terlebih dahulu.');
      return;
    }
    setSavingVoice(true);
    try {
      await upsertVoiceRecordingByOwner(profile.uid, profile.displayName, {
        id: editingVoiceId || undefined,
        sourceType: voiceSourceType,
        voiceActorName,
        language: voiceLanguage,
        bookId: book.id,
        bookTitle: book.title,
        chapterNumber: voiceChapter,
        pageStart: voicePageStart,
        pageEnd: voicePageEnd,
        durationSeconds: voiceDuration,
        audioStoragePath: voiceAudioPath,
        voiceNotes,
        consentGranted: voiceConsentGranted,
        consentNotes: voiceConsentNotes,
        isEnabled: voiceIsEnabled,
      });
      setNotice(
        editingVoiceId
          ? 'Rekaman suara berhasil diperbarui dan disinkronkan.'
          : 'Rekaman suara baru berhasil disimpan untuk Digital Reader.'
      );
      resetVoiceForm();
      await loadOwnerData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan rekaman suara.');
    } finally {
      setSavingVoice(false);
    }
  };

  const handleTogglePreviewVoice = async (v: VoiceRecordingSubmission) => {
    if (previewVoiceId === v.id) {
      if (previewAudioUrl) URL.revokeObjectURL(previewAudioUrl);
      setPreviewAudioUrl(null);
      setPreviewVoiceId(null);
      return;
    }
    try {
      if (previewAudioUrl) URL.revokeObjectURL(previewAudioUrl);
      const url = await fetchProtectedAudioBlobUrl(v.audioStoragePath, v.bookId);
      setPreviewAudioUrl(url);
      setPreviewVoiceId(v.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memutar pratinjau suara.');
    }
  };

  const handleSeedInitial = async () => {
    setSeeding(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const count = await seedInitialCatalogByOwner(profile.uid);
      await Promise.all([onRefreshBooks(), onRefreshPolicy(), loadOwnerData()]);
      setNotice(`${count} koleksi awal, bab bacaan, dan aturan peminjaman berhasil disinkronkan.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyinkronkan katalog.');
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setErrorMsg(null);
    setSavingBook(true);
    try {
      await upsertCollectionBookByOwner(profile.uid, {
        id: editingBookId || undefined,
        accessionNumber,
        title,
        authorName,
        category,
        genre,
        synopsis,
        coverUrl,
        coverStoragePath,
        pdfStoragePath: pdfPath,
        audioStoragePath: audioPath,
        language,
        pageCount,
        totalChapters,
        publishedYear,
        loanQuota,
        isPublished,
        isFeatured,
        availabilityStatus,
      });
      const wasEditing = Boolean(editingBookId);
      resetBookForm();
      await onRefreshBooks();
      setNotice(
        wasEditing
          ? 'Perubahan metadata dan berkas koleksi berhasil disimpan.'
          : 'Koleksi baru berhasil disimpan dan dipublikasikan ke Firestore.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan koleksi.');
    } finally {
      setSavingBook(false);
    }
  };

  const handleQuickToggleBook = async (
    book: CollectionItem,
    patch: Partial<{
      isPublished: boolean;
      isFeatured: boolean;
      availabilityStatus: AvailabilityStatus;
    }>,
    successMessage: string
  ) => {
    setNotice(null);
    setErrorMsg(null);
    try {
      await upsertCollectionBookByOwner(profile.uid, {
        id: book.id,
        accessionNumber: book.accessionNumber,
        title: book.title,
        authorName: book.authorName,
        category: book.category,
        genre: book.genre,
        synopsis: book.synopsis,
        coverUrl: book.coverUrl,
        coverStoragePath: book.coverStoragePath,
        pdfStoragePath: book.pdfStoragePath,
        audioStoragePath: book.audioStoragePath,
        language: book.language,
        pageCount: book.pageCount,
        totalChapters: book.totalChapters,
        publishedYear: book.publishedYear,
        loanQuota: book.loanQuota ?? 5,
        isPublished: patch.isPublished ?? book.isPublished,
        isFeatured: patch.isFeatured ?? book.isFeatured,
        availabilityStatus: patch.availabilityStatus ?? book.availabilityStatus,
      });
      await onRefreshBooks();
      setNotice(successMessage);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui status koleksi.');
    }
  };

  const handleDeleteBook = async (bookId: string) => {
    setNotice(null);
    setErrorMsg(null);
    try {
      await deleteCollectionBookByOwner(bookId);
      setConfirmDeleteId(null);
      if (editingBookId === bookId) resetBookForm();
      await onRefreshBooks();
      setNotice('Koleksi dihapus permanen dari katalog Firestore.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus koleksi.');
    }
  };

  const handleSavePolicySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setErrorMsg(null);
    setSavingPolicy(true);
    try {
      await saveLibraryPolicy(profile.uid, policyForm);
      await onRefreshPolicy();
      setNotice('Aturan peminjaman dan pengingat otomatis berhasil disimpan.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan peminjaman.');
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleRunReminderSweep = async () => {
    setRunningSweep(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const result = await triggerOwnerReminderSweep();
      setNotice(result.message);
      if (onRefreshNotifications) await onRefreshNotifications();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memindai pengingat peminjaman.');
    } finally {
      setRunningSweep(false);
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingBroadcast(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const sent = await sendAdminBroadcastNotification(
        broadcastTarget === 'all' ? 'all' : broadcastTarget,
        users,
        broadcastTitle,
        broadcastMessage
      );
      setBroadcastTitle('');
      setBroadcastMessage('');
      setNotice(`Pengumuman resmi dikirim ke ${sent} akun anggota.`);
      if (onRefreshNotifications) await onRefreshNotifications();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim pengumuman.');
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleRoleChange = async (targetUid: string, nextRole: PersistedRole, isActive: boolean) => {
    setNotice(null);
    setErrorMsg(null);
    try {
      await updateUserRoleByOwner(targetUid, nextRole, isActive);
      await loadOwnerData();
      setNotice('Peran dan status anggota berhasil diperbarui.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui peran anggota.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E5D9EC] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs uppercase tracking-widest text-[#8F6314]">
            Administrator Utama · Owner Console
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#2A173B]">
            Dashboard Owner
          </h1>
          <p className="text-sm text-[#5E4D6E]">
            Pusat kendali penuh untuk berkas PDF & sampul, pengelolaan suara narasi, aturan
            sirkulasi & pengingat otomatis, anggota, serta moderasi kontributor.
          </p>
        </div>

        <button
          type="button"
          disabled={seeding}
          onClick={handleSeedInitial}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#48246A] text-white text-xs font-medium rounded-lg hover:bg-[#371A53] disabled:opacity-50 cursor-pointer self-start lg:self-auto"
        >
          <Database className="w-4 h-4" />
          {seeding
            ? 'Menyinkronkan...'
            : fromFirestore
            ? 'Sinkronkan Ulang Katalog Dasar'
            : 'Sinkronkan Katalog Awal ke Firestore'}
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 bg-[#F3EBF8] p-1.5 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setTab('collections')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg cursor-pointer ${
            tab === 'collections' ? 'bg-white text-[#2A173B] shadow-sm' : 'text-[#5E4D6E]'
          }`}
        >
          <BookCopy className="w-4 h-4" />
          Koleksi & Berkas ({books.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('voices')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg cursor-pointer ${
            tab === 'voices' ? 'bg-white text-[#2A173B] shadow-sm' : 'text-[#5E4D6E]'
          }`}
        >
          <Mic className="w-4 h-4" />
          Pengelolaan Suara ({voices.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('policy')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg cursor-pointer ${
            tab === 'policy' ? 'bg-white text-[#2A173B] shadow-sm' : 'text-[#5E4D6E]'
          }`}
        >
          <Settings className="w-4 h-4" />
          Aturan & Notifikasi
        </button>
        <button
          type="button"
          onClick={() => setTab('members')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg cursor-pointer ${
            tab === 'members' ? 'bg-white text-[#2A173B] shadow-sm' : 'text-[#5E4D6E]'
          }`}
        >
          <Users className="w-4 h-4" />
          Anggota & RBAC ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('loans')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg cursor-pointer ${
            tab === 'loans' ? 'bg-white text-[#2A173B] shadow-sm' : 'text-[#5E4D6E]'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          Peminjaman ({loans.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('moderation')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg cursor-pointer ${
            tab === 'moderation' ? 'bg-white text-[#2A173B] shadow-sm' : 'text-[#5E4D6E]'
          }`}
        >
          <FileCheck className="w-4 h-4" />
          Moderasi ({contributions.length + translations.length + voices.length})
        </button>
      </div>

      {notice && (
        <p className="text-sm text-[#48246A] bg-[#F3EBF8] border border-[#D4BEE4] rounded-lg px-4 py-3">
          {notice}
        </p>
      )}
      {errorMsg && (
        <p className="text-sm text-[#8C2D19] bg-[#FDF2F0] border border-[#E8C5BE] rounded-lg px-4 py-3">
          {errorMsg}
        </p>
      )}

      {tab === 'collections' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSaveBook}
            className="lg:col-span-5 bg-white border border-[#E5D9EC] rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[#2A173B]">
                {editingBookId ? 'Edit Koleksi Terpilih' : 'Unggah Koleksi Baru'}
              </h2>
              {editingBookId && (
                <button
                  type="button"
                  onClick={resetBookForm}
                  className="text-xs text-[#655576] hover:text-[#2A173B] underline cursor-pointer"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="own-acc" className="text-xs font-medium text-[#4A385C]">
                  Nomor Akses
                </label>
                <input
                  id="own-acc"
                  type="text"
                  required
                  value={accessionNumber}
                  onChange={(e) => setAccessionNumber(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="own-cat" className="text-xs font-medium text-[#4A385C]">
                  Kategori
                </label>
                <select
                  id="own-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BookCategory)}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
                >
                  <option value="e-novel">E-Novel</option>
                  <option value="meta-pop">Novel Meta Pop</option>
                  <option value="komik">Komik</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="own-title" className="text-xs font-medium text-[#4A385C]">
                Judul Buku
              </label>
              <input
                id="own-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="own-author" className="text-xs font-medium text-[#4A385C]">
                  Penulis
                </label>
                <input
                  id="own-author"
                  type="text"
                  required
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="own-genre" className="text-xs font-medium text-[#4A385C]">
                  Genre
                </label>
                <input
                  id="own-genre"
                  type="text"
                  required
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="own-lang" className="text-xs font-medium text-[#4A385C]">
                  Bahasa
                </label>
                <input
                  id="own-lang"
                  type="text"
                  required
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="own-quota" className="text-xs font-medium text-[#4A385C]">
                  Kuota Peminjaman
                </label>
                <input
                  id="own-quota"
                  type="number"
                  min={1}
                  max={1000}
                  value={loanQuota}
                  onChange={(e) => setLoanQuota(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="own-synopsis" className="text-xs font-medium text-[#4A385C]">
                Sinopsis
              </label>
              <textarea
                id="own-synopsis"
                rows={3}
                required
                minLength={10}
                value={synopsis}
                onChange={(e) => setSynopsis(e.target.value)}
                className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label htmlFor="own-pages" className="text-xs font-medium text-[#4A385C]">
                  Halaman
                </label>
                <input
                  id="own-pages"
                  type="number"
                  min={1}
                  value={pageCount}
                  onChange={(e) => setPageCount(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="own-chap" className="text-xs font-medium text-[#4A385C]">
                  Bab
                </label>
                <input
                  id="own-chap"
                  type="number"
                  min={1}
                  value={totalChapters}
                  onChange={(e) => setTotalChapters(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="own-year" className="text-xs font-medium text-[#4A385C]">
                  Tahun
                </label>
                <input
                  id="own-year"
                  type="number"
                  min={1900}
                  max={2100}
                  value={publishedYear}
                  onChange={(e) => setPublishedYear(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>
            </div>

            <div className="bg-[#F8F3F0] border border-[#E5D9EC] rounded-lg p-3.5 space-y-3">
              <p className="text-xs font-medium text-[#2A173B]">Unggah Berkas Nyata</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center justify-center gap-2 px-3 py-2 bg-white border border-[#DDD0E6] rounded-lg text-xs font-medium text-[#48246A] hover:bg-[#F3EBF8] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingKind === 'pdf' ? 'Mengunggah PDF...' : 'Pilih File PDF'}</span>
                  <input
                    type="file"
                    accept="application/pdf"
                    disabled={uploadingKind !== null}
                    onChange={(e) => void handleFileUpload(e.target.files?.[0], 'pdf')}
                    className="hidden"
                  />
                </label>
                <label className="flex items-center justify-center gap-2 px-3 py-2 bg-white border border-[#DDD0E6] rounded-lg text-xs font-medium text-[#48246A] hover:bg-[#F3EBF8] cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{uploadingKind === 'cover' ? 'Mengunggah Sampul...' : 'Pilih Sampul'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploadingKind !== null}
                    onChange={(e) => void handleFileUpload(e.target.files?.[0], 'cover')}
                    className="hidden"
                  />
                </label>
              </div>
              {pdfPath && (
                <p className="text-[11px] font-mono text-[#48246A] truncate">
                  PDF tersimpan: {pdfPath}
                </p>
              )}
              {coverUrl && (
                <p className="text-[11px] font-mono text-[#48246A] truncate">
                  Sampul aktif: {coverUrl}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="own-status" className="text-xs font-medium text-[#4A385C]">
                  Status Sirkulasi
                </label>
                <select
                  id="own-status"
                  value={availabilityStatus}
                  onChange={(e) => setAvailabilityStatus(e.target.value as AvailabilityStatus)}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-xs"
                >
                  <option value="available">Tersedia (Available)</option>
                  <option value="restricted">Terbatas (Restricted)</option>
                  <option value="archived">Diarsipkan (Archived)</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="own-audio" className="text-xs font-medium text-[#4A385C]">
                  Jalur Audio Utama (Opsional)
                </label>
                <input
                  id="own-audio"
                  type="text"
                  value={audioPath}
                  onChange={(e) => setAudioPath(e.target.value)}
                  placeholder="local-audio/koleksi.mp3"
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-1 text-xs text-[#4A385C]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="accent-[#48246A]"
                />
                Publikasikan ke Katalog
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="accent-[#48246A]"
                />
                Jadikan Koleksi Unggulan
              </label>
            </div>

            <button
              type="submit"
              disabled={savingBook || uploadingKind !== null}
              className="w-full py-2.5 bg-[#48246A] text-white text-sm font-medium rounded-lg hover:bg-[#371A53] disabled:opacity-50 cursor-pointer"
            >
              {savingBook
                ? 'Menyimpan...'
                : editingBookId
                ? 'Simpan Perubahan Koleksi'
                : 'Simpan & Publikasikan Koleksi'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E5D9EC] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#2A173B]">
              Inventaris Koleksi & Manajemen Status
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E5D9EC] text-xs text-[#655576]">
                    <th className="py-2 pr-3">Kode</th>
                    <th className="py-2 pr-3">Judul & Penulis</th>
                    <th className="py-2 pr-3">Kuota</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5D9EC]">
                  {books.map((b) => (
                    <tr key={b.id}>
                      <td className="py-3 pr-3 font-mono text-xs text-[#655576] whitespace-nowrap">
                        {b.accessionNumber}
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-[#2A173B]">{b.title}</p>
                        <p className="text-xs text-[#5E4D6E]">
                          {b.authorName} · {CATEGORY_LABELS[b.category]}
                        </p>
                      </td>
                      <td className="py-3 pr-3 font-mono text-xs text-[#4A385C] whitespace-nowrap tabular-nums">
                        {b.activeLoanCount ?? 0}/{b.loanQuota ?? 5}
                      </td>
                      <td className="py-3 pr-3 text-xs whitespace-nowrap">
                        <span className={b.isPublished ? 'text-[#48246A]' : 'text-[#8F6314]'}>
                          {b.isPublished ? 'Terbit' : 'Draf'}
                        </span>
                        {b.availabilityStatus === 'archived' && ' · Arsip'}
                      </td>
                      <td className="py-3 text-right">
                        {fromFirestore ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Edit ${b.title}`}
                              onClick={() => handleLoadEditBook(b)}
                              className="p-1.5 text-[#48246A] hover:bg-[#F3EBF8] rounded cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={b.isPublished ? `Sembunyikan ${b.title}` : `Publikasikan ${b.title}`}
                              onClick={() =>
                                handleQuickToggleBook(
                                  b,
                                  { isPublished: !b.isPublished },
                                  `"${b.title}" ${!b.isPublished ? 'dipublikasikan' : 'disimpan sebagai draf'}.`
                                )
                              }
                              className="p-1.5 text-[#4A385C] hover:bg-[#F3EBF8] rounded cursor-pointer"
                            >
                              {b.isPublished ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                            </button>
                            <button
                              type="button"
                              aria-label={`Unggulkan ${b.title}`}
                              onClick={() =>
                                handleQuickToggleBook(
                                  b,
                                  { isFeatured: !b.isFeatured },
                                  `"${b.title}" ${!b.isFeatured ? 'ditandai unggulan' : 'dikeluarkan dari unggulan'}.`
                                )
                              }
                              className={`p-1.5 hover:bg-[#F3EBF8] rounded cursor-pointer ${
                                b.isFeatured ? 'text-[#8F6314]' : 'text-[#A8A095]'
                              }`}
                            >
                              <Star className={`w-4 h-4 ${b.isFeatured ? 'fill-[#8F6314]' : ''}`} />
                            </button>
                            <button
                              type="button"
                              aria-label={
                                b.availabilityStatus === 'archived'
                                  ? `Aktifkan ${b.title}`
                                  : `Arsipkan ${b.title}`
                              }
                              onClick={() =>
                                handleQuickToggleBook(
                                  b,
                                  {
                                    availabilityStatus:
                                      b.availabilityStatus === 'archived' ? 'available' : 'archived',
                                  },
                                  `"${b.title}" ${
                                    b.availabilityStatus === 'archived' ? 'diaktifkan kembali' : 'diarsipkan'
                                  }.`
                                )
                              }
                              className="p-1.5 text-[#4A385C] hover:bg-[#F3EBF8] rounded cursor-pointer"
                            >
                              <Archive className="w-4 h-4" />
                            </button>
                            {confirmDeleteId === b.id ? (
                              <button
                                type="button"
                                onClick={() => void handleDeleteBook(b.id)}
                                className="px-2 py-1 bg-[#8C2D19] text-white text-[11px] rounded cursor-pointer"
                              >
                                Hapus?
                              </button>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Hapus ${b.title}`}
                                onClick={() => setConfirmDeleteId(b.id)}
                                className="p-1.5 text-[#8C2D19] hover:bg-[#FDF2F0] rounded cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#655576]">Sinkronkan dahulu</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'voices' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSaveOwnerVoice}
            className="lg:col-span-5 bg-white border border-[#E5D9EC] rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[#2A173B]">
                {editingVoiceId ? 'Edit / Ganti Rekaman Suara' : 'Unggah Suara Tim / Kontributor'}
              </h2>
              {editingVoiceId && (
                <button
                  type="button"
                  onClick={resetVoiceForm}
                  className="text-xs text-[#655576] hover:text-[#2A173B] underline cursor-pointer"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="ov-source" className="text-xs font-medium text-[#4A385C]">
                  Sumber Suara
                </label>
                <select
                  id="ov-source"
                  value={voiceSourceType}
                  onChange={(e) => setVoiceSourceType(e.target.value as VoiceSourceType)}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
                >
                  <option value="meliorema_team">Tim Meliorema</option>
                  <option value="member_author">Member Author (Berizin)</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="ov-lang" className="text-xs font-medium text-[#4A385C]">
                  Bahasa Narasi
                </label>
                <input
                  id="ov-lang"
                  type="text"
                  required
                  value={voiceLanguage}
                  onChange={(e) => setVoiceLanguage(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="ov-actor" className="text-xs font-medium text-[#4A385C]">
                Nama Pengisi Suara
              </label>
              <input
                id="ov-actor"
                type="text"
                required
                value={voiceActorName}
                onChange={(e) => setVoiceActorName(e.target.value)}
                className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ov-book" className="text-xs font-medium text-[#4A385C]">
                Hubungkan dengan Karya
              </label>
              <select
                id="ov-book"
                value={voiceBookId}
                onChange={(e) => setVoiceBookId(e.target.value)}
                className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
              >
                {books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} ({b.accessionNumber})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-4 gap-2.5">
              <div className="space-y-1">
                <label htmlFor="ov-ch" className="text-xs font-medium text-[#4A385C]">
                  Bab
                </label>
                <input
                  id="ov-ch"
                  type="number"
                  min={1}
                  value={voiceChapter}
                  onChange={(e) => setVoiceChapter(Number(e.target.value))}
                  className="w-full px-2.5 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ov-p1" className="text-xs font-medium text-[#4A385C]">
                  Hlm. Awal
                </label>
                <input
                  id="ov-p1"
                  type="number"
                  min={1}
                  value={voicePageStart}
                  onChange={(e) => setVoicePageStart(Number(e.target.value))}
                  className="w-full px-2.5 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ov-p2" className="text-xs font-medium text-[#4A385C]">
                  Hlm. Akhir
                </label>
                <input
                  id="ov-p2"
                  type="number"
                  min={1}
                  value={voicePageEnd}
                  onChange={(e) => setVoicePageEnd(Number(e.target.value))}
                  className="w-full px-2.5 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ov-dur" className="text-xs font-medium text-[#4A385C]">
                  Durasi (dtk)
                </label>
                <input
                  id="ov-dur"
                  type="number"
                  min={1}
                  value={voiceDuration}
                  onChange={(e) => setVoiceDuration(Number(e.target.value))}
                  className="w-full px-2.5 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>
            </div>

            <div className="bg-[#F8F3F0] border border-[#E5D9EC] rounded-lg p-3.5 space-y-2.5">
              <p className="text-xs font-medium text-[#2A173B]">
                Unggah / Ganti Berkas Rekaman Audio
              </p>
              <label className="flex items-center justify-center gap-2 px-3 py-2 bg-white border border-[#DDD0E6] rounded-lg text-xs font-medium text-[#48246A] hover:bg-[#F3EBF8] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingVoice ? 'Mengunggah Audio...' : 'Pilih Berkas Audio'}</span>
                <input
                  type="file"
                  accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm"
                  disabled={uploadingVoice}
                  onChange={(e) => void handleUploadOwnerVoiceFile(e.target.files?.[0])}
                  className="hidden"
                />
              </label>
              {voiceAudioPath && (
                <p className="text-[11px] font-mono text-[#48246A] truncate">
                  Audio aktif: {voiceAudioPath}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="ov-notes" className="text-xs font-medium text-[#4A385C]">
                Catatan Pengisi Suara / Bagian Buku
              </label>
              <input
                id="ov-notes"
                type="text"
                value={voiceNotes}
                onChange={(e) => setVoiceNotes(e.target.value)}
                placeholder="Narasi penuh prolog dan bab 1"
                className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
              />
            </div>

            <div className="bg-[#F8F3F0] border border-[#E5D9EC] rounded-lg p-3 space-y-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer text-[#2A173B]">
                <input
                  type="checkbox"
                  checked={voiceConsentGranted}
                  onChange={(e) => setVoiceConsentGranted(e.target.checked)}
                  className="accent-[#48246A]"
                />
                Persetujuan penggunaan suara telah diverifikasi
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-[#2A173B]">
                <input
                  type="checkbox"
                  checked={voiceIsEnabled}
                  onChange={(e) => setVoiceIsEnabled(e.target.checked)}
                  className="accent-[#48246A]"
                />
                Aktifkan suara di Digital Reader
              </label>
              <input
                type="text"
                value={voiceConsentNotes}
                onChange={(e) => setVoiceConsentNotes(e.target.value)}
                placeholder="Catatan verifikasi izin suara"
                className="w-full px-2.5 py-1.5 bg-white border border-[#DDD0E6] rounded text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={savingVoice || uploadingVoice}
              className="w-full py-2.5 bg-[#48246A] text-white text-sm font-medium rounded-lg hover:bg-[#371A53] disabled:opacity-50 cursor-pointer"
            >
              {savingVoice
                ? 'Menyimpan...'
                : editingVoiceId
                ? 'Simpan Perubahan Rekaman'
                : 'Simpan & Aktifkan Rekaman Suara'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E5D9EC] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#2A173B]">
              Inventaris Suara Tim & Kontributor
            </h2>
            {voices.length === 0 ? (
              <p className="text-sm text-[#655576]">
                Belum ada rekaman suara yang diunggah atau disumbangkan.
              </p>
            ) : (
              <ul className="divide-y divide-[#E5D9EC]">
                {voices.map((v) => {
                  const isPreviewing = previewVoiceId === v.id;
                  return (
                    <li key={v.id} className="py-4 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-medium text-[#8F6314]">
                              {v.sourceType === 'meliorema_team'
                                ? 'Tim Meliorema'
                                : 'Kontributor Member Author'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#655576]">{v.language || 'Bahasa Indonesia'}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                v.consentGranted ? 'text-[#48246A] font-medium' : 'text-[#8C2D19]'
                              }
                            >
                              {v.consentGranted ? 'Izin Disetujui' : 'Izin Belum Ditinjau'}
                            </span>
                          </div>
                          <p className="font-medium text-sm text-[#2A173B]">
                            {v.bookTitle} — Bab {v.chapterNumber} (Hlm. {v.pageStart || 1}–
                            {v.pageEnd || 'akhir'})
                          </p>
                          <p className="text-xs text-[#5E4D6E]">
                            Pengisi Suara: {v.voiceActorName || v.authorName} · {v.durationSeconds}{' '}
                            detik · Status: {v.status} ·{' '}
                            <span className={v.isEnabled ? 'text-[#48246A]' : 'text-[#8C2D19]'}>
                              {v.isEnabled ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleTogglePreviewVoice(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#F3EBF8] text-xs rounded hover:bg-[#E6D9F0] cursor-pointer"
                          >
                            {isPreviewing ? (
                              <>
                                <Square className="w-3 h-3" />
                                Tutup
                              </>
                            ) : (
                              <>
                                <Play className="w-3 h-3" />
                                Putar
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label={`Edit atau ganti ${v.voiceActorName || v.authorName}`}
                            onClick={() => {
                              setEditingVoiceId(v.id);
                              setVoiceSourceType(v.sourceType || 'member_author');
                              setVoiceActorName(v.voiceActorName || v.authorName);
                              setVoiceLanguage(v.language || 'Bahasa Indonesia');
                              setVoiceBookId(v.bookId);
                              setVoiceChapter(v.chapterNumber);
                              setVoicePageStart(v.pageStart || 1);
                              setVoicePageEnd(v.pageEnd || 15);
                              setVoiceDuration(v.durationSeconds);
                              setVoiceAudioPath(v.audioStoragePath);
                              setVoiceNotes(v.voiceNotes || '');
                              setVoiceConsentGranted(Boolean(v.consentGranted));
                              setVoiceConsentNotes(v.consentNotes || '');
                              setVoiceIsEnabled(Boolean(v.isEnabled));
                            }}
                            className="p-1.5 text-[#48246A] hover:bg-[#F3EBF8] rounded cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={v.isEnabled ? 'Nonaktifkan suara' : 'Aktifkan suara'}
                            onClick={async () => {
                              await toggleVoiceEnabledByOwner(v.id, !v.isEnabled);
                              await loadOwnerData();
                              setNotice(
                                `Rekaman suara "${v.voiceActorName || v.authorName}" ${
                                  !v.isEnabled ? 'diaktifkan' : 'dinonaktifkan'
                                }.`
                              );
                            }}
                            className={`p-1.5 rounded cursor-pointer ${
                              v.isEnabled
                                ? 'text-[#48246A] hover:bg-[#F3EBF8]'
                                : 'text-[#655576] hover:bg-[#F3EBF8]'
                            }`}
                          >
                            <Power className="w-4 h-4" />
                          </button>
                          {confirmDeleteVoiceId === v.id ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteVoiceRecordingByOwner(v.id);
                                setConfirmDeleteVoiceId(null);
                                await loadOwnerData();
                                setNotice('Rekaman suara berhasil dihapus.');
                              }}
                              className="px-2 py-1 bg-[#8C2D19] text-white text-[11px] rounded cursor-pointer"
                            >
                              Hapus?
                            </button>
                          ) : (
                            <button
                              type="button"
                              aria-label="Hapus rekaman suara"
                              onClick={() => setConfirmDeleteVoiceId(v.id)}
                              className="p-1.5 text-[#8C2D19] hover:bg-[#FDF2F0] rounded cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                      {isPreviewing && previewAudioUrl && (
                        <audio controls autoPlay src={previewAudioUrl} className="w-full h-9" />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'policy' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSavePolicySubmit}
            className="lg:col-span-6 bg-white border border-[#E5D9EC] rounded-xl p-6 space-y-5"
          >
            <div className="space-y-1">
              <h2 className="font-display text-xl font-semibold text-[#2A173B]">
                Kebijakan Peminjaman & Pengingat Otomatis
              </h2>
              <p className="text-sm text-[#5E4D6E]">
                Atur durasi peminjaman, batas buku aktif, perpanjangan, serta jadwal pengiriman
                pengingat sebelum jatuh tempo.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="pol-days" className="text-xs font-medium text-[#4A385C]">
                  Durasi Peminjaman Standar (Hari)
                </label>
                <input
                  id="pol-days"
                  type="number"
                  min={1}
                  max={90}
                  value={policyForm.defaultLoanDays}
                  onChange={(e) =>
                    setPolicyForm((p) => ({ ...p, defaultLoanDays: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="pol-maxbooks" className="text-xs font-medium text-[#4A385C]">
                  Maksimal Buku Aktif per Anggota
                </label>
                <input
                  id="pol-maxbooks"
                  type="number"
                  min={1}
                  max={50}
                  value={policyForm.maxBooksPerMember}
                  onChange={(e) =>
                    setPolicyForm((p) => ({ ...p, maxBooksPerMember: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="pol-maxrenew" className="text-xs font-medium text-[#4A385C]">
                  Maksimal Kali Perpanjangan
                </label>
                <input
                  id="pol-maxrenew"
                  type="number"
                  min={0}
                  max={10}
                  value={policyForm.maxRenewals}
                  onChange={(e) =>
                    setPolicyForm((p) => ({ ...p, maxRenewals: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="pol-renewdays" className="text-xs font-medium text-[#4A385C]">
                  Tambahan Hari per Perpanjangan
                </label>
                <input
                  id="pol-renewdays"
                  type="number"
                  min={1}
                  max={30}
                  value={policyForm.renewalDays}
                  onChange={(e) =>
                    setPolicyForm((p) => ({ ...p, renewalDays: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>
            </div>

            <div className="bg-[#F8F3F0] border border-[#E5D9EC] rounded-lg p-4 space-y-3">
              <p className="text-xs font-medium text-[#2A173B]">
                Konfigurasi Notifikasi Jatuh Tempo Otomatis
              </p>
              <div className="space-y-1">
                <label htmlFor="pol-remdays" className="text-xs text-[#4A385C]">
                  Kirim Pengingat Berapa Hari Sebelum Jatuh Tempo
                </label>
                <input
                  id="pol-remdays"
                  type="number"
                  min={1}
                  max={14}
                  value={policyForm.reminderDaysBeforeDue ?? 2}
                  onChange={(e) =>
                    setPolicyForm((p) => ({
                      ...p,
                      reminderDaysBeforeDue: Number(e.target.value),
                    }))
                  }
                  className="w-32 px-3 py-1.5 bg-white border border-[#DDD0E6] rounded text-sm font-mono"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#2A173B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={policyForm.enableDueReminders !== false}
                  onChange={(e) =>
                    setPolicyForm((p) => ({ ...p, enableDueReminders: e.target.checked }))
                  }
                  className="accent-[#48246A]"
                />
                Aktifkan pengingat otomatis sebelum tanggal jatuh tempo
              </label>
              <label className="flex items-center gap-2 text-xs text-[#2A173B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={policyForm.enableOverdueAlerts !== false}
                  onChange={(e) =>
                    setPolicyForm((p) => ({ ...p, enableOverdueAlerts: e.target.checked }))
                  }
                  className="accent-[#48246A]"
                />
                Aktifkan peringatan keterlambatan (berhenti otomatis saat buku dikembalikan)
              </label>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={savingPolicy}
                className="px-5 py-2.5 bg-[#48246A] text-white text-sm font-medium rounded-lg hover:bg-[#371A53] disabled:opacity-50 cursor-pointer"
              >
                {savingPolicy ? 'Menyimpan...' : 'Simpan Kebijakan'}
              </button>
              <button
                type="button"
                disabled={runningSweep}
                onClick={() => void handleRunReminderSweep()}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#F3EBF8] border border-[#DDD0E6] text-[#2A173B] text-xs font-medium rounded-lg hover:bg-[#E6D9F0] disabled:opacity-50 cursor-pointer"
              >
                <BellRing className="w-4 h-4 text-[#8F6314]" />
                {runningSweep ? 'Memindai...' : 'Jalankan Pengingat Sekarang'}
              </button>
            </div>
          </form>

          <form
            onSubmit={handleSendBroadcast}
            className="lg:col-span-6 bg-white border border-[#E5D9EC] rounded-xl p-6 space-y-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#48246A]">
                <Megaphone className="w-4 h-4" />
                <span className="text-xs uppercase tracking-wider font-medium">
                  Pengumuman Resmi Admin
                </span>
              </div>
              <h2 className="font-display text-xl font-semibold text-[#2A173B]">
                Kirim Pengumuman ke Anggota
              </h2>
              <p className="text-sm text-[#5E4D6E]">
                Siarkan pemberitahuan resmi mengenai kurasi baru, perawatan sistem, atau jadwal
                perpustakaan langsung ke Notification Center anggota.
              </p>
            </div>

            <div className="space-y-1">
              <label htmlFor="bc-target" className="text-xs font-medium text-[#4A385C]">
                Penerima
              </label>
              <select
                id="bc-target"
                value={broadcastTarget}
                onChange={(e) => setBroadcastTarget(e.target.value)}
                className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
              >
                <option value="all">Seluruh Anggota Aktif ({users.filter((u) => u.isActive).length} akun)</option>
                {users.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.displayName} (@{u.username})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="bc-title" className="text-xs font-medium text-[#4A385C]">
                Judul Pengumuman
              </label>
              <input
                id="bc-title"
                type="text"
                required
                value={broadcastTitle}
                onChange={(e) => setBroadcastTitle(e.target.value)}
                placeholder="Pembaruan Koleksi Sastra Bulan Ini"
                className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="bc-msg" className="text-xs font-medium text-[#4A385C]">
                Isi Pesan
              </label>
              <textarea
                id="bc-msg"
                rows={4}
                required
                value={broadcastMessage}
                onChange={(e) => setBroadcastMessage(e.target.value)}
                placeholder="Sampaikan informasi penting kepada pembaca..."
                className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={sendingBroadcast}
              className="px-5 py-2.5 bg-[#48246A] text-white text-sm font-medium rounded-lg hover:bg-[#371A53] disabled:opacity-50 cursor-pointer"
            >
              {sendingBroadcast ? 'Mengirim...' : 'Kirim Pengumuman'}
            </button>
          </form>
        </div>
      )}

      {tab === 'members' && (
        <div className="bg-white border border-[#E5D9EC] rounded-xl p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#2A173B]">
            Direktori Anggota & Kontrol Peran (RBAC)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E5D9EC] text-xs text-[#655576]">
                  <th className="py-2 pr-4">Anggota</th>
                  <th className="py-2 pr-4">Username</th>
                  <th className="py-2 pr-4">Peran Saat Ini</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Ubah Peran / Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5D9EC]">
                {users.map((u) => (
                  <tr key={u.uid}>
                    <td className="py-3 pr-4 font-medium text-[#2A173B]">{u.displayName}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-[#5E4D6E]">@{u.username}</td>
                    <td className="py-3 pr-4 text-xs text-[#48246A] font-medium">{u.role}</td>
                    <td className="py-3 pr-4 text-xs text-[#5E4D6E]">
                      {u.isActive ? 'Aktif' : 'Dinonaktifkan'}
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Peran untuk ${u.username}`}
                          value={u.role}
                          onChange={(e) =>
                            handleRoleChange(u.uid, e.target.value as PersistedRole, u.isActive)
                          }
                          className="px-2.5 py-1.5 bg-[#F8F3F0] border border-[#DDD0E6] rounded text-xs"
                        >
                          <option value="member">member</option>
                          <option value="member_author">member_author</option>
                          <option value="owner">owner</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleRoleChange(u.uid, u.role, !u.isActive)}
                          className="px-2.5 py-1.5 bg-[#F3EBF8] text-xs rounded hover:bg-[#E6D9F0] cursor-pointer"
                        >
                          {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'loans' && (
        <div className="bg-white border border-[#E5D9EC] rounded-xl p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#2A173B]">
            Log Peminjaman, Pengembalian & Persetujuan Perpanjangan
          </h2>
          {loans.length === 0 ? (
            <p className="text-sm text-[#655576]">Belum ada catatan peminjaman aktif.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E5D9EC] text-xs text-[#655576]">
                    <th className="py-2 pr-4">ID Transaksi</th>
                    <th className="py-2 pr-4">Judul Buku</th>
                    <th className="py-2 pr-4">ID Anggota</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5D9EC]">
                  {loans.map((l) => (
                    <tr key={l.id}>
                      <td className="py-3 pr-4 font-mono text-xs text-[#655576]">{l.transactionId}</td>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-[#2A173B]">{l.bookTitle}</p>
                        {l.renewalStatus === 'pending' && (
                          <p className="text-xs text-[#8F6314]">
                            Permintaan perpanjangan: {l.renewalReason || 'Butuh waktu baca tambahan'}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-[#655576]">{l.userId}</td>
                      <td className="py-3 pr-4 text-xs text-[#48246A]">
                        {l.status === 'active' ? 'Dipinjam' : 'Dikembalikan'}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {l.status === 'active' && l.renewalStatus === 'pending' && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  await decideLoanRenewalByOwner(l, 'approved');
                                  await loadOwnerData();
                                  setNotice('Permintaan perpanjangan disetujui.');
                                }}
                                className="px-2.5 py-1 bg-[#F3EBF8] text-[#48246A] border border-[#D4BEE4] text-xs rounded cursor-pointer"
                              >
                                Setujui Perpanjang
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await decideLoanRenewalByOwner(l, 'rejected');
                                  await loadOwnerData();
                                  setNotice('Permintaan perpanjangan ditolak.');
                                }}
                                className="px-2.5 py-1 bg-[#FDF2F0] text-[#8C2D19] border border-[#E8C5BE] text-xs rounded cursor-pointer"
                              >
                                Tolak
                              </button>
                            </>
                          )}
                          {l.status === 'active' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await returnLoanRecord(l);
                                await Promise.all([loadOwnerData(), onRefreshBooks()]);
                                setNotice('Peminjaman ditandai selesai dan kuota dikembalikan.');
                              }}
                              className="px-3 py-1 bg-[#48246A] text-white text-xs rounded cursor-pointer"
                            >
                              Tandai Kembali
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'moderation' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5D9EC] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#2A173B]">
              Moderasi Karya Member Author ({contributions.length})
            </h2>
            {contributions.length === 0 ? (
              <p className="text-sm text-[#655576]">Tidak ada kiriman karya untuk dimoderasi.</p>
            ) : (
              <ul className="divide-y divide-[#E5D9EC]">
                {contributions.map((c) => (
                  <li key={c.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="font-medium text-sm text-[#2A173B]">
                        {c.title} — <span className="text-[#5E4D6E]">{c.authorName}</span>
                      </p>
                      <p className="text-xs text-[#655576]">
                        {CATEGORY_LABELS[c.category]} · {c.genre} · {c.language || 'Bahasa Indonesia'} · Status:{' '}
                        {c.status}
                      </p>
                      {c.pdfStoragePath && (
                        <p className="text-[11px] font-mono text-[#48246A]">
                          Lampiran: {c.pdfStoragePath}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await moderateContributionByOwner(
                            c.id,
                            'approved',
                            'Disetujui kurator untuk diterbitkan.',
                            c.authorUid,
                            c.title
                          );
                          await loadOwnerData();
                          setNotice(`Karya "${c.title}" disetujui.`);
                        }}
                        className="px-3 py-1.5 bg-[#48246A] text-white text-xs rounded cursor-pointer"
                      >
                        Setujui
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await moderateContributionByOwner(
                            c.id,
                            'revision_requested',
                            'Mohon lengkapi sinopsis atau naskah bab.',
                            c.authorUid,
                            c.title
                          );
                          await loadOwnerData();
                          setNotice(`Revisi diminta untuk "${c.title}".`);
                        }}
                        className="px-3 py-1.5 bg-[#F3EBF8] text-[#2A173B] text-xs rounded cursor-pointer"
                      >
                        Minta Revisi
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await moderateContributionByOwner(
                            c.id,
                            'rejected',
                            'Belum sesuai kriteria kurasi.',
                            c.authorUid,
                            c.title
                          );
                          await loadOwnerData();
                          setNotice(`Karya "${c.title}" ditolak.`);
                        }}
                        className="px-3 py-1.5 bg-[#FDF2F0] text-[#8C2D19] text-xs rounded cursor-pointer"
                      >
                        Tolak
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E5D9EC] rounded-xl p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-[#2A173B]">
                Moderasi Terjemahan ({translations.length})
              </h3>
              {translations.length === 0 ? (
                <p className="text-sm text-[#655576]">Belum ada terjemahan masuk.</p>
              ) : (
                <ul className="divide-y divide-[#E5D9EC]">
                  {translations.map((tr) => (
                    <li key={tr.id} className="py-3 space-y-2">
                      <p className="text-sm font-medium text-[#2A173B]">
                        {tr.bookTitle} (Bab {tr.chapterNumber}: {tr.sourceLanguage || 'Asli'} →{' '}
                        {tr.targetLanguage})
                      </p>
                      <p className="text-xs text-[#655576]">
                        Oleh {tr.authorName} · Status: {tr.status}
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await moderateTranslationByOwner(
                              tr.id,
                              'approved',
                              'Terjemahan diterima.',
                              tr.authorUid,
                              tr.bookTitle
                            );
                            await loadOwnerData();
                          }}
                          className="px-3 py-1 bg-[#48246A] text-white text-xs rounded cursor-pointer"
                        >
                          Setujui
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await moderateTranslationByOwner(
                              tr.id,
                              'rejected',
                              'Perlu perbaikan terjemahan.',
                              tr.authorUid,
                              tr.bookTitle
                            );
                            await loadOwnerData();
                          }}
                          className="px-3 py-1 bg-[#FDF2F0] text-[#8C2D19] text-xs rounded cursor-pointer"
                        >
                          Tolak
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white border border-[#E5D9EC] rounded-xl p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-[#2A173B]">
                Moderasi Rekaman Suara ({voices.length})
              </h3>
              {voices.length === 0 ? (
                <p className="text-sm text-[#655576]">Belum ada rekaman suara masuk.</p>
              ) : (
                <ul className="divide-y divide-[#E5D9EC]">
                  {voices.map((v) => (
                    <li key={v.id} className="py-3 space-y-2">
                      <p className="text-sm font-medium text-[#2A173B]">
                        {v.bookTitle} (Bab {v.chapterNumber}) — {v.voiceActorName || v.authorName}
                      </p>
                      <p className="text-xs font-mono text-[#655576]">
                        {v.audioStoragePath} · {v.consentGranted ? 'Izin Sah' : 'Tanpa Izin'} · Status:{' '}
                        {v.status}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleTogglePreviewVoice(v)}
                          className="px-2.5 py-1 bg-[#F3EBF8] text-[#2A173B] text-xs rounded cursor-pointer"
                        >
                          {previewVoiceId === v.id ? 'Tutup Audio' : 'Pratinjau Audio'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await moderateVoiceRecordingByOwner(
                              v.id,
                              'approved',
                              'Audio disetujui dan diaktifkan untuk pembaca.',
                              v.authorUid,
                              v.bookTitle
                            );
                            await loadOwnerData();
                          }}
                          className="px-3 py-1 bg-[#48246A] text-white text-xs rounded cursor-pointer"
                        >
                          Setujui & Aktifkan
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await moderateVoiceRecordingByOwner(
                              v.id,
                              'rejected',
                              'Kualitas audio kurang jernih.',
                              v.authorUid,
                              v.bookTitle
                            );
                            await loadOwnerData();
                          }}
                          className="px-3 py-1 bg-[#FDF2F0] text-[#8C2D19] text-xs rounded cursor-pointer"
                        >
                          Tolak
                        </button>
                      </div>
                      {previewVoiceId === v.id && previewAudioUrl && (
                        <audio controls autoPlay src={previewAudioUrl} className="w-full h-9" />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
