import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ACCESSIBILITY_PREFERENCES,
  getAccessibilityRootAttributes,
  getAccessibilityStorageKey,
  hasCustomAccessibilityOverrides,
  parseAccessibilityPreferences,
  sanitizeAccessibilityPreferences,
  serializeAccessibilityPreferences,
} from './accessibilityLogic';

test('getAccessibilityStorageKey scopes guest vs per-user uid cleanly', () => {
  assert.equal(getAccessibilityStorageKey(), 'meliorema_a11y_guest');
  assert.equal(getAccessibilityStorageKey(null), 'meliorema_a11y_guest');
  assert.equal(getAccessibilityStorageKey('   '), 'meliorema_a11y_guest');
  assert.equal(getAccessibilityStorageKey('uid_123'), 'meliorema_a11y_user_uid_123');
  assert.notEqual(
    getAccessibilityStorageKey('userA'),
    getAccessibilityStorageKey('userB')
  );
});

test('sanitizeAccessibilityPreferences clamps textScale and rejects invalid enum values', () => {
  const sanitized = sanitizeAccessibilityPreferences({
    enabled: true,
    colorVision: 'invalid-vision',
    fontFamily: 'atkinson',
    textScale: 127,
    letterSpacing: 'extra',
    wordSpacing: 'huge',
    lineHeight: 'loose',
    readingWidth: 'narrow',
    contrastMode: 'high',
    backgroundSurface: 'dark-contrast',
    largeClickTargets: true,
    enhancedFocusRing: true,
    ttsSpeechRate: 1.3,
    focusMode: true,
    reducedMotion: true,
  });

  assert.equal(sanitized.enabled, true);
  assert.equal(sanitized.colorVision, 'normal');
  assert.equal(sanitized.fontFamily, 'atkinson');
  assert.equal(sanitized.textScale, 125);
  assert.equal(sanitized.letterSpacing, 'extra');
  assert.equal(sanitized.wordSpacing, 'normal');
  assert.equal(sanitized.lineHeight, 'loose');
  assert.equal(sanitized.readingWidth, 'narrow');
  assert.equal(sanitized.contrastMode, 'high');
  assert.equal(sanitized.backgroundSurface, 'dark-contrast');
  assert.equal(sanitized.largeClickTargets, true);
  assert.equal(sanitized.enhancedFocusRing, true);
  assert.equal(sanitized.ttsSpeechRate, 1.25);
  assert.equal(sanitized.focusMode, true);
  assert.equal(sanitized.reducedMotion, true);
});

test('serialize and parse round-trip preserves valid preferences within 2000-byte Firestore cap', () => {
  const custom = sanitizeAccessibilityPreferences({
    ...DEFAULT_ACCESSIBILITY_PREFERENCES,
    enabled: true,
    colorVision: 'tritanopia',
    fontFamily: 'lexend',
    textScale: 140,
    focusMode: true,
  });

  const encoded = serializeAccessibilityPreferences(custom);
  assert.ok(encoded.length <= 2000);
  const decoded = parseAccessibilityPreferences(encoded);
  assert.deepEqual(decoded, custom);

  const malformed = parseAccessibilityPreferences('{not-json');
  assert.deepEqual(malformed, DEFAULT_ACCESSIBILITY_PREFERENCES);
});

test('getAccessibilityRootAttributes suspends overrides cleanly when enabled is false', () => {
  const paused = sanitizeAccessibilityPreferences({
    ...DEFAULT_ACCESSIBILITY_PREFERENCES,
    enabled: false,
    fontFamily: 'atkinson',
    textScale: 150,
    contrastMode: 'high',
    backgroundSurface: 'dark-contrast',
    focusMode: true,
    reducedMotion: true,
  });

  assert.equal(hasCustomAccessibilityOverrides(paused), true);
  const pausedAttrs = getAccessibilityRootAttributes(paused);
  assert.equal(pausedAttrs['data-a11y-enabled'], 'false');
  assert.equal(pausedAttrs['data-a11y-font'], 'default');
  assert.equal(pausedAttrs['data-a11y-contrast'], 'standard');
  assert.equal(pausedAttrs['data-a11y-surface'], 'cream');
  assert.equal(pausedAttrs['data-a11y-focus-mode'], 'false');
  assert.equal(pausedAttrs['data-a11y-reduced-motion'], 'false');
  assert.equal(pausedAttrs.rootFontSizePercent, '100%');

  const activeAttrs = getAccessibilityRootAttributes({ ...paused, enabled: true });
  assert.equal(activeAttrs['data-a11y-enabled'], 'true');
  assert.equal(activeAttrs['data-a11y-font'], 'atkinson');
  assert.equal(activeAttrs['data-a11y-contrast'], 'high');
  assert.equal(activeAttrs['data-a11y-surface'], 'dark-contrast');
  assert.equal(activeAttrs['data-a11y-focus-mode'], 'true');
  assert.equal(activeAttrs['data-a11y-reduced-motion'], 'true');
  assert.equal(activeAttrs.rootFontSizePercent, '150%');
});
