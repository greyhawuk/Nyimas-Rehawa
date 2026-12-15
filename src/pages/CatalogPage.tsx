import { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { BookCard } from '../components/BookCard';
import {
  CATEGORY_LABELS,
  type BookCategory,
  type CollectionItem,
} from '../types/library';
import { extractUniqueGenres, filterCatalogBooks } from '../utils/catalogLogic';

interface CatalogPageProps {
  books: CollectionItem[];
  fixedCategory?: BookCategory;
  initialQuery?: string;
  loading: boolean;
  onSelectBook: (book: CollectionItem) => void;
}

const CATEGORY_TABS: { key: 'all' | BookCategory; label: string }[] = [
  { key: 'all', label: 'Semua Koleksi' },
  { key: 'e-novel', label: 'E-Novel' },
  { key: 'meta-pop', label: 'Novel Meta Pop' },
  { key: 'komik', label: 'Komik' },
];

export function CatalogPage({
  books,
  fixedCategory,
  initialQuery = '',
  loading,
  onSelectBook,
}: CatalogPageProps) {
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState<'all' | BookCategory>(
    fixedCategory || 'all'
  );
  const [selectedGenre, setSelectedGenre] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'featured' | 'title'>('newest');

  useEffect(() => {
    setSearchQuery(initialQuery);
  }, [initialQuery]);

  const activeCategory = fixedCategory || selectedCategory;

  const publishedBooks = useMemo(
    () => books.filter((b) => b.isPublished !== false && b.availabilityStatus !== 'archived'),
    [books]
  );

  const genres = useMemo(() => {
    const subset =
      activeCategory === 'all'
        ? publishedBooks
        : publishedBooks.filter((b) => b.category === activeCategory);
    return extractUniqueGenres(subset);
  }, [publishedBooks, activeCategory]);

  const filteredBooks = useMemo(
    () =>
      filterCatalogBooks(publishedBooks, {
        query: searchQuery,
        category: activeCategory,
        genre: selectedGenre,
        sortBy,
      }),
    [publishedBooks, searchQuery, activeCategory, selectedGenre, sortBy]
  );

  const pageHeading = fixedCategory
    ? `Koleksi ${CATEGORY_LABELS[fixedCategory]}`
    : 'Katalog Koleksi Meliorema';

  const pageSubtitle =
    fixedCategory === 'e-novel'
      ? 'Kumpulan prosa panjang, roman sastra, dan fiksi sejarah terkurasi.'
      : fixedCategory === 'meta-pop'
      ? 'Eksplorasi fiksi urban, meta-naratif, dan karya budaya populer modern.'
      : fixedCategory === 'komik'
      ? 'Novel grafis dan cerita bergambar dalam arsip visual Perpustakaan Meliorema.'
      : 'Cari koleksi berdasarkan judul buku, nama penulis, kategori, atau genre.';

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      <div className="border-b border-[#E5D9EC] pb-6 space-y-2">
        <p className="text-xs uppercase tracking-widest text-[#655576]">
          Indeks Pustaka Digital
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A173B]">
          {pageHeading}
        </h1>
        <p className="text-sm sm:text-base text-[#5E4D6E] max-w-2xl">
          {pageSubtitle}
        </p>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white border border-[#E5D9EC] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
          <div className="relative flex-1">
            <label htmlFor="catalog-search" className="sr-only">
              Cari judul, penulis, kategori, atau genre
            </label>
            <Search className="w-4 h-4 text-[#655576] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="catalog-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul buku, penulis, genre, atau nomor akses..."
              className="w-full pl-10 pr-10 py-2.5 bg-[#F8F3F0] border border-[#DDD0E6] rounded-xl text-sm text-[#2A173B] placeholder:text-[#7F6E91] focus:outline-none focus:border-[#48246A]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Hapus kata kunci pencarian"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#655576] hover:text-[#2A173B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="genre-filter" className="text-xs text-[#655576] whitespace-nowrap">
                Genre:
              </label>
              <select
                id="genre-filter"
                value={selectedGenre}
                onChange={(e) => setSelectedGenre(e.target.value)}
                className="px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm text-[#2A173B] focus:outline-none focus:border-[#48246A]"
              >
                <option value="all">Semua Genre</option>
                {genres.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="sort-filter" className="text-xs text-[#655576] whitespace-nowrap">
                Urutkan:
              </label>
              <select
                id="sort-filter"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'newest' | 'featured' | 'title')}
                className="px-3 py-2 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm text-[#2A173B] focus:outline-none focus:border-[#48246A]"
              >
                <option value="newest">Terbaru</option>
                <option value="featured">Koleksi Unggulan</option>
                <option value="title">Judul A–Z</option>
              </select>
            </div>
          </div>
        </div>

        {!fixedCategory && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E5D9EC]">
            {CATEGORY_TABS.map((tab) => {
              const active = activeCategory === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(tab.key);
                    setSelectedGenre('all');
                  }}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#48246A] text-white'
                      : 'bg-[#F3EBF8] text-[#4A385C] hover:bg-[#E6D9F0]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs text-[#655576]">
        <span className="font-mono tabular-nums">
          Menampilkan {filteredBooks.length} dari {publishedBooks.length} koleksi terbit
        </span>
        {(searchQuery || selectedGenre !== 'all' || (!fixedCategory && selectedCategory !== 'all')) && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedGenre('all');
              if (!fixedCategory) setSelectedCategory('all');
            }}
            className="text-[#48246A] font-medium hover:underline cursor-pointer"
          >
            Atur ulang filter
          </button>
        )}
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-[430px] bg-white border border-[#E5D9EC] rounded-xl p-4 animate-pulse"
            >
              <div className="aspect-[3/4] w-full bg-[#F3EBF8] rounded-lg" />
              <div className="h-4 bg-[#F3EBF8] rounded mt-4 w-2/3" />
              <div className="h-5 bg-[#F3EBF8] rounded mt-2 w-4/5" />
            </div>
          ))}
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="bg-white border border-[#E5D9EC] rounded-xl p-12 text-center space-y-3">
          <p className="font-display text-xl font-semibold text-[#2A173B]">
            Tidak ada koleksi yang sesuai
          </p>
          <p className="text-sm text-[#5E4D6E]">
            Coba ubah kata kunci pencarian atau pilih kategori dan genre lain.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {filteredBooks.map((book) => (
            <BookCard key={book.id} book={book} onSelect={onSelectBook} />
          ))}
        </div>
      )}
    </div>
  );
}
