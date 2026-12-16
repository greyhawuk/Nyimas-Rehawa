import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Palette,
  Star,
  Users,
} from 'lucide-react';
import { BookCoverArt } from '../components/BookCard';
import { InclusiveCommunityIllustration } from '../components/MelioremaIllustrations';
import { useAccessibility } from '../context/AccessibilityContext';
import { HERO_LIBRARY_IMAGE } from '../data/seedCatalog';
import type { BookCategory, CollectionItem, PageRoute } from '../types/library';

interface HomePageProps {
  books: CollectionItem[];
  onNavigate: (route: PageRoute) => void;
  onSelectBook: (book: CollectionItem) => void;
  onOpenCategory: (category: BookCategory) => void;
}

const CATEGORY_CARDS: {
  key: BookCategory;
  title: string;
  badgeClass: string;
  icon: typeof BookOpen;
}[] = [
  {
    key: 'e-novel',
    title: 'E-Novel',
    badgeClass: 'bg-[#EEF3EB] text-[#285442]',
    icon: BookOpen,
  },
  {
    key: 'meta-pop',
    title: 'Novel Meta Pop',
    badgeClass: 'bg-[#FBF4E2] text-[#9A6E1B]',
    icon: Compass,
  },
  {
    key: 'komik',
    title: 'Komik',
    badgeClass: 'bg-[#F3EBF8] text-[#48246A]',
    icon: Palette,
  },
];

