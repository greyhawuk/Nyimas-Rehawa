import type {
  LibraryPolicy,
  LoanRecord,
  NotificationType,
  VoiceRecordingSubmission,
} from '../types/library';

export function resolveDateFromUnknown(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val;
  if (typeof val === 'string' || typeof val === 'number') {
    const dt = new Date(val);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  if (typeof val === 'object') {
    const maybe = val as { toDate?: () => Date; seconds?: number };
    if (typeof maybe.toDate === 'function') {
      const dt = maybe.toDate();
      return Number.isNaN(dt.getTime()) ? null : dt;
    }
    if (typeof maybe.seconds === 'number') {
      const dt = new Date(maybe.seconds * 1000);
      return Number.isNaN(dt.getTime()) ? null : dt;
    }
  }
  return null;
}

export interface PendingReminderDispatch {
  dedupKey: string;
  logDocId: string;
  loanId: string;
  userId: string;
  kind: 'due_soon' | 'due_today' | 'overdue';
  notificationType: NotificationType;
  title: string;
  message: string;
}

function formatIsoDayKey(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function evaluateLoanReminders(
  loans: LoanRecord[],
  policy: LibraryPolicy,
  existingDedupKeys: Set<string>,
  nowDate = new Date()
): PendingReminderDispatch[] {
  const daysBefore = Math.max(1, Math.min(14, policy.reminderDaysBeforeDue ?? 2));
  const enableDueReminders = policy.enableDueReminders !== false;
  const enableOverdueAlerts = policy.enableOverdueAlerts !== false;
  const dispatches: PendingReminderDispatch[] = [];
  const todayKey = formatIsoDayKey(nowDate);
  const nowMs = nowDate.getTime();
  const dayMs = 24 * 60 * 60 * 1000;

  for (const loan of loans) {
    // Automatically stop reminders once the book is returned
    if (loan.status !== 'active') continue;
    const dueDate = resolveDateFromUnknown(loan.dueAt);
    if (!dueDate) continue;

    const msUntilDue = dueDate.getTime() - nowMs;
    const daysUntilDue = Math.ceil(msUntilDue / dayMs);

    if (msUntilDue < 0) {
      if (!enableOverdueAlerts) continue;
      const overdueDays = Math.max(1, Math.floor((nowMs - dueDate.getTime()) / dayMs) + 1);
      // One overdue alert per 3-day milestone or first day overdue so members aren't spammed every minute
      const milestone = overdueDays <= 1 ? 'd1' : overdueDays <= 3 ? 'd3' : `w${Math.floor(overdueDays / 7)}`;
      const dedupKey = `loan_${loan.id}_overdue_${milestone}`;
      if (existingDedupKeys.has(dedupKey)) continue;

      dispatches.push({
        dedupKey,
        logDocId: dedupKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120),
        loanId: loan.id,
        userId: loan.userId,
        kind: 'overdue',
        notificationType: 'overdue',
        title: 'Buku Terlambat Dikembalikan',
        message: `Koleksi "${loan.bookTitle}" telah melewati tanggal jatuh tempo (${overdueDays} hari terlambat). Segera kembalikan atau ajukan perpanjangan di Perpustakaan Pribadi.`,
      });
      continue;
    }

    if (!enableDueReminders) continue;

    if (daysUntilDue <= 0 || formatIsoDayKey(dueDate) === todayKey) {
      const dedupKey = `loan_${loan.id}_due_today_${todayKey}`;
      if (existingDedupKeys.has(dedupKey)) continue;
      dispatches.push({
        dedupKey,
        logDocId: dedupKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120),
        loanId: loan.id,
        userId: loan.userId,
        kind: 'due_today',
        notificationType: 'due_soon',
        title: 'Jatuh Tempo Hari Ini',
        message: `Masa pinjam koleksi "${loan.bookTitle}" berakhir hari ini. Kembalikan atau perpanjang sebelum akhir hari.`,
      });
    } else if (daysUntilDue <= daysBefore) {
      const dedupKey = `loan_${loan.id}_due_soon_${daysBefore}d`;
      if (existingDedupKeys.has(dedupKey)) continue;
      dispatches.push({
        dedupKey,
        logDocId: dedupKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120),
        loanId: loan.id,
        userId: loan.userId,
        kind: 'due_soon',
        notificationType: 'due_soon',
        title: 'Pengingat Pengembalian Koleksi',
        message: `Masa pinjam "${loan.bookTitle}" akan berakhir dalam ${daysUntilDue} hari. Siapkan pengembalian atau ajukan perpanjangan.`,
      });
    }
  }

  return dispatches;
}

export interface MatchedVoiceTrackGroups {
  teamVoices: VoiceRecordingSubmission[];
  contributorVoices: VoiceRecordingSubmission[];
  allMatched: VoiceRecordingSubmission[];
}

export function matchApprovedVoicesForBookPage(
  voices: VoiceRecordingSubmission[],
  bookId: string,
  pageNumber: number,
  chapterNumber?: number
): MatchedVoiceTrackGroups {
  const activeForBook = voices.filter((v) => {
    if (v.bookId !== bookId) return false;
    if (v.status !== 'approved') return false;
    if (v.isEnabled === false) return false;
    if (v.sourceType === 'member_author' && v.consentGranted === false) return false;
    return true;
  });

  // Sort tracks matching the exact page range or chapter first, then all book tracks
  const scored = activeForBook.map((voice) => {
    let relevance = 0;
    if (
      typeof voice.pageStart === 'number' &&
      typeof voice.pageEnd === 'number' &&
      pageNumber >= voice.pageStart &&
      pageNumber <= voice.pageEnd
    ) {
      relevance += 3;
    } else if (typeof voice.pageStart !== 'number' && typeof voice.pageEnd !== 'number') {
      relevance += 1;
    }
    if (typeof chapterNumber === 'number' && voice.chapterNumber === chapterNumber) {
      relevance += 2;
    }
    return { voice, relevance };
  });

  scored.sort((a, b) => b.relevance - a.relevance || a.voice.chapterNumber - b.voice.chapterNumber);
  const allMatched = scored.map((item) => item.voice);

  return {
    teamVoices: allMatched.filter((v) => v.sourceType === 'meliorema_team'),
    contributorVoices: allMatched.filter((v) => v.sourceType !== 'meliorema_team'),
    allMatched,
  };
}

export interface TextSpeechSegment {
  index: number;
  text: string;
}

export function structurePdfTextSegments(rawText: string): TextSpeechSegment[] {
  const cleaned = rawText
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!cleaned) return [];

  const paragraphs = cleaned
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const segments: TextSpeechSegment[] = [];
  for (const para of paragraphs) {
    // Split long paragraphs by sentence punctuation while preserving readability
    const sentences = para
      .split(/(?<=[.!?])\s+(?=[A-Z0-9"“'(])/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    for (const sentence of sentences) {
      if (sentence.length <= 280) {
        segments.push({ index: segments.length, text: sentence });
      } else {
        // Chunk overly long unpunctuated OCR runs at word boundaries
        const words = sentence.split(/\s+/);
        let chunk = '';
        for (const word of words) {
          if ((chunk + ' ' + word).trim().length > 240) {
            if (chunk) segments.push({ index: segments.length, text: chunk });
            chunk = word;
          } else {
            chunk = chunk ? `${chunk} ${word}` : word;
          }
        }
        if (chunk) segments.push({ index: segments.length, text: chunk });
      }
    }
  }

  return segments;
}
