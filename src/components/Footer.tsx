import type { PageRoute, UserRole } from '../types/library';
import { canBorrowOrRead, canContributeWorks, canManageSystem } from '../utils/catalogLogic';

interface FooterProps {
  role: UserRole;
  onNavigate: (route: PageRoute) => void;
}

export function Footer({ role, onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-[#E5D9EC] bg-white mt-20">
      <div className="max-w-7xl mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-10">
        {/* Brand & Slogan */}
        <div className="md:col-span-5 space-y-4">
          <button
            type="button"
            onClick={() => onNavigate('beranda')}
            aria-label="Kembali ke Beranda Perpustakaan Meliorema"
            className="inline-flex items-center cursor-pointer"
          >
            <img
              src="/assets/aistudio/meliorema-logo-horizontal_cc59f16c.png"
              alt="Perpustakaan Meliorema"
              className="h-12 w-auto object-contain"
            />
          </button>
          <p className="font-display text-base font-medium text-[#48246A]">
            Baca. Jelajahi. Temukan.
          </p>
          <p className="text-sm text-[#5E4D6E] max-w-sm leading-relaxed">
            Ruang baca digital yang ramah dan terkurasi untuk menikmati koleksi e-novel,
            novel meta pop, dan komik pilihan.
          </p>
        </div>

        {/* Navigasi Penting */}
        <div className="md:col-span-3 space-y-3">
          <p className="text-xs font-semibold tracking-wider uppercase text-[#655576]">
            Navigasi
          </p>
          <ul className="space-y-2.5 text-sm text-[#48246A]">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('beranda')}
                className="hover:underline cursor-pointer"
              >
                Beranda
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('katalog')}
                className="hover:underline cursor-pointer"
              >
                Katalog Koleksi
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('e-novel')}
                className="hover:underline cursor-pointer"
              >
                E-Novel
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('meta-pop')}
                className="hover:underline cursor-pointer"
              >
                Novel Meta Pop
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('komik')}
                className="hover:underline cursor-pointer"
              >
                Komik
              </button>
            </li>
          </ul>
        </div>

        {/* Tentang & Ruang Anggota */}
        <div className="md:col-span-4 space-y-3">
          <p className="text-xs font-semibold tracking-wider uppercase text-[#655576]">
            Tentang Perpustakaan Meliorema
          </p>
          <ul className="space-y-2.5 text-sm text-[#48246A]">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('tentang')}
                className="hover:underline cursor-pointer"
              >
                Tentang Kami
              </button>
            </li>
            {canBorrowOrRead(role) ? (
              <>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('my-library')}
                    className="hover:underline cursor-pointer"
                  >
                    My Library
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('reading-recap')}
                    className="hover:underline cursor-pointer"
                  >
                    Reading Recap
                  </button>
                </li>
                {canContributeWorks(role) && (
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigate('dashboard-author')}
                      className="hover:underline cursor-pointer"
                    >
                      Dashboard Member Author
                    </button>
                  </li>
                )}
                {canManageSystem(role) && (
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigate('dashboard-owner')}
                      className="hover:underline cursor-pointer"
                    >
                      Dashboard Owner
                    </button>
                  </li>
                )}
              </>
            ) : (
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('auth')}
                  className="hover:underline cursor-pointer"
                >
                  Masuk / Daftar Anggota
                </button>
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-[#E5D9EC] bg-[#F8F3F0]">
        <div className="max-w-7xl mx-auto py-5 px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#655576]">
          <p>© 2026 Perpustakaan Meliorema. Seluruh hak cipta terpelihara.</p>
          <p>Baca. Jelajahi. Temukan.</p>
        </div>
      </div>
    </footer>
  );
}
