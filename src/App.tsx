import { useCallback, useEffect, useState } from 'react';
import { AccessibilityCenter } from './components/AccessibilityCenter';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { AccessibilityProvider, useAccessibility } from './context/AccessibilityContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CURATED_MELIOREMA_CATALOG } from './data/seedCatalog';
import { AboutPage } from './pages/AboutPage';
import { AuthPage } from './pages/AuthPage';
import { AuthorDashboardPage } from './pages/AuthorDashboardPage';
import { BookDetailPage } from './pages/BookDetailPage';
import { CatalogPage } from './pages/CatalogPage';
import { DigitalReaderPage } from './pages/DigitalReaderPage';
import { HomePage } from './pages/HomePage';
import { MemberDashboardPage } from './pages/MemberDashboardPage';
import { MyLibraryPage } from './pages/MyLibraryPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { OwnerDashboardPage } from './pages/OwnerDashboardPage';
import { ReadingHistoryPage } from './pages/ReadingHistoryPage';
import { ReadingRecapPage } from './pages/ReadingRecapPage';
import {
  borrowCollectionBook,
  fetchCatalogBooks,
  fetchLibraryPolicy,
  fetchUserFavorites,
  fetchUserLoans,
  fetchUserNotifications,
  fetchUserReadingActivities,
  fetchUserReadingProgress,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  renewLoanRecord,
  requestLoanRenewal,
  returnLoanRecord,
  syncMemberLoanNotifications,
  toggleFavoriteBook,
} from './services/firestoreService';
import {
  DEFAULT_LIBRARY_POLICY,
  type BookCategory,
  type CollectionItem,
  type FavoriteBook,
  type LibraryPolicy,
  type LoanRecord,
  type NotificationItem,
  type PageRoute,
  type ReadingActivity,
  type ReadingProgress,
} from './types/library';
import { canAccessRoute } from './utils/catalogLogic';

