import {
  BLUEPRINT_LIMITS,
  type BookCategory,
  type CollectionItem,
  type FavoriteBook,
  type LibraryPolicy,
  type LoanRecord,
  type PageRoute,
  type ReadingActivity,
  type ReadingProgress,
  type UserRole,
} from '../types/library';

export interface CatalogFilterCriteria {
  query: string;
  category: 'all' | BookCategory;
  genre: string;
  sortBy?: 'newest' | 'featured' | 'title';
}

export function filterCatalogBooks(
  books: CollectionItem[],
  criteria: CatalogFilterCriteria
): CollectionItem[] {
  const q = criteria.query.trim().toLowerCase();
  const genreFilter = criteria.genre.trim().toLowerCase();

  const filtered = books.filter((book) => {
    if (!book.isPublished || book.availabilityStatus === 'archived') {
      return false;
    }
    if (criteria.category !== 'all' && book.category !== criteria.category) {
      return false;
    }
    if (genreFilter && genreFilter !== 'all' && book.genre.toLowerCase() !== genreFilter) {
      return false;
    }
    if (!q) {
      return true;
    }
    return (
      book.title.toLowerCase().includes(q) ||
      book.authorName.toLowerCase().includes(q) ||
      book.genre.toLowerCase().includes(q) ||
      book.category.toLowerCase().includes(q) ||
      book.accessionNumber.toLowerCase().includes(q)
    );
  });

  if (criteria.sortBy === 'featured') {
    return [...filtered].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
  }
  if (criteria.sortBy === 'title') {
    return [...filtered].sort((a, b) => a.title.localeCompare(b.title, 'id'));
  }
  return [...filtered].sort((a, b) => b.publishedYear - a.publishedYear);
}

export function getAvailableCopies(book: CollectionItem): number {
  const quota = Math.max(0, book.loanQuota ?? 5);
  const active = Math.max(0, book.activeLoanCount ?? 0);
  return Math.max(0, quota - active);
}

export function getFeaturedBooks(books: CollectionItem[], maxCount = 3): CollectionItem[] {
  const published = books.filter(
    (b) => b.isPublished !== false && b.availabilityStatus !== 'archived'
  );
  const featured = published.filter((b) => b.isFeatured);
  return (featured.length > 0 ? featured : published).slice(0, maxCount);
}

export function getNewArrivals(books: CollectionItem[], maxCount = 6): CollectionItem[] {
  const published = books.filter(
    (b) => b.isPublished !== false && b.availabilityStatus !== 'archived'
  );
  return [...published]
    .sort((a, b) => b.publishedYear - a.publishedYear)
    .slice(0, maxCount);
}

