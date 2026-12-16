import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Accessibility,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Columns2,
  FileScan,
  FileText,
  Headphones,
  Lock,
  Maximize2,
  Mic,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Rows3,
  Sparkles,
  Square,
  UserCheck,
  Volume2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useAccessibility } from '../context/AccessibilityContext';
import { useAuth } from '../context/AuthContext';
import {
  fetchApprovedVoicesForBook,
  saveReadingProgress,
} from '../services/firestoreService';
import {
  fetchProtectedAudioBlobUrl,
  fetchProtectedBookPdfData,
  requestGeminiTtsAudio,
  requestPdfPageOcr,
} from '../services/storageAndApiService';
import {
  CATEGORY_LABELS,
  type CollectionItem,
  type ReadingMode,
  type ReadingProgress,
  type VoiceRecordingSubmission,
} from '../types/library';
import {
  matchApprovedVoicesForBookPage,
  structurePdfTextSegments,
  type TextSpeechSegment,
} from '../utils/reminderAndTtsLogic';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface DigitalReaderPageProps {
  book: CollectionItem;
  initialProgress?: ReadingProgress;
  onExit: () => void;
  onProgressUpdated: () => Promise<void>;
}

type ReaderTheme = 'paper' | 'sepia' | 'night';
type AudioSourceTab = 'meliorema_team' | 'member_author' | 'tts';
type TtsEngine = 'webspeech' | 'gemini';
type PlaybackState = 'idle' | 'loading' | 'playing' | 'paused';

interface PdfPageCanvasProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  onPageVisible?: (pageNumber: number) => void;
}

const GEMINI_VOICES = [
  { id: 'Kore', label: 'Kore (Jelas & Hangat)' },
  { id: 'Zephyr', label: 'Zephyr (Ringan & Cerah)' },
  { id: 'Puck', label: 'Puck (Ekspresif)' },
  { id: 'Charon', label: 'Charon (Tenang & Berat)' },
  { id: 'Fenrir', label: 'Fenrir (Tegas & Dramatis)' },
];

function PdfPageCanvas({ pdfDoc, pageNumber, scale, onPageVisible }: PdfPageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!onPageVisible || !wrapperRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.45) {
            onPageVisible(pageNumber);
          }
        }
      },
      { threshold: [0.45] }
    );
    observer.observe(wrapperRef.current);
    return () => observer.disconnect();
  }, [pageNumber, onPageVisible]);

  useEffect(() => {
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    async function drawPage() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const page = await pdfDoc.getPage(pageNumber);
      if (cancelled) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale });
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      renderTask = page.render({ canvas, canvasContext: ctx, viewport });
      try {
        await renderTask.promise;
      } catch {
        // Cancelled render task when page or zoom changes rapidly
      }
    }

    void drawPage();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // Ignore
        }
      }
    };
  }, [pdfDoc, pageNumber, scale]);

  return (
    <div ref={wrapperRef} className="flex flex-col items-center gap-2">
      <canvas
        ref={canvasRef}
        className="max-w-full h-auto rounded-lg border border-[#DDD0E6] shadow-sm bg-white"
      />
      <span className="font-mono text-[11px] opacity-60 tabular-nums">
        Halaman {pageNumber}
      </span>
    </div>
  );
}

