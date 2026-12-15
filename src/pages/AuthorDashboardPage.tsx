import { useCallback, useEffect, useState } from 'react';
import { BookPlus, Edit3, ImagePlus, Languages, Mic, Play, Square, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchAuthorContributions,
  fetchTranslations,
  fetchVoiceRecordings,
  submitAuthorContribution,
  submitTranslation,
  submitVoiceRecording,
  updateAuthorContributionByAuthor,
  updateTranslationByAuthor,
  updateVoiceRecordingByAuthor,
} from '../services/firestoreService';
import {
  fetchProtectedAudioBlobUrl,
  uploadAuthorContributionFile,
  uploadVoiceAudioFile,
} from '../services/storageAndApiService';
import {
  CATEGORY_LABELS,
  type AuthorContribution,
  type BookCategory,
  type CollectionItem,
  type TranslationSubmission,
  type VoiceRecordingSubmission,
} from '../types/library';
import { sanitizeSlugId } from '../utils/catalogLogic';

interface AuthorDashboardPageProps {
  books: CollectionItem[];
}

type AuthorTab = 'works' | 'translations' | 'voices';

const STATUS_LABELS: Record<string, string> = {
  pending: 'Menunggu Moderasi',
  revision_requested: 'Perlu Revisi',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  draft: 'Draf',
  submitted: 'Diajukan untuk Moderasi',
};

const LANGUAGE_OPTIONS = [
  'Bahasa Indonesia',
  'English',
  'Bahasa Melayu',
  'Bahasa Jawa',
  'Bahasa Sunda',
  'Jepang',
  'Arab',
];

