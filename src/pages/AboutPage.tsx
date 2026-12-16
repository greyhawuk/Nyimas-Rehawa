import type { PageRoute } from '../types/library';

interface AboutPageProps {
  onNavigate: (route: PageRoute) => void;
}

export function AboutPage({ onNavigate }: AboutPageProps) {
  return (
    <div className="max-w-5xl mx-auto px-6 py-12 space-y-14">
      <div className="space-y-4 border-b border-[#DCE3D7] pb-8">
        <p className="text-xs uppercase tracking-widest text-[#655576]">
          Profil Lembaga Pustaka
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#1D352B] text-balance">
          Tentang Perpustakaan Meliorema
        </h1>
        <p className="font-reading text-lg text-[#4A385C] leading-relaxed max-w-3xl">
          Perpustakaan Meliorema dirancang sebagai ruang literasi digital yang menggabungkan
          ketenangan ruang baca klasik dengan keamanan arsip modern berbasis peran.
        </p>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="space-y-2">
          <p className="font-mono text-xs text-[#655576]">01 / KOLEKSI</p>
          <h2 className="font-display text-xl font-semibold text-[#1D352B]">E-Novel</h2>
          <p className="text-sm text-[#496356] leading-relaxed">
            Karya prosa panjang bernuansa sastra, sejarah, dan refleksi filosofis dengan
            tipografi yang dioptimalkan untuk pembacaan jangka panjang.
          </p>
        </div>
        <div className="space-y-2">
          <p className="font-mono text-xs text-[#655576]">02 / KOLEKSI</p>
          <h2 className="font-display text-xl font-semibold text-[#1D352B]">
            Novel Meta Pop
          </h2>
          <p className="text-sm text-[#496356] leading-relaxed">
            Eksperimen naratif urban, spekulatif, dan budaya populer yang menjembatani
            literatur modern dan imajinasi generasi pembaca masa kini.
          </p>
        </div>
        <div className="space-y-2">
          <p className="font-mono text-xs text-[#655576]">03 / KOLEKSI</p>
          <h2 className="font-display text-xl font-semibold text-[#1D352B]">Komik</h2>
          <p className="text-sm text-[#496356] leading-relaxed">
            Cerita bergambar dan novel grafis pilihan yang mendokumentasikan kisah visual
            dari ilustrator serta pengarsip independen.
          </p>
        </div>
      </section>

      <section className="bg-white border border-[#DCE3D7] rounded-xl p-8 space-y-6">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-[#1D352B]">
            Struktur Hak Akses (Role-Based Access Control)
          </h2>
          <p className="text-sm text-[#496356]">
            Setiap peran divalidasi langsung di lapisan keamanan Cloud Firestore.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
          <div className="border border-[#DCE3D7] rounded-lg p-5 space-y-1.5">
            <p className="font-semibold text-[#1D352B]">Guest (Pengunjung)</p>
            <p className="text-[#496356] leading-relaxed">
              Dapat melihat katalog, sampul, sinopsis, dan mencari koleksi berdasarkan judul,
              penulis, kategori, dan genre. Tidak dapat meminjam atau membuka pembaca digital.
            </p>
          </div>
          <div className="border border-[#DCE3D7] rounded-lg p-5 space-y-1.5">
            <p className="font-semibold text-[#1D352B]">Member (Anggota)</p>
            <p className="text-[#496356] leading-relaxed">
              Dapat meminjam buku ke My Library, membaca daring, melacak riwayat serta statistik
              bacaan, menerima notifikasi, dan mengelola profil serta tautan Google.
            </p>
          </div>
          <div className="border border-[#DCE3D7] rounded-lg p-5 space-y-1.5">
            <p className="font-semibold text-[#285442]">Member Author (Kontributor)</p>
            <p className="text-[#496356] leading-relaxed">
              Memiliki seluruh hak Member ditambah ruang unggah karya orisinal, pengiriman
              terjemahan, sumbangan rekaman suara, dan pemantauan status moderasi.
            </p>
          </div>
          <div className="border border-[#DCE3D7] rounded-lg p-5 space-y-1.5">
            <p className="font-semibold text-[#8F6314]">Owner (Administrator Utama)</p>
            <p className="text-[#496356] leading-relaxed">
              Mengelola seluruh koleksi, anggota dan peran, peminjaman dan pengembalian, berkas
              PDF serta audio, dan memoderasi seluruh kontribusi penulis.
            </p>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap gap-4">
        <button
          type="button"
          onClick={() => onNavigate('katalog')}
          className="px-5 py-2.5 bg-[#285442] text-white text-sm font-medium rounded-lg hover:bg-[#1E4032] transition-colors cursor-pointer"
        >
          Jelajahi Katalog
        </button>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="px-5 py-2.5 bg-white border border-[#DDD0E6] text-[#1D352B] text-sm font-medium rounded-lg hover:bg-[#EEF3EB] transition-colors cursor-pointer"
        >
          Masuk ke Ruang Anggota
        </button>
      </div>
    </div>
  );
}
