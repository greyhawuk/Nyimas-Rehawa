export type ColorVisionMode =
  | 'normal'
  | 'deuteranopia-protanopia'
  | 'tritanopia'
  | 'monochrome';

export type AccessibilityFontFamily = 'default' | 'atkinson' | 'lexend';
export type SpacingScale = 'normal' | 'wide' | 'extra';
export type LineHeightScale = 'normal' | 'relaxed' | 'loose';
export type ReadingWidthScale = 'standard' | 'narrow' | 'wide';
export type ContrastMode = 'standard' | 'high';
export type BackgroundSurfaceMode =
  | 'cream'
  | 'white'
  | 'soft-sage'
  | 'warm-sand'
  | 'dark-contrast';

export interface AccessibilityPreferences {
  enabled: boolean;
  colorVision: ColorVisionMode;
  fontFamily: AccessibilityFontFamily;
  textScale: number;
  letterSpacing: SpacingScale;
  wordSpacing: SpacingScale;
  lineHeight: LineHeightScale;
  readingWidth: ReadingWidthScale;
  contrastMode: ContrastMode;
  backgroundSurface: BackgroundSurfaceMode;
  screenReaderAnnouncements: boolean;
  largeClickTargets: boolean;
  enhancedFocusRing: boolean;
  showAudioTranscripts: boolean;
  ttsSpeechRate: number;
  focusMode: boolean;
  reducedMotion: boolean;
}

export const DEFAULT_ACCESSIBILITY_PREFERENCES: AccessibilityPreferences = {
  enabled: false,
  colorVision: 'normal',
  fontFamily: 'default',
  textScale: 100,
  letterSpacing: 'normal',
  wordSpacing: 'normal',
  lineHeight: 'normal',
  readingWidth: 'standard',
  contrastMode: 'standard',
  backgroundSurface: 'cream',
  screenReaderAnnouncements: true,
  largeClickTargets: false,
  enhancedFocusRing: false,
  showAudioTranscripts: true,
  ttsSpeechRate: 1,
  focusMode: false,
  reducedMotion: false,
};

export const ACCESSIBILITY_TEXT_SCALES = [100, 110, 125, 140, 150] as const;
export const ACCESSIBILITY_TTS_RATES = [0.75, 1, 1.25, 1.5] as const;

const VALID_COLOR_VISIONS: readonly ColorVisionMode[] = [
  'normal',
  'deuteranopia-protanopia',
  'tritanopia',
  'monochrome',
];
const VALID_FONTS: readonly AccessibilityFontFamily[] = ['default', 'atkinson', 'lexend'];
const VALID_SPACINGS: readonly SpacingScale[] = ['normal', 'wide', 'extra'];
const VALID_LINE_HEIGHTS: readonly LineHeightScale[] = ['normal', 'relaxed', 'loose'];
const VALID_WIDTHS: readonly ReadingWidthScale[] = ['standard', 'narrow', 'wide'];
const VALID_CONTRASTS: readonly ContrastMode[] = ['standard', 'high'];
const VALID_SURFACES: readonly BackgroundSurfaceMode[] = [
  'cream',
  'white',
  'soft-sage',
  'warm-sand',
  'dark-contrast',
];

function clampTextScale(raw: unknown): number {
  const numeric = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(numeric)) return 100;
  let closest: number = 100;
  let minDiff = Infinity;
  for (const candidate of ACCESSIBILITY_TEXT_SCALES) {
    const diff = Math.abs(candidate - numeric);
    if (diff < minDiff) {
      minDiff = diff;
      closest = candidate;
    }
  }
  return closest;
}

function clampTtsRate(raw: unknown): number {
  const numeric = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(numeric)) return 1;
  let closest: number = 1;
  let minDiff = Infinity;
  for (const candidate of ACCESSIBILITY_TTS_RATES) {
    const diff = Math.abs(candidate - numeric);
    if (diff < minDiff) {
      minDiff = diff;
      closest = candidate;
    }
  }
  return closest;
}

