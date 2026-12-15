import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface VerifiedTokenPayload {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CertCache = { certs: {}, expiresAt: 0 };

function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

export function sanitizeSafeSegment(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, '-')
    .replace(/\.{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function normalizeUidTag(uid: string): string {
  return uid.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
}

export function extractUidTagFromGeneratedFileName(fileName: string): string | null {
  const stem = fileName.replace(/\.[^.]+$/, '');
  const parts = stem.split('-');
  if (parts.length < 3) return null;
  return parts[parts.length - 2] || null;
}

export function resolveConfinedPath(baseDir: string, relativeFile: string): string {
  const normalizedBase = path.resolve(baseDir);
  const cleaned = relativeFile.replace(/^[/\\]+/, '');
  const resolved = path.resolve(normalizedBase, cleaned);
  if (!resolved.startsWith(normalizedBase + path.sep)) {
    throw new Error('Invalid file path outside storage root');
  }
  return resolved;
}

export function verifyMagicBytes(buffer: Buffer, kind: 'pdf' | 'cover'): boolean {
  if (buffer.length < 4) return false;
  if (kind === 'pdf') {
    return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  // PNG: 89 50 4E 47
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return true;
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return true;
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return true;
  }
  return false;
}

export function verifyAudioMagicBytes(buffer: Buffer): boolean {
  if (buffer.length < 4) return false;
  // MP3 with ID3 tag or MPEG ADTS/frame sync
  if (buffer.subarray(0, 3).toString('ascii') === 'ID3') return true;
  if (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0) return true;
  // WAV: RIFF....WAVE
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    return true;
  }
  // OGG: OggS
  if (buffer.subarray(0, 4).toString('ascii') === 'OggS') return true;
  // FLAC: fLaC
  if (buffer.subarray(0, 4).toString('ascii') === 'fLaC') return true;
  // M4A / MP4 audio: ....ftyp
  if (buffer.length >= 8 && buffer.subarray(4, 8).toString('ascii') === 'ftyp') return true;
  // WebM / Matroska: 1A 45 DF A3
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    return true;
  }
  return false;
}

export function verifyJwtWithPublicKeys(
  token: string,
  certs: Record<string, string>,
  projectId: string,
  nowEpochSeconds = Math.floor(Date.now() / 1000)
): VerifiedTokenPayload {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed token');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    email?: string;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm');
  }
  const publicCert = certs[header.kid];
  if (!publicCert) {
    throw new Error('Unknown signing key');
  }
  if (payload.aud !== projectId) {
    throw new Error('Token audience mismatch');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Token issuer mismatch');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Missing subject');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowEpochSeconds) {
    throw new Error('Token expired');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signatureBuf = decodeBase64Url(signatureB64);
  if (!verifier.verify(publicCert, signatureBuf)) {
    throw new Error('Invalid token signature');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : '',
    emailVerified: payload.email_verified === true,
  };
}

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certCache.expiresAt && Object.keys(certCache.certs).length > 0) {
    return certCache.certs;
  }
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error('Failed fetching Firebase verification certificates');
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  const certs = (await res.json()) as Record<string, string>;
  certCache = { certs, expiresAt: now + ttlMs };
  return certs;
}

export async function verifyFirebaseIdToken(
  token: string,
  projectId: string
): Promise<VerifiedTokenPayload> {
  const certs = await fetchGooglePublicCerts();
  return verifyJwtWithPublicKeys(token, certs, projectId);
}

export interface FirestoreRestValue {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
}

export interface FirestoreDocResponse {
  name?: string;
  fields?: Record<string, FirestoreRestValue>;
}

export async function getFirestoreDocAsCaller(
  projectId: string,
  databaseId: string,
  docPath: string,
  idToken: string
): Promise<FirestoreDocResponse | null> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/${docPath}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (res.status === 404 || res.status === 403 || !res.ok) {
    return null;
  }
  return (await res.json()) as FirestoreDocResponse;
}

export async function listFirestoreCollectionAsCaller(
  projectId: string,
  databaseId: string,
  collectionPath: string,
  idToken: string,
  pageSize = 300
): Promise<FirestoreDocResponse[]> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/${collectionPath}?pageSize=${pageSize}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) {
    return [];
  }
  const payload = (await res.json()) as { documents?: FirestoreDocResponse[] };
  return payload.documents || [];
}