export function extractUniqueGenres(books: CollectionItem[]): string[] {
  const set = new Set<string>();
  for (const book of books) {
    if (book.isPublished !== false && book.genre.trim()) {
      set.add(book.genre.trim());
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
}

export function canBorrowOrRead(role: UserRole): boolean {
  return role === 'member' || role === 'member_author' || role === 'owner';
}

export function canContributeWorks(role: UserRole): boolean {
  return role === 'member_author' || role === 'owner';
}

export function canManageSystem(role: UserRole): boolean {
  return role === 'owner';
}

export function canAccessRoute(route: PageRoute, role: UserRole): boolean {
  switch (route) {
    case 'beranda':
    case 'katalog':
    case 'e-novel':
    case 'meta-pop':
    case 'komik':
    case 'detail-buku':
    case 'tentang':
    case 'auth':
      return true;
    case 'dashboard-member':
    case 'my-library':
    case 'reading-history':
    case 'reading-recap':
    case 'notifications':
    case 'reader':
      return canBorrowOrRead(role);
    case 'dashboard-author':
      return canContributeWorks(role);
    case 'dashboard-owner':
      return canManageSystem(role);
  }
}

export function getDefaultDashboardRoute(role: UserRole): PageRoute {
  if (role === 'owner') return 'dashboard-owner';
  if (role === 'member_author') return 'dashboard-author';
  if (role === 'member') return 'dashboard-member';
  return 'auth';
}

export function validateUsername(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.length < BLUEPRINT_LIMITS.USERNAME_MIN || trimmed.length > BLUEPRINT_LIMITS.USERNAME_MAX) {
    return `Username harus antara ${BLUEPRINT_LIMITS.USERNAME_MIN} hingga ${BLUEPRINT_LIMITS.USERNAME_MAX} karakter.`;
  }
  if (!BLUEPRINT_LIMITS.USERNAME_PATTERN.test(trimmed)) {
    return 'Username hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.';
  }
  return null;
}

export function toAuthEmailFromIdentifier(identifier: string): string {
  const trimmed = identifier.trim().toLowerCase();
  if (trimmed.includes('@')) {
    return trimmed;
  }
  return `${trimmed}@auth.meliorema.id`;
}

export function sanitizeSlugId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export interface MyLibraryBuckets {
  activeBorrowed: LoanRecord[];
  currentlyReading: ReadingProgress[];
  unfinished: ReadingProgress[];
  completed: ReadingProgress[];
  returned: LoanRecord[];
  favorites: CollectionItem[];
}

export function categorizeMyLibraryItems(
  books: CollectionItem[],
  loans: LoanRecord[],
  progressList: ReadingProgress[],
  favoriteRecords: FavoriteBook[]
): MyLibraryBuckets {
  const activeBorrowed = loans.filter((l) => l.status === 'active');
  const returned = loans.filter((l) => l.status === 'returned');

  const currentlyReading = progressList.filter(
    (p) => p.percentComplete > 0 && p.percentComplete < 100
  );
  const completed = progressList.filter((p) => p.percentComplete >= 100);
  const unfinished = progressList.filter((p) => p.percentComplete < 100);

  const favIds = new Set(favoriteRecords.map((f) => f.bookId));
  const favorites = books.filter((b) => favIds.has(b.id));

  return {
    activeBorrowed,
    currentlyReading,
    unfinished,
    completed,
    returned,
    favorites,
  };
}

export interface ReadingRecapSummary {
  totalBooksTouched: number;
  completedBooks: number;
  totalMinutesRead: number;
  averageCompletion: number;
  byCategory: Record<BookCategory, number>;
}

export function computeReadingRecap(items: ReadingProgress[]): ReadingRecapSummary {
  const byCategory: Record<BookCategory, number> = {
    'e-novel': 0,
    'meta-pop': 0,
    komik: 0,
  };

  if (items.length === 0) {
    return {
      totalBooksTouched: 0,
      completedBooks: 0,
      totalMinutesRead: 0,
      averageCompletion: 0,
      byCategory,
    };
  }

  let completedBooks = 0;
  let totalMinutesRead = 0;
  let sumPercent = 0;

  for (const item of items) {
    if (item.percentComplete >= 100) {
      completedBooks += 1;
    }
    totalMinutesRead += Math.max(0, item.minutesRead);
    sumPercent += Math.min(100, Math.max(0, item.percentComplete));
    byCategory[item.bookCategory] = (byCategory[item.bookCategory] || 0) + 1;
  }

  return {
    totalBooksTouched: items.length,
    completedBooks,
    totalMinutesRead,
    averageCompletion: Math.round(sumPercent / items.length),
    byCategory,
  };
}

export interface DailyActivityPoint {
  dateKey: string;
  label: string;
  sessionsCount: number;
  pagesRead: number;
}

export interface ExtendedReadingRecap extends ReadingRecapSummary {
  totalBorrowed: number;
  activeBorrowed: number;
  returnedBooks: number;
  totalPagesRead: number;
  favoriteCategory: BookCategory | null;
  dailyActivitySeries: DailyActivityPoint[];
}

export function formatDateKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeExtendedReadingRecap(
  loans: LoanRecord[],
  progressList: ReadingProgress[],
  activities: ReadingActivity[],
  referenceDate = new Date()
): ExtendedReadingRecap {
  const base = computeReadingRecap(progressList);
  const totalBorrowed = loans.length;
  const activeBorrowed = loans.filter((l) => l.status === 'active').length;
  const returnedBooks = loans.filter((l) => l.status === 'returned').length;

  let totalPagesRead = 0;
  for (const p of progressList) {
    totalPagesRead += Math.max(0, p.lastPage || 0);
  }

  const categoryTotals: Record<BookCategory, number> = {
    'e-novel': 0,
    'meta-pop': 0,
    komik: 0,
  };
  for (const l of loans) {
    categoryTotals[l.bookCategory] = (categoryTotals[l.bookCategory] || 0) + 1;
  }
  for (const p of progressList) {
    categoryTotals[p.bookCategory] = (categoryTotals[p.bookCategory] || 0) + 1;
  }

  let favoriteCategory: BookCategory | null = null;
  let maxScore = 0;
  for (const cat of ['e-novel', 'meta-pop', 'komik'] as BookCategory[]) {
    if (categoryTotals[cat] > maxScore) {
      maxScore = categoryTotals[cat];
      favoriteCategory = cat;
    }
  }

  const dailyMap = new Map<string, { sessionsCount: number; pagesRead: number }>();
  for (const act of activities) {
    const cur = dailyMap.get(act.dateKey) || { sessionsCount: 0, pagesRead: 0 };
    cur.sessionsCount += 1;
    cur.pagesRead += Math.max(0, act.pagesRead || 0);
    dailyMap.set(act.dateKey, cur);
  }

  const dailyActivitySeries: DailyActivityPoint[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dt = new Date(referenceDate.getTime() - offset * 24 * 60 * 60 * 1000);
    const key = formatDateKey(dt);
    const entry = dailyMap.get(key) || { sessionsCount: 0, pagesRead: 0 };
    dailyActivitySeries.push({
      dateKey: key,
      label: `${key.slice(8, 10)}/${key.slice(5, 7)}`,
      sessionsCount: entry.sessionsCount,
      pagesRead: entry.pagesRead,
    });
  }

  return {
    ...base,
    totalBorrowed,
    activeBorrowed,
    returnedBooks,
    totalPagesRead,
    favoriteCategory,
    dailyActivitySeries,
  };
}

export function validateLibraryPolicyInput(policy: LibraryPolicy): string | null {
  if (policy.defaultLoanDays < 1 || policy.defaultLoanDays > 90) {
    return 'Durasi peminjaman harus antara 1 hingga 90 hari.';
  }
  if (policy.maxBooksPerMember < 1 || policy.maxBooksPerMember > 50) {
    return 'Batas maksimal buku per anggota harus antara 1 hingga 50 buku.';
  }
  if (policy.maxRenewals < 0 || policy.maxRenewals > 10) {
    return 'Batas perpanjangan harus antara 0 hingga 10 kali.';
  }
  if (policy.renewalDays < 1 || policy.renewalDays > 30) {
    return 'Tambahan hari perpanjangan harus antara 1 hingga 30 hari.';
  }
  return null;
}
