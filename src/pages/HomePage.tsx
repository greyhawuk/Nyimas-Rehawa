import { ArrowRight, BookOpen, Headphones, Smartphone } from 'lucide-react';
import { BookCoverArt } from '../components/BookCard';
import {
  CategoryENovelArt,
  CategoryKomikArt,
  CategoryMetaPopArt,
  HeroReadingIllustration,
} from '../components/MelioremaIllustrations';
import { CATEGORY_LABELS, type BookCategory, type CollectionItem, type PageRoute } from '../types/library';
import { getFeaturedBooks } from '../utils/catalogLogic';

interface HomePageProps {
  books: CollectionItem[];
  onNavigate: (route: PageRoute) => void;
  onSelectBook: (book: CollectionItem) => void;
  onOpenCategory: (category: BookCategory) => void;
}

export function HomePage({
  books,
  onNavigate,
  onSelectBook,
  onOpenCategory,
}: HomePageProps) {
  const publishedBooks = books.filter(
    (b) => b.isPublished !== false && b.availabilityStatus !== 'archived'
  );
  const featuredBooks = getFeaturedBooks(publishedBooks, 4);
  const displaySelection =
    featuredBooks.length >= 4
      ? featuredBooks.slice(0, 4)
      : [
          ...featuredBooks,
          ...publishedBooks.filter((b) => !featuredBooks.some((f) => f.id === b.id)),
        ].slice(0, 4);

  return (
    <div className="space-y-20 pb-8">
      {/* 1. Hero Section */}
      <section className="max-w-7xl mx-auto px-6 pt-8 lg:pt-12">
        <div className="bg-white border border-[#E5D9EC] rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-8 sm:p-10 lg:p-14 flex flex-col justify-center space-y-6">
            <div className="space-y-4">
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-[#48246A] leading-[1.15] text-balance">
                Selamat Datang di Perpustakaan Meliorema!
              </h1>
              <p className="font-display text-lg sm:text-xl italic text-[#8F6314]">
                &ldquo;Temukan cerita yang ingin kamu baca.&rdquo;
              </p>
              <p className="text-base text-[#5E4D6E] leading-relaxed max-w-md">
                Jelajahi e-novel, novel meta pop, dan komik dalam satu perpustakaan digital.
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={() => onNavigate('katalog')}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-[#48246A] text-white text-sm sm:text-base font-medium rounded-xl hover:bg-[#371A53] transition-colors cursor-pointer"
              >
                Jelajahi Koleksi
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 min-h-[260px] lg:min-h-[420px] bg-[#F8F3F0] border-t lg:border-t-0 lg:border-l border-[#E5D9EC]">
            <HeroReadingIllustration />
          </div>
        </div>
      </section>

      {/* 2. Kategori Koleksi */}
      <section className="max-w-7xl mx-auto px-6 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#48246A]">
            Kategori Koleksi
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('katalog')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#48246A] hover:underline cursor-pointer"
          >
            Lihat Semua
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6">
          <button
            type="button"
            onClick={() => onOpenCategory('e-novel')}
            className="group bg-[#F3EBF8] border border-[#E5D9EC] rounded-2xl p-5 flex items-center justify-between gap-3 text-left hover:border-[#B99BCB] transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="shrink-0">
                <CategoryENovelArt />
              </div>
              <div className="min-w-0 space-y-1">
                <h3 className="font-display text-lg lg:text-xl font-semibold text-[#48246A]">
                  E-Novel
                </h3>
                <p className="text-sm text-[#5E4D6E]">
                  Cerita dalam genggaman.
                </p>
              </div>
            </div>
            <span className="w-9 h-9 rounded-full bg-[#48246A] text-white flex items-center justify-center shrink-0 group-hover:bg-[#371A53] transition-colors">
              <ArrowRight className="w-4 h-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenCategory('meta-pop')}
            className="group bg-[#FBF2DF] border border-[#EED9A7] rounded-2xl p-5 flex items-center justify-between gap-3 text-left hover:border-[#D9A441] transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="shrink-0">
                <CategoryMetaPopArt />
              </div>
              <div className="min-w-0 space-y-1">
                <h3 className="font-display text-lg lg:text-xl font-semibold text-[#48246A]">
                  Novel Meta Pop
                </h3>
                <p className="text-sm text-[#5E4D6E]">
                  Kisah populer untuk dinikmati.
                </p>
              </div>
            </div>
            <span className="w-9 h-9 rounded-full bg-[#D9A441] text-[#2A173B] flex items-center justify-center shrink-0 group-hover:bg-[#C69231] transition-colors">
              <ArrowRight className="w-4 h-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenCategory('komik')}
            className="group bg-white border border-[#E5D9EC] rounded-2xl p-5 flex items-center justify-between gap-3 text-left hover:border-[#B99BCB] transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="shrink-0">
                <CategoryKomikArt />
              </div>
              <div className="min-w-0 space-y-1">
                <h3 className="font-display text-lg lg:text-xl font-semibold text-[#48246A]">
                  Komik
                </h3>
                <p className="text-sm text-[#5E4D6E]">
                  Cerita melalui ilustrasi.
                </p>
              </div>
            </div>
            <span className="w-9 h-9 rounded-full bg-[#B99BCB] text-[#2A173B] flex items-center justify-center shrink-0 group-hover:bg-[#A684BC] transition-colors">
              <ArrowRight className="w-4 h-4" />
            </span>
          </button>
        </div>
      </section>

      {/* 3. Koleksi Pilihan */}
      <section className="max-w-7xl mx-auto px-6 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#48246A]">
            Pilihan untukmu
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('katalog')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#48246A] hover:underline cursor-pointer"
          >
            Lihat Semua
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {displaySelection.map((book) => (
            <article
              key={book.id}
              className="group bg-white border border-[#E5D9EC] rounded-2xl p-4 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <button
                type="button"
                onClick={() => onSelectBook(book)}
                aria-label={`Lihat detail ${book.title}`}
                className="w-full text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#48246A] rounded-xl"
              >
                <BookCoverArt book={book} />
                <div className="mt-4 space-y-1">
                  <p className="text-xs text-[#655576]">
                    {CATEGORY_LABELS[book.category]}
                  </p>
                  <h3 className="font-display text-lg font-semibold text-[#2A173B] leading-snug group-hover:text-[#48246A] transition-colors line-clamp-2">
                    {book.title}
                  </h3>
                  <p className="text-sm text-[#5E4D6E] truncate">{book.authorName}</p>
                </div>
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* 4. Keunggulan Meliorema */}
      <section className="max-w-7xl mx-auto px-6">
        <div className="bg-white border border-[#E5D9EC] rounded-3xl p-8 sm:p-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-2xl bg-[#F3EBF8] text-[#48246A] flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-lg font-semibold text-[#48246A]">
                Koleksi Digital
              </h3>
              <p className="text-sm text-[#5E4D6E]">
                Beragam bacaan dalam satu tempat.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-2xl bg-[#FBF2DF] text-[#8F6314] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-lg font-semibold text-[#48246A]">
                Baca di Mana Saja
              </h3>
              <p className="text-sm text-[#5E4D6E]">
                Nikmati buku melalui aplikasi.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-2xl bg-[#F3EBF8] text-[#48246A] flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-lg font-semibold text-[#48246A]">
                Aksesibilitas Inklusif
              </h3>
              <p className="text-sm text-[#5E4D6E]">
                Dengarkan bacaan melalui Text-to-Speech.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