export async function commitFirestoreWritesAsCaller(
  projectId: string,
  databaseId: string,
  idToken: string,
  writes: unknown[]
): Promise<boolean> {
  if (writes.length === 0) return true;
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents:commit`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ writes }),
  });
  return res.ok;
}

export async function checkCallerIsOwner(
  projectId: string,
  databaseId: string,
  token: string,
  decoded: VerifiedTokenPayload
): Promise<boolean> {
  if (decoded.emailVerified && decoded.email.toLowerCase() === 'nyimasrehawa@gmail.com') {
    return true;
  }
  const userDoc = await getFirestoreDocAsCaller(
    projectId,
    databaseId,
    `users/${encodeURIComponent(decoded.uid)}`,
    token
  );
  if (!userDoc?.fields) return false;
  const role = userDoc.fields.role?.stringValue;
  const isActive = userDoc.fields.isActive?.booleanValue === true;
  return isActive && role === 'owner' && decoded.emailVerified;
}

export async function checkCallerIsAuthorOrOwner(
  projectId: string,
  databaseId: string,
  token: string,
  decoded: VerifiedTokenPayload
): Promise<{ allowed: boolean; role: string }> {
  const isOwner = await checkCallerIsOwner(projectId, databaseId, token, decoded);
  if (isOwner) return { allowed: true, role: 'owner' };

  const userDoc = await getFirestoreDocAsCaller(
    projectId,
    databaseId,
    `users/${encodeURIComponent(decoded.uid)}`,
    token
  );
  if (!userDoc?.fields) return { allowed: false, role: 'guest' };
  const role = userDoc.fields.role?.stringValue || 'member';
  const isActive = userDoc.fields.isActive?.booleanValue === true;
  return {
    allowed: isActive && (role === 'member_author' || role === 'owner'),
    role,
  };
}

export async function checkCallerCanReadBookPdf(
  projectId: string,
  databaseId: string,
  token: string,
  decoded: VerifiedTokenPayload,
  bookId: string
): Promise<{
  allowed: boolean;
  reason?: string;
  bookDoc?: FirestoreDocResponse;
}> {
  const isOwner = await checkCallerIsOwner(projectId, databaseId, token, decoded);
  const bookDoc = await getFirestoreDocAsCaller(
    projectId,
    databaseId,
    `collections/${encodeURIComponent(bookId)}`,
    token
  );

  if (isOwner) {
    return { allowed: true, bookDoc: bookDoc || undefined };
  }

  const userDoc = await getFirestoreDocAsCaller(
    projectId,
    databaseId,
    `users/${encodeURIComponent(decoded.uid)}`,
    token
  );
  if (!userDoc?.fields || userDoc.fields.isActive?.booleanValue !== true) {
    return { allowed: false, reason: 'Akun anggota tidak aktif atau belum terdaftar.' };
  }

  const activeLoanDoc = await getFirestoreDocAsCaller(
    projectId,
    databaseId,
    `activeLoans/${encodeURIComponent(`${decoded.uid}_${bookId}`)}`,
    token
  );

  if (!activeLoanDoc?.fields) {
    return {
      allowed: false,
      reason: 'Akses ditolak: Pinjam koleksi ini terlebih dahulu sebelum membuka berkas PDF.',
    };
  }

  return { allowed: true, bookDoc: bookDoc || undefined };
}

export async function checkCallerCanAccessAudio(
  projectId: string,
  databaseId: string,
  token: string,
  decoded: VerifiedTokenPayload,
  fileName: string,
  bookId?: string
): Promise<boolean> {
  const isOwner = await checkCallerIsOwner(projectId, databaseId, token, decoded);
  if (isOwner) return true;

  // Submitting Member Author previewing their own uploaded track (exact penultimate UID tag segment)
  const callerUidTag = normalizeUidTag(decoded.uid);
  const fileUidTag = extractUidTagFromGeneratedFileName(fileName);
  if (callerUidTag && fileUidTag === callerUidTag) {
    const authCheck = await checkCallerIsAuthorOrOwner(projectId, databaseId, token, decoded);
    if (authCheck.allowed) return true;
  }

  const expectedPath = `local-audio/${fileName}`;
  const docs = await listFirestoreCollectionAsCaller(
    projectId,
    databaseId,
    'voiceRecordings',
    token,
    100
  );

  // Author who owns this voiceRecording record in Firestore
  if (
    docs.some(
      (d) =>
        d.fields?.audioStoragePath?.stringValue === expectedPath &&
        d.fields?.authorUid?.stringValue === decoded.uid
    )
  ) {
    return true;
  }

  // Member with active loan on bookId AND audio file is genuinely bound & approved for that exact bookId
  if (bookId) {
    const loanCheck = await checkCallerCanReadBookPdf(
      projectId,
      databaseId,
      token,
      decoded,
      bookId
    );
    if (!loanCheck.allowed) return false;

    if (loanCheck.bookDoc?.fields?.audioStoragePath?.stringValue === expectedPath) {
      return true;
    }

    return docs.some(
      (d) =>
        d.fields?.bookId?.stringValue === bookId &&
        d.fields?.audioStoragePath?.stringValue === expectedPath &&
        d.fields?.status?.stringValue === 'approved' &&
        d.fields?.isEnabled?.booleanValue === true
    );
  }

  return false;
}

function wrapLines(text: string, maxChars: number): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      if ((current + ' ' + word).trim().length > maxChars) {
        if (current) lines.push(current);
        current = word;
      } else {
        current = current ? `${current} ${word}` : word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export async function buildEditorialBookPdfBuffer(meta: {
  title: string;
  authorName: string;
  accessionNumber: string;
  categoryLabel: string;
  synopsis: string;
  chapters: { title: string; content: string }[];
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const serifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const serifRegular = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const sansFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const coverPage = pdfDoc.addPage([595, 842]);
  coverPage.drawRectangle({
    x: 0,
    y: 0,
    width: 595,
    height: 842,
    color: rgb(0.98, 0.973, 0.957),
  });
  coverPage.drawText('PERPUSTAKAAN MELIOREMA', {
    x: 56,
    y: 760,
    size: 10,
    font: sansFont,
    color: rgb(0.086, 0.306, 0.22),
  });
  coverPage.drawText(`${meta.accessionNumber}  ·  ${meta.categoryLabel}`, {
    x: 56,
    y: 740,
    size: 10,
    font: sansFont,
    color: rgb(0.41, 0.38, 0.35),
  });

  const titleLines = wrapLines(meta.title, 34);
  let yPos = 660;
  for (const line of titleLines) {
    coverPage.drawText(line, {
      x: 56,
      y: yPos,
      size: 26,
      font: serifBold,
      color: rgb(0.11, 0.098, 0.09),
    });
    yPos -= 34;
  }

  coverPage.drawText(`Karya ${meta.authorName}`, {
    x: 56,
    y: yPos - 12,
    size: 14,
    font: serifRegular,
    color: rgb(0.34, 0.32, 0.29),
  });

  coverPage.drawLine({
    start: { x: 56, y: yPos - 40 },
    end: { x: 539, y: yPos - 40 },
    thickness: 0.75,
    color: rgb(0.85, 0.82, 0.77),
  });

  let synY = yPos - 74;
  for (const line of wrapLines(meta.synopsis, 72)) {
    if (synY < 100) break;
    coverPage.drawText(line, {
      x: 56,
      y: synY,
      size: 12,
      font: serifRegular,
      color: rgb(0.18, 0.16, 0.15),
    });
    synY -= 19;
  }

  for (const ch of meta.chapters) {
    let page = pdfDoc.addPage([595, 842]);
    page.drawRectangle({
      x: 0,
      y: 0,
      width: 595,
      height: 842,
      color: rgb(0.98, 0.973, 0.957),
    });
    page.drawText(ch.title, {
      x: 56,
      y: 772,
      size: 16,
      font: serifBold,
      color: rgb(0.11, 0.098, 0.09),
    });
    page.drawLine({
      start: { x: 56, y: 756 },
      end: { x: 539, y: 756 },
      thickness: 0.5,
      color: rgb(0.85, 0.82, 0.77),
    });

    let bodyY = 724;
    for (const line of wrapLines(ch.content, 74)) {
      if (bodyY < 72) {
        page = pdfDoc.addPage([595, 842]);
        page.drawRectangle({
          x: 0,
          y: 0,
          width: 595,
          height: 842,
          color: rgb(0.98, 0.973, 0.957),
        });
        bodyY = 772;
      }
      if (line) {
        page.drawText(line, {
          x: 56,
          y: bodyY,
          size: 12,
          font: serifRegular,
          color: rgb(0.14, 0.13, 0.12),
        });
      }
      bodyY -= 19;
    }
  }

  return pdfDoc.save();
}

export function ensureUploadDirs(rootDir: string): {
  pdfsDir: string;
  coversDir: string;
  audioDir: string;
  contribDir: string;
} {
  const pdfsDir = path.resolve(rootDir, 'uploads', 'pdfs');
  const coversDir = path.resolve(rootDir, 'uploads', 'covers');
  const audioDir = path.resolve(rootDir, 'uploads', 'audio');
  const contribDir = path.resolve(rootDir, 'uploads', 'contributions');
  fs.mkdirSync(pdfsDir, { recursive: true });
  fs.mkdirSync(coversDir, { recursive: true });
  fs.mkdirSync(audioDir, { recursive: true });
  fs.mkdirSync(contribDir, { recursive: true });
  return { pdfsDir, coversDir, audioDir, contribDir };
}