export function sanitizeAccessibilityPreferences(
  input: unknown
): AccessibilityPreferences {
  if (!input || typeof input !== 'object') {
    return { ...DEFAULT_ACCESSIBILITY_PREFERENCES };
  }
  const obj = input as Record<string, unknown>;

  return {
    enabled:
      typeof obj.enabled === 'boolean'
        ? obj.enabled
        : DEFAULT_ACCESSIBILITY_PREFERENCES.enabled,
    colorVision: VALID_COLOR_VISIONS.includes(obj.colorVision as ColorVisionMode)
      ? (obj.colorVision as ColorVisionMode)
      : DEFAULT_ACCESSIBILITY_PREFERENCES.colorVision,
    fontFamily: VALID_FONTS.includes(obj.fontFamily as AccessibilityFontFamily)
      ? (obj.fontFamily as AccessibilityFontFamily)
      : DEFAULT_ACCESSIBILITY_PREFERENCES.fontFamily,
    textScale: clampTextScale(obj.textScale),
    letterSpacing: VALID_SPACINGS.includes(obj.letterSpacing as SpacingScale)
      ? (obj.letterSpacing as SpacingScale)
      : DEFAULT_ACCESSIBILITY_PREFERENCES.letterSpacing,
    wordSpacing: VALID_SPACINGS.includes(obj.wordSpacing as SpacingScale)
      ? (obj.wordSpacing as SpacingScale)
      : DEFAULT_ACCESSIBILITY_PREFERENCES.wordSpacing,
    lineHeight: VALID_LINE_HEIGHTS.includes(obj.lineHeight as LineHeightScale)
      ? (obj.lineHeight as LineHeightScale)
      : DEFAULT_ACCESSIBILITY_PREFERENCES.lineHeight,
    readingWidth: VALID_WIDTHS.includes(obj.readingWidth as ReadingWidthScale)
      ? (obj.readingWidth as ReadingWidthScale)
      : DEFAULT_ACCESSIBILITY_PREFERENCES.readingWidth,
    contrastMode: VALID_CONTRASTS.includes(obj.contrastMode as ContrastMode)
      ? (obj.contrastMode as ContrastMode)
      : DEFAULT_ACCESSIBILITY_PREFERENCES.contrastMode,
    backgroundSurface: VALID_SURFACES.includes(
      obj.backgroundSurface as BackgroundSurfaceMode
    )
      ? (obj.backgroundSurface as BackgroundSurfaceMode)
      : DEFAULT_ACCESSIBILITY_PREFERENCES.backgroundSurface,
    screenReaderAnnouncements:
      typeof obj.screenReaderAnnouncements === 'boolean'
        ? obj.screenReaderAnnouncements
        : DEFAULT_ACCESSIBILITY_PREFERENCES.screenReaderAnnouncements,
    largeClickTargets:
      typeof obj.largeClickTargets === 'boolean'
        ? obj.largeClickTargets
        : DEFAULT_ACCESSIBILITY_PREFERENCES.largeClickTargets,
    enhancedFocusRing:
      typeof obj.enhancedFocusRing === 'boolean'
        ? obj.enhancedFocusRing
        : DEFAULT_ACCESSIBILITY_PREFERENCES.enhancedFocusRing,
    showAudioTranscripts:
      typeof obj.showAudioTranscripts === 'boolean'
        ? obj.showAudioTranscripts
        : DEFAULT_ACCESSIBILITY_PREFERENCES.showAudioTranscripts,
    ttsSpeechRate: clampTtsRate(obj.ttsSpeechRate),
    focusMode:
      typeof obj.focusMode === 'boolean'
        ? obj.focusMode
        : DEFAULT_ACCESSIBILITY_PREFERENCES.focusMode,
    reducedMotion:
      typeof obj.reducedMotion === 'boolean'
        ? obj.reducedMotion
        : DEFAULT_ACCESSIBILITY_PREFERENCES.reducedMotion,
  };
}

export function serializeAccessibilityPreferences(
  prefs: AccessibilityPreferences
): string {
  const sanitized = sanitizeAccessibilityPreferences(prefs);
  return JSON.stringify(sanitized).slice(0, 2000);
}

export function parseAccessibilityPreferences(
  raw: string | null | undefined
): AccessibilityPreferences {
  if (!raw || typeof raw !== 'string') {
    return { ...DEFAULT_ACCESSIBILITY_PREFERENCES };
  }
  try {
    const parsed = JSON.parse(raw);
    return sanitizeAccessibilityPreferences(parsed);
  } catch {
    return { ...DEFAULT_ACCESSIBILITY_PREFERENCES };
  }
}