function formatDurationSeconds(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function DigitalReaderPage({
  book,
  initialProgress,
  onExit,
  onProgressUpdated,
}: DigitalReaderPageProps) {
  const { profile } = useAuth();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState<number>(initialProgress?.totalPages || 1);
  const [currentPage, setCurrentPage] = useState<number>(initialProgress?.lastPage || 1);
  const [pageInput, setPageInput] = useState<string>(String(initialProgress?.lastPage || 1));
  const [scale, setScale] = useState<number>(book.category === 'komik' ? 1.15 : 1.1);
  const [readingMode, setReadingMode] = useState<ReadingMode>(
    initialProgress?.readingMode || (book.category === 'komik' ? 'vertical' : 'page')
  );
  const [readerTheme, setReaderTheme] = useState<ReaderTheme>('paper');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<string>('');
  const lastSavedPageRef = useRef<number>(initialProgress?.lastPage || 1);

  // Audio & Accessibility Panel State
  const [audioPanelOpen, setAudioPanelOpen] = useState(false);
  const [sourceTab, setSourceTab] = useState<AudioSourceTab>('tts');
  const [approvedVoices, setApprovedVoices] = useState<VoiceRecordingSubmission[]>([]);
  const [selectedHumanVoiceId, setSelectedHumanVoiceId] = useState<string>('');

  // Text Extraction & OCR State
  const pageTextCacheRef = useRef<
    Map<number, { segments: TextSpeechSegment[]; source: 'pdf' | 'ocr' }>
  >(new Map());
  const [pageSegments, setPageSegments] = useState<TextSpeechSegment[]>([]);
  const [pageTextSource, setPageTextSource] = useState<'pdf' | 'ocr' | 'none'>('none');
  const [extractingText, setExtractingText] = useState(false);
  const [runningOcr, setRunningOcr] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  const { preferences, openAccessibilityCenter } = useAccessibility();
  const [playbackState, setPlaybackState] = useState<PlaybackState>('idle');
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(
    initialProgress?.ttsSpeed ?? preferences.ttsSpeechRate ?? 1
  );
  const [playbackVolume, setPlaybackVolume] = useState<number>(initialProgress?.ttsVolume ?? 0.9);
  const [ttsEngine, setTtsEngine] = useState<TtsEngine>('webspeech');
  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedBrowserVoiceUri, setSelectedBrowserVoiceUri] = useState<string>('');
  const [geminiVoice, setGeminiVoice] = useState<string>('Kore');
  const [activeSegmentIndex, setActiveSegmentIndex] = useState<number>(
    initialProgress?.lastTtsPage === (initialProgress?.lastPage || 1)
      ? initialProgress?.lastTtsIndex ?? 0
      : 0
  );
  const [savedTtsResume, setSavedTtsResume] = useState<{ page: number; index: number } | null>(
    typeof initialProgress?.lastTtsPage === 'number'
      ? {
          page: initialProgress.lastTtsPage,
          index: initialProgress.lastTtsIndex ?? 0,
        }
      : null
  );

  // Media Refs
  const htmlAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioBlobCacheRef = useRef<Map<string, string>>(new Map());
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speechActiveRunRef = useRef<number>(0);
  const playbackSpeedRef = useRef<number>(playbackSpeed);
  const playbackVolumeRef = useRef<number>(playbackVolume);
  const pendingResumeStartRef = useRef<{ page: number; index: number } | null>(null);

  useEffect(() => {
    playbackSpeedRef.current = playbackSpeed;
    if (htmlAudioRef.current) {
      htmlAudioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  useEffect(() => {
    playbackVolumeRef.current = playbackVolume;
    if (htmlAudioRef.current) {
      htmlAudioRef.current.volume = playbackVolume;
    }
  }, [playbackVolume]);

  // Load Browser Web Speech Voices
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setBrowserVoices(list);
      if (list.length > 0 && !selectedBrowserVoiceUri) {
        const prefersEn = book.language.toLowerCase().includes('inggris');
        const preferred =
          list.find((v) =>
            prefersEn ? v.lang.toLowerCase().startsWith('en') : v.lang.toLowerCase().startsWith('id')
          ) ||
          list.find((v) => v.lang.toLowerCase().startsWith('id')) ||
          list[0];
        if (preferred) setSelectedBrowserVoiceUri(preferred.voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [book.language, selectedBrowserVoiceUri]);

  // Load Approved Human Voices for this Book
  useEffect(() => {
    let active = true;
    async function loadVoicesForBook() {
      const list = await fetchApprovedVoicesForBook(book.id);
      if (!active) return;
      if (book.audioStoragePath && !list.some((v) => v.audioStoragePath === book.audioStoragePath)) {
        list.unshift({
          id: 'book-primary-audio',
          authorUid: book.createdBy,
          authorName: 'Tim Audio Meliorema',
          sourceType: 'meliorema_team',
          voiceActorName: 'Tim Narator Resmi Meliorema',
          language: book.language,
          bookId: book.id,
          bookTitle: book.title,
          chapterNumber: 1,
          pageStart: 1,
          pageEnd: book.pageCount,
          durationSeconds: 180,
          audioStoragePath: book.audioStoragePath,
          voiceNotes: 'Narasi resmi yang ditautkan pada koleksi.',
          consentGranted: true,
          isEnabled: true,
          status: 'approved',
        });
      }
      setApprovedVoices(list);
    }
    void loadVoicesForBook();
    return () => {
      active = false;
    };
  }, [book.id, book.audioStoragePath, book.createdBy, book.language, book.pageCount, book.title]);

  const stopAllAudio = useCallback(() => {
    speechActiveRunRef.current += 1;
    if (previewTimerRef.current) {
      clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (htmlAudioRef.current) {
      htmlAudioRef.current.pause();
      htmlAudioRef.current.currentTime = 0;
    }
    setPlaybackState('idle');
  }, []);

  // Cleanup everything on unmount
  useEffect(() => {
    const cache = audioBlobCacheRef.current;
    return () => {
      stopAllAudio();
      for (const url of cache.values()) {
        URL.revokeObjectURL(url);
      }
      cache.clear();
    };
  }, [stopAllAudio]);

  // Load Protected PDF
  useEffect(() => {
    let cancelled = false;
    let loadedTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
    let activeProxy: pdfjsLib.PDFDocumentProxy | null = null;
    pageTextCacheRef.current.clear();

    async function loadProtectedPdf() {
      setLoading(true);
      setAccessError(null);
      try {
        const buffer = await fetchProtectedBookPdfData(book.id);
        if (cancelled) return;
        loadedTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
        const doc = await loadedTask.promise;
        if (cancelled) {
          await doc.cleanup();
          return;
        }
        activeProxy = doc;
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        const restored = Math.max(1, Math.min(doc.numPages, initialProgress?.lastPage || 1));
        setCurrentPage(restored);
        setPageInput(String(restored));
      } catch (err) {
        if (!cancelled) {
          setAccessError(
            err instanceof Error ? err.message : 'Gagal memuat dokumen PDF terlindungi.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadProtectedPdf();

    return () => {
      cancelled = true;
      if (loadedTask) {
        void loadedTask.destroy().catch(() => undefined);
      }
      if (activeProxy) {
        void activeProxy.cleanup().catch(() => undefined);
      }
    };
  }, [book.id]);

  useEffect(() => {
    setPageInput(String(currentPage));
  }, [currentPage]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Structured PDF Text Extraction for Current Page
  useEffect(() => {
    if (!pdfDoc) return;
    let cancelled = false;

    async function extractCurrentPageText() {
      const cached = pageTextCacheRef.current.get(currentPage);
      if (cached) {
        setPageSegments(cached.segments);
        setPageTextSource(cached.segments.length > 0 ? cached.source : 'none');
        return;
      }

      setExtractingText(true);
      try {
        const page = await pdfDoc!.getPage(currentPage);
        if (cancelled) return;
        const textContent = await page.getTextContent();
        if (cancelled) return;

        let combined = '';
        for (const item of textContent.items) {
          if ('str' in item) {
            combined += item.str;
            if ('hasEOL' in item && item.hasEOL) {
              combined += '\n';
            } else {
              combined += ' ';
            }
          }
        }
        const segments = structurePdfTextSegments(combined);
        pageTextCacheRef.current.set(currentPage, { segments, source: 'pdf' });
        if (!cancelled) {
          setPageSegments(segments);
          setPageTextSource(segments.length > 0 ? 'pdf' : 'none');
          if (!pendingResumeStartRef.current) {
            setActiveSegmentIndex(0);
          }
        }
      } catch {
        if (!cancelled) {
          setPageSegments([]);
          setPageTextSource('none');
        }
      } finally {
        if (!cancelled) setExtractingText(false);
      }
    }

    void extractCurrentPageText();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, currentPage]);

  // Persist TTS Position Helper
  const persistTtsBookmark = useCallback(
    async (pageNum: number, segIdx: number) => {
      setSavedTtsResume({ page: pageNum, index: segIdx });
      if (!profile || !pdfDoc || accessError) return;
      try {
        await saveReadingProgress(profile.uid, book, {
          lastPage: currentPage,
          totalPages,
          readingMode,
          minutesIncrement: 0,
          recordActivity: false,
          lastTtsPage: pageNum,
          lastTtsIndex: segIdx,
          ttsSpeed: playbackSpeedRef.current,
          ttsVolume: playbackVolumeRef.current,
        });
        await onProgressUpdated();
      } catch {
        // Non-blocking
      }
    },
    [profile, pdfDoc, accessError, book, currentPage, totalPages, readingMode, onProgressUpdated]
  );

  // Debounced automatic reading progress persistence
  useEffect(() => {
    if (!profile || !pdfDoc || accessError) return;
    const timer = setTimeout(async () => {
      try {
        const delta = Math.max(1, Math.abs(currentPage - lastSavedPageRef.current));
        const shouldLogActivity = currentPage !== lastSavedPageRef.current || currentPage === totalPages;
        await saveReadingProgress(profile.uid, book, {
          lastPage: currentPage,
          totalPages,
          readingMode,
          minutesIncrement: 1,
          recordActivity: shouldLogActivity,
          pagesDelta: delta,
          lastTtsPage: savedTtsResume?.page,
          lastTtsIndex: savedTtsResume?.index,
          ttsSpeed: playbackSpeedRef.current,
          ttsVolume: playbackVolumeRef.current,
        });
        lastSavedPageRef.current = currentPage;
        setSaveStatus(`Tersimpan (Hlm. ${currentPage}/${totalPages})`);
        await onProgressUpdated();
      } catch {
        // Non-blocking save failure
      }
    }, 900);
    return () => clearTimeout(timer);
  }, [profile, pdfDoc, accessError, book, currentPage, totalPages, readingMode, savedTtsResume, onProgressUpdated]);

  const estimatedChapter = Math.max(
    1,
    Math.min(book.totalChapters, Math.ceil((currentPage / Math.max(1, totalPages)) * book.totalChapters))
  );

  const matchedVoices = useMemo(
    () => matchApprovedVoicesForBookPage(approvedVoices, book.id, currentPage, estimatedChapter),
    [approvedVoices, book.id, currentPage, estimatedChapter]
  );

  const activeHumanList =
    sourceTab === 'meliorema_team'
      ? matchedVoices.teamVoices
      : sourceTab === 'member_author'
      ? matchedVoices.contributorVoices
      : [];

  useEffect(() => {
    if (activeHumanList.length > 0 && !activeHumanList.some((v) => v.id === selectedHumanVoiceId)) {
      setSelectedHumanVoiceId(activeHumanList[0].id);
    }
  }, [activeHumanList, selectedHumanVoiceId]);

  const selectedHumanTrack =
    activeHumanList.find((v) => v.id === selectedHumanVoiceId) || activeHumanList[0] || null;

  // OCR Extraction Handler for Scanned PDFs
  const handleRunOcrOnCurrentPage = async () => {
    if (!pdfDoc) return;
    setRunningOcr(true);
    setAudioError(null);
    setAudioNotice(null);
    try {
      const page = await pdfDoc.getPage(currentPage);
      const viewport = page.getViewport({ scale: 1.6 });
      const offscreen = document.createElement('canvas');
      offscreen.width = Math.floor(viewport.width);
      offscreen.height = Math.floor(viewport.height);
      const ctx = offscreen.getContext('2d');
      if (!ctx) throw new Error('Kanvas OCR tidak tersedia pada browser ini.');

      await page.render({ canvas: offscreen, canvasContext: ctx, viewport }).promise;
      const dataUrl = offscreen.toDataURL('image/png');
      const extractedText = await requestPdfPageOcr(book.id, dataUrl, 'image/png', book.language);

      const segments = structurePdfTextSegments(extractedText);
      pageTextCacheRef.current.set(currentPage, { segments, source: 'ocr' });
      setPageSegments(segments);
      setPageTextSource(segments.length > 0 ? 'ocr' : 'none');
      setActiveSegmentIndex(0);
      setAudioNotice(
        `OCR selesai: ${segments.length} segmen teks berhasil diekstrak dari Halaman ${currentPage}.`
      );
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Gagal mengekstrak teks OCR.');
    } finally {
      setRunningOcr(false);
    }
  };

  // Play Web Speech API Segment Queue
  const playWebSpeechFromIndex = useCallback(
    (segments: TextSpeechSegment[], startIdx: number, pageNum: number) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setAudioError('Browser Anda tidak mendukung Web Speech API. Gunakan TTS Gemini atau rekaman manusia.');
        return;
      }
      if (segments.length === 0) {
        setAudioError('Halaman ini belum memiliki teks. Jalankan "Ekstrak Teks (OCR)" untuk PDF hasil scan.');
        return;
      }

      stopAllAudio();
      const runToken = speechActiveRunRef.current;
      const safeStart = Math.max(0, Math.min(segments.length - 1, startIdx));
      setPlaybackState('playing');
      setAudioError(null);

      const speakStep = (idx: number) => {
        if (speechActiveRunRef.current !== runToken) return;
        if (idx >= segments.length) {
          setPlaybackState('idle');
          void persistTtsBookmark(pageNum, 0);
          return;
        }

        setActiveSegmentIndex(idx);
        const seg = segments[idx];
        const utterance = new SpeechSynthesisUtterance(seg.text);
        const matchedVoice = browserVoices.find((v) => v.voiceURI === selectedBrowserVoiceUri);
        if (matchedVoice) {
          utterance.voice = matchedVoice;
          utterance.lang = matchedVoice.lang;
        } else {
          utterance.lang = book.language.toLowerCase().includes('inggris') ? 'en-US' : 'id-ID';
        }
        utterance.rate = playbackSpeedRef.current;
        utterance.volume = playbackVolumeRef.current;

        utterance.onend = () => {
          if (speechActiveRunRef.current !== runToken) return;
          speakStep(idx + 1);
        };
        utterance.onerror = () => {
          if (speechActiveRunRef.current !== runToken) return;
          setPlaybackState('idle');
        };

        window.speechSynthesis.speak(utterance);
      };

      speakStep(safeStart);
    },
    [browserVoices, selectedBrowserVoiceUri, book.language, stopAllAudio, persistTtsBookmark]
  );

  // Trigger Pending Resume after switching page
  useEffect(() => {
    const pending = pendingResumeStartRef.current;
    if (!pending || pending.page !== currentPage || extractingText || pageSegments.length === 0) {
      return;
    }
    pendingResumeStartRef.current = null;
    setActiveSegmentIndex(pending.index);
    if (ttsEngine === 'webspeech') {
      playWebSpeechFromIndex(pageSegments, pending.index, currentPage);
    }
  }, [currentPage, extractingText, pageSegments, ttsEngine, playWebSpeechFromIndex]);

  const playHtmlAudioUrl = async (url: string, previewOnly = false) => {
    stopAllAudio();
    const audio = new Audio(url);
    audio.playbackRate = playbackSpeedRef.current;
    audio.volume = playbackVolumeRef.current;
    htmlAudioRef.current = audio;

    audio.onended = () => {
      setPlaybackState('idle');
    };
    audio.onerror = () => {
      setPlaybackState('idle');
      setAudioError('Gagal memutar berkas audio.');
    };

    setPlaybackState('playing');
    await audio.play();

    if (previewOnly) {
      previewTimerRef.current = setTimeout(() => {
        stopAllAudio();
      }, 5000);
    }
  };

  // Human Recording Controls
  const handlePlayHumanTrack = async (track: VoiceRecordingSubmission, previewOnly = false) => {
    setAudioError(null);
    setAudioNotice(null);
    setPlaybackState('loading');
    try {
      let url = audioBlobCacheRef.current.get(track.audioStoragePath);
      if (!url) {
        url = await fetchProtectedAudioBlobUrl(track.audioStoragePath, book.id);
        audioBlobCacheRef.current.set(track.audioStoragePath, url);
      }
      await playHtmlAudioUrl(url, previewOnly);
      if (previewOnly) {
        setAudioNotice(`Memutar pratinjau 5 detik oleh ${track.voiceActorName || track.authorName}.`);
      }
    } catch (err) {
      setPlaybackState('idle');
      setAudioError(err instanceof Error ? err.message : 'Gagal memuat rekaman suara.');
    }
  };

  // Standard TTS Controls (Web Speech API OR Gemini Neural TTS)
  const handlePlayTts = async (startIdx = activeSegmentIndex, previewOnly = false) => {
    setAudioError(null);
    setAudioNotice(null);

    if (ttsEngine === 'webspeech') {
      if (previewOnly) {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
          setAudioError('Web Speech API tidak tersedia pada browser ini.');
          return;
        }
        stopAllAudio();
        const sample = new SpeechSynthesisUtterance(
          book.language.toLowerCase().includes('inggris')
            ? `Previewing Meliorema digital reader voice for ${book.title}.`
            : `Ini adalah pratinjau suara pembaca digital Perpustakaan Meliorema untuk buku ${book.title}.`
        );
        const matchedVoice = browserVoices.find((v) => v.voiceURI === selectedBrowserVoiceUri);
        if (matchedVoice) {
          sample.voice = matchedVoice;
          sample.lang = matchedVoice.lang;
        }
        sample.rate = playbackSpeedRef.current;
        sample.volume = playbackVolumeRef.current;
        sample.onend = () => setPlaybackState('idle');
        setPlaybackState('playing');
        window.speechSynthesis.speak(sample);
        return;
      }
      playWebSpeechFromIndex(pageSegments, startIdx, currentPage);
      return;
    }

    // Gemini Neural TTS Engine
    const textToSpeak = previewOnly
      ? `Pratinjau suara neural Meliorema untuk koleksi ${book.title}.`
      : pageSegments.slice(startIdx).map((s) => s.text).join(' ').slice(0, 2200);

    if (!textToSpeak.trim()) {
      setAudioError('Halaman ini belum memiliki teks. Jalankan "Ekstrak Teks (OCR)" terlebih dahulu.');
      return;
    }

    setPlaybackState('loading');
    try {
      const langCode = book.language.toLowerCase().includes('inggris') ? 'en-US' : 'id-ID';
      const { audioUrl } = await requestGeminiTtsAudio(book.id, textToSpeak, geminiVoice, langCode);
      audioBlobCacheRef.current.set(`gemini_${currentPage}_${startIdx}_${Date.now()}`, audioUrl);
      await playHtmlAudioUrl(audioUrl, previewOnly);
    } catch (err) {
      setPlaybackState('idle');
      setAudioError(err instanceof Error ? err.message : 'Gagal menjalankan TTS Gemini.');
    }
  };

  const handlePauseAudio = () => {
    if (sourceTab === 'tts' && ttsEngine === 'webspeech') {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.pause();
        setPlaybackState('paused');
        void persistTtsBookmark(currentPage, activeSegmentIndex);
      }
      return;
    }
    if (htmlAudioRef.current) {
      htmlAudioRef.current.pause();
      setPlaybackState('paused');
      if (sourceTab === 'tts') {
        void persistTtsBookmark(currentPage, activeSegmentIndex);
      }
    }
  };

  const handleResumeAudio = async () => {
    if (sourceTab === 'tts' && ttsEngine === 'webspeech') {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.resume();
        setPlaybackState('playing');
      }
      return;
    }
    if (htmlAudioRef.current) {
      await htmlAudioRef.current.play();
      setPlaybackState('playing');
    }
  };

  const handleStopAudio = () => {
    if (sourceTab === 'tts') {
      void persistTtsBookmark(currentPage, activeSegmentIndex);
    }
    stopAllAudio();
  };

  const handleResumeLastTtsBookmark = () => {
    if (!savedTtsResume) return;
    setSourceTab('tts');
    setAudioPanelOpen(true);
    if (savedTtsResume.page === currentPage) {
      setActiveSegmentIndex(savedTtsResume.index);
      void handlePlayTts(savedTtsResume.index, false);
    } else {
      pendingResumeStartRef.current = savedTtsResume;
      setCurrentPage(savedTtsResume.page);
    }
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await (containerRef.current || document.documentElement).requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  };

  const handleJumpPage = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(pageInput);
    if (!Number.isFinite(num)) return;
    const clamped = Math.max(1, Math.min(totalPages, Math.round(num)));
    setCurrentPage(clamped);
  };

  const themeClasses: Record<ReaderTheme, string> = {
    paper: 'bg-[#F6F3EA] text-[#1D352B] border-[#DCE3D7]',
    sepia: 'bg-[#F3E9D7] text-[#2F2419] border-[#DFD1B8]',
    night: 'bg-[#18181B] text-[#E7E5E4] border-[#27272A]',
  };

  const percentProgress = Math.min(100, Math.round((currentPage / Math.max(1, totalPages)) * 100));

  return (
    <div
      ref={containerRef}
      className={`min-h-screen transition-colors flex flex-col ${themeClasses[readerTheme]}`}
    >
      {/* Top Reader Toolbar */}
      <header className="sticky top-0 z-30 border-b border-current/15 bg-inherit/95 backdrop-blur px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                stopAllAudio();
                onExit();
              }}
              className="inline-flex items-center gap-1.5 text-sm font-medium hover:opacity-75 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              Tutup Reader
            </button>
            <div className="hidden md:block border-l border-current/20 pl-3 min-w-0">
              <p className="text-xs font-medium truncate max-w-[240px]">{book.title}</p>
              <p className="text-[11px] opacity-65 truncate">
                {CATEGORY_LABELS[book.category]} · {saveStatus || `${percentProgress}% selesai`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {pdfDoc && (
              <form onSubmit={handleJumpPage} className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Halaman sebelumnya"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 border border-current/20 rounded-lg disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <label htmlFor="reader-page-num" className="sr-only">
                  Nomor halaman
                </label>
                <input
                  id="reader-page-num"
                  type="number"
                  min={1}
                  max={totalPages}
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  className="w-12 px-1.5 py-1 text-center font-mono text-xs border border-current/20 rounded bg-transparent tabular-nums"
                />
                <span className="font-mono text-xs opacity-70 tabular-nums">/ {totalPages}</span>
                <button
                  type="button"
                  aria-label="Halaman berikutnya"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 border border-current/20 rounded-lg disabled:opacity-35 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </form>
            )}

            <div className="flex items-center border border-current/20 rounded-lg overflow-hidden">
              <button
                type="button"
                aria-label="Perkecil tampilan PDF"
                onClick={() => setScale((s) => Math.max(0.6, Number((s - 0.15).toFixed(2))))}
                className="p-1.5 hover:bg-current/10 cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="px-2 font-mono text-xs tabular-nums">
                {Math.round(scale * 100)}%
              </span>
              <button
                type="button"
                aria-label="Perbesar tampilan PDF"
                onClick={() => setScale((s) => Math.min(2.2, Number((s + 0.15).toFixed(2))))}
                className="p-1.5 hover:bg-current/10 cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center border border-current/20 rounded-lg p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setReadingMode('page')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded cursor-pointer ${
                  readingMode === 'page' ? 'bg-[#48246A] text-white' : ''
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Halaman</span>
              </button>
              <button
                type="button"
                onClick={() => setReadingMode('vertical')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded cursor-pointer ${
                  readingMode === 'vertical' ? 'bg-[#48246A] text-white' : ''
                }`}
              >
                <Rows3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Vertikal</span>
              </button>
            </div>

            <div className="hidden lg:flex items-center gap-1 border border-current/20 rounded-lg p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setReaderTheme('paper')}
                className={`px-2 py-1 rounded cursor-pointer ${readerTheme === 'paper' ? 'bg-[#48246A] text-white' : ''}`}
              >
                Kertas
              </button>
              <button
                type="button"
                onClick={() => setReaderTheme('sepia')}
                className={`px-2 py-1 rounded cursor-pointer ${readerTheme === 'sepia' ? 'bg-[#8F6314] text-white' : ''}`}
              >
                Sepia
              </button>
              <button
                type="button"
                onClick={() => setReaderTheme('night')}
                className={`px-2 py-1 rounded cursor-pointer ${readerTheme === 'night' ? 'bg-[#3F3F46] text-white' : ''}`}
              >
                Malam
              </button>
            </div>

            {/* Audio & TTS Drawer Button */}
            {pdfDoc && (
              <button
                type="button"
                onClick={() => setAudioPanelOpen((o) => !o)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                  audioPanelOpen || playbackState === 'playing'
                    ? 'bg-[#285442] text-white border-[#285442]'
                    : 'border-current/25 hover:bg-current/10'
                }`}
              >
                <Headphones className="w-4 h-4" aria-hidden="true" />
                <span>Suara & TTS</span>
              </button>
            )}

            <button
              type="button"
              onClick={openAccessibilityCenter}
              aria-label="Buka Pusat Aksesibilitas"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-current/20 rounded-lg text-xs font-medium hover:bg-current/10 cursor-pointer"
            >
              <Accessibility className="w-4 h-4" aria-hidden="true" />
              <span className="hidden xl:inline">Aksesibilitas</span>
            </button>

            <button
              type="button"
              aria-label={isFullscreen ? 'Keluar layar penuh' : 'Mode layar penuh'}
              onClick={() => void handleToggleFullscreen()}
              className="p-1.5 border border-current/20 rounded-lg hover:bg-current/10 cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto mt-2.5 h-1.5 bg-current/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#285442] transition-all duration-300"
            style={{ width: `${percentProgress}%` }}
          />
        </div>
      </header>

      {/* Main Content Area: PDF Stage + Accessibility Drawer */}
      <div className="flex-1 flex flex-col lg:flex-row">
        <div className="flex-1 px-4 sm:px-6 py-8 flex flex-col items-center">
          {loading ? (
            <div className="max-w-xl w-full bg-white/80 border border-[#E5D9EC] rounded-xl p-10 text-center space-y-3 text-[#2A173B]">
              <p className="font-display text-lg font-semibold">
                Memverifikasi Hak Baca & Memuat PDF...
              </p>
              <p className="text-sm text-[#5E4D6E]">
                Dokumen digital Perpustakaan Meliorema sedang disiapkan secara aman untuk sesi Anda.
              </p>
            </div>
          ) : accessError ? (
            <div className="max-w-xl w-full bg-white border border-[#E8C5BE] rounded-xl p-8 space-y-4 text-[#2A173B]">
              <div className="flex items-start gap-3">
                <Lock className="w-5 h-5 text-[#8C2D19] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h2 className="font-display text-xl font-semibold text-[#8C2D19]">
                    Akses Dokumen PDF Ditolak
                  </h2>
                  <p className="text-sm text-[#5E4D6E] leading-relaxed">{accessError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onExit}
                className="px-4 py-2 bg-[#48246A] text-white text-xs font-medium rounded-lg cursor-pointer"
              >
                Kembali & Pinjam Koleksi Terlebih Dahulu
              </button>
            </div>
          ) : pdfDoc ? (
            readingMode === 'page' ? (
              <div className="w-full max-w-5xl flex flex-col items-center gap-6">
                <PdfPageCanvas pdfDoc={pdfDoc} pageNumber={currentPage} scale={scale} />
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 border border-current/25 rounded-lg text-sm disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Halaman Sebelumnya
                  </button>
                  <span className="font-mono text-xs tabular-nums">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 border border-current/25 rounded-lg text-sm disabled:opacity-40 cursor-pointer"
                  >
                    Halaman Berikutnya
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full max-w-4xl flex flex-col items-center gap-6">
                <p className="text-xs opacity-70">
                  Mode Gulir Vertikal Aktif ({totalPages} halaman)
                </p>
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                  <PdfPageCanvas
                    key={pageNum}
                    pdfDoc={pdfDoc}
                    pageNumber={pageNum}
                    scale={scale}
                    onPageVisible={(vis) => setCurrentPage(vis)}
                  />
                ))}
              </div>
            )
          ) : null}
        </div>

        {/* Accessibility & 3-Source Voice/TTS Side Drawer */}
        {pdfDoc && audioPanelOpen && (
          <aside className="w-full lg:w-[410px] shrink-0 border-t lg:border-t-0 lg:border-l border-current/15 bg-white text-[#2A173B] p-5 space-y-5 overflow-y-auto max-h-[85vh] lg:max-h-[calc(100vh-64px)] lg:sticky lg:top-[64px]">
            <div className="flex items-start justify-between gap-2 border-b border-[#E5D9EC] pb-3">
              <div>
                <p className="text-[11px] uppercase tracking-widest text-[#8F6314] font-medium">
                  Aksesibilitas Pembaca
                </p>
                <h2 className="font-display text-lg font-semibold text-[#2A173B]">
                  Narasi Suara & Text-to-Speech
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup panel suara"
                onClick={() => setAudioPanelOpen(false)}
                className="p-1.5 text-[#5E4D6E] hover:bg-[#F3EBF8] rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {savedTtsResume && (
              <div className="bg-[#F3EBF8] border border-[#D4BEE4] rounded-lg p-3 flex items-center justify-between gap-2">
                <div className="text-xs text-[#48246A]">
                  <p className="font-medium">Lanjutkan Pembacaan Suara</p>
                  <p className="opacity-85">
                    Terakhir di Halaman {savedTtsResume.page}, Segmen #{savedTtsResume.index + 1}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResumeLastTtsBookmark}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#48246A] text-white text-[11px] font-medium rounded-lg cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  Lanjutkan
                </button>
              </div>
            )}

            {/* 3 Voice Sources Selector */}
            <div className="grid grid-cols-3 gap-1 bg-[#F3EBF8] p-1 rounded-xl text-[11px] font-medium">
              <button
                type="button"
                onClick={() => {
                  stopAllAudio();
                  setSourceTab('meliorema_team');
                }}
                className={`py-2 px-1.5 rounded-lg flex flex-col items-center gap-1 cursor-pointer ${
                  sourceTab === 'meliorema_team' ? 'bg-white text-[#48246A] shadow-sm' : 'text-[#5E4D6E]'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Tim Meliorema ({matchedVoices.teamVoices.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopAllAudio();
                  setSourceTab('member_author');
                }}
                className={`py-2 px-1.5 rounded-lg flex flex-col items-center gap-1 cursor-pointer ${
                  sourceTab === 'member_author' ? 'bg-white text-[#8F6314] shadow-sm' : 'text-[#5E4D6E]'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Kontributor ({matchedVoices.contributorVoices.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopAllAudio();
                  setSourceTab('tts');
                }}
                className={`py-2 px-1.5 rounded-lg flex flex-col items-center gap-1 cursor-pointer ${
                  sourceTab === 'tts' ? 'bg-white text-[#2A173B] shadow-sm' : 'text-[#5E4D6E]'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>TTS Standar</span>
              </button>
            </div>

            {audioNotice && (
              <p className="text-xs text-[#48246A] bg-[#F3EBF8] border border-[#D4BEE4] rounded-lg px-3 py-2">
                {audioNotice}
              </p>
            )}
            {audioError && (
              <p className="text-xs text-[#8C2D19] bg-[#FDF2F0] border border-[#E8C5BE] rounded-lg px-3 py-2">
                {audioError}
              </p>
            )}

            {/* Shared Speed & Volume Controls */}
            <div className="bg-[#F8F3F0] border border-[#E5D9EC] rounded-xl p-3.5 grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#4A385C]">
                  <label htmlFor="tts-speed">Kecepatan</label>
                  <span className="font-mono font-medium">{playbackSpeed.toFixed(2)}x</span>
                </div>
                <input
                  id="tts-speed"
                  type="range"
                  min={0.6}
                  max={1.8}
                  step={0.1}
                  value={playbackSpeed}
                  onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                  className="w-full accent-[#48246A]"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#4A385C]">
                  <label htmlFor="tts-volume">Volume</label>
                  <span className="font-mono font-medium">{Math.round(playbackVolume * 100)}%</span>
                </div>
                <input
                  id="tts-volume"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={playbackVolume}
                  onChange={(e) => setPlaybackVolume(Number(e.target.value))}
                  className="w-full accent-[#48246A]"
                />
              </div>
            </div>

            {/* Source 1 & 2: Human Recordings (Tim Meliorema & Approved Member Authors) */}
            {(sourceTab === 'meliorema_team' || sourceTab === 'member_author') && (
              <div className="space-y-4">
                {activeHumanList.length === 0 ? (
                  <div className="bg-[#F8F3F0] border border-[#E5D9EC] rounded-xl p-5 text-center space-y-2">
                    <p className="text-xs text-[#5E4D6E]">
                      {sourceTab === 'meliorema_team'
                        ? 'Belum ada rekaman suara resmi dari Tim Meliorema untuk koleksi ini.'
                        : 'Belum ada kontribusi suara Member Author yang disetujui untuk koleksi ini.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setSourceTab('tts')}
                      className="text-xs font-medium text-[#48246A] underline cursor-pointer"
                    >
                      Gunakan TTS Standar untuk mendengarkan halaman ini
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <label htmlFor="human-voice-select" className="text-xs font-medium text-[#4A385C]">
                        Pilih Rekaman Suara ({activeHumanList.length} tersedia)
                      </label>
                      <select
                        id="human-voice-select"
                        value={selectedHumanTrack?.id || ''}
                        onChange={(e) => {
                          stopAllAudio();
                          setSelectedHumanVoiceId(e.target.value);
                        }}
                        className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-xs"
                      >
                        {activeHumanList.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.voiceActorName || v.authorName} · {v.language || 'Indonesia'} · Bab{' '}
                            {v.chapterNumber} (Hlm. {v.pageStart || 1}-{v.pageEnd || book.pageCount})
                          </option>
                        ))}
                      </select>
                    </div>

                    {selectedHumanTrack && (
                      <div className="border border-[#E5D9EC] rounded-xl p-3.5 space-y-3 bg-[#F8F3F0]">
                        <div className="space-y-1 text-xs">
                          <p className="font-medium text-[#2A173B]">
                            Pengisi Suara: {selectedHumanTrack.voiceActorName || selectedHumanTrack.authorName}
                          </p>
                          <p className="text-[#5E4D6E]">
                            Bab {selectedHumanTrack.chapterNumber} · Hlm.{' '}
                            {selectedHumanTrack.pageStart || 1}–{selectedHumanTrack.pageEnd || book.pageCount}{' '}
                            · Durasi {formatDurationSeconds(selectedHumanTrack.durationSeconds)}
                          </p>
                          {selectedHumanTrack.voiceNotes && (
                            <p className="text-[11px] text-[#655576]">{selectedHumanTrack.voiceNotes}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={playbackState === 'loading'}
                            onClick={() => void handlePlayHumanTrack(selectedHumanTrack, true)}
                            className="px-3 py-1.5 bg-white border border-[#CED9C8] text-xs font-medium rounded-lg hover:bg-[#EEF3EB] cursor-pointer"
                          >
                            Pratinjau (5 dtk)
                          </button>
                          {playbackState === 'playing' ? (
                            <button
                              type="button"
                              onClick={handlePauseAudio}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#8F6314] text-white text-xs font-medium rounded-lg cursor-pointer"
                            >
                              <Pause className="w-3.5 h-3.5" />
                              Pause
                            </button>
                          ) : playbackState === 'paused' ? (
                            <button
                              type="button"
                              onClick={() => void handleResumeAudio()}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#285442] text-white text-xs font-medium rounded-lg cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5" />
                              Resume
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={playbackState === 'loading'}
                              onClick={() => void handlePlayHumanTrack(selectedHumanTrack, false)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#285442] text-white text-xs font-medium rounded-lg disabled:opacity-50 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5" />
                              {playbackState === 'loading' ? 'Memuat...' : 'Play'}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={playbackState === 'idle'}
                            onClick={handleStopAudio}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-[#E8C5BE] text-[#8C2D19] text-xs font-medium rounded-lg disabled:opacity-40 cursor-pointer"
                          >
                            <Square className="w-3.5 h-3.5" />
                            Stop
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Hearing Accessibility: Synchronized Text Transcript */}
                    {preferences.showAudioTranscripts && (
                      <div className="bg-white border border-[#DCE3D7] rounded-xl p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#285442]">
                            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                            Transkrip Teks Audio (Halaman {currentPage})
                          </span>
                          {selectedHumanTrack && (
                            <span className="text-[11px] text-[#496356]">
                              Narator: {selectedHumanTrack.voiceActorName || selectedHumanTrack.authorName}
                            </span>
                          )}
                        </div>
                        {selectedHumanTrack?.voiceNotes && (
                          <p className="text-[11px] text-[#496356] italic border-b border-[#EEF3EB] pb-2">
                            Catatan rekaman: {selectedHumanTrack.voiceNotes}
                          </p>
                        )}
                        {pageSegments.length > 0 ? (
                          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1 text-xs text-[#1D352B] leading-relaxed a11y-prose">
                            {pageSegments.map((seg) => (
                              <p key={seg.index}>
                                <span className="font-mono text-[10px] text-[#496356] mr-1.5">
                                  [{seg.index + 1}]
                                </span>
                                {seg.text}
                              </p>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-[#496356]">
                            Buka tab TTS Standar dan jalankan ekstraksi teks (OCR) jika halaman berupa gambar untuk menampilkan transkrip lengkap.
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Source 3: Standard TTS (Web Speech API + Gemini Neural TTS) + OCR */}
            {sourceTab === 'tts' && (
              <div className="space-y-4">
                <div className="flex gap-1.5 bg-[#F3EBF8] p-1 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      stopAllAudio();
                      setTtsEngine('webspeech');
                    }}
                    className={`flex-1 py-1.5 px-2 rounded font-medium cursor-pointer ${
                      ttsEngine === 'webspeech' ? 'bg-white text-[#2A173B] shadow-sm' : 'text-[#5E4D6E]'
                    }`}
                  >
                    Suara Perangkat (Web Speech)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopAllAudio();
                      setTtsEngine('gemini');
                    }}
                    className={`flex-1 py-1.5 px-2 rounded font-medium inline-flex items-center justify-center gap-1 cursor-pointer ${
                      ttsEngine === 'gemini' ? 'bg-white text-[#48246A] shadow-sm' : 'text-[#5E4D6E]'
                    }`}
                  >
                    <Sparkles className="w-3 h-3" />
                    Neural Gemini
                  </button>
                </div>

                {ttsEngine === 'webspeech' ? (
                  <div className="space-y-1">
                    <label htmlFor="ws-voice" className="text-xs font-medium text-[#4A385C]">
                      Pilihan Suara TTS Perangkat
                    </label>
                    <select
                      id="ws-voice"
                      value={selectedBrowserVoiceUri}
                      onChange={(e) => setSelectedBrowserVoiceUri(e.target.value)}
                      className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-xs"
                    >
                      {browserVoices.length === 0 ? (
                        <option value="">Suara Bawaan Sistem ({book.language})</option>
                      ) : (
                        browserVoices.map((v) => (
                          <option key={v.voiceURI} value={v.voiceURI}>
                            {v.name} ({v.lang})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label htmlFor="gem-voice" className="text-xs font-medium text-[#4A385C]">
                      Suara Neural Gemini (v1beta Audio)
                    </label>
                    <select
                      id="gem-voice"
                      value={geminiVoice}
                      onChange={(e) => setGeminiVoice(e.target.value)}
                      className="w-full px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-xs"
                    >
                      {GEMINI_VOICES.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Play / Pause / Resume / Stop / Preview */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={playbackState === 'loading'}
                    onClick={() => void handlePlayTts(activeSegmentIndex, true)}
                    className="px-3 py-1.5 bg-white border border-[#DDD0E6] text-xs font-medium rounded-lg hover:bg-[#F3EBF8] cursor-pointer"
                  >
                    Pratinjau Suara
                  </button>
                  {playbackState === 'playing' ? (
                    <button
                      type="button"
                      onClick={handlePauseAudio}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#8F6314] text-white text-xs font-medium rounded-lg cursor-pointer"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      Pause
                    </button>
                  ) : playbackState === 'paused' ? (
                    <button
                      type="button"
                      onClick={() => void handleResumeAudio()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#48246A] text-white text-xs font-medium rounded-lg cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Resume
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={playbackState === 'loading' || pageSegments.length === 0}
                      onClick={() => void handlePlayTts(activeSegmentIndex, false)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#48246A] text-white text-xs font-medium rounded-lg disabled:opacity-45 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {playbackState === 'loading' ? 'Menyiapkan...' : 'Play Halaman'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={playbackState === 'idle'}
                    onClick={handleStopAudio}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-[#E8C5BE] text-[#8C2D19] text-xs font-medium rounded-lg disabled:opacity-40 cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5" />
                    Stop
                  </button>
                </div>

                {/* Structured Page Text & OCR Trigger */}
                <div className="border-t border-[#E5D9EC] pt-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#4A385C]">
                      Teks Halaman {currentPage}{' '}
                      {pageTextSource === 'ocr'
                        ? '(Hasil OCR)'
                        : pageTextSource === 'pdf'
                        ? '(Lapisan Teks PDF)'
                        : '(Tidak Ada Teks)'}
                    </span>
                    <button
                      type="button"
                      disabled={runningOcr}
                      onClick={() => void handleRunOcrOnCurrentPage()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F8F3F0] border border-[#DDD0E6] text-[11px] font-medium text-[#8F6314] rounded-lg hover:bg-[#F3EBF8] disabled:opacity-50 cursor-pointer"
                    >
                      <FileScan className="w-3.5 h-3.5" />
                      {runningOcr ? 'Memindai OCR...' : 'Ekstrak Teks (OCR)'}
                    </button>
                  </div>

                  {extractingText ? (
                    <p className="text-xs text-[#5E4D6E]">Mengekstrak teks terstruktur...</p>
                  ) : pageSegments.length === 0 ? (
                    <div className="bg-[#F8F3F0] border border-[#E5D9EC] rounded-lg p-3.5 text-xs text-[#5E4D6E] space-y-2">
                      <p>
                        Halaman ini tampak sebagai gambar/PDF hasil scan tanpa lapisan teks tertanam.
                      </p>
                      <button
                        type="button"
                        disabled={runningOcr}
                        onClick={() => void handleRunOcrOnCurrentPage()}
                        className="w-full py-2 bg-[#8F6314] text-white text-xs font-medium rounded-lg disabled:opacity-50 cursor-pointer"
                      >
                        {runningOcr ? 'Menjalankan OCR Gemini...' : 'Jalankan OCR Halaman Sekarang'}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                      {pageSegments.map((seg) => {
                        const isActive = seg.index === activeSegmentIndex;
                        return (
                          <button
                            key={seg.index}
                            type="button"
                            onClick={() => {
                              setActiveSegmentIndex(seg.index);
                              void persistTtsBookmark(currentPage, seg.index);
                              if (playbackState === 'playing') {
                                void handlePlayTts(seg.index, false);
                              }
                            }}
                            className={`w-full text-left text-xs leading-relaxed p-2.5 rounded-lg border transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-[#F3EBF8] border-[#48246A] text-[#2A173B] font-medium'
                                : 'bg-[#F8F3F0] border-[#E5D9EC] text-[#4A385C] hover:bg-[#F3EBF8]'
                            }`}
                          >
                            <span className="font-mono text-[10px] text-[#655576] mr-1.5">
                              #{seg.index + 1}
                            </span>
                            {seg.text}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
