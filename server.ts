import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  buildEditorialBookPdfBuffer,
  checkCallerCanAccessAudio,
  checkCallerCanReadBookPdf,
  checkCallerIsAuthorOrOwner,
  checkCallerIsOwner,
  commitFirestoreWritesAsCaller,
  ensureUploadDirs,
  extractUidTagFromGeneratedFileName,
  getFirestoreDocAsCaller,
  listFirestoreCollectionAsCaller,
  normalizeUidTag,
  resolveConfinedPath,
  sanitizeSafeSegment,
  verifyAudioMagicBytes,
  verifyFirebaseIdToken,
  verifyMagicBytes,
} from './server/authAndFiles.ts';
import {
  extractTextFromPageImageOcr,
  synthesizeGeminiTts,
} from './server/geminiService.ts';
import {
  CURATED_MELIOREMA_CATALOG,
  getFallbackChaptersForBook,
} from './src/data/seedCatalog.ts';
import {
  CATEGORY_LABELS,
  DEFAULT_LIBRARY_POLICY,
  type BookCategory,
  type LibraryPolicy,
  type LoanRecord,
} from './src/types/library.ts';
import { evaluateLoanReminders } from './src/utils/reminderAndTtsLogic.ts';

const rootDir = process.cwd();
const firebaseConfig = JSON.parse(
  fs.readFileSync(path.resolve(rootDir, 'firebase-applet-config.json'), 'utf8')
) as {
  projectId: string;
  firestoreDatabaseId: string;
};

const { pdfsDir, coversDir, audioDir, contribDir } = ensureUploadDirs(rootDir);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024 },
});

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