export function AuthorDashboardPage({ books }: AuthorDashboardPageProps) {
  const { profile, role } = useAuth();
  const [tab, setTab] = useState<AuthorTab>('works');
  const [contributions, setContributions] = useState<AuthorContribution[]>([]);
  const [translations, setTranslations] = useState<TranslationSubmission[]>([]);
  const [voices, setVoices] = useState<VoiceRecordingSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Work create/edit form
  const [editingWorkId, setEditingWorkId] = useState<string | null>(null);
  const [workTitle, setWorkTitle] = useState('');
  const [workCategory, setWorkCategory] = useState<BookCategory>('e-novel');
  const [workGenre, setWorkGenre] = useState('');
  const [workLanguage, setWorkLanguage] = useState('Bahasa Indonesia');
  const [workSynopsis, setWorkSynopsis] = useState('');
  const [workExcerpt, setWorkExcerpt] = useState('');
  const [workPdfPath, setWorkPdfPath] = useState('');
  const [workCoverPath, setWorkCoverPath] = useState('');
  const [uploadingWorkKind, setUploadingWorkKind] = useState<'pdf' | 'cover' | null>(null);

  // Translation create/edit form
  const [editingTrId, setEditingTrId] = useState<string | null>(null);
  const [trBookId, setTrBookId] = useState(books[0]?.id || '');
  const [trSourceLang, setTrSourceLang] = useState('Bahasa Indonesia');
  const [trLang, setTrLang] = useState('English');
  const [trChapter, setTrChapter] = useState(1);
  const [trText, setTrText] = useState('');
  const [trStatus, setTrStatus] = useState<'draft' | 'submitted'>('submitted');

  // Voice create/edit form
  const [editingVoiceId, setEditingVoiceId] = useState<string | null>(null);
  const [vBookId, setVBookId] = useState(books[0]?.id || '');
  const [vActorName, setVActorName] = useState('');
  const [vLanguage, setVLanguage] = useState('Bahasa Indonesia');
  const [vChapter, setVChapter] = useState(1);
  const [vPageStart, setVPageStart] = useState(1);
  const [vPageEnd, setVPageEnd] = useState(15);
  const [vDuration, setVDuration] = useState(180);
  const [vPath, setVPath] = useState('');
  const [vNotes, setVNotes] = useState('');
  const [vConsentGranted, setVConsentGranted] = useState(false);
  const [vConsentNotes, setVConsentNotes] = useState(
    'Saya mengizinkan rekaman suara ini digunakan pada fitur aksesibilitas pembaca Perpustakaan Meliorema.'
  );
  const [uploadingAudio, setUploadingAudio] = useState(false);

  // Audio preview state
  const [previewAudioUrl, setPreviewAudioUrl] = useState<string | null>(null);
  const [previewVoiceId, setPreviewVoiceId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const [c, t, v] = await Promise.all([
        fetchAuthorContributions(profile.uid, role === 'owner'),
        fetchTranslations(profile.uid, role === 'owner'),
        fetchVoiceRecordings(profile.uid, role === 'owner'),
      ]);
      // Member Author strictly views & manages own contributions
      setContributions(role === 'owner' ? c : c.filter((item) => item.authorUid === profile.uid));
      setTranslations(role === 'owner' ? t : t.filter((item) => item.authorUid === profile.uid));
      setVoices(role === 'owner' ? v : v.filter((item) => item.authorUid === profile.uid));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat daftar kontribusi.');
    } finally {
      setLoading(false);
    }
  }, [profile, role]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!trBookId && books[0]?.id) {
      setTrBookId(books[0].id);
      setTrSourceLang(books[0].language || 'Bahasa Indonesia');
    }
    if (!vBookId && books[0]?.id) {
      setVBookId(books[0].id);
    }
  }, [books, trBookId, vBookId]);

  useEffect(() => {
    if (profile && !vActorName) {
      setVActorName(profile.displayName);
    }
  }, [profile, vActorName]);

  useEffect(() => {
    return () => {
      if (previewAudioUrl) URL.revokeObjectURL(previewAudioUrl);
    };
  }, [previewAudioUrl]);

  if (!profile) return null;

  const resetWorkForm = () => {
    setEditingWorkId(null);
    setWorkTitle('');
    setWorkCategory('e-novel');
    setWorkGenre('');
    setWorkLanguage('Bahasa Indonesia');
    setWorkSynopsis('');
    setWorkExcerpt('');
    setWorkPdfPath('');
    setWorkCoverPath('');
  };

  const resetTrForm = () => {
    setEditingTrId(null);
    setTrText('');
    setTrStatus('submitted');
    setTrChapter(1);
  };

  const resetVoiceForm = () => {
    setEditingVoiceId(null);
    setVPath('');
    setVNotes('');
    setVConsentGranted(false);
    setVChapter(1);
    setVPageStart(1);
    setVPageEnd(15);
  };

  const handleUploadWorkAsset = async (file: File | undefined, kind: 'pdf' | 'cover') => {
    if (!file) return;
    setUploadingWorkKind(kind);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const slug = sanitizeSlugId(workTitle || 'karya-author') || 'karya';
      const uploaded = await uploadAuthorContributionFile(file, kind, slug);
      if (kind === 'pdf') {
        setWorkPdfPath(uploaded.storagePath);
        setFeedback(`Berkas naskah PDF "${file.name}" berhasil diunggah.`);
      } else {
        setWorkCoverPath(uploaded.storagePath);
        setFeedback(`Sampul karya "${file.name}" berhasil diunggah.`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah berkas karya.');
    } finally {
      setUploadingWorkKind(null);
    }
  };

  const handleUploadVoiceFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadingAudio(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      // Auto-detect duration via temporary audio element
      const localObj = URL.createObjectURL(file);
      const probe = new Audio(localObj);
      probe.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(probe.duration) && probe.duration > 0) {
          setVDuration(Math.max(1, Math.round(probe.duration)));
        }
        URL.revokeObjectURL(localObj);
      });

      const uploaded = await uploadVoiceAudioFile(file, vBookId || 'narasi');
      setVPath(uploaded.storagePath);
      setFeedback(`Rekaman suara "${file.name}" (${Math.round(uploaded.byteSize / 1024)} KB) berhasil diunggah.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah berkas audio.');
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleSubmitWork = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setErrorMsg(null);
    try {
      if (editingWorkId) {
        await updateAuthorContributionByAuthor(editingWorkId, {
          title: workTitle,
          category: workCategory,
          genre: workGenre,
          language: workLanguage,
          synopsis: workSynopsis,
          manuscriptExcerpt: workExcerpt,
          pdfStoragePath: workPdfPath,
          coverStoragePath: workCoverPath,
        });
        setFeedback('Perubahan naskah karya berhasil disimpan dan dikirim ulang untuk moderasi.');
      } else {
        await submitAuthorContribution(profile.uid, profile.displayName, {
          title: workTitle,
          category: workCategory,
          genre: workGenre,
          language: workLanguage,
          synopsis: workSynopsis,
          manuscriptExcerpt: workExcerpt,
          pdfStoragePath: workPdfPath,
          coverStoragePath: workCoverPath,
        });
        setFeedback('Karya baru berhasil dikirim ke antrean moderasi Owner.');
      }
      resetWorkForm();
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim karya.');
    }
  };

  const handleSubmitTranslation = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setErrorMsg(null);
    const book = books.find((b) => b.id === trBookId);
    if (!book) {
      setErrorMsg('Pilih buku referensi terlebih dahulu.');
      return;
    }
    if (trSourceLang.trim().toLowerCase() === trLang.trim().toLowerCase()) {
      setErrorMsg('Bahasa sumber dan bahasa tujuan tidak boleh sama.');
      return;
    }
    try {
      if (editingTrId) {
        await updateTranslationByAuthor(editingTrId, {
          sourceLanguage: trSourceLang,
          targetLanguage: trLang,
          chapterNumber: trChapter,
          translatedText: trText,
          status: trStatus,
        });
        setFeedback('Perubahan terjemahan berhasil diperbarui.');
      } else {
        await submitTranslation(profile.uid, profile.displayName, {
          bookId: book.id,
          bookTitle: book.title,
          sourceLanguage: trSourceLang,
          targetLanguage: trLang,
          chapterNumber: trChapter,
          translatedText: trText,
          status: trStatus,
        });
        setFeedback('Kontribusi terjemahan berhasil disimpan.');
      }
      resetTrForm();
      await loadAll();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan terjemahan. Pastikan buku sudah disinkronkan ke Firestore.'
      );
    }
  };

  const handleSubmitVoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setErrorMsg(null);
    const book = books.find((b) => b.id === vBookId);
    if (!book) {
      setErrorMsg('Pilih buku referensi terlebih dahulu.');
      return;
    }
    if (!vPath.trim()) {
      setErrorMsg('Unggah berkas rekaman audio terlebih dahulu.');
      return;
    }
    if (!vConsentGranted) {
      setErrorMsg('Centang persetujuan penggunaan suara sebelum mengirim kontribusi.');
      return;
    }
    try {
      if (editingVoiceId) {
        await updateVoiceRecordingByAuthor(editingVoiceId, {
          voiceActorName: vActorName || profile.displayName,
          language: vLanguage,
          chapterNumber: vChapter,
          pageStart: vPageStart,
          pageEnd: vPageEnd,
          durationSeconds: vDuration,
          audioStoragePath: vPath,
          voiceNotes: vNotes,
          consentNotes: vConsentNotes,
        });
        setFeedback('Perubahan rekaman suara berhasil diperbarui.');
      } else {
        await submitVoiceRecording(profile.uid, profile.displayName, {
          voiceActorName: vActorName || profile.displayName,
          language: vLanguage,
          bookId: book.id,
          bookTitle: book.title,
          chapterNumber: vChapter,
          pageStart: vPageStart,
          pageEnd: vPageEnd,
          durationSeconds: vDuration,
          audioStoragePath: vPath,
          voiceNotes: vNotes,
          consentGranted: true,
          consentNotes: vConsentNotes,
        });
        setFeedback('Rekaman suara berhasil diajukan untuk moderasi Owner.');
      }
      resetVoiceForm();
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim rekaman suara.');
    }
  };

  const handleTogglePreview = async (voice: VoiceRecordingSubmission) => {
    if (previewVoiceId === voice.id) {
      if (previewAudioUrl) URL.revokeObjectURL(previewAudioUrl);
      setPreviewAudioUrl(null);
      setPreviewVoiceId(null);
      return;
    }
    try {
      if (previewAudioUrl) URL.revokeObjectURL(previewAudioUrl);
      const url = await fetchProtectedAudioBlobUrl(voice.audioStoragePath, voice.bookId);
      setPreviewAudioUrl(url);
      setPreviewVoiceId(voice.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memutar pratinjau rekaman.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      <div className="border-b border-[#E5D9EC] pb-6 space-y-2">
        <p className="text-xs uppercase tracking-widest text-[#48246A]">
          Studio Kontributor · Member Author
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#2A173B]">
          Dashboard Member Author
        </h1>
        <p className="text-sm text-[#5E4D6E] max-w-2xl">
          Unggah dan perbarui karya orisinal beserta PDF/sampul, hubungkan terjemahan lintas
          bahasa dengan karya asli, sumbangkan rekaman suara berizin, dan pantau moderasi Owner.
        </p>
      </div>

      {/* Tab selector */}
      <div className="flex flex-wrap gap-2 bg-[#F3EBF8] p-1.5 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setTab('works')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
            tab === 'works' ? 'bg-white text-[#2A173B] shadow-sm' : 'text-[#5E4D6E]'
          }`}
        >
          <BookPlus className="w-4 h-4" />
          Karya Saya ({contributions.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('translations')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
            tab === 'translations' ? 'bg-white text-[#2A173B] shadow-sm' : 'text-[#5E4D6E]'
          }`}
        >
          <Languages className="w-4 h-4" />
          Terjemahan ({translations.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('voices')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
            tab === 'voices' ? 'bg-white text-[#2A173B] shadow-sm' : 'text-[#5E4D6E]'
          }`}
        >
          <Mic className="w-4 h-4" />
          Sumbang Suara ({voices.length})
        </button>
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

      {tab === 'works' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSubmitWork}
            className="lg:col-span-6 bg-white border border-[#E5D9EC] rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[#2A173B]">
                {editingWorkId ? 'Perbarui Naskah Karya' : 'Ajukan Karya Baru'}
              </h2>
              {editingWorkId && (
                <button
                  type="button"
                  onClick={resetWorkForm}
                  className="text-xs text-[#655576] hover:text-[#2A173B] underline cursor-pointer"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="work-title" className="block text-xs font-medium text-[#4A385C]">
                Judul Karya
              </label>
              <input
                id="work-title"
                type="text"
                required
                value={workTitle}
                onChange={(e) => setWorkTitle(e.target.value)}
                className="w-full px-3.5 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="work-cat" className="block text-xs font-medium text-[#4A385C]">
                  Kategori
                </label>
                <select
                  id="work-cat"
                  value={workCategory}
                  onChange={(e) => setWorkCategory(e.target.value as BookCategory)}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
                >
                  <option value="e-novel">E-Novel</option>
                  <option value="meta-pop">Novel Meta Pop</option>
                  <option value="komik">Komik</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="work-genre" className="block text-xs font-medium text-[#4A385C]">
                  Genre
                </label>
                <input
                  id="work-genre"
                  type="text"
                  required
                  value={workGenre}
                  onChange={(e) => setWorkGenre(e.target.value)}
                  placeholder="Sastra Kontemporer"
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="work-lang" className="block text-xs font-medium text-[#4A385C]">
                  Bahasa Karya
                </label>
                <select
                  id="work-lang"
                  value={workLanguage}
                  onChange={(e) => setWorkLanguage(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
                >
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="work-synopsis" className="block text-xs font-medium text-[#4A385C]">
                Sinopsis (min. 10 karakter)
              </label>
              <textarea
                id="work-synopsis"
                rows={3}
                required
                minLength={10}
                value={workSynopsis}
                onChange={(e) => setWorkSynopsis(e.target.value)}
                className="w-full px-3.5 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="work-excerpt" className="block text-xs font-medium text-[#4A385C]">
                Cuplikan Naskah Bab Pembuka
              </label>
              <textarea
                id="work-excerpt"
                rows={4}
                required
                minLength={10}
                value={workExcerpt}
                onChange={(e) => setWorkExcerpt(e.target.value)}
                className="w-full px-3.5 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
              />
            </div>

            <div className="bg-[#F8F3F0] border border-[#E5D9EC] rounded-lg p-3.5 space-y-3">
              <p className="text-xs font-medium text-[#2A173B]">
                Unggah Berkas Naskah & Sampul Karya
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center justify-center gap-2 px-3 py-2 bg-white border border-[#DDD0E6] rounded-lg text-xs font-medium text-[#48246A] hover:bg-[#F3EBF8] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {uploadingWorkKind === 'pdf' ? 'Mengunggah PDF...' : 'Unggah Naskah PDF'}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf"
                    disabled={uploadingWorkKind !== null}
                    onChange={(e) => void handleUploadWorkAsset(e.target.files?.[0], 'pdf')}
                    className="hidden"
                  />
                </label>
                <label className="flex items-center justify-center gap-2 px-3 py-2 bg-white border border-[#DDD0E6] rounded-lg text-xs font-medium text-[#48246A] hover:bg-[#F3EBF8] cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>
                    {uploadingWorkKind === 'cover' ? 'Mengunggah Sampul...' : 'Unggah Sampul'}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploadingWorkKind !== null}
                    onChange={(e) => void handleUploadWorkAsset(e.target.files?.[0], 'cover')}
                    className="hidden"
                  />
                </label>
              </div>
              {workPdfPath && (
                <p className="text-[11px] font-mono text-[#48246A] truncate">
                  PDF terlampir: {workPdfPath}
                </p>
              )}
              {workCoverPath && (
                <p className="text-[11px] font-mono text-[#48246A] truncate">
                  Sampul terlampir: {workCoverPath}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={uploadingWorkKind !== null}
              className="px-5 py-2.5 bg-[#48246A] text-white text-sm font-medium rounded-lg hover:bg-[#371A53] disabled:opacity-50 cursor-pointer"
            >
              {editingWorkId ? 'Simpan Perubahan Karya' : 'Kirim untuk Moderasi'}
            </button>
          </form>

          <div className="lg:col-span-6 bg-white border border-[#E5D9EC] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#2A173B]">
              Status Moderasi Karya Saya
            </h2>
            {loading ? (
              <p className="text-sm text-[#655576]">Memuat riwayat pengajuan...</p>
            ) : contributions.length === 0 ? (
              <p className="text-sm text-[#655576]">Belum ada karya yang diajukan.</p>
            ) : (
              <ul className="divide-y divide-[#E5D9EC]">
                {contributions.map((item) => {
                  const canEdit =
                    item.authorUid === profile.uid &&
                    (item.status === 'pending' || item.status === 'revision_requested');
                  return (
                    <li key={item.id} className="py-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-sm text-[#2A173B]">{item.title}</p>
                          <p className="text-xs text-[#655576]">
                            {CATEGORY_LABELS[item.category]} · {item.genre} ·{' '}
                            {item.language || 'Bahasa Indonesia'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-mono text-[#48246A]">
                            {STATUS_LABELS[item.status] || item.status}
                          </span>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingWorkId(item.id);
                                setWorkTitle(item.title);
                                setWorkCategory(item.category);
                                setWorkGenre(item.genre);
                                setWorkLanguage(item.language || 'Bahasa Indonesia');
                                setWorkSynopsis(item.synopsis);
                                setWorkExcerpt(item.manuscriptExcerpt);
                                setWorkPdfPath(item.pdfStoragePath || '');
                                setWorkCoverPath(item.coverStoragePath || '');
                              }}
                              className="p-1.5 text-[#48246A] hover:bg-[#F3EBF8] rounded cursor-pointer"
                              aria-label={`Edit ${item.title}`}
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                      {item.pdfStoragePath && (
                        <p className="text-[11px] font-mono text-[#5E4D6E]">
                          Berkas: {item.pdfStoragePath}
                        </p>
                      )}
                      {item.reviewerNotes && (
                        <p className="text-xs text-[#8F6314] bg-[#F8F3F0] border border-[#E5D9EC] rounded p-2">
                          Catatan Moderator: {item.reviewerNotes}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'translations' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSubmitTranslation}
            className="lg:col-span-6 bg-white border border-[#E5D9EC] rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[#2A173B]">
                {editingTrId ? 'Perbarui Naskah Terjemahan' : 'Kirim Terjemahan Karya'}
              </h2>
              {editingTrId && (
                <button
                  type="button"
                  onClick={resetTrForm}
                  className="text-xs text-[#655576] hover:text-[#2A173B] underline cursor-pointer"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tr-book" className="block text-xs font-medium text-[#4A385C]">
                Hubungkan dengan Karya Asli di Katalog
              </label>
              <select
                id="tr-book"
                disabled={Boolean(editingTrId)}
                value={trBookId}
                onChange={(e) => {
                  setTrBookId(e.target.value);
                  const found = books.find((b) => b.id === e.target.value);
                  if (found?.language) setTrSourceLang(found.language);
                }}
                className="w-full px-3.5 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm disabled:opacity-60"
              >
                {books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} ({b.accessionNumber})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="tr-src-lang" className="block text-xs font-medium text-[#4A385C]">
                  Bahasa Sumber
                </label>
                <select
                  id="tr-src-lang"
                  value={trSourceLang}
                  onChange={(e) => setTrSourceLang(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
                >
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="tr-lang" className="block text-xs font-medium text-[#4A385C]">
                  Bahasa Tujuan
                </label>
                <select
                  id="tr-lang"
                  value={trLang}
                  onChange={(e) => setTrLang(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
                >
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="tr-ch" className="block text-xs font-medium text-[#4A385C]">
                  Nomor Bab
                </label>
                <input
                  id="tr-ch"
                  type="number"
                  min={1}
                  value={trChapter}
                  onChange={(e) => setTrChapter(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tr-text" className="block text-xs font-medium text-[#4A385C]">
                Naskah Terjemahan
              </label>
              <textarea
                id="tr-text"
                rows={5}
                required
                minLength={10}
                value={trText}
                onChange={(e) => setTrText(e.target.value)}
                className="w-full px-3.5 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tr-status" className="block text-xs font-medium text-[#4A385C]">
                Status Pengiriman
              </label>
              <select
                id="tr-status"
                value={trStatus}
                onChange={(e) => setTrStatus(e.target.value as 'draft' | 'submitted')}
                className="w-full px-3.5 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
              >
                <option value="submitted">Ajukan untuk Moderasi Owner</option>
                <option value="draft">Simpan sebagai Draf</option>
              </select>
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 bg-[#48246A] text-white text-sm font-medium rounded-lg hover:bg-[#371A53] cursor-pointer"
            >
              {editingTrId ? 'Perbarui Terjemahan' : 'Simpan Terjemahan'}
            </button>
          </form>

          <div className="lg:col-span-6 bg-white border border-[#E5D9EC] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#2A173B]">
              Daftar Terjemahan Anda
            </h2>
            {translations.length === 0 ? (
              <p className="text-sm text-[#655576]">Belum ada terjemahan tersimpan.</p>
            ) : (
              <ul className="divide-y divide-[#E5D9EC]">
                {translations.map((tr) => {
                  const canEdit =
                    tr.authorUid === profile.uid &&
                    (tr.status === 'draft' || tr.status === 'submitted');
                  return (
                    <li key={tr.id} className="py-4 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-sm text-[#2A173B]">
                            {tr.bookTitle} — Bab {tr.chapterNumber}
                          </p>
                          <p className="text-xs text-[#655576]">
                            {tr.sourceLanguage || 'Bahasa Asli'} → {tr.targetLanguage}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-mono text-[#48246A]">
                            {STATUS_LABELS[tr.status] || tr.status}
                          </span>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTrId(tr.id);
                                setTrBookId(tr.bookId);
                                setTrSourceLang(tr.sourceLanguage || 'Bahasa Indonesia');
                                setTrLang(tr.targetLanguage);
                                setTrChapter(tr.chapterNumber);
                                setTrText(tr.translatedText);
                                setTrStatus(tr.status === 'draft' ? 'draft' : 'submitted');
                              }}
                              className="p-1.5 text-[#48246A] hover:bg-[#F3EBF8] rounded cursor-pointer"
                              aria-label={`Edit terjemahan ${tr.bookTitle}`}
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                      {tr.reviewerNotes && (
                        <p className="text-xs text-[#8F6314] bg-[#F8F3F0] border border-[#E5D9EC] rounded p-2">
                          Catatan Moderator: {tr.reviewerNotes}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'voices' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSubmitVoice}
            className="lg:col-span-6 bg-white border border-[#E5D9EC] rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[#2A173B]">
                {editingVoiceId ? 'Perbarui Rekaman Suara' : 'Sumbang Rekaman Suara'}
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

            <div className="space-y-1.5">
              <label htmlFor="v-book" className="block text-xs font-medium text-[#4A385C]">
                Pilih Karya Katalog
              </label>
              <select
                id="v-book"
                disabled={Boolean(editingVoiceId)}
                value={vBookId}
                onChange={(e) => setVBookId(e.target.value)}
                className="w-full px-3.5 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm disabled:opacity-60"
              >
                {books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} ({b.accessionNumber})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="v-actor" className="block text-xs font-medium text-[#4A385C]">
                  Nama Pengisi Suara
                </label>
                <input
                  id="v-actor"
                  type="text"
                  required
                  value={vActorName}
                  onChange={(e) => setVActorName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="v-lang" className="block text-xs font-medium text-[#4A385C]">
                  Bahasa Narasi
                </label>
                <select
                  id="v-lang"
                  value={vLanguage}
                  onChange={(e) => setVLanguage(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
                >
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="v-ch" className="block text-xs font-medium text-[#4A385C]">
                  Bab
                </label>
                <input
                  id="v-ch"
                  type="number"
                  min={1}
                  value={vChapter}
                  onChange={(e) => setVChapter(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="v-pstart" className="block text-xs font-medium text-[#4A385C]">
                  Hlm. Awal
                </label>
                <input
                  id="v-pstart"
                  type="number"
                  min={1}
                  value={vPageStart}
                  onChange={(e) => setVPageStart(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="v-pend" className="block text-xs font-medium text-[#4A385C]">
                  Hlm. Akhir
                </label>
                <input
                  id="v-pend"
                  type="number"
                  min={1}
                  value={vPageEnd}
                  onChange={(e) => setVPageEnd(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="v-dur" className="block text-xs font-medium text-[#4A385C]">
                  Durasi (dtk)
                </label>
                <input
                  id="v-dur"
                  type="number"
                  min={1}
                  value={vDuration}
                  onChange={(e) => setVDuration(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm font-mono"
                />
              </div>
            </div>

            <div className="bg-[#F8F3F0] border border-[#E5D9EC] rounded-lg p-3.5 space-y-2.5">
              <p className="text-xs font-medium text-[#2A173B]">
                Unggah Berkas Audio Nyata (MP3, WAV, OGG, M4A, WEBM)
              </p>
              <label className="flex items-center justify-center gap-2 px-3 py-2.5 bg-white border border-[#DDD0E6] rounded-lg text-xs font-medium text-[#48246A] hover:bg-[#F3EBF8] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingAudio ? 'Mengunggah Audio...' : 'Pilih Berkas Audio'}</span>
                <input
                  type="file"
                  accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm"
                  disabled={uploadingAudio}
                  onChange={(e) => void handleUploadVoiceFile(e.target.files?.[0])}
                  className="hidden"
                />
              </label>
              {vPath && (
                <p className="text-[11px] font-mono text-[#48246A] truncate">
                  Berkas audio tersimpan: {vPath}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="v-notes" className="block text-xs font-medium text-[#4A385C]">
                Catatan Gaya Narasi
              </label>
              <input
                id="v-notes"
                type="text"
                value={vNotes}
                onChange={(e) => setVNotes(e.target.value)}
                placeholder="Pembacaan tenang dengan jeda dramatis"
                className="w-full px-3.5 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm"
              />
            </div>

            <div className="bg-[#F8F3F0] border border-[#E5D9EC] rounded-lg p-3.5 space-y-2">
              <label className="flex items-start gap-2.5 text-xs text-[#2A173B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={vConsentGranted}
                  onChange={(e) => setVConsentGranted(e.target.checked)}
                  className="mt-0.5 accent-[#48246A]"
                />
                <span>
                  Saya memberikan izin penggunaan rekaman suara ini untuk disiarkan kepada anggota
                  Perpustakaan Meliorema setelah disetujui Owner.
                </span>
              </label>
              <input
                type="text"
                value={vConsentNotes}
                onChange={(e) => setVConsentNotes(e.target.value)}
                placeholder="Catatan izin tambahan"
                className="w-full px-3 py-1.5 bg-white border border-[#DDD0E6] rounded text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={uploadingAudio}
              className="px-5 py-2.5 bg-[#48246A] text-white text-sm font-medium rounded-lg hover:bg-[#371A53] disabled:opacity-50 cursor-pointer"
            >
              {editingVoiceId ? 'Simpan Perubahan Suara' : 'Ajukan Rekaman Suara'}
            </button>
          </form>

          <div className="lg:col-span-6 bg-white border border-[#E5D9EC] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#2A173B]">
              Status Rekaman Suara Anda
            </h2>
            {voices.length === 0 ? (
              <p className="text-sm text-[#655576]">Belum ada rekaman suara yang dikirim.</p>
            ) : (
              <ul className="divide-y divide-[#E5D9EC]">
                {voices.map((v) => {
                  const canEdit = v.authorUid === profile.uid && v.status === 'pending';
                  const isPreviewing = previewVoiceId === v.id;
                  return (
                    <li key={v.id} className="py-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-sm text-[#2A173B]">
                            {v.bookTitle} — Bab {v.chapterNumber} (Hlm. {v.pageStart || 1}–{v.pageEnd || 'akhir'})
                          </p>
                          <p className="text-xs text-[#655576]">
                            Pengisi Suara: {v.voiceActorName || v.authorName} ·{' '}
                            {v.language || 'Bahasa Indonesia'} · {v.durationSeconds} dtk
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-xs font-mono text-[#48246A]">
                            {STATUS_LABELS[v.status] || v.status}
                          </span>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingVoiceId(v.id);
                                setVBookId(v.bookId);
                                setVActorName(v.voiceActorName || v.authorName);
                                setVLanguage(v.language || 'Bahasa Indonesia');
                                setVChapter(v.chapterNumber);
                                setVPageStart(v.pageStart || 1);
                                setVPageEnd(v.pageEnd || 15);
                                setVDuration(v.durationSeconds);
                                setVPath(v.audioStoragePath);
                                setVNotes(v.voiceNotes || '');
                                setVConsentGranted(Boolean(v.consentGranted ?? true));
                                setVConsentNotes(v.consentNotes || '');
                              }}
                              className="p-1.5 text-[#48246A] hover:bg-[#F3EBF8] rounded cursor-pointer"
                              aria-label={`Edit suara ${v.bookTitle}`}
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleTogglePreview(v)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#F3EBF8] text-[#2A173B] text-xs rounded hover:bg-[#E6D9F0] cursor-pointer"
                        >
                          {isPreviewing ? (
                            <>
                              <Square className="w-3 h-3" />
                              Tutup Pratinjau
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3" />
                              Putar Pratinjau
                            </>
                          )}
                        </button>
                        <span className="text-[11px] text-[#48246A]">
                          {v.consentGranted ? 'Izin penggunaan tercatat' : 'Menunggu izin'}
                        </span>
                      </div>
                      {isPreviewing && previewAudioUrl && (
                        <audio controls autoPlay src={previewAudioUrl} className="w-full h-9" />
                      )}
                      {v.reviewerNotes && (
                        <p className="text-xs text-[#8F6314] bg-[#F8F3F0] border border-[#E5D9EC] rounded p-2">
                          Catatan Moderator: {v.reviewerNotes}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
