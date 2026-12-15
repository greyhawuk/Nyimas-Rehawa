# Security Summary

**Reviewed Files**: 14
**Issues Resolved**: 3

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Cross-Book Audio Access Check | `server/authAndFiles.ts` | 355 | Protected audio downloads verified an active loan for the requested `bookId` query parameter without confirming the requested audio file belonged to that same book and was approved/enabled. | High | Fixed | Bound audio access validation so members with an active loan can only download audio files explicitly linked to that borrowed book and marked approved and enabled in Firestore. |
| Author File Ownership Matching | `server.ts` | 237 | Contribution manuscript and author audio ownership checks matched the caller's UID tag anywhere inside the filename, allowing a crafted work slug containing another UID tag to collide. | Medium | Fixed | Added exact penultimate UID segment extraction (`extractUidTagFromGeneratedFileName`) and normalized alphanumeric UID tags (`normalizeUidTag`) so slug dashes cannot spoof ownership. |
| Untrusted Cover Image URL Schemes | `src/components/BookCard.tsx` | 14 | Cover image URLs rendered in `<img src>` did not restrict non-HTTP/relative URL schemes before rendering. | Low | Fixed | Restricted `coverUrl` rendering to relative `/...` paths or `http(s)://` URLs before mounting the image element. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Gemini Secrets | `server/geminiService.ts` | `GEMINI_API_KEY` is read exclusively from server `process.env` for OCR (`gemini-4-hydrogen`) and Neural TTS (`gemini-3.8-flash-lite-tts`), never exposed to client bundles or UI inputs. |
| Protected PDF & Audio Gate | `server.ts` | `/api/books/:bookId/pdf`, `/api/audio/:fileName`, `/api/reader/ocr`, and `/api/reader/tts` require a valid Firebase ID token verified via Google x509 public keys and an active loan or Owner role. |
| File Upload Validation & Confinement | `server/authAndFiles.ts` | Uploaded PDFs, covers, and audio files are checked by magic-byte signatures (`verifyMagicBytes`, `verifyAudioMagicBytes`) and confined inside upload directories via `resolveConfinedPath`. |
| Firestore Access & Deduplication Rules | `firestore.rules` | Default-deny rules enforce role boundaries (`owner`, `member_author`, `member`), strict schema validation, consent-gated voice activation, and immutable notification dispatch logs. |
| Automated Dependency Audit | `package.json` / `bun.lock` | `bun audit` verified 463 packages with 0 reported vulnerabilities. |

---

## PoC Verification

### 1. Cross-Book Audio Access Binding

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Cross-Resource Ownership Check |
| Impact | High |
| Affected File | `server/authAndFiles.ts:355` |
| Test Scenario | `GET /api/audio/buku-b-author123-m5k9.mp3?bookId=buku-a` using a valid Member token that only has an active loan for `buku-a` |

#### How It Was Fixed
`checkCallerCanAccessAudio` now verifies that when access is granted via a member's active loan on `bookId`, the requested file (`local-audio/<fileName>`) must also match that book's `audioStoragePath` or an `approved` + `isEnabled: true` entry in `voiceRecordings` for that exact `bookId`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request enters `GET /api/audio/:fileName` (`server.ts:313`) with `bookId=buku-a` and Bearer token | Caller identity verified via `verifyFirebaseIdToken` |
| 2 | `checkCallerCanAccessAudio` checks Owner status and exact author penultimate UID segment (`server/authAndFiles.ts:358-364`) | Both return false for unrelated member |
| 3 | Member loan check confirms active loan on `buku-a`, then checks if `local-audio/buku-b-author123-m5k9.mp3` matches `buku-a` (`server/authAndFiles.ts:386-409`) | No match on `buku-a` -> returns `false` -> HTTP `403 Forbidden` |

#### Conclusion
**Fix Verified** - Borrowing one collection no longer grants access to audio recordings belonging to another collection or unapproved drafts.

---

### 2. Author Filename Ownership Segment Isolation

#### Summary
| Field | Value |
|---|---|
| Issue Type | Loose Substring Ownership Check |
| Impact | Medium |
| Affected File | `server.ts:237` |
| Test Scenario | Accessing `karya-attackeruid9-bagus-victimuid123-m5k9a1.pdf` via `GET /api/contributions/files/:fileName` |

#### How It Was Fixed
`extractUidTagFromGeneratedFileName` splits the sanitized filename stem on `-` and inspects strictly the penultimate segment (`parts[parts.length - 2]`), while `normalizeUidTag` restricts UID tags to `[a-z0-9]` with no dashes.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request arrives at `GET /api/contributions/files/:fileName` (`server.ts:219`) | Filename sanitized via `sanitizeSafeSegment` |
| 2 | `extractUidTagFromGeneratedFileName` reads penultimate segment (`victimuid123`) (`server.ts:237`) | Ignores `attackeruid9` embedded inside the slug |
| 3 | Comparison `fileUidTag !== uidTag` fails for non-owner attacker (`server.ts:238`) | Returns HTTP `403 Forbidden` |

#### Conclusion
**Fix Verified** - User-supplied work slugs cannot collide with or spoof another contributor's UID tag.
