import { ref, uploadBytes } from 'firebase/storage';
import { auth, storage } from '../firebase';

export interface UploadedFileResult {
  storagePath: string;
  fileUrl: string;
  fileName: string;
  byteSize: number;
}

export async function uploadCollectionFile(
  file: File,
  kind: 'pdf' | 'cover',
  bookId: string
): Promise<UploadedFileResult> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk sebagai Administrator Utama sebelum mengunggah berkas.');
  }

  const idToken = await user.getIdToken();
  const formData = new FormData();
  formData.append('kind', kind);
  formData.append('bookId', bookId);
  formData.append('file', file);

  const response = await fetch('/api/owner/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
    body: formData,
  });

  const body = (await response.json().catch(() => ({}))) as Partial<UploadedFileResult> & {
    error?: string;
  };

  if (!response.ok || !body.storagePath || !body.fileUrl) {
    throw new Error(body.error || 'Gagal mengunggah berkas ke server Perpustakaan Meliorema.');
  }

  try {
    const mirrorPath = `${kind === 'pdf' ? 'pdfs' : 'covers'}/${body.fileName}`;
    await uploadBytes(ref(storage, mirrorPath), file, {
      contentType: file.type || (kind === 'pdf' ? 'application/pdf' : 'image/jpeg'),
    });
  } catch {
    // Non-blocking mirror
  }

  return {
    storagePath: body.storagePath,
    fileUrl: body.fileUrl,
    fileName: body.fileName || file.name,
    byteSize: body.byteSize || file.size,
  };
}

export async function uploadAuthorContributionFile(
  file: File,
  kind: 'pdf' | 'cover',
  workSlug: string
): Promise<UploadedFileResult> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk sebagai Member Author untuk mengunggah berkas karya.');
  }

  const idToken = await user.getIdToken();
  const formData = new FormData();
  formData.append('kind', kind);
  formData.append('workSlug', workSlug);
  formData.append('file', file);

  const response = await fetch('/api/author/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
    body: formData,
  });

  const body = (await response.json().catch(() => ({}))) as Partial<UploadedFileResult> & {
    error?: string;
  };

  if (!response.ok || !body.storagePath || !body.fileUrl) {
    throw new Error(body.error || 'Gagal mengunggah berkas karya ke server.');
  }

  return {
    storagePath: body.storagePath,
    fileUrl: body.fileUrl,
    fileName: body.fileName || file.name,
    byteSize: body.byteSize || file.size,
  };
}

export async function uploadVoiceAudioFile(
  file: File,
  bookId: string
): Promise<UploadedFileResult> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk untuk mengunggah berkas rekaman suara.');
  }

  const idToken = await user.getIdToken();
  const formData = new FormData();
  formData.append('bookId', bookId);
  formData.append('file', file);

  const response = await fetch('/api/audio/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
    body: formData,
  });

  const body = (await response.json().catch(() => ({}))) as Partial<UploadedFileResult> & {
    error?: string;
  };

  if (!response.ok || !body.storagePath || !body.fileUrl) {
    throw new Error(body.error || 'Gagal mengunggah rekaman suara ke server.');
  }

  return {
    storagePath: body.storagePath,
    fileUrl: body.fileUrl,
    fileName: body.fileName || file.name,
    byteSize: body.byteSize || file.size,
  };
}

export async function fetchProtectedAudioBlobUrl(
  audioStoragePath: string,
  bookId?: string
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk untuk memutar rekaman suara.');
  }
  const fileName = audioStoragePath.startsWith('local-audio/')
    ? audioStoragePath.slice('local-audio/'.length)
    : audioStoragePath.replace(/^\/api\/audio\//, '');
  const idToken = await user.getIdToken();
  const queryParam = bookId ? `?bookId=${encodeURIComponent(bookId)}` : '';
  const response = await fetch(`/api/audio/${encodeURIComponent(fileName)}${queryParam}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    const err = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Gagal memuat berkas rekaman suara.');
  }
  const blob = await response.blob();
  return URL.createObjectURL(blob);
}

export async function fetchProtectedBookPdfData(bookId: string): Promise<ArrayBuffer> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Akses ditolak: Pengunjung (Guest) tidak dapat mengakses isi buku PDF.');
  }

  const idToken = await user.getIdToken();
  const response = await fetch(`/api/books/${encodeURIComponent(bookId)}/pdf`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    let message = 'Gagal memuat dokumen PDF terlindungi.';
    try {
      const errJson = (await response.json()) as { error?: string };
      if (errJson.error) message = errJson.error;
    } catch {
      // Ignore parse error on non-JSON response
    }
    throw new Error(message);
  }

  return response.arrayBuffer();
}

export async function requestPdfPageOcr(
  bookId: string,
  imageBase64: string,
  mimeType: string,
  languageHint?: string
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk untuk menjalankan OCR halaman.');
  }
  const idToken = await user.getIdToken();
  const response = await fetch('/api/reader/ocr', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ bookId, imageBase64, mimeType, languageHint }),
  });
  const body = (await response.json().catch(() => ({}))) as { text?: string; error?: string };
  if (!response.ok || !body.text) {
    throw new Error(body.error || 'Gagal mengekstrak teks halaman melalui OCR.');
  }
  return body.text;
}

export async function requestGeminiTtsAudio(
  bookId: string,
  text: string,
  voice: string,
  languageCode: string
): Promise<{ audioUrl: string; mimeType: string }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk untuk memutar TTS Gemini.');
  }
  const idToken = await user.getIdToken();
  const response = await fetch('/api/reader/tts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ bookId, text, voice, languageCode }),
  });
  const body = (await response.json().catch(() => ({}))) as {
    audioBase64?: string;
    mimeType?: string;
    error?: string;
  };
  if (!response.ok || !body.audioBase64) {
    throw new Error(body.error || 'Layanan TTS Gemini tidak tersedia saat ini.');
  }
  const binaryString = atob(body.audioBase64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i += 1) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: body.mimeType || 'audio/wav' });
  return {
    audioUrl: URL.createObjectURL(blob),
    mimeType: body.mimeType || 'audio/wav',
  };
}

export async function triggerOwnerReminderSweep(): Promise<{ sentCount: number; message: string }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk sebagai Owner untuk menjalankan pemindaian pengingat.');
  }
  const idToken = await user.getIdToken();
  const response = await fetch('/api/owner/run-reminders', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
  });
  const body = (await response.json().catch(() => ({}))) as {
    sentCount?: number;
    message?: string;
    error?: string;
  };
  if (!response.ok) {
    throw new Error(body.error || 'Gagal menjalankan pemindaian pengingat peminjaman.');
  }
  return {
    sentCount: body.sentCount ?? 0,
    message: body.message || 'Pemindaian pengingat selesai.',
  };
}