function LibraryShell() {
  const { authReady, profile, role, logout } = useAuth();
  const { preferences, announcement, announce } = useAccessibility();

  const [route, setRoute] = useState<PageRoute>('beranda');
  const [catalogSearchQuery, setCatalogSearchQuery] = useState('');
  const [books, setBooks] = useState<CollectionItem[]>(CURATED_MELIOREMA_CATALOG);
  const [fromFirestore, setFromFirestore] = useState(false);
  const [booksLoading, setBooksLoading] = useState(true);
  const [policy, setPolicy] = useState<LibraryPolicy>(DEFAULT_LIBRARY_POLICY);
  const [selectedBook, setSelectedBook] = useState<CollectionItem | null>(
    CURATED_MELIOREMA_CATALOG[0] || null
  );

  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [readingProgress, setReadingProgress] = useState<ReadingProgress[]>([]);
  const [favorites, setFavorites] = useState<FavoriteBook[]>([]);
  const [activities, setActivities] = useState<ReadingActivity[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const loadBooks = useCallback(async () => {
    setBooksLoading(true);
    try {
      const result = await fetchCatalogBooks(role === 'owner');
      setBooks(result.books);
      setFromFirestore(result.fromFirestore);
      setSelectedBook((prev) => {
        if (!prev) return result.books[0] || null;
        return result.books.find((b) => b.id === prev.id) || prev;
      });
    } catch {
      setBooks(CURATED_MELIOREMA_CATALOG);
    } finally {
      setBooksLoading(false);
    }
  }, [role]);

  const loadPolicy = useCallback(async () => {
    const pol = await fetchLibraryPolicy();
    setPolicy(pol);
  }, []);

  const loadMemberData = useCallback(async () => {
    if (!authReady || !profile) {
      setLoans([]);
      setReadingProgress([]);
      setFavorites([]);
      setActivities([]);
      setNotifications([]);
      return;
    }
    try {
      const [userLoans, userProgress, userFavorites, userActivities, userNotifications] =
        await Promise.all([
          fetchUserLoans(profile.uid),
          fetchUserReadingProgress(profile.uid),
          fetchUserFavorites(profile.uid),
          fetchUserReadingActivities(profile.uid),
          fetchUserNotifications(profile.uid),
        ]);
      setLoans(userLoans);
      setReadingProgress(userProgress);
      setFavorites(userFavorites);
      setActivities(userActivities);

      let latestNotifications = userNotifications;
      if (userLoans.some((l) => l.status === 'active')) {
        const activePolicy = await fetchLibraryPolicy();
        const sent = await syncMemberLoanNotifications(profile.uid, userLoans, activePolicy);
        if (sent > 0) {
          latestNotifications = await fetchUserNotifications(profile.uid);
        }
      }
      setNotifications(latestNotifications);
    } catch {
      // Non-blocking error handling
    }
  }, [authReady, profile]);

  useEffect(() => {
    void loadBooks();
  }, [loadBooks]);

  useEffect(() => {
    void loadPolicy();
  }, [loadPolicy]);

  useEffect(() => {
    void loadMemberData();
  }, [loadMemberData]);

  // Enforce RBAC route guard whenever role or route changes
  const navigate = useCallback(
    (nextRoute: PageRoute) => {
      if (!canAccessRoute(nextRoute, role)) {
        setRoute(role === 'guest' ? 'auth' : 'dashboard-member');
        window.scrollTo(0, 0);
        return;
      }
      setRoute(nextRoute);
      window.scrollTo(0, 0);
      if (preferences.screenReaderAnnouncements) {
        announce(`Navigasi ke halaman ${nextRoute.replace('-', ' ')}`);
      }
    },
    [announce, preferences.screenReaderAnnouncements, role]
  );

  useEffect(() => {
    if (authReady && !canAccessRoute(route, role)) {
      setRoute(role === 'guest' ? 'auth' : 'dashboard-member');
    }
  }, [authReady, route, role]);

  const handleSelectBook = (book: CollectionItem) => {
    setSelectedBook(book);
    setRoute('detail-buku');
    window.scrollTo(0, 0);
  };

  const handleOpenCategory = (cat: BookCategory) => {
    setCatalogSearchQuery('');
    setRoute(cat);
    window.scrollTo(0, 0);
  };

  const handleSearchCatalog = (query: string) => {
    setCatalogSearchQuery(query);
    setRoute('katalog');
    window.scrollTo(0, 0);
    if (preferences.screenReaderAnnouncements) {
      announce(
        query ? `Menampilkan hasil pencarian untuk ${query}` : 'Menampilkan semua koleksi katalog'
      );
    }
  };

  const handleOpenReader = (book: CollectionItem) => {
    if (!canAccessRoute('reader', role)) {
      setRoute('auth');
      window.scrollTo(0, 0);
      return;
    }
    setSelectedBook(book);
    setRoute('reader');
    window.scrollTo(0, 0);
  };

  const handleBorrowBook = async (book: CollectionItem) => {
    if (!profile) {
      setRoute('auth');
      window.scrollTo(0, 0);
      return;
    }
    await borrowCollectionBook(profile.uid, book);
    await Promise.all([loadMemberData(), loadBooks()]);
  };

  const handleReturnLoan = async (loan: LoanRecord) => {
    await returnLoanRecord(loan);
    await Promise.all([loadMemberData(), loadBooks()]);
  };

  const handleRenewLoan = async (loan: LoanRecord) => {
    await renewLoanRecord(loan);
    await loadMemberData();
  };

  const handleRequestRenewal = async (loan: LoanRecord, reason: string) => {
    await requestLoanRenewal(loan, reason);
    await loadMemberData();
  };

  const handleToggleFavorite = async (book: CollectionItem) => {
    if (!profile) {
      setRoute('auth');
      return;
    }
    const currentlyFav = favorites.some((f) => f.bookId === book.id);
    await toggleFavoriteBook(profile.uid, book, currentlyFav);
    await loadMemberData();
  };

  const handleMarkNotificationRead = async (id: string) => {
    await markNotificationAsRead(id);
    await loadMemberData();
  };

  const handleMarkAllNotificationsRead = async () => {
    await markAllNotificationsAsRead(notifications);
    await loadMemberData();
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="a11y-shell min-h-screen flex flex-col bg-[#F6F3EA] text-[#1D352B]">
      <a href="#main-content" className="a11y-skip-link">
        Lewati ke konten utama
      </a>

      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {preferences.screenReaderAnnouncements ? announcement : ''}
      </div>

      {route !== 'reader' && (
        <Navbar
          currentRoute={route}
          role={role}
          displayName={profile?.displayName}
          unreadNotifications={unreadCount}
          onNavigate={navigate}
          onSearchCatalog={handleSearchCatalog}
          onLogout={async () => {
            await logout();
            setRoute('beranda');
          }}
        />
      )}

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {route === 'beranda' && (
          <HomePage
            books={books}
            onNavigate={navigate}
            onSelectBook={handleSelectBook}
            onOpenCategory={handleOpenCategory}
          />
        )}

        {route === 'katalog' && (
          <CatalogPage
            key={`katalog-${catalogSearchQuery}`}
            books={books}
            initialQuery={catalogSearchQuery}
            loading={booksLoading}
            onSelectBook={handleSelectBook}
          />
        )}

        {route === 'e-novel' && (
          <CatalogPage
            key="e-novel"
            books={books}
            fixedCategory="e-novel"
            loading={booksLoading}
            onSelectBook={handleSelectBook}
          />
        )}

        {route === 'meta-pop' && (
          <CatalogPage
            key="meta-pop"
            books={books}
            fixedCategory="meta-pop"
            loading={booksLoading}
            onSelectBook={handleSelectBook}
          />
        )}

        {route === 'komik' && (
          <CatalogPage
            key="komik"
            books={books}
            fixedCategory="komik"
            loading={booksLoading}
            onSelectBook={handleSelectBook}
          />
        )}

        {route === 'detail-buku' && selectedBook && (
          <BookDetailPage
            book={selectedBook}
            role={role}
            policy={policy}
            activeLoan={loans.find(
              (l) => l.bookId === selectedBook.id && l.status === 'active'
            )}
            progress={readingProgress.find((p) => p.bookId === selectedBook.id)}
            isFavorite={favorites.some((f) => f.bookId === selectedBook.id)}
            onBack={() => navigate('katalog')}
            onNavigate={navigate}
            onBorrow={handleBorrowBook}
            onReturnLoan={handleReturnLoan}
            onRenewLoan={handleRenewLoan}
            onToggleFavorite={handleToggleFavorite}
            onOpenReader={handleOpenReader}
          />
        )}

        {route === 'tentang' && <AboutPage onNavigate={navigate} />}

        {route === 'auth' && <AuthPage onNavigate={navigate} />}

        {route === 'dashboard-member' && canAccessRoute('dashboard-member', role) && (
          <MemberDashboardPage
            loans={loans}
            readingProgress={readingProgress}
            notifications={notifications}
            onNavigate={navigate}
          />
        )}

        {route === 'dashboard-author' && canAccessRoute('dashboard-author', role) && (
          <AuthorDashboardPage books={books} />
        )}

        {route === 'dashboard-owner' && canAccessRoute('dashboard-owner', role) && (
          <OwnerDashboardPage
            books={books}
            fromFirestore={fromFirestore}
            onRefreshBooks={loadBooks}
            onRefreshPolicy={loadPolicy}
            onRefreshNotifications={loadMemberData}
          />
        )}

        {route === 'my-library' && canAccessRoute('my-library', role) && (
          <MyLibraryPage
            loans={loans}
            books={books}
            progressList={readingProgress}
            favorites={favorites}
            policy={policy}
            onReturnLoan={handleReturnLoan}
            onRenewLoan={handleRenewLoan}
            onRequestRenewal={handleRequestRenewal}
            onToggleFavorite={handleToggleFavorite}
            onOpenReader={handleOpenReader}
            onSelectBook={handleSelectBook}
            onNavigate={navigate}
          />
        )}

        {route === 'reading-history' && canAccessRoute('reading-history', role) && (
          <ReadingHistoryPage
            loans={loans}
            progressList={readingProgress}
            activities={activities}
            books={books}
            onOpenReader={handleOpenReader}
            onSelectBook={handleSelectBook}
            onNavigate={navigate}
          />
        )}

        {route === 'reading-recap' && canAccessRoute('reading-recap', role) && (
          <ReadingRecapPage
            loans={loans}
            progressList={readingProgress}
            activities={activities}
          />
        )}

        {route === 'notifications' && canAccessRoute('notifications', role) && (
          <NotificationsPage
            notifications={notifications}
            onMarkRead={handleMarkNotificationRead}
            onMarkAllRead={handleMarkAllNotificationsRead}
          />
        )}

        {route === 'reader' &&
          canAccessRoute('reader', role) &&
          selectedBook && (
            <DigitalReaderPage
              book={selectedBook}
              initialProgress={readingProgress.find((p) => p.bookId === selectedBook.id)}
              onExit={() => setRoute('detail-buku')}
              onProgressUpdated={loadMemberData}
            />
          )}
      </main>

      {route !== 'reader' && <Footer role={role} onNavigate={navigate} />}

      <AccessibilityCenter />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AccessibilityProvider>
          <LibraryShell />
        </AccessibilityProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
