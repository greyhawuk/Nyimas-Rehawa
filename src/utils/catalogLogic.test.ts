import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessRoute,
  canBorrowOrRead,
  canContributeWorks,
  canManageSystem,
  categorizeMyLibraryItems,
  computeExtendedReadingRecap,
  computeReadingRecap,
  extractUniqueGenres,
  filterCatalogBooks,
  getAvailableCopies,
  getFeaturedBooks,
  getNewArrivals,
  toAuthEmailFromIdentifier,
  validateLibraryPolicyInput,
  validateUsername,
} from './catalogLogic';
import type {
  CollectionItem,
  FavoriteBook,
  LoanRecord,
  ReadingActivity,
  ReadingProgress,
} from '../types/library';

const SAMPLE_BOOKS: CollectionItem[] = [
  {
    id: 'book-1',
    accessionNumber: 'MLR-EN-001',
    title: 'Senja di Lereng Merapi',
    authorName: 'Nadia Kusuma',
    category: 'e-novel',
    genre: 'Sastra Sejarah',
    synopsis: 'Kisah arsiparis muda di lereng gunung berapi.',
    language: 'Indonesia',
    pageCount: 240,
    totalChapters: 12,
    publishedYear: 2025,
    loanQuota: 5,
    activeLoanCount: 2,
    isPublished: true,
    isFeatured: true,
    availabilityStatus: 'available',
    createdBy: 'owner1',
  },
  {
    id: 'book-2',
    accessionNumber: 'MLR-MP-002',
    title: 'Trem Pukul Empat Belas',
    authorName: 'Raka Pratama',
    category: 'meta-pop',
    genre: 'Fiksi Urban',
    synopsis: 'Eksperimen naratif lintas waktu di kota hujan.',
    language: 'Indonesia',
    pageCount: 190,
    totalChapters: 10,
    publishedYear: 2026,
    loanQuota: 3,
    activeLoanCount: 3,
    isPublished: true,
    isFeatured: false,
    availabilityStatus: 'available',
    createdBy: 'owner1',
  },
  {
    id: 'book-3',
    accessionNumber: 'MLR-KM-003',
    title: 'Penjaga Lentera Lontar',
    authorName: 'Sari Wulandari',
    category: 'komik',
    genre: 'Petualangan Arsip',
    synopsis: 'Komik bergambar tentang penjaga ruang naskah kuno.',
    language: 'Indonesia',
    pageCount: 128,
    totalChapters: 8,
    publishedYear: 2024,
    loanQuota: 4,
    activeLoanCount: 0,
    isPublished: false,
    isFeatured: false,
    availabilityStatus: 'archived',
    createdBy: 'owner1',
  },
];

test('filterCatalogBooks excludes unpublished/archived books and filters accurately', () => {
  assert.equal(
    filterCatalogBooks(SAMPLE_BOOKS, { query: '', category: 'all', genre: 'all' }).length,
    2
  );
  assert.equal(
    filterCatalogBooks(SAMPLE_BOOKS, { query: 'merapi', category: 'all', genre: 'all' })[0]?.id,
    'book-1'
  );
  assert.equal(
    filterCatalogBooks(SAMPLE_BOOKS, { query: 'Raka', category: 'meta-pop', genre: 'all' }).length,
    1
  );
  assert.equal(
    filterCatalogBooks(SAMPLE_BOOKS, { query: '', category: 'komik', genre: 'Petualangan Arsip' }).length,
    0
  );
});

test('getAvailableCopies, getFeaturedBooks, and getNewArrivals respect quotas and publish state', () => {
  assert.equal(getAvailableCopies(SAMPLE_BOOKS[0]), 3);
  assert.equal(getAvailableCopies(SAMPLE_BOOKS[1]), 0);
  assert.deepEqual(getFeaturedBooks(SAMPLE_BOOKS).map((b) => b.id), ['book-1']);
  assert.deepEqual(getNewArrivals(SAMPLE_BOOKS).map((b) => b.id), ['book-2', 'book-1']);
});

test('extractUniqueGenres returns sorted distinct genres from published books', () => {
  assert.deepEqual(extractUniqueGenres(SAMPLE_BOOKS), [
    'Fiksi Urban',
    'Sastra Sejarah',
  ]);
});

test('RBAC capabilities enforce strict 4-role boundaries', () => {
  assert.equal(canBorrowOrRead('guest'), false);
  assert.equal(canBorrowOrRead('member'), true);
  assert.equal(canBorrowOrRead('member_author'), true);
  assert.equal(canBorrowOrRead('owner'), true);

  assert.equal(canContributeWorks('guest'), false);
  assert.equal(canContributeWorks('member'), false);
  assert.equal(canContributeWorks('member_author'), true);
  assert.equal(canContributeWorks('owner'), true);

  assert.equal(canManageSystem('guest'), false);
  assert.equal(canManageSystem('member'), false);
  assert.equal(canManageSystem('member_author'), false);
  assert.equal(canManageSystem('owner'), true);

  assert.equal(canAccessRoute('reader', 'guest'), false);
  assert.equal(canAccessRoute('reader', 'member'), true);
  assert.equal(canAccessRoute('dashboard-author', 'member'), false);
  assert.equal(canAccessRoute('dashboard-author', 'member_author'), true);
  assert.equal(canAccessRoute('dashboard-owner', 'member_author'), false);
  assert.equal(canAccessRoute('dashboard-owner', 'owner'), true);
});

