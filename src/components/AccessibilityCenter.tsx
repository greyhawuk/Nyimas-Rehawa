import { useEffect, useRef } from 'react';
import {
  Accessibility,
  Check,
  Ear,
  Eye,
  Focus,
  Hand,
  Palette,
  Play,
  Power,
  RotateCcw,
  Sparkles,
  Square,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useAccessibility } from '../context/AccessibilityContext';
import { useAuth } from '../context/AuthContext';
import {
  ACCESSIBILITY_TEXT_SCALES,
  ACCESSIBILITY_TTS_RATES,
  hasCustomAccessibilityOverrides,
  type AccessibilityFontFamily,
  type BackgroundSurfaceMode,
  type ColorVisionMode,
  type LineHeightScale,
  type ReadingWidthScale,
  type SpacingScale,
} from '../utils/accessibilityLogic';

const COLOR_VISION_OPTIONS: {
  id: ColorVisionMode;
  label: string;
  desc: string;
}[] = [
  { id: 'normal', label: 'Standar Alami', desc: 'Palet Green Community Library asli.' },
  {
    id: 'deuteranopia-protanopia',
    label: 'Ramah Merah-Hijau',
    desc: 'Menggeser aksen ke biru & kuning kontras tinggi.',
  },
  {
    id: 'tritanopia',
    label: 'Ramah Biru-Kuning',
    desc: 'Memperjelas pembeda magenta, hijau tua & garis tegas.',
  },
  {
    id: 'monochrome',
    label: 'Monokrom Kontras',
    desc: 'Skala abu-abu jernih tanpa ketergantungan rona warna.',
  },
];

const SURFACE_OPTIONS: {
  id: BackgroundSurfaceMode;
  label: string;
  swatchClass: string;
}[] = [
  { id: 'cream', label: 'Krem Alami', swatchClass: 'bg-[#F6F3EA] border-[#D5D0C3]' },
  { id: 'white', label: 'Putih Bersih', swatchClass: 'bg-white border-[#CBD5CD]' },
  { id: 'soft-sage', label: 'Sage Lembut', swatchClass: 'bg-[#EEF3EB] border-[#A8B8A0]' },
  { id: 'warm-sand', label: 'Kertas Hangat', swatchClass: 'bg-[#F4ECD8] border-[#D7C6A5]' },
  { id: 'dark-contrast', label: 'Gelap Kontras', swatchClass: 'bg-[#131D18] border-[#385345]' },
];

