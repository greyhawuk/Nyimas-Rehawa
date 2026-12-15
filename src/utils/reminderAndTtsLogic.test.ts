import test from 'node:test';
import assert from 'node:assert/strict';
import type { LibraryPolicy, LoanRecord, VoiceRecordingSubmission } from '../types/library';
import {
  evaluateLoanReminders,
  matchApprovedVoicesForBookPage,
  structurePdfTextSegments,
} from './reminderAndTtsLogic';

const BASE_POLICY: LibraryPolicy = {
  defaultLoanDays: 14,
  maxBooksPerMember: 5,
  maxRenewals: 2,
  renewalDays: 7,
  reminderDaysBeforeDue: 2,
  enableDueReminders: true,
  enableOverdueAlerts: true,
};

function makeLoan(overrides: Partial<LoanRecord>): LoanRecord {
  return {
    id: 'loan-1',
    transactionId: 'TRX-1',
    userId: 'user-1',
    bookId: 'book-1',
    bookTitle: 'Lembayung di Pelabuhan Lama',
    bookCategory: 'e-novel',
    status: 'active',
    renewalCount: 0,
    borrowedAt: '2026-12-01T00:00:00Z',
    dueAt: '2026-12-16T00:00:00Z',
    ...overrides,
  };
}

test('evaluateLoanReminders sends due_soon, overdue, skips returned loans and deduplicates', () => {
  const now = new Date('2026-12-15T10:00:00Z');
  const loans: LoanRecord[] = [
    makeLoan({ id: 'loan-soon', dueAt: '2026-12-16T18:00:00Z' }),
    makeLoan({ id: 'loan-overdue', dueAt: '2026-12-13T10:00:00Z' }),
    makeLoan({ id: 'loan-returned', status: 'returned', dueAt: '2026-12-12T10:00:00Z' }),
    makeLoan({ id: 'loan-far', dueAt: '2026-12-25T10:00:00Z' }),
  ];

  const existing = new Set<string>();
  const firstRun = evaluateLoanReminders(loans, BASE_POLICY, existing, now);

  assert.equal(firstRun.length, 2);
  assert.equal(firstRun[0].kind, 'due_soon');
  assert.equal(firstRun[0].notificationType, 'due_soon');
  assert.equal(firstRun[1].kind, 'overdue');
  assert.equal(firstRun[1].notificationType, 'overdue');

  // Record dedup keys and verify second run produces 0 duplicates
  for (const item of firstRun) existing.add(item.dedupKey);
  const secondRun = evaluateLoanReminders(loans, BASE_POLICY, existing, now);
  assert.equal(secondRun.length, 0);
});

test('matchApprovedVoicesForBookPage splits team vs contributor and hides disabled or unconsented tracks', () => {
  const voices: VoiceRecordingSubmission[] = [
    {
      id: 'v-team',
      authorUid: 'owner-1',
      authorName: 'Tim Audio Meliorema',
      sourceType: 'meliorema_team',
      voiceActorName: 'Raka Pratama',
      language: 'Indonesia',
      bookId: 'book-1',
      bookTitle: 'Buku 1',
      chapterNumber: 1,
      pageStart: 1,
      pageEnd: 5,
      durationSeconds: 180,
      audioStoragePath: 'local-audio/team.mp3',
      isEnabled: true,
      consentGranted: true,
      status: 'approved',
    },
    {
      id: 'v-member-ok',
      authorUid: 'author-1',
      authorName: 'Sari',
      sourceType: 'member_author',
      voiceActorName: 'Sari',
      language: 'Indonesia',
      bookId: 'book-1',
      bookTitle: 'Buku 1',
      chapterNumber: 2,
      pageStart: 6,
      pageEnd: 12,
      durationSeconds: 200,
      audioStoragePath: 'local-audio/member.mp3',
      isEnabled: true,
      consentGranted: true,
      status: 'approved',
    },
    {
      id: 'v-disabled',
      authorUid: 'owner-1',
      authorName: 'Tim Audio',
      sourceType: 'meliorema_team',
      bookId: 'book-1',
      bookTitle: 'Buku 1',
      chapterNumber: 1,
      durationSeconds: 90,
      audioStoragePath: 'local-audio/off.mp3',
      isEnabled: false,
      status: 'approved',
    },
    {
      id: 'v-no-consent',
      authorUid: 'author-2',
      authorName: 'Budi',
      sourceType: 'member_author',
      bookId: 'book-1',
      bookTitle: 'Buku 1',
      chapterNumber: 1,
      durationSeconds: 90,
      audioStoragePath: 'local-audio/noconsent.mp3',
      isEnabled: true,
      consentGranted: false,
      status: 'approved',
    },
  ];

  const matched = matchApprovedVoicesForBookPage(voices, 'book-1', 3, 1);
  assert.equal(matched.teamVoices.length, 1);
  assert.equal(matched.contributorVoices.length, 1);
  assert.equal(matched.allMatched[0].id, 'v-team');
});

test('structurePdfTextSegments cleanly splits paragraphs and long sentences', () => {
  const sample = 'Kalimat pertama di halaman ini. Kalimat kedua menyusul dengan tenang!\n\nParagraf baru dimulai di sini.';
  const segs = structurePdfTextSegments(sample);
  assert.equal(segs.length, 3);
  assert.equal(segs[0].text, 'Kalimat pertama di halaman ini.');
  assert.equal(segs[1].text, 'Kalimat kedua menyusul dengan tenang!');
  assert.equal(segs[2].text, 'Paragraf baru dimulai di sini.');
});
