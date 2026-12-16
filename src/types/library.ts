export type UserRole = 'guest' | 'member' | 'member_author' | 'owner';
export type PersistedRole = 'member' | 'member_author' | 'owner';
export type BookCategory = 'e-novel' | 'meta-pop' | 'komik';
export type AuthMethod = 'google' | 'password' | 'linked';
export type AvailabilityStatus = 'available' | 'restricted' | 'archived';
export type ReadingMode = 'page' | 'vertical';
export type ReadingActionType = 'borrow' | 'return' | 'renew' | 'read' | 'complete';
export type VoiceSourceType = 'meliorema_team' | 'member_author';
export type NotificationType =
  | 'system'
  | 'loan'
  | 'due_soon'
  | 'overdue'
  | 'renewal'
  | 'moderation'
  | 'announcement';

export type PageRoute =
  | 'beranda'
  | 'katalog'
  | 'e-novel'
  | 'meta-pop'
  | 'komik'
  | 'detail-buku'
  | 'tentang'
  | 'auth'
  | 'dashboard-member'
  | 'dashboard-owner'
  | 'dashboard-author'
  | 'my-library'
  | 'reading-history'
  | 'reading-recap'
  | 'notifications'
  | 'reader';

// Synchronized verbatim with firebase-blueprint.json constraints
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  USERNAME_PATTERN: /^[a-zA-Z0-9_.-]+$/,
  USERNAME_MIN: 3,
  USERNAME_MAX: 40,
  DISPLAY_NAME_MAX: 100,
  BIO_MAX: 500,
  TITLE_MAX: 180,
  SYNOPSIS_MIN: 10,
  SYNOPSIS_MAX: 3000,
  EXCERPT_MIN: 10,
  EXCERPT_MAX: 10000,
  TRANSLATION_MAX: 15000,
  STORAGE_PATH_MAX: 500,
} as const;

export const BOOTSTRAPPED_OWNER_EMAIL = 'nyimasrehawa@gmail.com';

export const CATEGORY_LABELS: Record<BookCategory, string> = {
  'e-novel': 'E-Novel',
  'meta-pop': 'Novel Meta Pop',
  komik: 'Komik',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  guest: 'Pengunjung (Guest)',
  member: 'Anggota (Member)',
  member_author: 'Kontributor (Member Author)',
  owner: 'Administrator Utama (Owner)',
};

export interface LibraryPolicy {
  defaultLoanDays: number;
  maxBooksPerMember: number;
  maxRenewals: number;
  renewalDays: number;
  reminderDaysBeforeDue?: number;
  enableDueReminders?: boolean;
  enableOverdueAlerts?: boolean;
  updatedBy?: string;
  updatedAt?: unknown;
}

export const DEFAULT_LIBRARY_POLICY: LibraryPolicy = {
  defaultLoanDays: 14,
  maxBooksPerMember: 5,
  maxRenewals: 2,
  renewalDays: 7,
  reminderDaysBeforeDue: 2,
  enableDueReminders: true,
  enableOverdueAlerts: true,
};

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  role: PersistedRole;
  bio?: string;
  avatarUrl?: string;
  googleLinked: boolean;
  authMethod: AuthMethod;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  recoveryEmail?: string;
  preferredLanguage: 'id' | 'en';
  accessibilityPrefs?: string;
  updatedAt?: unknown;
}

export interface CollectionItem {
  id: string;
  accessionNumber: string;
  title: string;
  authorName: string;
  authorUid?: string;
  category: BookCategory;
  genre: string;
  synopsis: string;
  coverUrl?: string;
  coverStoragePath?: string;
  pdfStoragePath?: string;
  audioStoragePath?: string;
  language: string;
  pageCount: number;
  totalChapters: number;
  publishedYear: number;
  loanQuota: number;
  activeLoanCount: number;
  isPublished: boolean;
  isFeatured: boolean;
  availabilityStatus: AvailabilityStatus;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CollectionChapter {
  id: string;
  chapterNumber: number;
  title: string;
  content: string;
  estimatedMinutes: number;
  updatedAt?: unknown;
}

export interface LoanRecord {
  id: string;
  transactionId: string;
  userId: string;
  bookId: string;
  bookTitle: string;
  bookCategory: BookCategory;
  status: 'active' | 'returned';
  renewalCount: number;
  renewalStatus?: 'none' | 'pending' | 'approved' | 'rejected';
  renewalReason?: string;
  borrowedAt?: unknown;
  dueAt?: unknown;
  returnedAt?: unknown;
  updatedAt?: unknown;
}

export interface ReadingProgress {
  id: string;
  userId: string;
  bookId: string;
  bookTitle: string;
  bookCategory: BookCategory;
  lastPage: number;
  totalPages: number;
  currentChapter: number;
  totalChapters: number;
  percentComplete: number;
  minutesRead: number;
  readingMode: ReadingMode;
  lastTtsPage?: number;
  lastTtsIndex?: number;
  ttsSpeed?: number;
  ttsVolume?: number;
  lastReadAt?: unknown;
  updatedAt?: unknown;
}

export interface FavoriteBook {
  id: string;
  userId: string;
  bookId: string;
  bookTitle: string;
  bookCategory: BookCategory;
  createdAt?: unknown;
}

export interface ReadingActivity {
  id: string;
  userId: string;
  bookId: string;
  bookTitle: string;
  bookCategory: BookCategory;
  actionType: ReadingActionType;
  pagesRead: number;
  minutesSpent: number;
  dateKey: string;
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  loanId?: string;
  dedupKey?: string;
  isRead: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationDispatchLog {
  id: string;
  dedupKey: string;
  loanId: string;
  userId: string;
  kind: 'due_soon' | 'due_today' | 'overdue';
  createdAt?: unknown;
}

export interface AuthorContribution {
  id: string;
  authorUid: string;
  authorName: string;
  title: string;
  category: BookCategory;
  genre: string;
  language?: string;
  synopsis: string;
  manuscriptExcerpt: string;
  pdfStoragePath?: string;
  coverStoragePath?: string;
  status: 'pending' | 'revision_requested' | 'approved' | 'rejected';
  reviewerNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TranslationSubmission {
  id: string;
  authorUid: string;
  authorName: string;
  bookId: string;
  bookTitle: string;
  sourceLanguage?: string;
  targetLanguage: string;
  chapterNumber: number;
  translatedText: string;
  status: 'draft' | 'submitted' | 'approved' | 'rejected';
  reviewerNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VoiceRecordingSubmission {
  id: string;
  authorUid: string;
  authorName: string;
  sourceType?: VoiceSourceType;
  voiceActorName?: string;
  language?: string;
  bookId: string;
  bookTitle: string;
  chapterNumber: number;
  pageStart?: number;
  pageEnd?: number;
  durationSeconds: number;
  audioStoragePath: string;
  voiceNotes?: string;
  consentGranted?: boolean;
  consentNotes?: string;
  isEnabled?: boolean;
  status: 'pending' | 'approved' | 'rejected';
  reviewerNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