export function HomePage({
  books,
  onNavigate,
  onSelectBook,
  onOpenCategory,
}: HomePageProps) {
  const { openAccessibilityCenter } = useAccessibility();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [carouselOffset, setCarouselOffset] = useState(0);

  const publishedBooks = useMemo(() => {
    const valid = books.filter(
      (b) => b.isPublished !== false && b.availabilityStatus !== 'archived'
    );
    return [...valid].sort((a, b) => {
      const featDiff = Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
      if (featDiff !== 0) return featDiff;
      const coverDiff = Number(Boolean(b.coverUrl)) - Number(Boolean(a.coverUrl));
      if (coverDiff !== 0) return coverDiff;
      return 0;
    });
  }, [books]);

  const pageSize = 5;
  const maxOffset = Math.max(0, publishedBooks.length - pageSize);
  const safeOffset = Math.min(carouselOffset, maxOffset);
  const visibleSelection = publishedBooks.slice(safeOffset, safeOffset + pageSize);

  return (
    <div className="space-y-12 sm:space-y-14 pb-6">
      {/* B. Full-Width Photographic Hero Section */}
      <section className="relative w-full overflow-hidden bg-[#1D3E30] min-h-[420px] sm:min-h-[460px] lg:min-h-[510px] flex items-center">
        {!heroImgFailed && (
          <img
            src={HERO_LIBRARY_IMAGE}
            alt="Bangunan perpustakaan modern yang dikelilingi pepohonan hijau dan taman baca terbuka dengan pengunjung beragam termasuk pengguna kursi roda"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-[center_45%]"
          />
        )}

        {/* Measured Forest-Green Contrast Scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#142D22]/92 via-[#1E4032]/72 to-[#1E4032]/15"
        />

        {/* Subtle Botanical Accent on Left Edge */}
        <svg
          aria-hidden="true"
          viewBox="0 0 140 280"
          fill="none"
          className="a11y-distraction hidden sm:block absolute left-0 bottom-6 w-24 lg:w-32 text-[#A8B8A0]/25 pointer-events-none"
        >
          <path
            d="M0 240C42 206 72 154 78 96C50 112 24 148 0 198V240Z"
            fill="currentColor"
          />
          <path
            d="M0 164C34 142 54 102 58 60C34 74 16 102 0 138V164Z"
            fill="#D9A441"
            fillOpacity="0.22"
          />
        </svg>

        <div className="relative z-10 max-w-7xl mx-auto w-full px-6 py-16 pb-24 lg:pb-28">
          <div className="max-w-xl space-y-5">
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.2rem] font-bold text-white leading-[1.14] text-balance drop-shadow-sm">
              Selamat Datang di{' '}
              <span className="block sm:inline">
                Perpustakaan <span className="text-[#D9A441]">Meliorema</span>
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[#EEF3EB] leading-relaxed max-w-md">
              Ruang untuk membaca, menjelajahi cerita, dan menemukan inspirasi bersama.
            </p>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('katalog')}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-[#D9A441] text-[#1D352B] text-sm sm:text-base font-semibold rounded-full hover:bg-[#E5B454] shadow-sm transition-colors cursor-pointer"
              >
                <span>Jelajahi Koleksi</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* C. Overlapping Horizontal Kategori Koleksi Bar */}
      <section
        aria-labelledby="home-categories-title"
        className="-mt-16 sm:-mt-20 relative z-20 max-w-6xl mx-auto px-4 sm:px-6"
      >
        <div className="bg-[#FBF8F1] border border-[#DCE3D7] rounded-3xl shadow-sm px-5 py-4 sm:px-7 sm:py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <span
              className="w-10 h-10 rounded-xl bg-[#FBF4E2] text-[#D9A441] flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <BookMarked className="w-5 h-5" />
            </span>
            <h2
              id="home-categories-title"
              className="font-display text-xl font-semibold text-[#1D352B] whitespace-nowrap"
            >
              Kategori Koleksi
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
            {CATEGORY_CARDS.map((cat) => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => onOpenCategory(cat.key)}
                  className="group bg-white border border-[#DCE3D7] hover:border-[#285442] rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${cat.badgeClass}`}
                      aria-hidden="true"
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="font-display text-base font-semibold text-[#1D352B] truncate group-hover:text-[#285442] transition-colors">
                      {cat.title}
                    </span>
                  </div>
                  <ArrowRight
                    className="w-4 h-4 text-[#496356] group-hover:text-[#285442] shrink-0 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* D. Koleksi Pilihan Showcase (Database-Backed) */}
      <section aria-labelledby="home-featured-title" className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Star className="w-5 h-5 text-[#D9A441] fill-[#D9A441] shrink-0" aria-hidden="true" />
            <h2
              id="home-featured-title"
              className="font-display text-xl sm:text-[1.75rem] font-semibold text-[#1D352B] whitespace-nowrap"
            >
              Koleksi Pilihan
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {publishedBooks.length > pageSize && (
              <div className="flex items-center gap-1.5 mr-1">
                <button
                  type="button"
                  aria-label="Geser koleksi pilihan sebelumnya"
                  disabled={safeOffset <= 0}
                  onClick={() => setCarouselOffset((prev) => Math.max(0, prev - 1))}
                  className="w-9 h-9 rounded-full border border-[#DCE3D7] bg-white text-[#1D352B] hover:bg-[#EEF3EB] disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Geser koleksi pilihan berikutnya"
                  disabled={safeOffset >= maxOffset}
                  onClick={() => setCarouselOffset((prev) => Math.min(maxOffset, prev + 1))}
                  className="w-9 h-9 rounded-full border border-[#DCE3D7] bg-white text-[#1D352B] hover:bg-[#EEF3EB] disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigate('katalog')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#285442] hover:underline cursor-pointer whitespace-nowrap"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {visibleSelection.length === 0 ? (
          <div className="bg-white border border-[#DCE3D7] rounded-2xl p-8 text-center text-sm text-[#496356]">
            Belum ada koleksi terbit yang tersedia saat ini.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
            {visibleSelection.map((book) => (
              <article key={book.id} className="group">
                <button
                  type="button"
                  onClick={() => onSelectBook(book)}
                  aria-label={`Lihat detail ${book.title} oleh ${book.authorName}`}
                  className="w-full text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#285442] rounded-2xl"
                >
                  <BookCoverArt book={book} className="shadow-sm" />
                  <div className="mt-3 space-y-0.5 px-0.5">
                    <h3 className="font-display text-sm sm:text-base font-semibold text-[#1D352B] leading-snug group-hover:text-[#285442] transition-colors line-clamp-2">
                      {book.title}
                    </h3>
                    <p className="text-xs text-[#496356] truncate">{book.authorName}</p>
                  </div>
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* E. Panel Visual Aksesibilitas: Perpustakaan untuk Semua */}
      <section aria-labelledby="home-accessibility-title" className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="bg-[#EEF3EB] border border-[#C8D6C1] rounded-3xl px-6 py-7 sm:px-10 sm:py-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-start gap-4 max-w-xl">
            <div
              className="w-11 h-11 rounded-2xl bg-[#48246A] text-white flex items-center justify-center shrink-0 mt-0.5"
              aria-hidden="true"
            >
              <Users className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h2
                id="home-accessibility-title"
                className="font-display text-2xl sm:text-[1.65rem] font-semibold text-[#1D352B]"
              >
                Perpustakaan untuk Semua
              </h2>
              <p className="text-sm sm:text-base text-[#365143] leading-relaxed">
                Setiap orang berhak menikmati cerita dengan cara yang paling nyaman.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={openAccessibilityCenter}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#48246A] text-white text-sm font-medium rounded-full hover:bg-[#3A1C56] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Jelajahi Fitur Aksesibilitas</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div className="w-full max-w-[260px] lg:max-w-[300px] shrink-0">
            <InclusiveCommunityIllustration />
          </div>
        </div>
      </section>
    </div>
  );
}
