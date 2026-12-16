import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useAuth } from './AuthContext';
import { saveUserAccessibilityPreferences } from '../services/firestoreService';
import {
  DEFAULT_ACCESSIBILITY_PREFERENCES,
  getAccessibilityRootAttributes,
  getAccessibilityStorageKey,
  parseAccessibilityPreferences,
  sanitizeAccessibilityPreferences,
  serializeAccessibilityPreferences,
  type AccessibilityPreferences,
} from '../utils/accessibilityLogic';

interface AccessibilityContextValue {
  preferences: AccessibilityPreferences;
  isOpen: boolean;
  announcement: string;
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  openAccessibilityCenter: () => void;
  closeAccessibilityCenter: () => void;
  updatePreferences: (
    patch: Partial<AccessibilityPreferences>,
    announceText?: string
  ) => void;
  activateAccessibility: () => void;
  deactivateAccessibility: () => void;
  resetAccessibility: () => void;
  announce: (message: string) => void;
}

const AccessibilityContext = createContext<AccessibilityContextValue | null>(null);

function readScopedLocalPrefs(uid?: string | null): AccessibilityPreferences | null {
  try {
    const raw = window.localStorage.getItem(getAccessibilityStorageKey(uid));
    if (!raw) return null;
    return parseAccessibilityPreferences(raw);
  } catch {
    return null;
  }
}

function writeScopedLocalPrefs(
  uid: string | null | undefined,
  prefs: AccessibilityPreferences
): void {
  try {
    window.localStorage.setItem(
      getAccessibilityStorageKey(uid),
      serializeAccessibilityPreferences(prefs)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const { authReady, firebaseUser, privateInfo } = useAuth();

  const [preferences, setPreferences] = useState<AccessibilityPreferences>(() => {
    return readScopedLocalPrefs(null) || { ...DEFAULT_ACCESSIBILITY_PREFERENCES };
  });
  const [isOpen, setIsOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const activeUidRef = useRef<string | null>(null);
  const firestoreTimerRef = useRef<number | null>(null);

  const announce = useCallback((message: string) => {
    setAnnouncement('');
    window.requestAnimationFrame(() => {
      setAnnouncement(message);
    });
  }, []);

  // Load scoped accessibility preferences whenever auth user or privateInfo changes
  useEffect(() => {
    if (!authReady) return;
    const uid = firebaseUser?.uid || null;
    activeUidRef.current = uid;

    if (!uid) {
      const guestPrefs = readScopedLocalPrefs(null) || {
        ...DEFAULT_ACCESSIBILITY_PREFERENCES,
      };
      setPreferences(guestPrefs);
      return;
    }

    if (privateInfo?.accessibilityPrefs) {
      const remotePrefs = parseAccessibilityPreferences(privateInfo.accessibilityPrefs);
      setPreferences(remotePrefs);
      writeScopedLocalPrefs(uid, remotePrefs);
      return;
    }

    const cachedUserPrefs = readScopedLocalPrefs(uid);
    if (cachedUserPrefs) {
      setPreferences(cachedUserPrefs);
      return;
    }

    setPreferences({ ...DEFAULT_ACCESSIBILITY_PREFERENCES });
  }, [authReady, firebaseUser?.uid, privateInfo?.accessibilityPrefs]);

  // Apply site-wide CSS attributes & root scale to <html>
  useEffect(() => {
    const root = document.documentElement;
    const attrs = getAccessibilityRootAttributes(preferences);

    root.setAttribute('data-a11y-enabled', attrs['data-a11y-enabled']);
    root.setAttribute('data-a11y-color-vision', attrs['data-a11y-color-vision']);
    root.setAttribute('data-a11y-font', attrs['data-a11y-font']);
    root.setAttribute('data-a11y-letter-spacing', attrs['data-a11y-letter-spacing']);
    root.setAttribute('data-a11y-word-spacing', attrs['data-a11y-word-spacing']);
    root.setAttribute('data-a11y-line-height', attrs['data-a11y-line-height']);
    root.setAttribute('data-a11y-width', attrs['data-a11y-width']);
    root.setAttribute('data-a11y-contrast', attrs['data-a11y-contrast']);
    root.setAttribute('data-a11y-surface', attrs['data-a11y-surface']);
    root.setAttribute('data-a11y-targets', attrs['data-a11y-targets']);
    root.setAttribute('data-a11y-focus-ring', attrs['data-a11y-focus-ring']);
    root.setAttribute('data-a11y-focus-mode', attrs['data-a11y-focus-mode']);
    root.setAttribute('data-a11y-reduced-motion', attrs['data-a11y-reduced-motion']);
    root.style.fontSize = attrs.rootFontSizePercent;
  }, [preferences]);

  const persistPreferences = useCallback((nextPrefs: AccessibilityPreferences) => {
    const uid = activeUidRef.current;
    writeScopedLocalPrefs(uid, nextPrefs);

    if (!uid) {
      setSaveStatus('saved');
      return;
    }

    setSaveStatus('saving');
    if (firestoreTimerRef.current !== null) {
      window.clearTimeout(firestoreTimerRef.current);
    }
    const serialized = serializeAccessibilityPreferences(nextPrefs);
    firestoreTimerRef.current = window.setTimeout(async () => {
      try {
        await saveUserAccessibilityPreferences(uid, serialized);
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
      }
    }, 350);
  }, []);

  useEffect(() => {
    return () => {
      if (firestoreTimerRef.current !== null) {
        window.clearTimeout(firestoreTimerRef.current);
      }
    };
  }, []);

  const updatePreferences = useCallback(
    (patch: Partial<AccessibilityPreferences>, announceText?: string) => {
      setPreferences((prev) => {
        const hasToggleExplicit = typeof patch.enabled === 'boolean';
        const next = sanitizeAccessibilityPreferences({
          ...prev,
          ...patch,
          enabled: hasToggleExplicit ? patch.enabled : true,
        });
        persistPreferences(next);
        return next;
      });
      if (announceText) {
        announce(announceText);
      }
    },
    [announce, persistPreferences]
  );

  const activateAccessibility = useCallback(() => {
    setPreferences((prev) => {
      const next = sanitizeAccessibilityPreferences({ ...prev, enabled: true });
      persistPreferences(next);
      return next;
    });
    announce('Pengaturan aksesibilitas diaktifkan dan diterapkan ke seluruh situs.');
  }, [announce, persistPreferences]);

  const deactivateAccessibility = useCallback(() => {
    setPreferences((prev) => {
      const next = sanitizeAccessibilityPreferences({ ...prev, enabled: false });
      persistPreferences(next);
      return next;
    });
    announce('Pengaturan aksesibilitas dinonaktifkan sementara.');
  }, [announce, persistPreferences]);

  const resetAccessibility = useCallback(() => {
    const reset = { ...DEFAULT_ACCESSIBILITY_PREFERENCES };
    setPreferences(reset);
    persistPreferences(reset);
    announce('Semua pengaturan aksesibilitas dikembalikan ke pengaturan awal.');
  }, [announce, persistPreferences]);

  return (
    <AccessibilityContext.Provider
      value={{
        preferences,
        isOpen,
        announcement,
        saveStatus,
        openAccessibilityCenter: () => setIsOpen(true),
        closeAccessibilityCenter: () => setIsOpen(false),
        updatePreferences,
        activateAccessibility,
        deactivateAccessibility,
        resetAccessibility,
        announce,
      }}
    >
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility(): AccessibilityContextValue {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) {
    throw new Error('useAccessibility must be used inside AccessibilityProvider');
  }
  return ctx;
}
