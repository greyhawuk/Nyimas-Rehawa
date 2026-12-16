import { ArrowUp, Mail, Radio, Share2 } from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';
import type { PageRoute, UserRole } from '../types/library';
import { canBorrowOrRead, canContributeWorks, canManageSystem } from '../utils/catalogLogic';
import { MelioremaLogo } from './MelioremaLogo';

interface FooterProps {
  role: UserRole;
  onNavigate: (route: PageRoute) => void;
}

export function Footer({ role, onNavigate }: FooterProps) {
  const { openAccessibilityCenter } = useAccessibility();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-[#285442] text-[#F6F3EA] mt-14">
      <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
        {/* Left: Dark-surface Meliorema SVG Logo & Slogan */}
        <div className="space-y-2.5 max-w-sm">
          <button
            type="button"
            onClick={() => onNavigate('beranda')}
            aria-label="Kembali ke Beranda Perpustakaan Meliorema"
            className="inline-flex items-center cursor-pointer rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D9A441]"
          >
            <MelioremaLogo variant="dark" compact />
          </button>
          <p className="text-sm font-medium text-[#D9A441]">
            Membaca • Belajar • Berkembang Bersama
          </p>
        </div>

        {/* Center: Clean Essential Navigation */}
        <nav
          aria-label="Navigasi footer"
          className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm text-[#EEF3EB]"
        >
          <button
            type="button"
            onClick={() => onNavigate('beranda')}
            className="hover:text-[#D9A441] transition-colors cursor-pointer whitespace-nowrap"
          >
            Beranda
          </button>
          <button
            type="button"
            onClick={() => onNavigate('katalog')}
            className="hover:text-[#D9A441] transition-colors cursor-pointer whitespace-nowrap"
          >
            Katalog
          </button>
          <button
            type="button"
            onClick={() => onNavigate('e-novel')}
            className="hover:text-[#D9A441] transition-colors cursor-pointer whitespace-nowrap"
          >
            E-Novel
          </button>
          <button
            type="button"
            onClick={() => onNavigate('meta-pop')}
            className="hover:text-[#D9A441] transition-colors cursor-pointer whitespace-nowrap"
          >
            Novel Meta Pop
          </button>
          <button
            type="button"
            onClick={() => onNavigate('komik')}
            className="hover:text-[#D9A441] transition-colors cursor-pointer whitespace-nowrap"
          >
            Komik
          </button>
          <button
            type="button"
            onClick={() => onNavigate('tentang')}
            className="hover:text-[#D9A441] transition-colors cursor-pointer whitespace-nowrap"
          >
            Tentang Kami
          </button>
          <button
            type="button"
            onClick={openAccessibilityCenter}
            className="hover:text-[#D9A441] transition-colors cursor-pointer whitespace-nowrap"
          >
            Aksesibilitas
          </button>

          {canBorrowOrRead(role) && (
            <button
              type="button"
              onClick={() => onNavigate('my-library')}
              className="hover:text-[#D9A441] transition-colors cursor-pointer whitespace-nowrap"
            >
              My Library
            </button>
          )}
          {canContributeWorks(role) && (
            <button
              type="button"
              onClick={() => onNavigate('dashboard-author')}
              className="text-[#D9A441] hover:underline cursor-pointer whitespace-nowrap"
            >
              Member Author
            </button>
          )}
          {canManageSystem(role) && (
            <button
              type="button"
              onClick={() => onNavigate('dashboard-owner')}
              className="text-[#D9A441] hover:underline cursor-pointer whitespace-nowrap"
            >
              Owner
            </button>
          )}
        </nav>

        {/* Right: Community Links & Scroll Top */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('tentang')}
            aria-label="Profil komunitas Perpustakaan Meliorema"
            className="w-9 h-9 rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Share2 className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={openAccessibilityCenter}
            aria-label="Pusat Aksesibilitas dan Pembaca Suara"
            className="w-9 h-9 rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Radio className="w-4 h-4" aria-hidden="true" />
          </button>
          <a
            href="mailto:halo@meliorema.org"
            aria-label="Kirim email ke Perpustakaan Meliorema"
            className="w-9 h-9 rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 flex items-center justify-center transition-colors"
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Kembali ke atas halaman"
            className="w-10 h-10 rounded-full bg-[#F6F3EA] text-[#1D352B] hover:bg-[#D9A441] flex items-center justify-center transition-colors cursor-pointer ml-1"
          >
            <ArrowUp className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="border-t border-white/15 bg-[#1E4032]">
        <div className="max-w-7xl mx-auto py-4 px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#DCE6D6]">
          <p>© 2026 Perpustakaan Meliorema. Seluruh hak cipta terpelihara.</p>
          <p>Green Community Library — Perpustakaan yang Ramah untuk Semua</p>
        </div>
      </div>
    </footer>
  );
}
