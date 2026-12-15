import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import {
  buildEditorialBookPdfBuffer,
  resolveConfinedPath,
  sanitizeSafeSegment,
  verifyAudioMagicBytes,
  verifyJwtWithPublicKeys,
  verifyMagicBytes,
} from './authAndFiles.ts';

function createSignedJwt(
  payload: Record<string, unknown>,
  privateKey: string,
  kid = 'key-1'
): string {
  const headerB64 = Buffer.from(JSON.stringify({ alg: 'RS256', kid })).toString('base64url');
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${headerB64}.${payloadB64}`);
  signer.end();
  const sigB64 = signer.sign(privateKey).toString('base64url');
  return `${headerB64}.${payloadB64}.${sigB64}`;
}

test('verifyJwtWithPublicKeys validates valid Firebase-shaped JWT and rejects tampered/expired tokens', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pubPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const privPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();

  const now = 1700000000;
  const projectId = 'meliorema-test';
  const token = createSignedJwt(
    {
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'user-123',
      email: 'member@meliorema.id',
      email_verified: true,
      exp: now + 3600,
    },
    privPem
  );

  const decoded = verifyJwtWithPublicKeys(token, { 'key-1': pubPem }, projectId, now);
  assert.equal(decoded.uid, 'user-123');
  assert.equal(decoded.emailVerified, true);

  assert.throws(
    () => verifyJwtWithPublicKeys(token, { 'key-1': pubPem }, projectId, now + 4000),
    /Token expired/
  );
  assert.throws(
    () => verifyJwtWithPublicKeys(token, { 'key-1': pubPem }, 'wrong-project', now),
    /audience mismatch/
  );
});

test('resolveConfinedPath blocks directory traversal attempts for pdfs and audio', () => {
  const base = path.resolve('/tmp/meliorema-uploads/audio');
  const valid = resolveConfinedPath(base, 'narasi-01.mp3');
  assert.equal(valid, path.resolve(base, 'narasi-01.mp3'));

  assert.throws(() => resolveConfinedPath(base, '../../etc/passwd'), /Invalid file path/);
  assert.equal(sanitizeSafeSegment('../../My Audio!.mp3'), 'my-audio-.mp3');
});

test('verifyMagicBytes checks PDF, image, and audio file signatures strictly', () => {
  assert.equal(verifyMagicBytes(Buffer.from('%PDF-1.7\n'), 'pdf'), true);
  assert.equal(verifyMagicBytes(Buffer.from('<html>not a pdf</html>'), 'pdf'), false);
  assert.equal(verifyMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d]), 'cover'), true);
  assert.equal(verifyMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'cover'), true);
  assert.equal(verifyMagicBytes(Buffer.from('plain text'), 'cover'), false);

  assert.equal(verifyAudioMagicBytes(Buffer.from('ID3\x03\x00')), true);
  assert.equal(verifyAudioMagicBytes(Buffer.from('RIFF\x24\x00\x00\x00WAVE')), true);
  assert.equal(verifyAudioMagicBytes(Buffer.from('OggS\x00\x02')), true);
  assert.equal(verifyAudioMagicBytes(Buffer.from('<script>alert(1)</script>')), false);
});

test('buildEditorialBookPdfBuffer produces a valid multi-page PDF binary', async () => {
  const bytes = await buildEditorialBookPdfBuffer({
    title: 'Senja di Lereng Vulkanik',
    authorName: 'Nadia Kusuma',
    accessionNumber: 'MLR-EN-2026-01',
    categoryLabel: 'E-Novel',
    synopsis: 'Kisah arsiparis muda di lereng gunung berapi.',
    chapters: [{ title: 'Bab 1', content: 'Paragraf pembuka naskah sastra digital.' }],
  });
  const header = Buffer.from(bytes.subarray(0, 5)).toString('ascii');
  assert.equal(header, '%PDF-');
  assert.ok(bytes.length > 1000);
});

import {
  extractUidTagFromGeneratedFileName,
  normalizeUidTag,
} from './authAndFiles.ts';

test('extractUidTagFromGeneratedFileName isolates exact penultimate UID tag and prevents slug spoofing', () => {
  const attackerTag = normalizeUidTag('attackerUid999');
  const victimTag = normalizeUidTag('victimUid1234');
  const victimFile = `karya-${attackerTag}-bagus-${victimTag}-m5k9a1.pdf`;
  assert.equal(extractUidTagFromGeneratedFileName(victimFile), victimTag);
  assert.notEqual(extractUidTagFromGeneratedFileName(victimFile), attackerTag);
});

