# Perpustakaan Meliorema — Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict RBAC Role Boundary**: No user can self-assign `owner` or `member_author` during registration (`users/{userId}` create). Self-registration strictly forces `role == 'member'`. Only a verified `owner` (including the bootstrapped owner email `nyimasrehawa@gmail.com` with `email_verified == true`) can promote/demote roles or manage catalog/loans.
2. **PII Isolation**: Emails and recovery contacts are strictly isolated inside `users/{userId}/private/info` and are readable/writable ONLY by `isSelf(userId)` or `isOwner()`. Public/catalog views and `usernames/{username}` contain zero PII.
3. **Guest Reading Gate**: `collections/{bookId}` metadata is publicly readable so Guests can browse and search, whereas `collections/{bookId}/chapters/{chapterId}` requires authentication (`isSignedIn()`).
4. **Ownership & Moderation Integrity**: `loans`, `readingProgress`, and `notifications` can only be listed/read by their `userId` owner or an `owner` admin. `contributions`, `translations`, and `voiceRecordings` can only be created by verified `member_author` (or `owner`) with `authorUid == request.auth.uid` and initial non-approved status (`pending`/`draft`/`submitted`), and can only be approved/rejected by `owner`.
5. **Terminal State Locking**: Approved or rejected contributions, translations, voice recordings, and returned loans cannot be mutated by non-owners once terminal.
6. **Temporal & Schema Integrity**: Every create/update validates keys via `hasAll` / `hasOnly` or `affectedKeys().hasOnly(...)`, enforces `.size()` limits on all strings, enforces `isValidId()` on document IDs, and validates `createdAt == request.time` and `updatedAt == request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Role Escalation**: `create /users/{uid}` with `{ role: "owner" }` by a regular user -> `PERMISSION_DENIED`.
2. **Profile Role Tampering**: `update /users/{uid}` with `{ role: "owner" }` by the user themselves -> `PERMISSION_DENIED`.
3. **Shadow Field Injection**: `create /users/{uid}` with extra ghost key `{ isVerifiedOwner: true }` -> `PERMISSION_DENIED`.
4. **Email Spoofing Admin Access**: `update /collections/book1` when `request.auth.token.email == "nyimasrehawa@gmail.com"` and `email_verified == false` -> `PERMISSION_DENIED`.
5. **PII Cross-User Read**: `get /users/otherUid/private/info` by non-owner authenticated user -> `PERMISSION_DENIED`.
6. **Guest Chapter Read Bypass**: `get /collections/book1/chapters/ch1` when `request.auth == null` -> `PERMISSION_DENIED`.
7. **Loan Identity Spoofing**: `create /loans/loan1` with `{ userId: "victimUid" }` -> `PERMISSION_DENIED`.
8. **Orphan Loan Reference**: `create /loans/loan1` referencing non-existent `bookId: "fakeBook"` -> `PERMISSION_DENIED`.
9. **Member Author Self-Approval**: `create /contributions/c1` with `{ status: "approved" }` by `member_author` -> `PERMISSION_DENIED`.
10. **Terminal Contribution Tampering**: `update /contributions/c1` by author after `existing().status == "approved"` -> `PERMISSION_DENIED`.
11. **Regular Member Contribution Bypass**: `create /contributions/c1` by a user with `role == "member"` -> `PERMISSION_DENIED`.
12. **Path ID Poisoning**: `create /collections/invalid$id*with!junk` or 1.5KB ID string -> `PERMISSION_DENIED`.