test('validateUsername, toAuthEmailFromIdentifier, and validateLibraryPolicyInput obey bounds', () => {
  assert.equal(validateUsername('ab'), 'Username harus antara 3 hingga 40 karakter.');
  assert.equal(validateUsername('invalid user!'), 'Username hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.');
  assert.equal(validateUsername('nadia_pembaca'), null);

  assert.equal(toAuthEmailFromIdentifier('Nadia_Pembaca'), 'nadia_pembaca@auth.meliorema.id');
  assert.equal(toAuthEmailFromIdentifier('User@Example.com'), 'user@example.com');

  assert.equal(
    validateLibraryPolicyInput({
      defaultLoanDays: 14,
      maxBooksPerMember: 5,
      maxRenewals: 2,
      renewalDays: 7,
    }),
    null
  );
  assert.ok(
    validateLibraryPolicyInput({
      defaultLoanDays: 0,
      maxBooksPerMember: 5,
      maxRenewals: 2,
      renewalDays: 7,
    })
  );
});

test('categorizeMyLibraryItems and computeExtendedReadingRecap aggregate real records', () => {
  const sampleLoans: LoanRecord[] = [
    {
      id: 'tx-1',
      transactionId: 'TXN-001',
      userId: 'u1',
      bookId: 'book-1',
      bookTitle: 'Senja di Lereng Merapi',
      bookCategory: 'e-novel',
      status: 'active',
      renewalCount: 0,
    },
    {
      id: 'tx-2',
      transactionId: 'TXN-002',
      userId: 'u1',
      bookId: 'book-2',
      bookTitle: 'Trem Pukul Empat Belas',
      bookCategory: 'meta-pop',
      status: 'returned',
      renewalCount: 1,
    },
  ];
  const sampleProgress: ReadingProgress[] = [
    {
      id: 'p1',
      userId: 'u1',
      bookId: 'book-1',
      bookTitle: 'Senja di Lereng Merapi',
      bookCategory: 'e-novel',
      lastPage: 12,
      totalPages: 12,
      currentChapter: 12,
      totalChapters: 12,
      percentComplete: 100,
      minutesRead: 145,
      readingMode: 'page',
    },
    {
      id: 'p2',
      userId: 'u1',
      bookId: 'book-2',
      bookTitle: 'Trem Pukul Empat Belas',
      bookCategory: 'meta-pop',
      lastPage: 5,
      totalPages: 10,
      currentChapter: 5,
      totalChapters: 10,
      percentComplete: 50,
      minutesRead: 65,
      readingMode: 'page',
    },
  ];
  const favorites: FavoriteBook[] = [
    {
      id: 'u1_book-1',
      userId: 'u1',
      bookId: 'book-1',
      bookTitle: 'Senja di Lereng Merapi',
      bookCategory: 'e-novel',
    },
  ];
  const activities: ReadingActivity[] = [
    {
      id: 'act-1',
      userId: 'u1',
      bookId: 'book-1',
      bookTitle: 'Senja di Lereng Merapi',
      bookCategory: 'e-novel',
      actionType: 'read',
      pagesRead: 8,
      minutesSpent: 15,
      dateKey: '2026-12-15',
    },
  ];

  const buckets = categorizeMyLibraryItems(SAMPLE_BOOKS, sampleLoans, sampleProgress, favorites);
  assert.equal(buckets.activeBorrowed.length, 1);
  assert.equal(buckets.returned.length, 1);
  assert.equal(buckets.currentlyReading.length, 1);
  assert.equal(buckets.unfinished.length, 1);
  assert.equal(buckets.completed.length, 1);
  assert.equal(buckets.favorites.length, 1);

  const baseRecap = computeReadingRecap(sampleProgress);
  assert.equal(baseRecap.totalBooksTouched, 2);
  assert.equal(baseRecap.completedBooks, 1);

  const extended = computeExtendedReadingRecap(
    sampleLoans,
    sampleProgress,
    activities,
    new Date('2026-12-15T12:00:00Z')
  );
  assert.equal(extended.totalBorrowed, 2);
  assert.equal(extended.activeBorrowed, 1);
  assert.equal(extended.returnedBooks, 1);
  assert.equal(extended.totalPagesRead, 17);
  assert.equal(extended.dailyActivitySeries.length, 7);
  assert.equal(extended.dailyActivitySeries[6]?.pagesRead, 8);
});