function getAudioMimeAndExt(mime: string, originalName: string): { ext: string; contentType: string } {
  const lower = `${mime} ${originalName}`.toLowerCase();
  if (lower.includes('wav')) return { ext: 'wav', contentType: 'audio/wav' };
  if (lower.includes('ogg')) return { ext: 'ogg', contentType: 'audio/ogg' };
  if (lower.includes('webm')) return { ext: 'webm', contentType: 'audio/webm' };
  if (lower.includes('mp4') || lower.includes('m4a') || lower.includes('aac')) {
    return { ext: 'm4a', contentType: 'audio/mp4' };
  }
  return { ext: 'mp3', contentType: 'audio/mpeg' };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  // 1. Owner-only real file upload (PDF & Cover Image)
  app.post('/api/owner/upload', upload.single('file'), async (req, res) => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        res.status(401).json({ error: 'Autentikasi diperlukan untuk mengunggah berkas.' });
        return;
      }

      const decoded = await verifyFirebaseIdToken(token, firebaseConfig.projectId);
      const isOwner = await checkCallerIsOwner(
        firebaseConfig.projectId,
        firebaseConfig.firestoreDatabaseId,
        token,
        decoded
      );
      if (!isOwner) {
        res.status(403).json({ error: 'Hanya Administrator Utama (Owner) yang dapat mengunggah berkas koleksi.' });
        return;
      }

      const file = req.file;
      const kind = req.body?.kind === 'cover' ? 'cover' : 'pdf';
      const bookId = sanitizeSafeSegment(String(req.body?.bookId || 'koleksi'));
      if (!file || !bookId) {
        res.status(400).json({ error: 'Berkas dan ID koleksi wajib disertakan.' });
        return;
      }

      if (!verifyMagicBytes(file.buffer, kind)) {
        res.status(400).json({
          error:
            kind === 'pdf'
              ? 'Format berkas tidak valid. Harap unggah dokumen PDF asli.'
              : 'Format gambar tidak valid. Gunakan PNG, JPEG, atau WEBP.',
        });
        return;
      }

      const ext =
        kind === 'pdf'
          ? 'pdf'
          : file.mimetype === 'image/png'
          ? 'png'
          : file.mimetype === 'image/webp'
          ? 'webp'
          : 'jpg';
      const fileName = `${bookId}-${Date.now().toString(36)}.${ext}`;
      const targetDir = kind === 'pdf' ? pdfsDir : coversDir;
      const targetPath = resolveConfinedPath(targetDir, fileName);

      fs.writeFileSync(targetPath, file.buffer);

      const storagePath = kind === 'pdf' ? `local-pdfs/${fileName}` : `local-covers/${fileName}`;
      const fileUrl = kind === 'pdf' ? `/api/books/${bookId}/pdf` : `/api/covers/${fileName}`;

      res.json({
        storagePath,
        fileUrl,
        fileName,
        byteSize: file.size,
      });
    } catch (error) {
      res.status(401).json({
        error: error instanceof Error ? error.message : 'Gagal memverifikasi unggahan berkas.',
      });
    }
  });

  // 2. Member Author / Owner real file upload for manuscript contributions (PDF & Cover)
  app.post('/api/author/upload', upload.single('file'), async (req, res) => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        res.status(401).json({ error: 'Autentikasi diperlukan untuk mengunggah berkas karya.' });
        return;
      }

      const decoded = await verifyFirebaseIdToken(token, firebaseConfig.projectId);
      const authz = await checkCallerIsAuthorOrOwner(
        firebaseConfig.projectId,
        firebaseConfig.firestoreDatabaseId,
        token,
        decoded
      );
      if (!authz.allowed) {
        res.status(403).json({
          error: 'Hanya Member Author atau Owner yang dapat mengunggah naskah atau sampul karya.',
        });
        return;
      }

      const file = req.file;
      const kind = req.body?.kind === 'cover' ? 'cover' : 'pdf';
      const workSlug = sanitizeSafeSegment(String(req.body?.workSlug || 'karya'));
      if (!file || !workSlug) {
        res.status(400).json({ error: 'Berkas dan penanda karya wajib disertakan.' });
        return;
      }

      if (!verifyMagicBytes(file.buffer, kind)) {
        res.status(400).json({
          error:
            kind === 'pdf'
              ? 'Format naskah tidak valid. Harap unggah dokumen PDF asli.'
              : 'Format gambar sampul tidak valid. Gunakan PNG, JPEG, atau WEBP.',
        });
        return;
      }

      const ext =
        kind === 'pdf'
          ? 'pdf'
          : file.mimetype === 'image/png'
          ? 'png'
          : file.mimetype === 'image/webp'
          ? 'webp'
          : 'jpg';
      const uidTag = normalizeUidTag(decoded.uid) || 'author';
      const fileName = `${workSlug}-${uidTag}-${Date.now().toString(36)}.${ext}`;
      const targetDir = kind === 'cover' ? coversDir : contribDir;
      const targetPath = resolveConfinedPath(targetDir, fileName);

      fs.writeFileSync(targetPath, file.buffer);

      const storagePath = kind === 'cover' ? `local-covers/${fileName}` : `local-contrib/${fileName}`;
      const fileUrl =
        kind === 'cover' ? `/api/covers/${fileName}` : `/api/contributions/files/${fileName}`;

      res.json({
        storagePath,
        fileUrl,
        fileName,
        byteSize: file.size,
      });
    } catch (error) {
      res.status(401).json({
        error: error instanceof Error ? error.message : 'Gagal memverifikasi unggahan karya.',
      });
    }
  });

  // 3. Protected contribution manuscript PDF download (Owner or uploading Member Author)
  app.get('/api/contributions/files/:fileName', async (req, res) => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        res.status(401).json({ error: 'Autentikasi diperlukan untuk membuka berkas naskah.' });
        return;
      }
      const safeName = sanitizeSafeSegment(req.params.fileName || '');
      if (!safeName) {
        res.status(400).json({ error: 'Nama berkas tidak valid.' });
        return;
      }
      const decoded = await verifyFirebaseIdToken(token, firebaseConfig.projectId);
      const isOwner = await checkCallerIsOwner(
        firebaseConfig.projectId,
        firebaseConfig.firestoreDatabaseId,
        token,
        decoded
      );
      const uidTag = normalizeUidTag(decoded.uid);
      const fileUidTag = extractUidTagFromGeneratedFileName(safeName);
      if (!isOwner && (!uidTag || fileUidTag !== uidTag)) {
        res.status(403).json({ error: 'Anda tidak berwenang mengakses naskah kontribusi ini.' });
        return;
      }
      const targetPath = resolveConfinedPath(contribDir, safeName);
      if (!fs.existsSync(targetPath)) {
        res.status(404).json({ error: 'Berkas naskah tidak ditemukan.' });
        return;
      }
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Cache-Control', 'private, no-store');
      res.sendFile(targetPath);
    } catch {
      res.status(401).json({ error: 'Sesi autentikasi tidak valid.' });
    }
  });

  // 4. Real Audio Upload Endpoint (Owner or Member Author)
  app.post('/api/audio/upload', upload.single('file'), async (req, res) => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        res.status(401).json({ error: 'Autentikasi diperlukan untuk mengunggah rekaman suara.' });
        return;
      }

      const decoded = await verifyFirebaseIdToken(token, firebaseConfig.projectId);
      const authz = await checkCallerIsAuthorOrOwner(
        firebaseConfig.projectId,
        firebaseConfig.firestoreDatabaseId,
        token,
        decoded
      );
      if (!authz.allowed) {
        res.status(403).json({
          error: 'Hanya Member Author atau Owner yang dapat mengunggah rekaman suara.',
        });
        return;
      }

      const file = req.file;
      const bookId = sanitizeSafeSegment(String(req.body?.bookId || 'narasi'));
      if (!file || !bookId) {
        res.status(400).json({ error: 'Berkas audio dan ID koleksi wajib disertakan.' });
        return;
      }

      if (!verifyAudioMagicBytes(file.buffer)) {
        res.status(400).json({
          error: 'Format audio tidak valid. Gunakan MP3, WAV, OGG, M4A, atau WEBM asli.',
        });
        return;
      }

      const { ext } = getAudioMimeAndExt(file.mimetype, file.originalname);
      const uidTag = normalizeUidTag(decoded.uid) || 'actor';
      const fileName = `${bookId}-${uidTag}-${Date.now().toString(36)}.${ext}`;
      const targetPath = resolveConfinedPath(audioDir, fileName);
      fs.writeFileSync(targetPath, file.buffer);

      res.json({
        storagePath: `local-audio/${fileName}`,
        fileUrl: `/api/audio/${fileName}`,
        fileName,
        byteSize: file.size,
      });
    } catch (error) {
      res.status(401).json({
        error: error instanceof Error ? error.message : 'Gagal memverifikasi unggahan rekaman suara.',
      });
    }
  });

  // 5. Protected Audio Streaming Endpoint (Owner, uploading Author, or Member with active loan)
  app.get('/api/audio/:fileName', async (req, res) => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        res.status(401).json({ error: 'Akses ditolak: Pengunjung tidak dapat mengakses rekaman audio.' });
        return;
      }
      const safeName = sanitizeSafeSegment(req.params.fileName || '');
      if (!safeName) {
        res.status(400).json({ error: 'Nama berkas audio tidak valid.' });
        return;
      }
      const bookId = req.query.bookId ? sanitizeSafeSegment(String(req.query.bookId)) : undefined;

      const decoded = await verifyFirebaseIdToken(token, firebaseConfig.projectId);
      const allowed = await checkCallerCanAccessAudio(
        firebaseConfig.projectId,
        firebaseConfig.firestoreDatabaseId,
        token,
        decoded,
        safeName,
        bookId
      );
      if (!allowed) {
        res.status(403).json({
          error: 'Anda harus meminjam koleksi ini atau menjadi pengisi suara yang berwenang untuk memutar audio.',
        });
        return;
      }

      const targetPath = resolveConfinedPath(audioDir, safeName);
      if (!fs.existsSync(targetPath)) {
        res.status(404).json({ error: 'Berkas rekaman suara tidak ditemukan.' });
        return;
      }
      res.setHeader('Cache-Control', 'private, no-store');
      res.sendFile(targetPath);
    } catch (error) {
      res.status(401).json({
        error: error instanceof Error ? error.message : 'Gagal memverifikasi hak akses audio.',
      });
    }
  });

  // 6. Publicly readable uploaded cover images (for catalog cards)
  app.get('/api/covers/:fileName', (req, res) => {
    try {
      const safeName = sanitizeSafeSegment(req.params.fileName || '');
      if (!safeName) {
        res.status(400).send('Invalid file name');
        return;
      }
      const targetPath = resolveConfinedPath(coversDir, safeName);
      if (!fs.existsSync(targetPath)) {
        res.status(404).send('Cover not found');
        return;
      }
      res.sendFile(targetPath);
    } catch {
      res.status(400).send('Invalid cover path');
    }
  });

  // 7. Protected PDF Streaming Endpoint (strictly validated on backend: Member with active loan OR Owner)
  app.get('/api/books/:bookId/pdf', async (req, res) => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        res.status(401).json({
          error: 'Akses ditolak: Pengunjung (Guest) tidak diizinkan mengakses isi PDF koleksi.',
        });
        return;
      }

      const bookId = sanitizeSafeSegment(req.params.bookId || '');
      if (!bookId) {
        res.status(400).json({ error: 'ID koleksi tidak valid.' });
        return;
      }

      const decoded = await verifyFirebaseIdToken(token, firebaseConfig.projectId);
      const access = await checkCallerCanReadBookPdf(
        firebaseConfig.projectId,
        firebaseConfig.firestoreDatabaseId,
        token,
        decoded,
        bookId
      );

      if (!access.allowed) {
        res.status(403).json({
          error: access.reason || 'Anda tidak memiliki hak baca aktif untuk koleksi ini.',
        });
        return;
      }

      const storedPath = access.bookDoc?.fields?.pdfStoragePath?.stringValue || '';
      if (storedPath.startsWith('local-pdfs/')) {
        const safeFile = sanitizeSafeSegment(storedPath.slice('local-pdfs/'.length));
        const resolvedPdf = resolveConfinedPath(pdfsDir, safeFile);
        if (fs.existsSync(resolvedPdf)) {
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Cache-Control', 'private, no-store');
          res.sendFile(resolvedPdf);
          return;
        }
      }

      const curated = CURATED_MELIOREMA_CATALOG.find((b) => b.id === bookId);
      const title =
        access.bookDoc?.fields?.title?.stringValue || curated?.title || 'Koleksi Meliorema';
      const authorName =
        access.bookDoc?.fields?.authorName?.stringValue || curated?.authorName || 'Penulis Meliorema';
      const accessionNumber =
        access.bookDoc?.fields?.accessionNumber?.stringValue || curated?.accessionNumber || 'MLR-DOC';
      const categoryKey = (access.bookDoc?.fields?.category?.stringValue ||
        curated?.category ||
        'e-novel') as keyof typeof CATEGORY_LABELS;
      const synopsis =
        access.bookDoc?.fields?.synopsis?.stringValue ||
        curated?.synopsis ||
        'Dokumen koleksi digital Perpustakaan Meliorema.';

      const chapters = curated
        ? getFallbackChaptersForBook(curated)
        : [
            {
              title: `Bab 1 — ${title}`,
              content: synopsis,
            },
          ];

      const pdfBytes = await buildEditorialBookPdfBuffer({
        title,
        authorName,
        accessionNumber,
        categoryLabel: CATEGORY_LABELS[categoryKey] || 'Koleksi Digital',
        synopsis,
        chapters,
      });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Cache-Control', 'private, no-store');
      res.send(Buffer.from(pdfBytes));
    } catch (error) {
      res.status(401).json({
        error: error instanceof Error ? error.message : 'Sesi autentikasi tidak valid.',
      });
    }
  });

  // 8. Scanned PDF OCR Endpoint (Server-Side Gemini Vision, Auth + Active Loan/Owner required)
  app.post('/api/reader/ocr', async (req, res) => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        res.status(401).json({ error: 'Autentikasi diperlukan untuk menjalankan OCR halaman.' });
        return;
      }

      const bookId = sanitizeSafeSegment(String(req.body?.bookId || ''));
      const imageBase64 = String(req.body?.imageBase64 || '');
      const mimeType = String(req.body?.mimeType || 'image/png');
      const languageHint = String(req.body?.languageHint || 'Indonesia');
      if (!bookId || !imageBase64) {
        res.status(400).json({ error: 'ID buku dan gambar halaman PDF wajib disertakan.' });
        return;
      }

      const decoded = await verifyFirebaseIdToken(token, firebaseConfig.projectId);
      const access = await checkCallerCanReadBookPdf(
        firebaseConfig.projectId,
        firebaseConfig.firestoreDatabaseId,
        token,
        decoded,
        bookId
      );
      if (!access.allowed) {
        res.status(403).json({ error: access.reason || 'Anda tidak memiliki hak baca aktif untuk koleksi ini.' });
        return;
      }

      try {
        const text = await extractTextFromPageImageOcr({ imageBase64, mimeType, languageHint });
        res.json({ text });
      } catch (ocrErr) {
        res.status(503).json({
          error: ocrErr instanceof Error ? ocrErr.message : 'Layanan OCR sedang tidak tersedia.',
        });
      }
    } catch (error) {
      res.status(401).json({
        error: error instanceof Error ? error.message : 'Sesi autentikasi tidak valid.',
      });
    }
  });

  // 9. Neural Gemini TTS Endpoint (Server-Side audioAi v1beta, Auth + Active Loan/Owner required)
  app.post('/api/reader/tts', async (req, res) => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        res.status(401).json({ error: 'Autentikasi diperlukan untuk menggunakan layanan TTS neural.' });
        return;
      }

      const bookId = sanitizeSafeSegment(String(req.body?.bookId || ''));
      const text = String(req.body?.text || '');
      const voice = String(req.body?.voice || 'Kore');
      const languageCode = String(req.body?.languageCode || 'id-ID');
      if (!bookId || !text.trim()) {
        res.status(400).json({ error: 'ID buku dan teks pembacaan wajib disertakan.' });
        return;
      }

      const decoded = await verifyFirebaseIdToken(token, firebaseConfig.projectId);
      const access = await checkCallerCanReadBookPdf(
        firebaseConfig.projectId,
        firebaseConfig.firestoreDatabaseId,
        token,
        decoded,
        bookId
      );
      if (!access.allowed) {
        res.status(403).json({ error: access.reason || 'Anda tidak memiliki hak baca aktif untuk koleksi ini.' });
        return;
      }

      try {
        const result = await synthesizeGeminiTts({ text, voice, languageCode });
        res.json(result);
      } catch (ttsErr) {
        res.status(503).json({
          error: ttsErr instanceof Error ? ttsErr.message : 'Layanan TTS Gemini sedang tidak tersedia.',
        });
      }
    } catch (error) {
      res.status(401).json({
        error: error instanceof Error ? error.message : 'Sesi autentikasi tidak valid.',
      });
    }
  });

  // 10. Owner-Triggered Automated Reminder Sweep (with Firestore deduplication)
  app.post('/api/owner/run-reminders', async (req, res) => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        res.status(401).json({ error: 'Autentikasi Owner diperlukan untuk menjalankan pengingat.' });
        return;
      }

      const decoded = await verifyFirebaseIdToken(token, firebaseConfig.projectId);
      const isOwner = await checkCallerIsOwner(
        firebaseConfig.projectId,
        firebaseConfig.firestoreDatabaseId,
        token,
        decoded
      );
      if (!isOwner) {
        res.status(403).json({ error: 'Hanya Owner yang dapat memicu pemindaian pengingat peminjaman.' });
        return;
      }

      const policyDoc = await getFirestoreDocAsCaller(
        firebaseConfig.projectId,
        firebaseConfig.firestoreDatabaseId,
        'librarySettings/policy',
        token
      );
      const policy: LibraryPolicy = {
        ...DEFAULT_LIBRARY_POLICY,
        defaultLoanDays: Number(policyDoc?.fields?.defaultLoanDays?.integerValue || DEFAULT_LIBRARY_POLICY.defaultLoanDays),
        maxBooksPerMember: Number(policyDoc?.fields?.maxBooksPerMember?.integerValue || DEFAULT_LIBRARY_POLICY.maxBooksPerMember),
        maxRenewals: Number(policyDoc?.fields?.maxRenewals?.integerValue || DEFAULT_LIBRARY_POLICY.maxRenewals),
        renewalDays: Number(policyDoc?.fields?.renewalDays?.integerValue || DEFAULT_LIBRARY_POLICY.renewalDays),
        reminderDaysBeforeDue: Number(policyDoc?.fields?.reminderDaysBeforeDue?.integerValue || DEFAULT_LIBRARY_POLICY.reminderDaysBeforeDue),
        enableDueReminders: policyDoc?.fields?.enableDueReminders?.booleanValue ?? true,
        enableOverdueAlerts: policyDoc?.fields?.enableOverdueAlerts?.booleanValue ?? true,
      };

      const [loanDocs, logDocs] = await Promise.all([
        listFirestoreCollectionAsCaller(firebaseConfig.projectId, firebaseConfig.firestoreDatabaseId, 'loans', token, 300),
        listFirestoreCollectionAsCaller(firebaseConfig.projectId, firebaseConfig.firestoreDatabaseId, 'notificationDispatchLogs', token, 500),
      ]);

      const loans: LoanRecord[] = loanDocs.map((doc) => {
        const docId = (doc.name || '').split('/').pop() || '';
        const f = doc.fields || {};
        return {
          id: docId,
          transactionId: f.transactionId?.stringValue || docId,
          userId: f.userId?.stringValue || '',
          bookId: f.bookId?.stringValue || '',
          bookTitle: f.bookTitle?.stringValue || 'Koleksi',
          bookCategory: (f.bookCategory?.stringValue || 'e-novel') as BookCategory,
          status: (f.status?.stringValue || 'active') as 'active' | 'returned',
          renewalCount: Number(f.renewalCount?.integerValue || 0),
          dueAt: f.dueAt?.timestampValue || f.dueAt?.stringValue,
        };
      });

      const existingDedupKeys = new Set<string>(
        logDocs
          .map((d) => d.fields?.dedupKey?.stringValue || '')
          .filter(Boolean)
      );

      const dispatches = evaluateLoanReminders(loans, policy, existingDedupKeys, new Date());
      if (dispatches.length === 0) {
        res.json({ sentCount: 0, message: 'Tidak ada peminjaman yang membutuhkan pengingat baru saat ini.' });
        return;
      }

      const docBase = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`;
      const writes: unknown[] = [];

      for (const item of dispatches.slice(0, 100)) {
        const notifId = `auto_${item.logDocId}`;
        const notifDocPath = `${docBase}/notifications/${notifId}`;
        const logDocPath = `${docBase}/notificationDispatchLogs/${item.logDocId}`;
        writes.push({
          update: {
            name: notifDocPath,
            fields: {
              userId: { stringValue: item.userId },
              title: { stringValue: item.title },
              message: { stringValue: item.message },
              type: { stringValue: item.notificationType },
              loanId: { stringValue: item.loanId },
              dedupKey: { stringValue: item.dedupKey },
              isRead: { booleanValue: false },
            },
          },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        });
        writes.push({
          currentDocument: { exists: false },
          update: {
            name: logDocPath,
            fields: {
              dedupKey: { stringValue: item.dedupKey },
              loanId: { stringValue: item.loanId },
              userId: { stringValue: item.userId },
              kind: { stringValue: item.kind },
            },
          },
          updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
        });
      }

      const ok = await commitFirestoreWritesAsCaller(
        firebaseConfig.projectId,
        firebaseConfig.firestoreDatabaseId,
        token,
        writes
      );
      if (!ok) {
        res.status(500).json({ error: 'Gagal menyimpan batch pengingat ke Firestore.' });
        return;
      }

      res.json({
        sentCount: Math.min(dispatches.length, 100),
        message: `${Math.min(dispatches.length, 100)} notifikasi pengingat otomatis berhasil dikirim.`,
      });
    } catch (error) {
      res.status(401).json({
        error: error instanceof Error ? error.message : 'Gagal menjalankan pemindaian pengingat.',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(rootDir, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(3000, '0.0.0.0', () => {
    console.log('Perpustakaan Meliorema server listening on http://0.0.0.0:3000');
  });
}

void startServer();