export function getAccessibilityStorageKey(uid?: string | null): string {
  const cleanUid = (uid || '').trim();
  if (!cleanUid) {
    return 'meliorema_a11y_guest';
  }
  return `meliorema_a11y_user_${cleanUid}`;
}

export function hasCustomAccessibilityOverrides(
  prefs: AccessibilityPreferences
): boolean {
  return (
    prefs.colorVision !== DEFAULT_ACCESSIBILITY_PREFERENCES.colorVision ||
    prefs.fontFamily !== DEFAULT_ACCESSIBILITY_PREFERENCES.fontFamily ||
    prefs.textScale !== DEFAULT_ACCESSIBILITY_PREFERENCES.textScale ||
    prefs.letterSpacing !== DEFAULT_ACCESSIBILITY_PREFERENCES.letterSpacing ||
    prefs.wordSpacing !== DEFAULT_ACCESSIBILITY_PREFERENCES.wordSpacing ||
    prefs.lineHeight !== DEFAULT_ACCESSIBILITY_PREFERENCES.lineHeight ||
    prefs.readingWidth !== DEFAULT_ACCESSIBILITY_PREFERENCES.readingWidth ||
    prefs.contrastMode !== DEFAULT_ACCESSIBILITY_PREFERENCES.contrastMode ||
    prefs.backgroundSurface !== DEFAULT_ACCESSIBILITY_PREFERENCES.backgroundSurface ||
    prefs.largeClickTargets !== DEFAULT_ACCESSIBILITY_PREFERENCES.largeClickTargets ||
    prefs.enhancedFocusRing !== DEFAULT_ACCESSIBILITY_PREFERENCES.enhancedFocusRing ||
    prefs.focusMode !== DEFAULT_ACCESSIBILITY_PREFERENCES.focusMode ||
    prefs.reducedMotion !== DEFAULT_ACCESSIBILITY_PREFERENCES.reducedMotion
  );
}

export interface AccessibilityRootAttributes {
  'data-a11y-enabled': 'true' | 'false';
  'data-a11y-color-vision': ColorVisionMode;
  'data-a11y-font': AccessibilityFontFamily;
  'data-a11y-letter-spacing': SpacingScale;
  'data-a11y-word-spacing': SpacingScale;
  'data-a11y-line-height': LineHeightScale;
  'data-a11y-width': ReadingWidthScale;
  'data-a11y-contrast': ContrastMode;
  'data-a11y-surface': BackgroundSurfaceMode;
  'data-a11y-targets': 'large' | 'standard';
  'data-a11y-focus-ring': 'enhanced' | 'standard';
  'data-a11y-focus-mode': 'true' | 'false';
  'data-a11y-reduced-motion': 'true' | 'false';
  rootFontSizePercent: string;
}

export function getAccessibilityRootAttributes(
  prefs: AccessibilityPreferences
): AccessibilityRootAttributes {
  const effective = prefs.enabled ? prefs : DEFAULT_ACCESSIBILITY_PREFERENCES;

  return {
    'data-a11y-enabled': prefs.enabled ? 'true' : 'false',
    'data-a11y-color-vision': effective.colorVision,
    'data-a11y-font': effective.fontFamily,
    'data-a11y-letter-spacing': effective.letterSpacing,
    'data-a11y-word-spacing': effective.wordSpacing,
    'data-a11y-line-height': effective.lineHeight,
    'data-a11y-width': effective.readingWidth,
    'data-a11y-contrast': effective.contrastMode,
    'data-a11y-surface': effective.backgroundSurface,
    'data-a11y-targets': effective.largeClickTargets ? 'large' : 'standard',
    'data-a11y-focus-ring': effective.enhancedFocusRing ? 'enhanced' : 'standard',
    'data-a11y-focus-mode': effective.focusMode ? 'true' : 'false',
    'data-a11y-reduced-motion': effective.reducedMotion ? 'true' : 'false',
    rootFontSizePercent: `${effective.textScale}%`,
  };
}
