import { useState } from 'react';
import { KeyRound, LogIn, ShieldAlert, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { PageRoute } from '../types/library';
import { getDefaultDashboardRoute } from '../utils/catalogLogic';

interface AuthPageProps {
  onNavigate: (route: PageRoute) => void;
}

type AuthTab = 'login' | 'register' | 'recovery';

export function AuthPage({ onNavigate }: AuthPageProps) {
  const {
    role,
    authError,
    providerSetupNotice,
    clearAuthNotices,
    loginWithGoogle,
    loginWithCredentials,
    registerWithCredentials,
    sendPasswordRecovery,
  } = useAuth();

  const [tab, setTab] = useState<AuthTab>('login');
  const [submitting, setSubmitting] = useState(false);

  // Login fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields
  const [regUsername, setRegUsername] = useState('');
  const [regDisplayName, setRegDisplayName] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRecoveryEmail, setRegRecoveryEmail] = useState('');

  // Recovery fields
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoverySent, setRecoverySent] = useState(false);

  const switchTab = (next: AuthTab) => {
    clearAuthNotices();
    setRecoverySent(false);
    setTab(next);
  };

  const handleGoogleSignIn = async () => {
    setSubmitting(true);
    const ok = await loginWithGoogle();
    setSubmitting(false);
    if (ok) {
      onNavigate('beranda');
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const ok = await loginWithCredentials(loginIdentifier, loginPassword);
    setSubmitting(false);
    if (ok) {
      onNavigate('beranda');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const ok = await registerWithCredentials({
      username: regUsername,
      displayName: regDisplayName,
      password: regPassword,
      recoveryEmail: regRecoveryEmail,
    });
    setSubmitting(false);
    if (ok) {
      onNavigate('dashboard-member');
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoverySent(false);
    setSubmitting(true);
    const ok = await sendPasswordRecovery(recoveryEmail);
    setSubmitting(false);
    if (ok) {
      setRecoverySent(true);
    }
  };

  if (role !== 'guest') {
    return (
      <div className="max-w-lg mx-auto px-6 py-16">
        <div className="bg-white border border-[#E5D9EC] rounded-xl p-8 text-center space-y-5">
          <h1 className="font-display text-2xl font-semibold text-[#2A173B]">
            Anda Sudah Masuk
          </h1>
          <p className="text-sm text-[#5E4D6E]">
            Sesi keanggotaan Perpustakaan Meliorema Anda sedang aktif.
          </p>
          <button
            type="button"
            onClick={() => onNavigate(getDefaultDashboardRoute(role))}
            className="px-5 py-2.5 bg-[#48246A] text-white text-sm font-medium rounded-lg hover:bg-[#371A53] transition-colors cursor-pointer"
          >
            Buka Dashboard Saya
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-6 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left editorial column */}
        <div className="lg:col-span-5 space-y-5">
          <p className="text-xs uppercase tracking-widest text-[#655576]">
            Gerbang Keanggotaan Meliorema
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A173B] text-balance">
            Masuk untuk meminjam dan membaca koleksi.
          </h1>
          <p className="text-sm text-[#5E4D6E] leading-relaxed">
            Gunakan akun Google untuk masuk secara instan, atau daftar dengan username dan
            kata sandi. Anggota dapat mengaitkan akun Google kapan saja di halaman profil
            sebagai metode masuk alternatif dan pemulihan.
          </p>

          <div className="border-t border-[#E5D9EC] pt-5 space-y-2 text-xs text-[#655576]">
            <p className="font-medium text-[#2A173B]">Keamanan & Hak Akses Terverifikasi</p>
            <p>
              Pendaftaran baru otomatis ditetapkan sebagai Anggota (Member). Peran Member Author
              dan Administrator Utama dikelola secara aman oleh Owner melalui aturan basis data.
            </p>
          </div>
        </div>

        {/* Right auth card */}
        <div className="lg:col-span-7 bg-white border border-[#E5D9EC] rounded-xl p-6 sm:p-8 space-y-6">
          {/* Primary Google Sign-In */}
          <div className="space-y-3">
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleSignIn}
              className="w-full py-3 px-4 bg-[#48246A] text-white text-sm font-medium rounded-lg hover:bg-[#371A53] disabled:opacity-50 transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Masuk dengan Akun Google
            </button>
            <p className="text-xs text-center text-[#655576]">
              Disarankan untuk akses cepat dan pemulihan akun otomatis
            </p>
          </div>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#E5D9EC]" />
            <span className="px-3 text-xs text-[#655576] bg-white">
              atau gunakan username & kata sandi
            </span>
            <div className="flex-grow border-t border-[#E5D9EC]" />
          </div>

          {/* Segmented Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#F3EBF8] rounded-lg">
            <button
              type="button"
              onClick={() => switchTab('login')}
              className={`py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'login' ? 'bg-white text-[#2A173B] shadow-sm' : 'text-[#5E4D6E] hover:text-[#2A173B]'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => switchTab('register')}
              className={`py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'register' ? 'bg-white text-[#2A173B] shadow-sm' : 'text-[#5E4D6E] hover:text-[#2A173B]'
              }`}
            >
              Daftar Akun
            </button>
            <button
              type="button"
              onClick={() => switchTab('recovery')}
              className={`py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'recovery' ? 'bg-white text-[#2A173B] shadow-sm' : 'text-[#5E4D6E] hover:text-[#2A173B]'
              }`}
            >
              Pemulihan
            </button>
          </div>

          {authError && (
            <div
              role="alert"
              className="bg-[#FDF2F0] border border-[#E8C5BE] rounded-lg p-3.5 text-sm text-[#8C2D19] space-y-1.5"
            >
              <div className="flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
              {providerSetupNotice && (
                <p className="text-xs text-[#5E4D6E] pl-6 leading-relaxed">
                  {providerSetupNotice}
                </p>
              )}
            </div>
          )}

          {tab === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-identifier" className="block text-xs font-medium text-[#4A385C]">
                  Username atau Email
                </label>
                <input
                  id="login-identifier"
                  type="text"
                  required
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="contoh: nadia_pembaca atau email@anda.com"
                  className="w-full px-3.5 py-2.5 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm text-[#2A173B] focus:outline-none focus:border-[#48246A]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="login-password" className="block text-xs font-medium text-[#4A385C]">
                  Kata Sandi
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Masukkan kata sandi Anda"
                  className="w-full px-3.5 py-2.5 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm text-[#2A173B] focus:outline-none focus:border-[#48246A]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-[#2A173B] text-white text-sm font-medium rounded-lg hover:bg-[#292524] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting ? 'Memverifikasi...' : 'Masuk dengan Username'}
              </button>
            </form>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="reg-username" className="block text-xs font-medium text-[#4A385C]">
                    Username
                  </label>
                  <input
                    id="reg-username"
                    type="text"
                    required
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    placeholder="nadia_pembaca"
                    className="w-full px-3.5 py-2.5 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm text-[#2A173B] focus:outline-none focus:border-[#48246A]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="reg-display" className="block text-xs font-medium text-[#4A385C]">
                    Nama Tampilan
                  </label>
                  <input
                    id="reg-display"
                    type="text"
                    required
                    value={regDisplayName}
                    onChange={(e) => setRegDisplayName(e.target.value)}
                    placeholder="Nadia Kusuma"
                    className="w-full px-3.5 py-2.5 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm text-[#2A173B] focus:outline-none focus:border-[#48246A]"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="reg-password" className="block text-xs font-medium text-[#4A385C]">
                  Kata Sandi (minimal 6 karakter)
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3.5 py-2.5 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm text-[#2A173B] focus:outline-none focus:border-[#48246A]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="reg-recovery" className="block text-xs font-medium text-[#4A385C]">
                  Email Pemulihan (Opsional)
                </label>
                <input
                  id="reg-recovery"
                  type="email"
                  value={regRecoveryEmail}
                  onChange={(e) => setRegRecoveryEmail(e.target.value)}
                  placeholder="email@anda.com"
                  className="w-full px-3.5 py-2.5 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm text-[#2A173B] focus:outline-none focus:border-[#48246A]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-[#2A173B] text-white text-sm font-medium rounded-lg hover:bg-[#292524] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                {submitting ? 'Mendaftarkan...' : 'Buat Akun Anggota'}
              </button>
            </form>
          )}

          {tab === 'recovery' && (
            <form onSubmit={handleRecoverySubmit} className="space-y-4">
              <p className="text-xs text-[#5E4D6E] leading-relaxed">
                Masukkan alamat email yang terdaftar untuk menerima tautan pemulihan kata sandi,
                atau gunakan tombol <strong>Masuk dengan Akun Google</strong> di atas jika akun
                Anda sudah dikaitkan dengan Google.
              </p>
              <div className="space-y-1.5">
                <label htmlFor="recovery-email" className="block text-xs font-medium text-[#4A385C]">
                  Email Pemulihan
                </label>
                <input
                  id="recovery-email"
                  type="email"
                  required
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full px-3.5 py-2.5 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm text-[#2A173B] focus:outline-none focus:border-[#48246A]"
                />
              </div>
              {recoverySent && (
                <p className="text-sm text-[#48246A] bg-[#F3EBF8] border border-[#D4BEE4] rounded-lg px-4 py-2.5">
                  Tautan pengaturan ulang kata sandi telah dikirim jika email tersebut terdaftar.
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-[#2A173B] text-white text-sm font-medium rounded-lg hover:bg-[#292524] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                {submitting ? 'Mengirim...' : 'Kirim Tautan Pemulihan'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
