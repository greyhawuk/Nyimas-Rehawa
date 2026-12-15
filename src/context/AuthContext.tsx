import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  linkWithPopup,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import {
  checkUsernameAvailability,
  createOrEnsureUserProfile,
  loadUserProfile,
  updateOwnProfile,
} from '../services/firestoreService';
import type { UserPrivateInfo, UserProfile, UserRole } from '../types/library';
import { toAuthEmailFromIdentifier, validateUsername } from '../utils/catalogLogic';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  role: UserRole;
  authError: string | null;
  providerSetupNotice: string | null;
  clearAuthNotices: () => void;
  loginWithGoogle: () => Promise<boolean>;
  loginWithCredentials: (identifier: string, password: string) => Promise<boolean>;
  registerWithCredentials: (input: {
    username: string;
    displayName: string;
    password: string;
    recoveryEmail?: string;
  }) => Promise<boolean>;
  linkGoogleAccount: () => Promise<boolean>;
  sendPasswordRecovery: (email: string) => Promise<boolean>;
  saveProfileChanges: (input: {
    displayName: string;
    bio: string;
    recoveryEmail?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function translateAuthError(error: unknown): { message: string; needsProviderEnable: boolean } {
  const code = (error as { code?: string })?.code || '';
  switch (code) {
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return {
        message:
          'Metode autentikasi Email/Password belum diaktifkan di proyek Firebase Console Anda.',
        needsProviderEnable: true,
      };
    case 'auth/popup-closed-by-user':
      return { message: 'Jendela masuk Google ditutup sebelum selesai.', needsProviderEnable: false };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        message: 'Username/email atau kata sandi tidak cocok.',
        needsProviderEnable: false,
      };
    case 'auth/email-already-in-use':
      return {
        message: 'Username atau email tersebut sudah terdaftar.',
        needsProviderEnable: false,
      };
    case 'auth/weak-password':
      return {
        message: 'Kata sandi minimal terdiri dari 6 karakter.',
        needsProviderEnable: false,
      };
    case 'auth/credential-already-in-use':
      return {
        message: 'Akun Google ini sudah terhubung ke akun anggota lain.',
        needsProviderEnable: false,
      };
    default:
      return {
        message:
          error instanceof Error ? error.message : 'Terjadi kendala saat memproses autentikasi.',
        needsProviderEnable: false,
      };
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [providerSetupNotice, setProviderSetupNotice] = useState<string | null>(null);

  const isRegisteringRef = useRef(false);
  const inFlightSyncRef = useRef<Map<string, Promise<boolean>>>(new Map());

  const clearAuthNotices = useCallback(() => {
    setAuthError(null);
    setProviderSetupNotice(null);
  }, []);

  const syncUserProfile = useCallback(async (user: User | null): Promise<boolean> => {
    if (!user) {
      setProfile(null);
      setPrivateInfo(null);
      return false;
    }

    const active = inFlightSyncRef.current.get(user.uid);
    if (active) {
      return active;
    }

    const job = (async (): Promise<boolean> => {
      try {
        const { profile: loadedProfile, privateInfo: loadedPriv } =
          await createOrEnsureUserProfile(user);
        setProfile(loadedProfile);
        setPrivateInfo(loadedPriv);
        return true;
      } catch (err) {
        console.error('Failed syncing user profile:', err);
        setAuthError('Gagal memuat profil keanggotaan dari database.');
        return false;
      } finally {
        inFlightSyncRef.current.delete(user.uid);
      }
    })();

    inFlightSyncRef.current.set(user.uid, job);
    return job;
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && isRegisteringRef.current) {
        setAuthReady(true);
        return;
      }
      await syncUserProfile(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, [syncUserProfile]);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    const loaded = await loadUserProfile(auth.currentUser.uid);
    if (loaded.profile) setProfile(loaded.profile);
    if (loaded.privateInfo) setPrivateInfo(loaded.privateInfo);
  }, []);

  const loginWithGoogle = useCallback(async (): Promise<boolean> => {
    clearAuthNotices();
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return await syncUserProfile(cred.user);
    } catch (error) {
      const translated = translateAuthError(error);
      setAuthError(translated.message);
      return false;
    }
  }, [clearAuthNotices, syncUserProfile]);

  const loginWithCredentials = useCallback(
    async (identifier: string, password: string): Promise<boolean> => {
      clearAuthNotices();
      if (!identifier.trim() || !password) {
        setAuthError('Masukkan username atau email serta kata sandi.');
        return false;
      }
      try {
        const authEmail = toAuthEmailFromIdentifier(identifier);
        const cred = await signInWithEmailAndPassword(auth, authEmail, password);
        return await syncUserProfile(cred.user);
      } catch (error) {
        const translated = translateAuthError(error);
        setAuthError(translated.message);
        if (translated.needsProviderEnable) {
          setProviderSetupNotice(
            'Aktifkan provider "Email/Password" di Firebase Console → Authentication → Sign-in method agar login username/password berfungsi penuh.'
          );
        }
        return false;
      }
    },
    [clearAuthNotices, syncUserProfile]
  );

  const registerWithCredentials = useCallback(
    async (input: {
      username: string;
      displayName: string;
      password: string;
      recoveryEmail?: string;
    }): Promise<boolean> => {
      clearAuthNotices();
      const usernameErr = validateUsername(input.username);
      if (usernameErr) {
        setAuthError(usernameErr);
        return false;
      }
      if (!input.displayName.trim()) {
        setAuthError('Nama tampilan tidak boleh kosong.');
        return false;
      }
      if (input.password.length < 6) {
        setAuthError('Kata sandi minimal 6 karakter.');
        return false;
      }

      const cleanUsername = input.username.trim().toLowerCase();
      isRegisteringRef.current = true;
      try {
        const available = await checkUsernameAvailability(cleanUsername);
        if (!available) {
          setAuthError('Username sudah digunakan oleh anggota lain.');
          return false;
        }
        const syntheticEmail = toAuthEmailFromIdentifier(cleanUsername);
        const cred = await createUserWithEmailAndPassword(auth, syntheticEmail, input.password);
        await updateProfile(cred.user, { displayName: input.displayName.trim() });
        const { profile: created, privateInfo: priv } = await createOrEnsureUserProfile(cred.user, {
          username: cleanUsername,
          displayName: input.displayName.trim(),
          authMethod: 'password',
          recoveryEmail: input.recoveryEmail?.trim() || '',
        });
        setProfile(created);
        setPrivateInfo(priv);
        return true;
      } catch (error) {
        const translated = translateAuthError(error);
        setAuthError(translated.message);
        if (translated.needsProviderEnable) {
          setProviderSetupNotice(
            'Aktifkan provider "Email/Password" di Firebase Console → Authentication → Sign-in method untuk mengaktifkan registrasi username dan password.'
          );
        }
        return false;
      } finally {
        isRegisteringRef.current = false;
      }
    },
    [clearAuthNotices]
  );

  const linkGoogleAccount = useCallback(async (): Promise<boolean> => {
    clearAuthNotices();
    if (!auth.currentUser) {
      setAuthError('Anda harus masuk terlebih dahulu untuk mengaitkan akun Google.');
      return false;
    }
    try {
      const result = await linkWithPopup(auth.currentUser, googleProvider);
      await updateOwnProfile(result.user.uid, {
        displayName: profile?.displayName || result.user.displayName || 'Anggota',
        bio: profile?.bio || '',
        googleLinked: true,
        authMethod: 'linked',
        avatarUrl: result.user.photoURL || profile?.avatarUrl || '',
        recoveryEmail: result.user.email || privateInfo?.recoveryEmail || '',
      });
      await refreshProfile();
      return true;
    } catch (error) {
      const translated = translateAuthError(error);
      setAuthError(translated.message);
      return false;
    }
  }, [clearAuthNotices, privateInfo?.recoveryEmail, profile, refreshProfile]);

  const sendPasswordRecovery = useCallback(
    async (email: string): Promise<boolean> => {
      clearAuthNotices();
      if (!email.trim() || !email.includes('@')) {
        setAuthError('Masukkan alamat email pemulihan yang valid.');
        return false;
      }
      try {
        await sendPasswordResetEmail(auth, email.trim());
        return true;
      } catch (error) {
        const translated = translateAuthError(error);
        setAuthError(translated.message);
        if (translated.needsProviderEnable) {
          setProviderSetupNotice(
            'Aktifkan provider "Email/Password" di Firebase Console → Authentication → Sign-in method untuk mengirim tautan pemulihan kata sandi.'
          );
        }
        return false;
      }
    },
    [clearAuthNotices]
  );

  const saveProfileChanges = useCallback(
    async (input: { displayName: string; bio: string; recoveryEmail?: string }) => {
      if (!auth.currentUser) return;
      await updateOwnProfile(auth.currentUser.uid, input);
      await refreshProfile();
    },
    [refreshProfile]
  );

  const logout = useCallback(async () => {
    clearAuthNotices();
    await signOut(auth);
    setProfile(null);
    setPrivateInfo(null);
  }, [clearAuthNotices]);

  const role: UserRole =
    !firebaseUser || !profile || !profile.isActive ? 'guest' : profile.role;

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        profile,
        privateInfo,
        role,
        authError,
        providerSetupNotice,
        clearAuthNotices,
        loginWithGoogle,
        loginWithCredentials,
        registerWithCredentials,
        linkGoogleAccount,
        sendPasswordRecovery,
        saveProfileChanges,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
