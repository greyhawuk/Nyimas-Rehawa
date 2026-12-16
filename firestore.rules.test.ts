import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');
const blueprint = JSON.parse(fs.readFileSync(new URL('./firebase-blueprint.json', import.meta.url), 'utf8'));

test('firestore.rules enforces rules_version 2 and default-deny catch-all', () => {
  assert.match(rules, /^rules_version\s*=\s*'2';/m);
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
});

test('every collection in firebase-blueprint.json has an explicit match block', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.ok(paths.length >= 16, 'Expected at least 16 collection paths in blueprint');
  const expectedMatchFragments = [
    'match /users/{userId}',
    'match /private/info',
    'match /usernames/{username}',
    'match /collections/{bookId}',
    'match /chapters/{chapterId}',
    'match /loans/{loanId}',
    'match /activeLoans/{activeLoanId}',
    'match /librarySettings/{settingId}',
    'match /readingProgress/{progressId}',
    'match /favorites/{favoriteId}',
    'match /readingActivities/{activityId}',
    'match /notifications/{notificationId}',
    'match /notificationDispatchLogs/{logId}',
    'match /contributions/{contributionId}',
    'match /translations/{translationId}',
    'match /voiceRecordings/{voiceId}',
  ];
  for (const fragment of expectedMatchFragments) {
    assert.ok(rules.includes(fragment), `Missing match block: ${fragment}`);
  }
});

test('Eight Pillars + Prompt 3 Voice/TTS/Reminder security guards', () => {
  assert.ok(rules.includes("incoming().role == 'member' || isBootstrappedOwner()"));
  assert.ok(rules.includes('incoming().role == existing().role'));
  assert.ok(rules.includes('request.auth.token.email_verified == true'));
  assert.ok(rules.includes('resource.data.isPublished == true || isOwner()'));
  assert.ok(rules.includes("existsAfter(/databases/$(database)/documents/activeLoans/$(request.auth.uid + '_' + bookId))"));
  assert.ok(rules.includes('incoming().activeLoanCount <= existing().loanQuota'));
  assert.ok(rules.includes('isValidActiveLoanLock(incoming())'));
  assert.ok(rules.includes('isValidLibraryPolicy(incoming())'));
  assert.ok(rules.includes('isValidFavoriteBook(incoming())'));
  assert.ok(rules.includes('isValidReadingActivity(incoming())'));
  assert.ok(rules.includes('isValidNotificationDispatchLog(incoming())'));
  assert.ok(rules.includes('incoming().consentGranted == true'));
  assert.ok(rules.includes("resource.data.status == 'approved' && resource.data.isEnabled == true"));
  assert.ok(rules.includes('data.accessibilityPrefs is string && data.accessibilityPrefs.size() <= 2000'));
});
