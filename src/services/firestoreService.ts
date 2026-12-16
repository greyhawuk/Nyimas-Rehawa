import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  BOOTSTRAPPED_OWNER_EMAIL,
  DEFAULT_LIBRARY_POLICY,
  type AuthorContribution,
  type AvailabilityStatus,
  type BookCategory,
  type CollectionChapter,
  type CollectionItem,
  type FavoriteBook,
  type LibraryPolicy,
  type LoanRecord,
  type NotificationItem,
  type PersistedRole,
  type ReadingActivity,
  type ReadingMode,
  type ReadingProgress,
  type TranslationSubmission,
  type UserPrivateInfo,
  type UserProfile,
  type VoiceRecordingSubmission,
  type VoiceSourceType,
} from '../types/library';
import {
  CURATED_MELIOREMA_CATALOG,
  getFallbackChaptersForBook,
} from '../data/seedCatalog';
import {
  formatDateKey,
  sanitizeSlugId,
  validateLibraryPolicyInput,
} from '../utils/catalogLogic';
import { evaluateLoanReminders } from '../utils/reminderAndTtsLogic';

function deriveDefaultUsername(user: User): string {
  const base = (user.email?.split('@')[0] || user.displayName || 'pembaca')
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, '')
    .slice(0, 28);
  const suffix = user.uid.slice(0, 5).toLowerCase();
  const candidate = `${base || 'anggota'}_${suffix}`;
  return candidate.length >= 3 ? candidate : `anggota_${suffix}`;
}

function toDateValue(raw: unknown): Date | null {
  if (!raw) return null;
  if (raw instanceof Date) return raw;
  if (typeof raw === 'object' && 'toDate' in raw && typeof (raw as { toDate: () => Date }).toDate === 'function') {
    return (raw as { toDate: () => Date }).toDate();
  }
  return null;
}

export async function loadUserProfile(uid: string): Promise<{
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
}> {
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;
  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    let privateSnap = null;
    try {
      privateSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    } catch {
      privateSnap = null;
    }

    return {
      profile: userSnap.exists() ? (userSnap.data() as UserProfile) : null,
      privateInfo: privateSnap?.exists() ? (privateSnap.data() as UserPrivateInfo) : null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath || privatePath);
  }
}

const inFlightProfileSyncs = new Map<
  string,
  Promise<{ profile: UserProfile; privateInfo: UserPrivateInfo }>
>();

function sanitizeProfileUsername(raw: string | undefined, user: User): string {
  const cleaned = (raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, '')
    .slice(0, 40);
  if (cleaned.length >= 3) return cleaned;
  return deriveDefaultUsername(user);
}

export async function createOrEnsureUserProfile(
  user: User,
  overrides?: {
    username?: string;
    displayName?: string;
    authMethod?: 'google' | 'password' | 'linked';
    recoveryEmail?: string;
  }
): Promise<{ profile: UserProfile; privateInfo: UserPrivateInfo }> {
  const existingFlight = inFlightProfileSyncs.get(user.uid);
  if (existingFlight) {
    return existingFlight;
  }

  const run = (async (): Promise<{ profile: UserProfile; privateInfo: UserPrivateInfo }> => {
    const existing = await loadUserProfile(user.uid);
    const hasGoogleProvider = user.providerData.some((p) => p.providerId === 'google.com');
    const isBootstrappedOwner =
      user.emailVerified &&
      user.email?.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL.toLowerCase();

    const safeAvatarUrl = (user.photoURL || '').slice(0, 500);

    if (existing.profile) {
      if (isBootstrappedOwner && existing.profile.role !== 'owner') {
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            role: 'owner',
            isActive: true,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
        }
      }

      if (hasGoogleProvider && !existing.profile.googleLinked) {
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            googleLinked: true,
            authMethod: 'linked',
            avatarUrl: (safeAvatarUrl || existing.profile.avatarUrl || '').slice(0, 500),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
        }
      }

      if (!existing.privateInfo) {
        try {
          await setDoc(doc(db, 'users', user.uid, 'private', 'info'), {
            uid: user.uid,
            email: (user.email || `${existing.profile.username}@auth.meliorema.id`).slice(0, 160),
            recoveryEmail: (
              overrides?.recoveryEmail || (hasGoogleProvider ? user.email || '' : '')
            ).slice(0, 160),
            preferredLanguage: 'id',
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Non-blocking if private info write is retried later
        }
      }

      const refreshed = await loadUserProfile(user.uid);
      return {
        profile: refreshed.profile || existing.profile,
        privateInfo: refreshed.privateInfo || {
          uid: user.uid,
          email: (user.email || '').slice(0, 160),
          preferredLanguage: 'id',
        },
      };
    }

    const role: PersistedRole = isBootstrappedOwner ? 'owner' : 'member';
    const username = sanitizeProfileUsername(overrides?.username, user);
    const rawDisplayName = (overrides?.displayName || user.displayName || '').trim();
    const displayName = (rawDisplayName || username).slice(0, 100);
    const authMethod = overrides?.authMethod || (hasGoogleProvider ? 'google' : 'password');

    const profilePayload: Record<string, unknown> = {
      uid: user.uid,
      username,
      displayName,
      role,
      bio: (isBootstrappedOwner
        ? 'Administrator Utama & Kurator Koleksi Perpustakaan Meliorema.'
        : 'Anggota pembaca Perpustakaan Meliorema.'
      ).slice(0, 500),
      avatarUrl: safeAvatarUrl,
      googleLinked: hasGoogleProvider,
      authMethod,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const privatePayload: Record<string, unknown> = {
      uid: user.uid,
      email: (user.email || `${username}@auth.meliorema.id`).slice(0, 160),
      recoveryEmail: (
        overrides?.recoveryEmail || (hasGoogleProvider ? user.email || '' : '')
      ).slice(0, 160),
      preferredLanguage: 'id',
      updatedAt: serverTimestamp(),
    };

    let createdByConcurrentWrite = false;
    try {
      await setDoc(doc(db, 'users', user.uid), profilePayload);
    } catch (error) {
      // Recover gracefully if a concurrent tab/listener created the user document milliseconds earlier.
      try {
        const raced = await loadUserProfile(user.uid);
        if (raced.profile) {
          createdByConcurrentWrite = true;
        }
      } catch {
        // Ignore secondary read errors and surface original permission error below
      }
      if (!createdByConcurrentWrite) {
        handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}`);
      }
    }

    if (!createdByConcurrentWrite) {
      try {
        await setDoc(doc(db, 'users', user.uid, 'private', 'info'), privatePayload);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}/private/info`);
      }

      try {
        const usernameRef = doc(db, 'usernames', username);
        const unameSnap = await getDoc(usernameRef);
        if (!unameSnap.exists()) {
          await setDoc(usernameRef, {
            uid: user.uid,
            username,
            createdAt: serverTimestamp(),
          });
        }
      } catch {
        // Non-blocking if derived username collided on automatic Google sign-in
      }

      try {
        await addDoc(collection(db, 'notifications'), {
          userId: user.uid,
          title: 'Selamat Datang di Perpustakaan Meliorema',
          message: isBootstrappedOwner
            ? 'Akun Administrator Utama Anda aktif dengan akses penuh pengelolaan katalog, anggota, dan moderasi.'
            : 'Akun keanggotaan Anda aktif. Anda kini dapat meminjam dan membaca koleksi E-Novel, Novel Meta Pop, serta Komik.',
          type: 'system',
          isRead: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-critical
      }
    }

    const finalLoaded = await loadUserProfile(user.uid);
    return {
      profile: finalLoaded.profile || (profilePayload as unknown as UserProfile),
      privateInfo: finalLoaded.privateInfo || (privatePayload as unknown as UserPrivateInfo),
    };
  })();

  inFlightProfileSyncs.set(user.uid, run);
  try {
    return await run;
  } finally {
    inFlightProfileSyncs.delete(user.uid);
  }
}

export async function checkUsernameAvailability(username: string): Promise<boolean> {
  const clean = username.trim().toLowerCase();
  try {
    const snap = await getDoc(doc(db, 'usernames', clean));
    return !snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `usernames/${clean}`);
  }
}

