import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { CATEGORY_LABELS, type CollectionItem } from '../types/library';
import { getAvailableCopies } from '../utils/catalogLogic';

interface BookCoverArtProps {
  book: CollectionItem;
  className?: string;
}

export function BookCoverArt({ book, className = '' }: BookCoverArtProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const rawCover = (book.coverUrl || '').trim();
  const isSafeCoverUrl = /^(\/(?!\/)|https?:\/\/)/i.test(rawCover);
  const showGeneratedImage = isSafeCoverUrl && !imgFailed;

  const palette =
    book.category === 'e-novel'
      ? { bg: 'bg-[#285442]', accent: 'text-[#F6F3EA]', border: 'border-[#A8B8A0]/40' }
      : book.category === 'meta-pop'
      ? { bg: 'bg-[#48246A]', accent: 'text-[#F6F3EA]', border: 'border-[#D9A441]/45' }
      : { bg: 'bg-[#365C4A]', accent: 'text-[#F6F3EA]', border: 'border-[#A8B8A0]/45' };

  return (
    <div
      className={`relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-[#DCE3D7] bg-[#EEF3EB] ${className}`}
    >
      {showGeneratedImage ? (
        <img
          src={book.coverUrl}
          alt={`Sampul ${book.title} oleh ${book.authorName}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      ) : (
        <div
          className={`h-full w-full ${palette.bg} ${palette.accent} p-5 flex flex-col justify-between`}
        >
          <div className={`border-b ${palette.border} pb-3 flex items-center justify-between`}>
            <span className="font-mono text-[11px] tracking-wider opacity-85 tabular-nums">
              {book.accessionNumber}
            </span>
            <BookOpen className="w-4 h-4 text-[#D9A441]" aria-hidden="true" />
          </div>
          <div className="my-auto space-y-3">
            <p className="text-[11px] tracking-widest uppercase opacity-80">
              {CATEGORY_LABELS[book.category]}
            </p>
            <h4 className="font-display text-xl leading-snug font-medium text-balance">
              {book.title}
            </h4>
          </div>
          <div className={`border-t ${palette.border} pt-3 flex items-center justify-between text-xs opacity-90`}>
            <span className="truncate">{book.authorName}</span>
            <span className="font-mono tabular-nums">{book.publishedYear}</span>
          </div>
        </div>
      )}
    </div>
  );
}

interface BookCardProps {
  book: CollectionItem;
  onSelect: (book: CollectionItem) => void;
}

export function BookCard({ book, onSelect }: BookCardProps) {
  const availableCopies = getAvailableCopies(book);
  const quota = book.loanQuota ?? 5;

  return (
    <article className="group flex flex-col bg-white border border-[#DCE3D7] rounded-2xl p-4 transition-transform duration-200 hover:-translate-y-0.5">
      <button
        type="button"
        onClick={() => onSelect(book)}
        aria-label={`Lihat detail ${book.title}`}
        className="text-left w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#285442] rounded-xl"
      >
        <BookCoverArt book={book} />
        <div className="mt-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs text-[#496356] truncate">
            <span>{CATEGORY_LABELS[book.category]}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{book.genre}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{book.publishedYear}</span>
          </div>
          <h3 className="font-display text-lg font-semibold text-[#1D352B] leading-snug group-hover:text-[#285442] transition-colors line-clamp-2">
            {book.title}
          </h3>
          <p className="text-sm text-[#496356] truncate">{book.authorName}</p>
        </div>
      </button>

      <div className="mt-4 pt-3 border-t border-[#DCE3D7] flex items-center justify-between text-xs text-[#496356]">
        <span className="font-mono tabular-nums">
          {book.pageCount} hlm · {availableCopies}/{quota} tersedia
        </span>
        <button
          type="button"
          onClick={() => onSelect(book)}
          className="font-medium text-[#285442] hover:underline cursor-pointer"
        >
          Lihat Detail
        </button>
      </div>
    </article>
  );
}