export function AccessibilityCenter() {
  const {
    preferences,
    isOpen,
    saveStatus,
    closeAccessibilityCenter,
    updatePreferences,
    activateAccessibility,
    deactivateAccessibility,
    resetAccessibility,
  } = useAccessibility();
  const { role } = useAuth();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [isSpeakingPage, setIsSpeakingPage] = useState(false);
  const [ttsStatusNote, setTtsStatusNote] = useState<string | null>(null);

  const stopPageSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeakingPage(false);
  };

  const speakCurrentPageSummary = (rateOverride?: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setTtsStatusNote('Pembaca suara peramban tidak tersedia di perangkat ini.');
      return;
    }
    window.speechSynthesis.cancel();
    const mainEl = document.getElementById('main-content');
    const rawText = (mainEl?.innerText || document.body.innerText || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 900);
    if (!rawText) {
      setTtsStatusNote('Tidak ada teks halaman yang dapat dibacakan.');
      return;
    }

    const utterance = new SpeechSynthesisUtterance(rawText);
    utterance.lang = 'id-ID';
    utterance.rate = rateOverride ?? preferences.ttsSpeechRate;
    utterance.onstart = () => {
      setIsSpeakingPage(true);
      setTtsStatusNote('Sedang membacakan isi halaman aktif...');
    };
    utterance.onend = () => {
      setIsSpeakingPage(false);
      setTtsStatusNote('Pembacaan selesai.');
    };
    utterance.onerror = () => {
      setIsSpeakingPage(false);
      setTtsStatusNote('Pembacaan dihentikan.');
    };
    setIsSpeakingPage(true);
    setTtsStatusNote('Sedang membacakan isi halaman aktif...');
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const timer = window.setTimeout(() => {
      dialogRef.current?.focus();
    }, 10);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeAccessibilityCenter();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, closeAccessibilityCenter]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!isOpen) return null;

  const isCustomConfigured = hasCustomAccessibilityOverrides(preferences);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/45 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          closeAccessibilityCenter();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="accessibility-center-title"
        tabIndex={-1}
        className="relative w-full max-w-2xl h-full bg-white text-[#1D352B] border-l border-[#D8E0D4] shadow-2xl flex flex-col focus:outline-none"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#1E4032] bg-[#285442] text-white flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#D9A441]">
              <Accessibility className="w-4 h-4" aria-hidden="true" />
              <span>Pusat Aksesibilitas Meliorema</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#EEF3EB]">
                {preferences.enabled ? 'Aktif' : 'Nonaktif'}
              </span>
            </div>
            <h2
              id="accessibility-center-title"
              className="font-display text-2xl font-semibold text-white"
            >
              Perpustakaan untuk Semua
            </h2>
            <p className="text-sm text-[#DCE6D6]">
              Sesuaikan tampilan, tipografi, pembaca suara, dan bantuan sensorik agar nyaman di setiap halaman.
            </p>
          </div>

          <button
            type="button"
            onClick={closeAccessibilityCenter}
            aria-label="Tutup Pusat Aksesibilitas"
            className="p-2.5 rounded-xl border border-white/25 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Action Bar */}
        <div className="px-6 py-3.5 border-b border-[#E2E8DE] bg-white flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={activateAccessibility}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                preferences.enabled
                  ? 'bg-[#285442] text-white'
                  : 'bg-[#285442] text-white hover:bg-[#1E4032]'
              }`}
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              Aktifkan Pengaturan
            </button>

            <button
              type="button"
              onClick={deactivateAccessibility}
              disabled={!preferences.enabled}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium border border-[#CED9C8] bg-[#F6F3EA] text-[#1D352B] hover:bg-[#EAE5D7] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Power className="w-3.5 h-3.5" aria-hidden="true" />
              Nonaktifkan Pengaturan
            </button>

            <button
              type="button"
              onClick={resetAccessibility}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-[#E3C7C1] bg-[#FDF5F3] text-[#8C2D19] hover:bg-[#F9E8E4] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset ke Pengaturan Awal
            </button>
          </div>

          <span className="text-xs text-[#496356]">
            {saveStatus === 'saving'
              ? 'Menyimpan...'
              : role === 'guest'
              ? 'Tersimpan di browser ini'
              : 'Tersinkron ke akun Anda'}
          </span>
        </div>

        {/* Scrollable Modules */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {!preferences.enabled && isCustomConfigured && (
            <div className="p-4 rounded-xl border border-[#D9A441]/50 bg-[#FBF4E2] text-xs text-[#594012] flex items-center justify-between gap-3">
              <span>
                Preferensi Anda sedang disimpan dalam mode nonaktif. Tekan &ldquo;Aktifkan Pengaturan&rdquo; untuk menerapkannya kembali.
              </span>
            </div>
          )}

          {/* 1. Ramah Penglihatan Warna */}
          <section aria-labelledby="a11y-sec-color" className="border border-[#E2E8DE] rounded-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#EEF3EB] text-[#285442] flex items-center justify-center shrink-0">
                <Palette className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h3 id="a11y-sec-color" className="font-display text-base font-semibold text-[#1D352B]">
                  1. Ramah Penglihatan Warna (Buta Warna)
                </h3>
                <p className="text-xs text-[#496356]">
                  Seluruh status dilengkapi ikon serta label teks jelas dan dapat menyesuaikan palet warna aman.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {COLOR_VISION_OPTIONS.map((opt) => {
                const selected = preferences.colorVision === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      updatePreferences(
                        { colorVision: opt.id },
                        `Mode penglihatan warna diubah ke ${opt.label}`
                      )
                    }
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#285442] bg-[#EEF3EB] text-[#1D352B]'
                        : 'border-[#DCE3D7] bg-white hover:bg-[#F6F3EA]'
                    }`}
                  >
                    <p className="text-xs font-semibold flex items-center justify-between">
                      <span>{opt.label}</span>
                      {selected && <Check className="w-3.5 h-3.5 text-[#285442]" aria-hidden="true" />}
                    </p>
                    <p className="text-[11px] text-[#496356] mt-0.5">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Ramah Disleksia */}
          <section aria-labelledby="a11y-sec-dyslexia" className="border border-[#E2E8DE] rounded-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#EEF3EB] text-[#285442] flex items-center justify-center shrink-0">
                <Type className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h3 id="a11y-sec-dyslexia" className="font-display text-base font-semibold text-[#1D352B]">
                  2. Membaca Ramah Disleksia
                </h3>
                <p className="text-xs text-[#496356]">
                  Atur jenis huruf khusus keterbacaan tinggi, jarak huruf, jarak kata, tinggi baris, dan lebar paragraf.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="a11y-font-select" className="block text-xs font-medium text-[#285442] mb-1.5">
                  Jenis Huruf
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'default', label: 'Standar Meliorema' },
                      { id: 'atkinson', label: 'Atkinson Hyperlegible' },
                      { id: 'lexend', label: 'Lexend (Ramah Disleksia)' },
                    ] as { id: AccessibilityFontFamily; label: string }[]
                  ).map((font) => {
                    const active = preferences.fontFamily === font.id;
                    return (
                      <button
                        key={font.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          updatePreferences(
                            { fontFamily: font.id },
                            `Jenis huruf diubah ke ${font.label}`
                          )
                        }
                        className={`px-3 py-2.5 rounded-xl border text-xs font-medium text-left cursor-pointer ${
                          active
                            ? 'border-[#285442] bg-[#285442] text-white'
                            : 'border-[#DCE3D7] bg-[#F6F3EA] text-[#1D352B] hover:bg-[#EAE5D7]'
                        }`}
                      >
                        {font.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="a11y-letter-spacing" className="block text-xs font-medium text-[#285442] mb-1">
                    Jarak Huruf
                  </label>
                  <select
                    id="a11y-letter-spacing"
                    value={preferences.letterSpacing}
                    onChange={(e) =>
                      updatePreferences(
                        { letterSpacing: e.target.value as SpacingScale },
                        'Jarak huruf diperbarui'
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#CED9C8] bg-[#F6F3EA] text-xs text-[#1D352B]"
                  >
                    <option value="normal">Normal</option>
                    <option value="wide">Lebar (+0.04em)</option>
                    <option value="extra">Sangat Lebar (+0.08em)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="a11y-word-spacing" className="block text-xs font-medium text-[#285442] mb-1">
                    Jarak Kata
                  </label>
                  <select
                    id="a11y-word-spacing"
                    value={preferences.wordSpacing}
                    onChange={(e) =>
                      updatePreferences(
                        { wordSpacing: e.target.value as SpacingScale },
                        'Jarak kata diperbarui'
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#CED9C8] bg-[#F6F3EA] text-xs text-[#1D352B]"
                  >
                    <option value="normal">Normal</option>
                    <option value="wide">Lebar (+0.12em)</option>
                    <option value="extra">Sangat Lebar (+0.24em)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="a11y-line-height" className="block text-xs font-medium text-[#285442] mb-1">
                    Jarak Baris
                  </label>
                  <select
                    id="a11y-line-height"
                    value={preferences.lineHeight}
                    onChange={(e) =>
                      updatePreferences(
                        { lineHeight: e.target.value as LineHeightScale },
                        'Jarak baris diperbarui'
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#CED9C8] bg-[#F6F3EA] text-xs text-[#1D352B]"
                  >
                    <option value="normal">Normal (1.5)</option>
                    <option value="relaxed">Lega (1.75)</option>
                    <option value="loose">Sangat Lega (2.0)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="a11y-reading-width" className="block text-xs font-medium text-[#285442] mb-1">
                    Lebar Paragraf Bacaan
                  </label>
                  <select
                    id="a11y-reading-width"
                    value={preferences.readingWidth}
                    onChange={(e) =>
                      updatePreferences(
                        { readingWidth: e.target.value as ReadingWidthScale },
                        'Lebar paragraf bacaan diperbarui'
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#CED9C8] bg-[#F6F3EA] text-xs text-[#1D352B]"
                  >
                    <option value="narrow">Sempit Fokus (54ch)</option>
                    <option value="standard">Standar Nyaman (68ch)</option>
                    <option value="wide">Lebar (84ch)</option>
                  </select>
                </div>
              </div>
            </div>
          </section>

          {/* 3. Bantuan Penglihatan */}
          <section aria-labelledby="a11y-sec-vision" className="border border-[#E2E8DE] rounded-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#EEF3EB] text-[#285442] flex items-center justify-center shrink-0">
                <Eye className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h3 id="a11y-sec-vision" className="font-display text-base font-semibold text-[#1D352B]">
                  3. Bantuan Penglihatan (Low Vision & Kontras)
                </h3>
                <p className="text-xs text-[#496356]">
                  Perbesar ukuran teks global, aktifkan kontras tinggi, atau pilih latar bacaan yang nyaman bagi mata.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <p className="text-xs font-medium text-[#285442] mb-1.5">
                  Skala Teks & Antarmuka ({preferences.textScale}%)
                </p>
                <div className="flex flex-wrap gap-2">
                  {ACCESSIBILITY_TEXT_SCALES.map((scale) => {
                    const active = preferences.textScale === scale;
                    return (
                      <button
                        key={scale}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          updatePreferences(
                            { textScale: scale },
                            `Ukuran teks diatur ke ${scale}%`
                          )
                        }
                        className={`px-3.5 py-2 rounded-xl border text-xs font-mono font-semibold tabular-nums cursor-pointer ${
                          active
                            ? 'border-[#285442] bg-[#285442] text-white'
                            : 'border-[#DCE3D7] bg-[#F6F3EA] text-[#1D352B] hover:bg-[#EAE5D7]'
                        }`}
                      >
                        {scale}%
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#F6F3EA] border border-[#DCE3D7]">
                <div>
                  <p className="text-xs font-semibold text-[#1D352B]">Mode Kontras Tinggi</p>
                  <p className="text-[11px] text-[#496356]">
                    Mempertegas batas kartu, tombol, dan ketajaman teks.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.contrastMode === 'high'}
                  onClick={() =>
                    updatePreferences(
                      {
                        contrastMode:
                          preferences.contrastMode === 'high' ? 'standard' : 'high',
                      },
                      preferences.contrastMode === 'high'
                        ? 'Kontras tinggi dimatikan'
                        : 'Mode kontras tinggi diaktifkan'
                    )
                  }
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    preferences.contrastMode === 'high'
                      ? 'bg-[#285442] text-white'
                      : 'bg-white border border-[#CED9C8] text-[#1D352B]'
                  }`}
                >
                  {preferences.contrastMode === 'high' ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>

              <div>
                <p className="text-xs font-medium text-[#285442] mb-1.5">
                  Pilihan Warna Latar Nyaman
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {SURFACE_OPTIONS.map((surf) => {
                    const active = preferences.backgroundSurface === surf.id;
                    return (
                      <button
                        key={surf.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          updatePreferences(
                            { backgroundSurface: surf.id },
                            `Latar halaman diubah ke ${surf.label}`
                          )
                        }
                        className={`p-2 rounded-xl border text-center cursor-pointer transition-colors ${
                          active
                            ? 'border-[#285442] ring-2 ring-[#285442]/30 bg-[#EEF3EB]'
                            : 'border-[#DCE3D7] bg-white hover:bg-[#F6F3EA]'
                        }`}
                      >
                        <span
                          className={`block w-full h-6 rounded-lg border mb-1.5 ${surf.swatchClass}`}
                          aria-hidden="true"
                        />
                        <span className="block text-[11px] font-medium text-[#1D352B]">
                          {surf.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* 4. Dukungan Pembaca Layar & 5. Aksesibilitas Motorik */}
          <section aria-labelledby="a11y-sec-motor" className="border border-[#E2E8DE] rounded-2xl p-5 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#EEF3EB] text-[#285442] flex items-center justify-center shrink-0">
                <Hand className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h3 id="a11y-sec-motor" className="font-display text-base font-semibold text-[#1D352B]">
                  4 & 5. Pembaca Layar dan Navigasi Motorik
                </h3>
                <p className="text-xs text-[#496356]">
                  Struktur semantik ARIA, tautan lompat ke konten utama, tombol lebih besar, dan indikator fokus papan ketik yang tegas.
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#F6F3EA] border border-[#DCE3D7]">
                <div className="flex items-start gap-2.5">
                  <Volume2 className="w-4 h-4 text-[#285442] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-semibold text-[#1D352B]">
                      Pengumuman Pembaca Layar (ARIA Live)
                    </p>
                    <p className="text-[11px] text-[#496356]">
                      Membacakan status perubahan halaman dan pengaturan secara halus.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.screenReaderAnnouncements}
                  onClick={() =>
                    updatePreferences({
                      screenReaderAnnouncements: !preferences.screenReaderAnnouncements,
                    })
                  }
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                    preferences.screenReaderAnnouncements
                      ? 'bg-[#285442] text-white'
                      : 'bg-white border border-[#CED9C8] text-[#1D352B]'
                  }`}
                >
                  {preferences.screenReaderAnnouncements ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#F6F3EA] border border-[#DCE3D7]">
                <div>
                  <p className="text-xs font-semibold text-[#1D352B]">
                    Area Klik & Sentuh Lebih Besar
                  </p>
                  <p className="text-[11px] text-[#496356]">
                    Memperbesar ukuran tombol serta area kendali interaktif minimal 48px.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.largeClickTargets}
                  onClick={() =>
                    updatePreferences(
                      { largeClickTargets: !preferences.largeClickTargets },
                      preferences.largeClickTargets
                        ? 'Ukuran tombol standar'
                        : 'Area klik besar diaktifkan'
                    )
                  }
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                    preferences.largeClickTargets
                      ? 'bg-[#285442] text-white'
                      : 'bg-white border border-[#CED9C8] text-[#1D352B]'
                  }`}
                >
                  {preferences.largeClickTargets ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#F6F3EA] border border-[#DCE3D7]">
                <div>
                  <p className="text-xs font-semibold text-[#1D352B]">
                    Indikator Fokus Papan Ketik Tegas
                  </p>
                  <p className="text-[11px] text-[#496356]">
                    Garis batas fokus jelas saat berpindah dengan tombol Tab dan Esc.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.enhancedFocusRing}
                  onClick={() =>
                    updatePreferences(
                      { enhancedFocusRing: !preferences.enhancedFocusRing },
                      preferences.enhancedFocusRing
                        ? 'Indikator fokus standar'
                        : 'Indikator fokus tegas diaktifkan'
                    )
                  }
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                    preferences.enhancedFocusRing
                      ? 'bg-[#285442] text-white'
                      : 'bg-white border border-[#CED9C8] text-[#1D352B]'
                  }`}
                >
                  {preferences.enhancedFocusRing ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>
            </div>
          </section>

          {/* 6. Kontrol Text-to-Speech, Transkrip, Mode Fokus & Kurangi Gerakan */}
          <section aria-labelledby="a11y-sec-focus" className="border border-[#E2E8DE] rounded-2xl p-5 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#EEF3EB] text-[#285442] flex items-center justify-center shrink-0">
                <Focus className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h3 id="a11y-sec-focus" className="font-display text-base font-semibold text-[#1D352B]">
                  6, 7 & 8. Kontrol Text-to-Speech, Mode Fokus & Kurangi Gerakan
                </h3>
                <p className="text-xs text-[#496356]">
                  Pembaca suara halaman instan, kecepatan TTS, transkrip audio di Digital Reader, penyederhanaan antarmuka, dan pengurangan animasi.
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {/* Working Site-Wide TTS Controls */}
              <div className="p-3.5 rounded-xl bg-[#EEF3EB] border border-[#C8D6C1] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#1D352B]">
                      Kontrol Pembaca Suara (Text-to-Speech)
                    </p>
                    <p className="text-[11px] text-[#496356]">
                      Bacakan ringkasan halaman aktif & atur kecepatan bawaan Digital Reader.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => speakCurrentPageSummary()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#48246A] text-white text-xs font-semibold hover:bg-[#3A1C56] cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      {isSpeakingPage ? 'Ulangi Baca' : 'Bacakan Halaman'}
                    </button>
                    <button
                      type="button"
                      onClick={stopPageSpeech}
                      disabled={!isSpeakingPage}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#CED9C8] text-[#1D352B] text-xs font-medium disabled:opacity-45 cursor-pointer"
                    >
                      <Square className="w-3 h-3" aria-hidden="true" />
                      Hentikan
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#D4DFCD]">
                  <span className="text-[11px] font-medium text-[#285442]">
                    Kecepatan Suara TTS: <strong className="font-mono">{preferences.ttsSpeechRate}x</strong>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {ACCESSIBILITY_TTS_RATES.map((rate) => {
                      const active = preferences.ttsSpeechRate === rate;
                      return (
                        <button
                          key={rate}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            updatePreferences(
                              { ttsSpeechRate: rate },
                              `Kecepatan pembaca suara diatur ke ${rate}x`
                            );
                            if (isSpeakingPage) {
                              speakCurrentPageSummary(rate);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold tabular-nums cursor-pointer ${
                            active
                              ? 'bg-[#285442] border-[#285442] text-white'
                              : 'bg-white border-[#CED9C8] text-[#1D352B] hover:bg-[#F6F3EA]'
                          }`}
                        >
                          {rate}x
                        </button>
                      );
                    })}
                  </div>
                </div>

                {ttsStatusNote && (
                  <p className="text-[11px] text-[#285442] font-medium">
                    {ttsStatusNote}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#F6F3EA] border border-[#DCE3D7]">
                <div className="flex items-start gap-2.5">
                  <Ear className="w-4 h-4 text-[#285442] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-semibold text-[#1D352B]">
                      Tampilkan Transkrip Teks Konten Audio
                    </p>
                    <p className="text-[11px] text-[#496356]">
                      Membuka transkrip teks sinkron otomatis saat memutar rekaman suara atau TTS di Digital Reader.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.showAudioTranscripts}
                  onClick={() =>
                    updatePreferences(
                      { showAudioTranscripts: !preferences.showAudioTranscripts },
                      preferences.showAudioTranscripts
                        ? 'Transkrip teks audio disembunyikan'
                        : 'Transkrip teks audio selalu ditampilkan'
                    )
                  }
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                    preferences.showAudioTranscripts
                      ? 'bg-[#48246A] text-white'
                      : 'bg-white border border-[#CED9C8] text-[#1D352B]'
                  }`}
                >
                  {preferences.showAudioTranscripts ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#F6F3EA] border border-[#DCE3D7]">
                <div>
                  <p className="text-xs font-semibold text-[#1D352B]">
                    Mode Fokus (Bebas Gangguan)
                  </p>
                  <p className="text-[11px] text-[#496356]">
                    Menyederhanakan elemen dekoratif halaman agar perhatian tertuju pada bacaan.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.focusMode}
                  onClick={() =>
                    updatePreferences(
                      { focusMode: !preferences.focusMode },
                      preferences.focusMode ? 'Mode fokus dimatikan' : 'Mode fokus diaktifkan'
                    )
                  }
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                    preferences.focusMode
                      ? 'bg-[#285442] text-white'
                      : 'bg-white border border-[#CED9C8] text-[#1D352B]'
                  }`}
                >
                  {preferences.focusMode ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#F6F3EA] border border-[#DCE3D7]">
                <div className="flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-[#285442] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-semibold text-[#1D352B]">
                      Mengurangi Gerakan (Reduced Motion)
                    </p>
                    <p className="text-[11px] text-[#496356]">
                      Menonaktifkan animasi transisi, efek geser, dan pembesaran kartu.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.reducedMotion}
                  onClick={() =>
                    updatePreferences(
                      { reducedMotion: !preferences.reducedMotion },
                      preferences.reducedMotion
                        ? 'Animasi standar diaktifkan'
                        : 'Mode kurangi gerakan diaktifkan'
                    )
                  }
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                    preferences.reducedMotion
                      ? 'bg-[#285442] text-white'
                      : 'bg-white border border-[#CED9C8] text-[#1D352B]'
                  }`}
                >
                  {preferences.reducedMotion ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