export async function updateOwnProfile(
  uid: string,
  updates: {
    displayName: string;
    bio: string;
    recoveryEmail?: string;
    googleLinked?: boolean;
    authMethod?: 'google' | 'password' | 'linked';
    avatarUrl?: string;
  }
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      displayName: updates.displayName.trim().slice(0, 100),
      bio: updates.bio.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    };
    if (typeof updates.googleLinked === 'boolean') {
      payload.googleLinked = updates.googleLinked;
    }
    if (updates.authMethod) {
      payload.authMethod = updates.authMethod;
    }
    if (typeof updates.avatarUrl === 'string') {
      payload.avatarUrl = updates.avatarUrl.slice(0, 500);
    }
    await updateDoc(doc(db, 'users', uid), payload);

    if (typeof updates.recoveryEmail === 'string') {
      const privSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
      const existingPriv = privSnap.exists()
        ? (privSnap.data() as UserPrivateInfo)
        : null;
      const nextPayload: Record<string, unknown> = {
        uid,
        email: existingPriv?.email || '',
        recoveryEmail: updates.recoveryEmail.trim().slice(0, 160),
        preferredLanguage: existingPriv?.preferredLanguage || 'id',
        updatedAt: serverTimestamp(),
      };
      if (typeof existingPriv?.accessibilityPrefs === 'string') {
        nextPayload.accessibilityPrefs = existingPriv.accessibilityPrefs.slice(0, 2000);
      }
      await setDoc(doc(db, 'users', uid, 'private', 'info'), nextPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function saveUserAccessibilityPreferences(
  uid: string,
  serializedPrefs: string
): Promise<void> {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) return;
  try {
    const infoRef = doc(db, 'users', uid, 'private', 'info');
    const privSnap = await getDoc(infoRef);
    const existingPriv = privSnap.exists()
      ? (privSnap.data() as UserPrivateInfo)
      : null;

    const payload: Record<string, unknown> = {
      uid,
      email: (
        existingPriv?.email ||
        auth.currentUser.email ||
        `${uid}@auth.meliorema.id`
      ).slice(0, 160),
      preferredLanguage: existingPriv?.preferredLanguage || 'id',
      accessibilityPrefs: serializedPrefs.slice(0, 2000),
      updatedAt: serverTimestamp(),
    };
    if (typeof existingPriv?.recoveryEmail === 'string') {
      payload.recoveryEmail = existingPriv.recoveryEmail.slice(0, 160);
    }

    await setDoc(infoRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/private/info`);
  }
}

// ---------------------------------------------------------------------------
// Library Policy Settings
// ---------------------------------------------------------------------------
export async function fetchLibraryPolicy(): Promise<LibraryPolicy> {
  try {
    const snap = await getDoc(doc(db, 'librarySettings', 'policy'));
    if (!snap.exists()) {
      return DEFAULT_LIBRARY_POLICY;
    }
    const data = snap.data() as Partial<LibraryPolicy>;
    return {
      defaultLoanDays: data.defaultLoanDays ?? DEFAULT_LIBRARY_POLICY.defaultLoanDays,
      maxBooksPerMember: data.maxBooksPerMember ?? DEFAULT_LIBRARY_POLICY.maxBooksPerMember,
      maxRenewals: data.maxRenewals ?? DEFAULT_LIBRARY_POLICY.maxRenewals,
      renewalDays: data.renewalDays ?? DEFAULT_LIBRARY_POLICY.renewalDays,
      reminderDaysBeforeDue:
        data.reminderDaysBeforeDue ?? DEFAULT_LIBRARY_POLICY.reminderDaysBeforeDue,
      enableDueReminders:
        data.enableDueReminders ?? DEFAULT_LIBRARY_POLICY.enableDueReminders,
      enableOverdueAlerts:
        data.enableOverdueAlerts ?? DEFAULT_LIBRARY_POLICY.enableOverdueAlerts,
      updatedBy: data.updatedBy,
      updatedAt: data.updatedAt,
    };
  } catch {
    return DEFAULT_LIBRARY_POLICY;
  }
}

export async function saveLibraryPolicy(
  ownerUid: string,
  policy: LibraryPolicy
): Promise<void> {
  const cleanPolicy: LibraryPolicy = {
    defaultLoanDays: Math.round(policy.defaultLoanDays),
    maxBooksPerMember: Math.round(policy.maxBooksPerMember),
    maxRenewals: Math.round(policy.maxRenewals),
    renewalDays: Math.round(policy.renewalDays),
    reminderDaysBeforeDue: Math.max(1, Math.min(14, Math.round(policy.reminderDaysBeforeDue ?? 2))),
    enableDueReminders: policy.enableDueReminders !== false,
    enableOverdueAlerts: policy.enableOverdueAlerts !== false,
  };
  const err = validateLibraryPolicyInput(cleanPolicy);
  if (err) {
    throw new Error(err);
  }
  try {
    await setDoc(doc(db, 'librarySettings', 'policy'), {
      ...cleanPolicy,
      updatedBy: ownerUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'librarySettings/policy');
  }
}

// ---------------------------------------------------------------------------
// Catalog Collections
// ---------------------------------------------------------------------------
function normalizeCollectionItem(id: string, raw: Record<string, unknown>): CollectionItem {
  const base = raw as unknown as Partial<CollectionItem>;
  return {
    id,
    accessionNumber: base.accessionNumber || 'MLR-DOC',
    title: base.title || 'Tanpa Judul',
    authorName: base.authorName || 'Penulis Meliorema',
    authorUid: base.authorUid,
    category: base.category || 'e-novel',
    genre: base.genre || 'Umum',
    synopsis: base.synopsis || '',
    coverUrl: base.coverUrl,
    coverStoragePath: base.coverStoragePath,
    pdfStoragePath: base.pdfStoragePath,
    audioStoragePath: base.audioStoragePath,
    language: base.language || 'Bahasa Indonesia',
    pageCount: Number(base.pageCount) || 100,
    totalChapters: Number(base.totalChapters) || 1,
    publishedYear: Number(base.publishedYear) || 2026,
    loanQuota: typeof base.loanQuota === 'number' ? base.loanQuota : 5,
    activeLoanCount: typeof base.activeLoanCount === 'number' ? base.activeLoanCount : 0,
    isPublished: typeof base.isPublished === 'boolean' ? base.isPublished : true,
    isFeatured: typeof base.isFeatured === 'boolean' ? base.isFeatured : false,
    availabilityStatus: base.availabilityStatus || 'available',
    createdBy: base.createdBy || 'owner',
    createdAt: base.createdAt,
    updatedAt: base.updatedAt,
  };
}

export async function fetchCatalogBooks(includeUnpublished = false): Promise<{
  books: CollectionItem[];
  fromFirestore: boolean;
}> {
  try {
    const q = includeUnpublished
      ? query(collection(db, 'collections'), limit(100))
      : query(collection(db, 'collections'), where('isPublished', '==', true), limit(100));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { books: CURATED_MELIOREMA_CATALOG, fromFirestore: false };
    }
    const items = snap.docs.map((d) =>
      normalizeCollectionItem(d.id, d.data() as Record<string, unknown>)
    );
    return { books: items, fromFirestore: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'collections');
  }
}

export async function fetchBookChapters(book: CollectionItem): Promise<CollectionChapter[]> {
  try {
    const q = query(
      collection(db, 'collections', book.id, 'chapters'),
      orderBy('chapterNumber', 'asc'),
      limit(100)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return getFallbackChaptersForBook(book);
    }
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as CollectionChapter));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `collections/${book.id}/chapters`);
  }
}

export async function seedInitialCatalogByOwner(ownerUid: string): Promise<number> {
  try {
    const batch = writeBatch(db);
    let count = 0;
    for (const item of CURATED_MELIOREMA_CATALOG) {
      const ref = doc(db, 'collections', item.id);
      batch.set(ref, {
        ...item,
        loanQuota: item.loanQuota ?? 5,
        activeLoanCount: 0,
        isPublished: true,
        isFeatured: Boolean(item.isFeatured),
        createdBy: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    }

    batch.set(doc(db, 'librarySettings', 'policy'), {
      ...DEFAULT_LIBRARY_POLICY,
      updatedBy: ownerUid,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    for (const item of CURATED_MELIOREMA_CATALOG) {
      const chapters = getFallbackChaptersForBook(item);
      const chapterBatch = writeBatch(db);
      for (const ch of chapters) {
        chapterBatch.set(doc(db, 'collections', item.id, 'chapters', ch.id), {
          chapterNumber: ch.chapterNumber,
          title: ch.title,
          content: ch.content,
          estimatedMinutes: ch.estimatedMinutes,
          updatedAt: serverTimestamp(),
        });
      }
      await chapterBatch.commit();
    }
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'collections');
  }
}

export async function upsertCollectionBookByOwner(
  ownerUid: string,
  input: {
    id?: string;
    accessionNumber: string;
    title: string;
    authorName: string;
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
    isPublished: boolean;
    isFeatured: boolean;
    availabilityStatus: AvailabilityStatus;
  }
): Promise<string> {
  const id = input.id
    ? sanitizeSlugId(input.id)
    : `${sanitizeSlugId(input.title)}-${Date.now().toString(36)}`;
  const docRef = doc(db, 'collections', id);
  const cleanLoanQuota = Math.max(1, Math.min(1000, Math.round(input.loanQuota || 5)));

  try {
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      const prev = existing.data() as Partial<CollectionItem>;
      await updateDoc(docRef, {
        accessionNumber: input.accessionNumber.trim().slice(0, 32),
        title: input.title.trim().slice(0, 180),
        authorName: input.authorName.trim().slice(0, 120),
        category: input.category,
        genre: input.genre.trim().slice(0, 60),
        synopsis: input.synopsis.trim().slice(0, 3000),
        coverUrl: (input.coverUrl || '').trim().slice(0, 500),
        coverStoragePath: (input.coverStoragePath || prev.coverStoragePath || '').trim().slice(0, 500),
        pdfStoragePath: (input.pdfStoragePath || '').trim().slice(0, 500),
        audioStoragePath: (input.audioStoragePath || '').trim().slice(0, 500),
        language: input.language.trim().slice(0, 40),
        pageCount: Math.max(1, Math.min(10000, Math.round(input.pageCount))),
        totalChapters: Math.max(1, Math.min(2000, Math.round(input.totalChapters))),
        publishedYear: Math.max(1900, Math.min(2100, Math.round(input.publishedYear))),
        loanQuota: cleanLoanQuota,
        activeLoanCount: typeof prev.activeLoanCount === 'number' ? prev.activeLoanCount : 0,
        isPublished: input.isPublished,
        isFeatured: input.isFeatured,
        availabilityStatus: input.availabilityStatus,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        id,
        accessionNumber: input.accessionNumber.trim().slice(0, 32),
        title: input.title.trim().slice(0, 180),
        authorName: input.authorName.trim().slice(0, 120),
        category: input.category,
        genre: input.genre.trim().slice(0, 60),
        synopsis: input.synopsis.trim().slice(0, 3000),
        coverUrl: (input.coverUrl || '').trim().slice(0, 500),
        coverStoragePath: (input.coverStoragePath || '').trim().slice(0, 500),
        pdfStoragePath: (input.pdfStoragePath || '').trim().slice(0, 500),
        audioStoragePath: (input.audioStoragePath || '').trim().slice(0, 500),
        language: input.language.trim().slice(0, 40),
        pageCount: Math.max(1, Math.min(10000, Math.round(input.pageCount))),
        totalChapters: Math.max(1, Math.min(2000, Math.round(input.totalChapters))),
        publishedYear: Math.max(1900, Math.min(2100, Math.round(input.publishedYear))),
        loanQuota: cleanLoanQuota,
        activeLoanCount: 0,
        isPublished: input.isPublished,
        isFeatured: input.isFeatured,
        availabilityStatus: input.availabilityStatus,
        createdBy: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `collections/${id}`);
  }
}

export async function deleteCollectionBookByOwner(bookId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'collections', bookId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `collections/${bookId}`);
  }
}

// ---------------------------------------------------------------------------
// Concurrency-Safe Lending, Renewal, Return & Activity Tracking
// ---------------------------------------------------------------------------
export async function fetchUserLoans(uid: string): Promise<LoanRecord[]> {
  try {
    const q = query(collection(db, 'loans'), where('userId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      transactionId: (d.data().transactionId as string) || d.id,
      renewalCount: Number(d.data().renewalCount) || 0,
      ...d.data(),
    } as LoanRecord));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'loans');
  }
}

async function logReadingActivityInternal(payload: {
  userId: string;
  bookId: string;
  bookTitle: string;
  bookCategory: BookCategory;
  actionType: ReadingActivity['actionType'];
  pagesRead: number;
  minutesSpent: number;
}): Promise<void> {
  try {
    if (auth.currentUser?.uid !== payload.userId) {
      return;
    }
    await addDoc(collection(db, 'readingActivities'), {
      userId: payload.userId,
      bookId: payload.bookId,
      bookTitle: payload.bookTitle.slice(0, 180),
      bookCategory: payload.bookCategory,
      actionType: payload.actionType,
      pagesRead: Math.max(0, Math.min(10000, Math.round(payload.pagesRead))),
      minutesSpent: Math.max(0, Math.min(1440, Math.round(payload.minutesSpent))),
      dateKey: formatDateKey(new Date()),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-critical telemetry/history append
  }
}

export async function borrowCollectionBook(uid: string, book: CollectionItem): Promise<LoanRecord> {
  const bookRef = doc(db, 'collections', book.id);
  const lockId = `${uid}_${book.id}`;
  const lockRef = doc(db, 'activeLoans', lockId);
  const policyRef = doc(db, 'librarySettings', 'policy');

  const uniqueSuffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const loanId = `${uid}_${book.id}_${uniqueSuffix}`.slice(0, 120);
  const transactionId = `MLR-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 5)
    .toUpperCase()}`;
  const loanRef = doc(db, 'loans', loanId);

  try {
    const policy = await fetchLibraryPolicy();
    const existingLoans = await fetchUserLoans(uid);
    const activeCountForMember = existingLoans.filter((l) => l.status === 'active').length;
    if (activeCountForMember >= policy.maxBooksPerMember) {
      throw new Error(
        `Anda sudah meminjam ${activeCountForMember} koleksi aktif (batas maksimal ${policy.maxBooksPerMember} buku). Kembalikan salah satu buku terlebih dahulu.`
      );
    }

    const dueDate = new Date(Date.now() + policy.defaultLoanDays * 24 * 60 * 60 * 1000);

    await runTransaction(db, async (tx) => {
      const [bookSnap, lockSnap, policySnap] = await Promise.all([
        tx.get(bookRef),
        tx.get(lockRef),
        tx.get(policyRef),
      ]);

      if (!bookSnap.exists()) {
        throw new Error(
          'Koleksi ini belum disinkronkan ke basis data Firestore. Minta Administrator Utama (Owner) menekan "Sinkronkan Katalog Awal" di Dashboard Owner.'
        );
      }

      if (lockSnap.exists()) {
        throw new Error('Anda sudah meminjam buku ini secara aktif dan belum mengembalikannya.');
      }

      const bookData = bookSnap.data() as Partial<CollectionItem>;
      if (bookData.isPublished === false || bookData.availabilityStatus !== 'available') {
        throw new Error('Koleksi ini sedang tidak tersedia untuk dipinjam.');
      }

      const currentActive = Number(bookData.activeLoanCount) || 0;
      const quota = Number(bookData.loanQuota) || 5;
      if (currentActive >= quota) {
        throw new Error(
          `Kuota peminjaman untuk "${book.title}" sedang penuh (${currentActive}/${quota} eksemplar).`
        );
      }

      const txPolicyDays = policySnap.exists()
        ? Number((policySnap.data() as LibraryPolicy).defaultLoanDays) || policy.defaultLoanDays
        : policy.defaultLoanDays;
      const effectiveDueDate = new Date(Date.now() + txPolicyDays * 24 * 60 * 60 * 1000);

      tx.set(lockRef, {
        loanId,
        userId: uid,
        bookId: book.id,
        createdAt: serverTimestamp(),
      });

      tx.set(loanRef, {
        transactionId,
        userId: uid,
        bookId: book.id,
        bookTitle: book.title.slice(0, 180),
        bookCategory: book.category,
        status: 'active',
        renewalCount: 0,
        renewalStatus: 'none',
        borrowedAt: serverTimestamp(),
        dueAt: effectiveDueDate,
        updatedAt: serverTimestamp(),
      });

      tx.update(bookRef, {
        activeLoanCount: currentActive + 1,
        updatedAt: serverTimestamp(),
      });
    });

    await logReadingActivityInternal({
      userId: uid,
      bookId: book.id,
      bookTitle: book.title,
      bookCategory: book.category,
      actionType: 'borrow',
      pagesRead: 0,
      minutesSpent: 0,
    });

    try {
      await addDoc(collection(db, 'notifications'), {
        userId: uid,
        title: 'Peminjaman Koleksi Berhasil',
        message: `"${book.title}" (${transactionId}) telah ditambahkan ke My Library. Tanggal jatuh tempo pengembalian: ${dueDate.toLocaleDateString('id-ID')}.`,
        type: 'loan',
        loanId,
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking
    }

    return {
      id: loanId,
      transactionId,
      userId: uid,
      bookId: book.id,
      bookTitle: book.title,
      bookCategory: book.category,
      status: 'active',
      renewalCount: 0,
      renewalStatus: 'none',
      dueAt: dueDate,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('belum disinkronkan') ||
        error.message.includes('Kuota peminjaman') ||
        error.message.includes('batas maksimal') ||
        error.message.includes('sudah meminjam') ||
        error.message.includes('tidak tersedia'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `loans/${loanId}`);
  }
}

export async function returnLoanRecord(loan: LoanRecord): Promise<void> {
  const loanRef = doc(db, 'loans', loan.id);
  const lockRef = doc(db, 'activeLoans', `${loan.userId}_${loan.bookId}`);
  const bookRef = doc(db, 'collections', loan.bookId);

  try {
    await runTransaction(db, async (tx) => {
      const [loanSnap, lockSnap, bookSnap] = await Promise.all([
        tx.get(loanRef),
        tx.get(lockRef),
        tx.get(bookRef),
      ]);

      if (!loanSnap.exists()) {
        throw new Error('Data peminjaman tidak ditemukan.');
      }
      if ((loanSnap.data() as LoanRecord).status === 'returned') {
        return;
      }

      tx.update(loanRef, {
        status: 'returned',
        returnedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (lockSnap.exists()) {
        tx.delete(lockRef);
      }

      if (bookSnap.exists()) {
        const curActive = Number((bookSnap.data() as Partial<CollectionItem>).activeLoanCount) || 0;
        tx.update(bookRef, {
          activeLoanCount: Math.max(0, curActive - 1),
          updatedAt: serverTimestamp(),
        });
      }
    });

    await logReadingActivityInternal({
      userId: loan.userId,
      bookId: loan.bookId,
      bookTitle: loan.bookTitle,
      bookCategory: loan.bookCategory,
      actionType: 'return',
      pagesRead: 0,
      minutesSpent: 0,
    });

    try {
      if (auth.currentUser?.uid === loan.userId) {
        await addDoc(collection(db, 'notifications'), {
          userId: loan.userId,
          title: 'Pengembalian Koleksi Berhasil',
          message: `Koleksi "${loan.bookTitle}" (${loan.transactionId}) telah resmi dikembalikan. Pengingat jatuh tempo untuk transaksi ini dihentikan otomatis.`,
          type: 'loan',
          loanId: loan.id,
          isRead: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-blocking
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('tidak ditemukan')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `loans/${loan.id}`);
  }
}

export async function renewLoanRecord(loan: LoanRecord): Promise<Date> {
  const loanRef = doc(db, 'loans', loan.id);
  const policy = await fetchLibraryPolicy();

  try {
    let nextDueDate = new Date(Date.now() + policy.renewalDays * 24 * 60 * 60 * 1000);
    await runTransaction(db, async (tx) => {
      const loanSnap = await tx.get(loanRef);
      if (!loanSnap.exists()) {
        throw new Error('Catatan peminjaman tidak ditemukan.');
      }
      const data = loanSnap.data() as LoanRecord;
      if (data.status !== 'active') {
        throw new Error('Hanya peminjaman aktif yang dapat diperpanjang.');
      }
      const currentRenewals = Number(data.renewalCount) || 0;
      if (currentRenewals >= policy.maxRenewals) {
        throw new Error(
          `Batas maksimal perpanjangan (${policy.maxRenewals} kali) telah tercapai untuk koleksi ini.`
        );
      }

      const baseDue = toDateValue(data.dueAt) || new Date();
      nextDueDate = new Date(
        Math.max(baseDue.getTime(), Date.now()) + policy.renewalDays * 24 * 60 * 60 * 1000
      );

      tx.update(loanRef, {
        dueAt: nextDueDate,
        renewalCount: currentRenewals + 1,
        renewalStatus: 'approved',
        updatedAt: serverTimestamp(),
      });
    });

    await logReadingActivityInternal({
      userId: loan.userId,
      bookId: loan.bookId,
      bookTitle: loan.bookTitle,
      bookCategory: loan.bookCategory,
      actionType: 'renew',
      pagesRead: 0,
      minutesSpent: 0,
    });

    try {
      if (auth.currentUser?.uid === loan.userId) {
        await addDoc(collection(db, 'notifications'), {
          userId: loan.userId,
          title: 'Perpanjangan Masa Pinjam Disetujui',
          message: `Peminjaman "${loan.bookTitle}" diperpanjang hingga ${nextDueDate.toLocaleDateString('id-ID')}.`,
          type: 'renewal',
          loanId: loan.id,
          isRead: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-blocking
    }

    return nextDueDate;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Batas maksimal') ||
        error.message.includes('peminjaman aktif') ||
        error.message.includes('tidak ditemukan'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `loans/${loan.id}`);
  }
}

export async function requestLoanRenewal(loan: LoanRecord, reason: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'loans', loan.id), {
      renewalStatus: 'pending',
      renewalReason: reason.trim().slice(0, 300) || 'Membutuhkan tambahan waktu membaca.',
      updatedAt: serverTimestamp(),
    });
    if (auth.currentUser?.uid === loan.userId) {
      await addDoc(collection(db, 'notifications'), {
        userId: loan.userId,
        title: 'Permintaan Perpanjangan Terkirim',
        message: `Permintaan perpanjangan untuk "${loan.bookTitle}" menunggu peninjauan Administrator Utama.`,
        type: 'renewal',
        loanId: loan.id,
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `loans/${loan.id}`);
  }
}

export async function decideLoanRenewalByOwner(
  loan: LoanRecord,
  decision: 'approved' | 'rejected',
  notes = ''
): Promise<void> {
  const loanRef = doc(db, 'loans', loan.id);
  const policy = await fetchLibraryPolicy();

  try {
    let nextDueDate = toDateValue(loan.dueAt) || new Date();
    if (decision === 'approved') {
      nextDueDate = new Date(
        Math.max(nextDueDate.getTime(), Date.now()) + policy.renewalDays * 24 * 60 * 60 * 1000
      );
      await updateDoc(loanRef, {
        dueAt: nextDueDate,
        renewalCount: (loan.renewalCount || 0) + 1,
        renewalStatus: 'approved',
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(loanRef, {
        renewalStatus: 'rejected',
        updatedAt: serverTimestamp(),
      });
    }

    await addDoc(collection(db, 'notifications'), {
      userId: loan.userId,
      title:
        decision === 'approved'
          ? 'Permintaan Perpanjangan Disetujui'
          : 'Permintaan Perpanjangan Ditolak',
      message:
        decision === 'approved'
          ? `Perpanjangan koleksi "${loan.bookTitle}" disetujui Owner. Jatuh tempo baru: ${nextDueDate.toLocaleDateString('id-ID')}. ${notes}`.trim().slice(0, 600)
          : `Permintaan perpanjangan untuk "${loan.bookTitle}" ditolak Owner. ${notes || 'Harap kembalikan sesuai jadwal.'}`.trim().slice(0, 600),
      type: 'renewal',
      loanId: loan.id,
      isRead: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `loans/${loan.id}`);
  }
}

// ---------------------------------------------------------------------------
// Reading Progress, Favorites & Reading Activities
// ---------------------------------------------------------------------------
export async function fetchUserReadingProgress(uid: string): Promise<ReadingProgress[]> {
  try {
    const q = query(
      collection(db, 'readingProgress'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const raw = d.data() as Partial<ReadingProgress>;
      return {
        id: d.id,
        userId: raw.userId || uid,
        bookId: raw.bookId || '',
        bookTitle: raw.bookTitle || '',
        bookCategory: raw.bookCategory || 'e-novel',
        lastPage: Number(raw.lastPage) || Number(raw.currentChapter) || 1,
        totalPages: Number(raw.totalPages) || Number(raw.totalChapters) || 1,
        currentChapter: Number(raw.currentChapter) || 1,
        totalChapters: Number(raw.totalChapters) || 1,
        percentComplete: Number(raw.percentComplete) || 0,
        minutesRead: Number(raw.minutesRead) || 0,
        readingMode: raw.readingMode === 'vertical' ? 'vertical' : 'page',
        lastTtsPage: typeof raw.lastTtsPage === 'number' ? raw.lastTtsPage : undefined,
        lastTtsIndex: typeof raw.lastTtsIndex === 'number' ? raw.lastTtsIndex : undefined,
        ttsSpeed: typeof raw.ttsSpeed === 'number' ? raw.ttsSpeed : undefined,
        ttsVolume: typeof raw.ttsVolume === 'number' ? raw.ttsVolume : undefined,
        lastReadAt: raw.lastReadAt,
        updatedAt: raw.updatedAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'readingProgress');
  }
}

export async function saveReadingProgress(
  uid: string,
  book: CollectionItem,
  options: {
    lastPage: number;
    totalPages: number;
    currentChapter?: number;
    readingMode?: ReadingMode;
    minutesIncrement?: number;
    recordActivity?: boolean;
    pagesDelta?: number;
    lastTtsPage?: number;
    lastTtsIndex?: number;
    ttsSpeed?: number;
    ttsVolume?: number;
  }
): Promise<void> {
  const progressId = `${uid}_${book.id}`;
  const totalPages = Math.max(1, Math.round(options.totalPages));
  const lastPage = Math.max(1, Math.min(totalPages, Math.round(options.lastPage)));
  const totalChapters = Math.max(1, book.totalChapters);
  const currentChapter = Math.max(
    1,
    Math.min(
      totalChapters,
      Math.round(options.currentChapter || Math.ceil((lastPage / totalPages) * totalChapters))
    )
  );
  const percentComplete = Math.min(100, Math.max(1, Math.round((lastPage / totalPages) * 100)));
  const readingMode: ReadingMode = options.readingMode || (book.category === 'komik' ? 'vertical' : 'page');
  const minutesIncrement = Math.max(0, Math.round(options.minutesIncrement ?? 1));

  try {
    const bookSnap = await getDoc(doc(db, 'collections', book.id));
    if (!bookSnap.exists()) {
      return;
    }
    const ref = doc(db, 'readingProgress', progressId);
    const existing = await getDoc(ref);
    const prevData = existing.exists() ? (existing.data() as ReadingProgress) : undefined;
    const prevPercent = prevData?.percentComplete || 0;
    const prevMinutes = prevData?.minutesRead || 0;

    const mergedPercent = Math.max(prevPercent, percentComplete);
    const ttsFields: Record<string, unknown> = {};
    const finalTtsPage = options.lastTtsPage ?? prevData?.lastTtsPage;
    const finalTtsIndex = options.lastTtsIndex ?? prevData?.lastTtsIndex;
    const finalTtsSpeed = options.ttsSpeed ?? prevData?.ttsSpeed;
    const finalTtsVolume = options.ttsVolume ?? prevData?.ttsVolume;

    if (typeof finalTtsPage === 'number') ttsFields.lastTtsPage = Math.max(1, Math.round(finalTtsPage));
    if (typeof finalTtsIndex === 'number') ttsFields.lastTtsIndex = Math.max(0, Math.round(finalTtsIndex));
    if (typeof finalTtsSpeed === 'number') ttsFields.ttsSpeed = Math.min(2.5, Math.max(0.5, finalTtsSpeed));
    if (typeof finalTtsVolume === 'number') ttsFields.ttsVolume = Math.min(1, Math.max(0, finalTtsVolume));

    if (existing.exists()) {
      await updateDoc(ref, {
        lastPage,
        totalPages,
        currentChapter,
        totalChapters,
        percentComplete: mergedPercent,
        minutesRead: Math.min(100000, prevMinutes + minutesIncrement),
        readingMode,
        ...ttsFields,
        lastReadAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        bookId: book.id,
        bookTitle: book.title.slice(0, 180),
        bookCategory: book.category,
        lastPage,
        totalPages,
        currentChapter,
        totalChapters,
        percentComplete: mergedPercent,
        minutesRead: Math.max(1, minutesIncrement),
        readingMode,
        ...ttsFields,
        lastReadAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (options.recordActivity) {
      await logReadingActivityInternal({
        userId: uid,
        bookId: book.id,
        bookTitle: book.title,
        bookCategory: book.category,
        actionType: mergedPercent >= 100 && prevPercent < 100 ? 'complete' : 'read',
        pagesRead: Math.max(1, options.pagesDelta ?? 1),
        minutesSpent: Math.max(1, minutesIncrement),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `readingProgress/${progressId}`);
  }
}

export async function fetchUserFavorites(uid: string): Promise<FavoriteBook[]> {
  try {
    const q = query(collection(db, 'favorites'), where('userId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as FavoriteBook));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'favorites');
  }
}

export async function toggleFavoriteBook(
  uid: string,
  book: CollectionItem,
  currentlyFavorite: boolean
): Promise<boolean> {
  const favId = `${uid}_${book.id}`;
  const favRef = doc(db, 'favorites', favId);
  try {
    if (currentlyFavorite) {
      await deleteDoc(favRef);
      return false;
    }
    const bookSnap = await getDoc(doc(db, 'collections', book.id));
    if (!bookSnap.exists()) {
      throw new Error(
        'Koleksi ini belum disinkronkan ke basis data Firestore. Minta Administrator Utama (Owner) menekan "Sinkronkan Katalog Awal".'
      );
    }
    await setDoc(favRef, {
      userId: uid,
      bookId: book.id,
      bookTitle: book.title.slice(0, 180),
      bookCategory: book.category,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('belum disinkronkan')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `favorites/${favId}`);
  }
}

export async function fetchUserReadingActivities(uid: string): Promise<ReadingActivity[]> {
  try {
    const q = query(collection(db, 'readingActivities'), where('userId', '==', uid), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as ReadingActivity));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'readingActivities');
  }
}

// ---------------------------------------------------------------------------
// Notification Center & Automated Due/Overdue Deduplication
// ---------------------------------------------------------------------------
export async function fetchUserNotifications(uid: string): Promise<NotificationItem[]> {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', uid),
      limit(80)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as NotificationItem));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function markNotificationAsRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      isRead: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsAsRead(notifications: NotificationItem[]): Promise<void> {
  const unread = notifications.filter((n) => !n.isRead);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const item of unread.slice(0, 100)) {
      batch.update(doc(db, 'notifications', item.id), {
        isRead: true,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

export async function syncMemberLoanNotifications(
  uid: string,
  loans: LoanRecord[],
  policy: LibraryPolicy
): Promise<number> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return 0;
  const activeLoans = loans.filter((l) => l.status === 'active');
  if (activeLoans.length === 0) return 0;

  try {
    const logSnap = await getDocs(
      query(collection(db, 'notificationDispatchLogs'), where('userId', '==', uid), limit(200))
    );
    const existingKeys = new Set<string>(
      logSnap.docs
        .map((d) => (d.data() as { dedupKey?: string }).dedupKey || '')
        .filter(Boolean)
    );

    const dispatches = evaluateLoanReminders(activeLoans, policy, existingKeys, new Date());
    if (dispatches.length === 0) return 0;

    let sent = 0;
    for (const item of dispatches.slice(0, 20)) {
      const logRef = doc(db, 'notificationDispatchLogs', item.logDocId);
      const notifRef = doc(db, 'notifications', `auto_${item.logDocId}`);
      try {
        await runTransaction(db, async (tx) => {
          const existingLog = await tx.get(logRef);
          if (existingLog.exists()) return;

          tx.set(logRef, {
            dedupKey: item.dedupKey,
            loanId: item.loanId,
            userId: uid,
            kind: item.kind,
            createdAt: serverTimestamp(),
          });
          tx.set(notifRef, {
            userId: uid,
            title: item.title.slice(0, 140),
            message: item.message.slice(0, 600),
            type: item.notificationType,
            loanId: item.loanId,
            dedupKey: item.dedupKey,
            isRead: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        sent += 1;
      } catch {
        // Skip duplicate collision
      }
    }
    return sent;
  } catch {
    return 0;
  }
}

export async function sendAdminBroadcastNotification(
  targetUserId: string | 'all',
  users: UserProfile[],
  title: string,
  message: string
): Promise<number> {
  const recipients =
    targetUserId === 'all'
      ? users.filter((u) => u.isActive).map((u) => u.uid)
      : [targetUserId];
  if (recipients.length === 0) return 0;

  try {
    const batch = writeBatch(db);
    let count = 0;
    for (const uid of recipients.slice(0, 100)) {
      const ref = doc(collection(db, 'notifications'));
      batch.set(ref, {
        userId: uid,
        title: title.trim().slice(0, 140),
        message: message.trim().slice(0, 600),
        type: 'announcement',
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    }
    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'notifications');
  }
}

// ---------------------------------------------------------------------------
// Owner Administration (Users, Loans, Moderation)
// ---------------------------------------------------------------------------
export async function listAllUsersForOwner(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function updateUserRoleByOwner(
  targetUid: string,
  role: PersistedRole,
  isActive: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role,
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function listAllLoansForOwner(): Promise<LoanRecord[]> {
  try {
    const q = query(collection(db, 'loans'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      transactionId: (d.data().transactionId as string) || d.id,
      renewalCount: Number(d.data().renewalCount) || 0,
      ...d.data(),
    } as LoanRecord));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'loans');
  }
}

// ---------------------------------------------------------------------------
// Member Author Contributions, Translations, Voice Recordings & Owner Voice Studio
// ---------------------------------------------------------------------------
export async function fetchAuthorContributions(
  uid: string,
  isOwnerView: boolean
): Promise<AuthorContribution[]> {
  try {
    const q = isOwnerView
      ? query(collection(db, 'contributions'), limit(50))
      : query(collection(db, 'contributions'), where('authorUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as AuthorContribution));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'contributions');
  }
}

export async function submitAuthorContribution(
  authorUid: string,
  authorName: string,
  input: {
    title: string;
    category: BookCategory;
    genre: string;
    language?: string;
    synopsis: string;
    manuscriptExcerpt: string;
    pdfStoragePath?: string;
    coverStoragePath?: string;
  }
): Promise<void> {
  try {
    await addDoc(collection(db, 'contributions'), {
      authorUid,
      authorName: authorName.slice(0, 120),
      title: input.title.trim().slice(0, 180),
      category: input.category,
      genre: input.genre.trim().slice(0, 60),
      language: (input.language || 'Bahasa Indonesia').trim().slice(0, 40),
      synopsis: input.synopsis.trim().slice(0, 2000),
      manuscriptExcerpt: input.manuscriptExcerpt.trim().slice(0, 10000),
      pdfStoragePath: (input.pdfStoragePath || '').trim().slice(0, 500),
      coverStoragePath: (input.coverStoragePath || '').trim().slice(0, 500),
      status: 'pending',
      reviewerNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'contributions');
  }
}

export async function updateAuthorContributionByAuthor(
  contributionId: string,
  input: {
    title: string;
    category: BookCategory;
    genre: string;
    language?: string;
    synopsis: string;
    manuscriptExcerpt: string;
    pdfStoragePath?: string;
    coverStoragePath?: string;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'contributions', contributionId), {
      title: input.title.trim().slice(0, 180),
      category: input.category,
      genre: input.genre.trim().slice(0, 60),
      language: (input.language || 'Bahasa Indonesia').trim().slice(0, 40),
      synopsis: input.synopsis.trim().slice(0, 2000),
      manuscriptExcerpt: input.manuscriptExcerpt.trim().slice(0, 10000),
      pdfStoragePath: (input.pdfStoragePath || '').trim().slice(0, 500),
      coverStoragePath: (input.coverStoragePath || '').trim().slice(0, 500),
      status: 'pending',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `contributions/${contributionId}`);
  }
}

export async function moderateContributionByOwner(
  contributionId: string,
  status: 'approved' | 'revision_requested' | 'rejected',
  reviewerNotes: string,
  authorUid?: string,
  workTitle?: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'contributions', contributionId), {
      status,
      reviewerNotes: reviewerNotes.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });

    if (authorUid) {
      const label =
        status === 'approved'
          ? 'Disetujui'
          : status === 'revision_requested'
          ? 'Perlu Revisi'
          : 'Ditolak';
      await addDoc(collection(db, 'notifications'), {
        userId: authorUid,
        title: `Moderasi Karya: ${label}`,
        message: `Naskah "${workTitle || 'Karya Anda'}" berstatus ${label}. ${reviewerNotes}`.trim().slice(0, 600),
        type: 'moderation',
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `contributions/${contributionId}`);
  }
}

export async function fetchTranslations(
  uid: string,
  isOwnerView: boolean
): Promise<TranslationSubmission[]> {
  try {
    const q = isOwnerView
      ? query(collection(db, 'translations'), limit(50))
      : query(collection(db, 'translations'), where('authorUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as TranslationSubmission));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'translations');
  }
}

export async function submitTranslation(
  authorUid: string,
  authorName: string,
  input: {
    bookId: string;
    bookTitle: string;
    sourceLanguage: string;
    targetLanguage: string;
    chapterNumber: number;
    translatedText: string;
    status: 'draft' | 'submitted';
  }
): Promise<void> {
  try {
    await addDoc(collection(db, 'translations'), {
      authorUid,
      authorName: authorName.slice(0, 120),
      bookId: input.bookId,
      bookTitle: input.bookTitle.slice(0, 180),
      sourceLanguage: input.sourceLanguage.trim().slice(0, 40),
      targetLanguage: input.targetLanguage.trim().slice(0, 40),
      chapterNumber: Math.max(1, Math.round(input.chapterNumber)),
      translatedText: input.translatedText.trim().slice(0, 15000),
      status: input.status,
      reviewerNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'translations');
  }
}

export async function updateTranslationByAuthor(
  translationId: string,
  input: {
    sourceLanguage: string;
    targetLanguage: string;
    chapterNumber: number;
    translatedText: string;
    status: 'draft' | 'submitted';
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'translations', translationId), {
      sourceLanguage: input.sourceLanguage.trim().slice(0, 40),
      targetLanguage: input.targetLanguage.trim().slice(0, 40),
      chapterNumber: Math.max(1, Math.round(input.chapterNumber)),
      translatedText: input.translatedText.trim().slice(0, 15000),
      status: input.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `translations/${translationId}`);
  }
}

export async function moderateTranslationByOwner(
  translationId: string,
  status: 'approved' | 'rejected',
  reviewerNotes: string,
  authorUid?: string,
  bookTitle?: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'translations', translationId), {
      status,
      reviewerNotes: reviewerNotes.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });

    if (authorUid) {
      const label = status === 'approved' ? 'Disetujui' : 'Ditolak';
      await addDoc(collection(db, 'notifications'), {
        userId: authorUid,
        title: `Moderasi Terjemahan: ${label}`,
        message: `Terjemahan untuk "${bookTitle || 'Koleksi'}" berstatus ${label}. ${reviewerNotes}`.trim().slice(0, 600),
        type: 'moderation',
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `translations/${translationId}`);
  }
}

export async function fetchVoiceRecordings(
  uid: string,
  isOwnerView: boolean
): Promise<VoiceRecordingSubmission[]> {
  try {
    const q = isOwnerView
      ? query(collection(db, 'voiceRecordings'), limit(100))
      : query(collection(db, 'voiceRecordings'), where('authorUid', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as VoiceRecordingSubmission));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'voiceRecordings');
  }
}

export async function fetchApprovedVoicesForBook(
  bookId: string
): Promise<VoiceRecordingSubmission[]> {
  try {
    const q = query(
      collection(db, 'voiceRecordings'),
      where('bookId', '==', bookId),
      where('status', '==', 'approved'),
      where('isEnabled', '==', true),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as VoiceRecordingSubmission));
  } catch {
    return [];
  }
}

export async function submitVoiceRecording(
  authorUid: string,
  authorName: string,
  input: {
    voiceActorName: string;
    language: string;
    bookId: string;
    bookTitle: string;
    chapterNumber: number;
    pageStart?: number;
    pageEnd?: number;
    durationSeconds: number;
    audioStoragePath: string;
    voiceNotes?: string;
    consentGranted: boolean;
    consentNotes?: string;
  }
): Promise<void> {
  if (!input.consentGranted) {
    throw new Error('Persetujuan eksplisit penggunaan suara wajib dicentang sebelum mengirim rekaman.');
  }
  try {
    await addDoc(collection(db, 'voiceRecordings'), {
      authorUid,
      authorName: authorName.slice(0, 120),
      sourceType: 'member_author' as VoiceSourceType,
      voiceActorName: input.voiceActorName.trim().slice(0, 120) || authorName.slice(0, 120),
      language: input.language.trim().slice(0, 40) || 'Bahasa Indonesia',
      bookId: input.bookId,
      bookTitle: input.bookTitle.slice(0, 180),
      chapterNumber: Math.max(1, Math.round(input.chapterNumber)),
      pageStart: Math.max(1, Math.round(input.pageStart || 1)),
      pageEnd: Math.max(Math.max(1, Math.round(input.pageStart || 1)), Math.round(input.pageEnd || 999)),
      durationSeconds: Math.max(1, Math.round(input.durationSeconds)),
      audioStoragePath: input.audioStoragePath.trim().slice(0, 500),
      voiceNotes: (input.voiceNotes || '').trim().slice(0, 500),
      consentGranted: true,
      consentNotes: (input.consentNotes || 'Kontributor menyetujui penggunaan suara untuk aksesibilitas pembaca Perpustakaan Meliorema.').trim().slice(0, 400),
      isEnabled: false,
      status: 'pending',
      reviewerNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'voiceRecordings');
  }
}

export async function updateVoiceRecordingByAuthor(
  voiceId: string,
  input: {
    voiceActorName: string;
    language: string;
    chapterNumber: number;
    pageStart?: number;
    pageEnd?: number;
    durationSeconds: number;
    audioStoragePath: string;
    voiceNotes?: string;
    consentNotes?: string;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'voiceRecordings', voiceId), {
      voiceActorName: input.voiceActorName.trim().slice(0, 120),
      language: input.language.trim().slice(0, 40),
      chapterNumber: Math.max(1, Math.round(input.chapterNumber)),
      pageStart: Math.max(1, Math.round(input.pageStart || 1)),
      pageEnd: Math.max(Math.max(1, Math.round(input.pageStart || 1)), Math.round(input.pageEnd || 999)),
      durationSeconds: Math.max(1, Math.round(input.durationSeconds)),
      audioStoragePath: input.audioStoragePath.trim().slice(0, 500),
      voiceNotes: (input.voiceNotes || '').trim().slice(0, 500),
      consentGranted: true,
      consentNotes: (input.consentNotes || '').trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `voiceRecordings/${voiceId}`);
  }
}

export async function upsertVoiceRecordingByOwner(
  ownerUid: string,
  ownerName: string,
  input: {
    id?: string;
    sourceType: VoiceSourceType;
    voiceActorName: string;
    language: string;
    bookId: string;
    bookTitle: string;
    chapterNumber: number;
    pageStart?: number;
    pageEnd?: number;
    durationSeconds: number;
    audioStoragePath: string;
    voiceNotes?: string;
    consentGranted: boolean;
    consentNotes?: string;
    isEnabled: boolean;
  }
): Promise<void> {
  try {
    const payload = {
      sourceType: input.sourceType,
      voiceActorName: input.voiceActorName.trim().slice(0, 120),
      language: input.language.trim().slice(0, 40),
      bookId: input.bookId,
      bookTitle: input.bookTitle.slice(0, 180),
      chapterNumber: Math.max(1, Math.round(input.chapterNumber)),
      pageStart: Math.max(1, Math.round(input.pageStart || 1)),
      pageEnd: Math.max(Math.max(1, Math.round(input.pageStart || 1)), Math.round(input.pageEnd || 999)),
      durationSeconds: Math.max(1, Math.round(input.durationSeconds)),
      audioStoragePath: input.audioStoragePath.trim().slice(0, 500),
      voiceNotes: (input.voiceNotes || '').trim().slice(0, 500),
      consentGranted: input.consentGranted,
      consentNotes: (input.consentNotes || '').trim().slice(0, 400),
      isEnabled: input.isEnabled && input.consentGranted,
      status: 'approved' as const,
      updatedAt: serverTimestamp(),
    };

    if (input.id) {
      await updateDoc(doc(db, 'voiceRecordings', input.id), payload);
    } else {
      await addDoc(collection(db, 'voiceRecordings'), {
        authorUid: ownerUid,
        authorName: ownerName.slice(0, 120),
        ...payload,
        reviewerNotes: 'Dipublikasikan langsung oleh Administrator Utama.',
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'voiceRecordings');
  }
}

export async function toggleVoiceEnabledByOwner(
  voiceId: string,
  isEnabled: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'voiceRecordings', voiceId), {
      isEnabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `voiceRecordings/${voiceId}`);
  }
}

export async function deleteVoiceRecordingByOwner(voiceId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'voiceRecordings', voiceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `voiceRecordings/${voiceId}`);
  }
}

export async function moderateVoiceRecordingByOwner(
  voiceId: string,
  status: 'approved' | 'rejected',
  reviewerNotes: string,
  authorUid?: string,
  bookTitle?: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'voiceRecordings', voiceId), {
      status,
      isEnabled: status === 'approved',
      reviewerNotes: reviewerNotes.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });

    if (authorUid) {
      const label = status === 'approved' ? 'Disetujui & Aktif' : 'Ditolak';
      await addDoc(collection(db, 'notifications'), {
        userId: authorUid,
        title: `Moderasi Rekaman Suara: ${label}`,
        message: `Kontribusi suara untuk "${bookTitle || 'Koleksi'}" berstatus ${label}. ${reviewerNotes}`.trim().slice(0, 600),
        type: 'moderation',
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `voiceRecordings/${voiceId}`);
  }
}
