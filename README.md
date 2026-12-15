# Perpustakaan Meliorema

**Perpustakaan Meliorema** adalah platform perpustakaan digital dan studio kontributor berbasis React, TypeScript, Express, dan Firebase (Authentication, Cloud Firestore, Storage, serta Cloud Functions v2) untuk tiga kategori koleksi: **E-Novel**, **Novel Meta Pop**, dan **Komik**.

---

## Arsitektur & Peran Pengguna

- **Guest (Pengunjung)**: Menjelajahi beranda, katalog, pencarian, filter kategori/genre, dan detail koleksi tanpa akses ke isi berkas PDF atau rekaman suara.
- **Member (Anggota)**: Meminjam koleksi dengan perlindungan transaksi kuota & anti-peminjaman ganda (`activeLoans`), mengelola *My Library*, melacak riwayat & rekap membaca, menerima notifikasi otomatis di *Notification Center*, dan membaca PDF langsung melalui *Digital Reader* lengkap dengan **Text-to-Speech (TTS) 3 sumber** dan **OCR halaman scan**.
- **Member Author (Kontributor)**: Mengunggah dan memperbarui karya milik sendiri (termasuk unggahan PDF naskah dan sampul nyata), menyusun serta menghubungkan terjemahan lintas bahasa (bahasa sumber & tujuan) dengan karya asli, menyumbangkan rekaman suara dengan persetujuan eksplisit, serta memantau status moderasi Owner. Kontributor terisolasi hanya pada kontribusi miliknya sendiri.
- **Owner (Administrator Utama)**: Mengelola seluruh katalog, berkas PDF/sampul/audio, kuota & durasi pinjam, persetujuan perpanjangan, direktori anggota & kontrol peran (RBAC), moderasi karya/terjemahan/suara, pengumuman resmi (*Admin Broadcast*), serta pengaturan pengingat jatuh tempo otomatis.

---

## Konfigurasi Lingkungan & Layanan Tambahan

### 1. Variabel Lingkungan (`.env.example`)
Konfigurasikan variabel berikut pada panel Secrets di lingkungan produksi / server:

- `GEMINI_API_KEY`: Diperlukan di sisi server (`server/geminiService.ts`) untuk menjalankan:
  - **OCR PDF Hasil Scan** (`POST /api/reader/ocr` menggunakan model `gemini-4-hydrogen`).
  - **Suara Neural Gemini TTS** (`POST /api/reader/tts` menggunakan model `gemini-3.8-flash-lite-tts` melalui `apiVersion: 'v1beta'`).
  - *Catatan*: Apabila `GEMINI_API_KEY` belum dikonfigurasi, fitur pembacaan PDF, pemutaran rekaman manusia (Tim Meliorema & Kontributor), dan **Suara Perangkat (Web Speech API)** tetap berjalan normal.
- `APP_URL`: URL utama aplikasi saat di-deploy.

### 2. Firebase Firestore, Authentication & Security Rules
- Konfigurasi aplikasi terhubung ke proyek Firebase pada `/firebase-applet-config.json`.
- Aturan keamanan database berada pada `/firestore.rules` dan disinkronkan dengan skema `/firebase-blueprint.json`.
- Untuk men-deploy aturan secara manual:
  ```bash
  firebase deploy --only firestore:rules
  ```

### 3. Otomatisasi Pengingat Jatuh Tempo (Cloud Functions v2 + Cloud Scheduler)
Selain sinkronisasi saat anggota masuk dan pemicu manual Owner (`POST /api/owner/run-reminders`), jadwal otomatis latar belakang disediakan pada `/functions/src/index.ts` (`scheduledLoanReminderSweep` dengan `onSchedule('every 60 minutes')`, zona waktu `Asia/Jakarta`).
- Setiap notifikasi dicatat ke koleksi `notificationDispatchLogs` agar tidak terjadi duplikasi.
- Pengingat otomatis berhenti begitu status peminjaman berubah menjadi `returned`.
- Untuk men-deploy Cloud Function ke Google Cloud / Firebase:
  ```bash
  cd functions && npm install && npm run build
  firebase deploy --only functions
  ```

---

## Aksesibilitas Digital Reader (3 Sumber Suara & OCR)

1. **Suara Tim Meliorema (`meliorema_team`)**: Rekaman audio manusia yang diunggah dan diaktifkan oleh Owner untuk bab/rentang halaman tertentu.
2. **Suara Kontributor / Member Author (`member_author`)**: Rekaman audio manusia dari Member Author yang telah memberikan izin penggunaan dan disetujui Owner.
3. **TTS Standar (`webspeech` & `gemini`)**:
   - **Suara Perangkat (Web Speech API)**: Membacakan teks terstruktur dari lapisan teks PDF secara langsung di browser tanpa memerlukan kunci API tambahan.
   - **Neural Gemini TTS**: Menghasilkan audio WAV melalui `POST /api/reader/tts` saat `GEMINI_API_KEY` aktif.
4. **OCR Halaman Scan**: Ketika halaman PDF tidak memiliki lapisan teks tertanam (misalnya komik atau naskah hasil pindai), tombol **Ekstrak Teks (OCR)** menangkap kanvas halaman dan mengekstrak teks terstruktur melalui `POST /api/reader/ocr`.

---

## Menjalankan & Menguji Secara Lokal

- **Pengujian Unit & Aturan Keamanan**:
  ```bash
  npx eslint firestore.rules
  npx --yes tsx --test firestore.rules.test.ts server/authAndFiles.test.ts src/utils/catalogLogic.test.ts src/utils/reminderAndTtsLogic.test.ts
  ```
- **Build & Jalankan Produksi**:
  ```bash
  npm run build
  npm start
  ```
