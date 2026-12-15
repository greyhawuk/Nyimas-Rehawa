import { useState } from 'react';
import { Bell, BookMarked, Clock, Link2, LogOut, PieChart, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  ROLE_LABELS,
  type LoanRecord,
  type NotificationItem,
  type PageRoute,
  type ReadingProgress,
} from '../types/library';
import { canContributeWorks, canManageSystem } from '../utils/catalogLogic';

interface MemberDashboardPageProps {
  loans: LoanRecord[];
  readingProgress: ReadingProgress[];
  notifications: NotificationItem[];
  onNavigate: (route: PageRoute) => void;
}

export function MemberDashboardPage({
  loans,
  readingProgress,
  notifications,
  onNavigate,
}: MemberDashboardPageProps) {
  const {
    profile,
    privateInfo,
    role,
    authError,
    linkGoogleAccount,
    saveProfileChanges,
    logout,
  } = useAuth();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [recoveryEmail, setRecoveryEmail] = useState(privateInfo?.recoveryEmail || '');
  const [saving, setSaving] = useState(false);
  const [linking, setLinking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!profile) return null;

  const activeLoansCount = loans.filter((l) => l.status === 'active').length;
  const unreadNotifCount = notifications.filter((n) => !n.isRead).length;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);
    try {
      await saveProfileChanges({ displayName, bio, recoveryEmail });
      setStatusMessage('Pengaturan profil berhasil disimpan.');
    } finally {
      setSaving(false);
    }
  };

  const handleLinkGoogle = async () => {
    setLinking(true);
    setStatusMessage(null);
    const ok = await linkGoogleAccount();
    setLinking(false);
    if (ok) {
      setStatusMessage('Akun Google berhasil dikaitkan sebagai metode masuk dan pemulihan.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5D9EC] pb-6">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#655576]">
            {ROLE_LABELS[role]} · @{profile.username}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#2A173B]">
            Dashboard Anggota
          </h1>
        </div>

        <div className="flex flex-wrap gap-3">
          {canContributeWorks(role) && (
            <button
              type="button"
              onClick={() => onNavigate('dashboard-author')}
              className="px-4 py-2 bg-[#48246A] text-white text-xs font-medium rounded-lg hover:bg-[#371A53] cursor-pointer"
            >
              Dashboard Member Author
            </button>
          )}
          {canManageSystem(role) && (
            <button
              type="button"
              onClick={() => onNavigate('dashboard-owner')}
              className="px-4 py-2 bg-[#8F6314] text-white text-xs font-medium rounded-lg hover:bg-[#633D1D] cursor-pointer"
            >
              Dashboard Owner
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              await logout();
              onNavigate('beranda');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-[#DDD0E6] text-[#8C2D19] text-xs font-medium rounded-lg hover:bg-[#F3EBF8] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </div>

      {/* Member Workspace Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <button
          type="button"
          onClick={() => onNavigate('my-library')}
          className="bg-white border border-[#E5D9EC] rounded-xl p-5 text-left hover:border-[#48246A] transition-colors cursor-pointer"
        >
          <BookMarked className="w-5 h-5 text-[#48246A]" />
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#2A173B] mt-3">
            {activeLoansCount}
          </p>
          <p className="text-sm font-medium text-[#2A173B] mt-1">My Library</p>
          <p className="text-xs text-[#655576] mt-0.5">Koleksi sedang dipinjam</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reading-history')}
          className="bg-white border border-[#E5D9EC] rounded-xl p-5 text-left hover:border-[#48246A] transition-colors cursor-pointer"
        >
          <Clock className="w-5 h-5 text-[#48246A]" />
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#2A173B] mt-3">
            {readingProgress.length}
          </p>
          <p className="text-sm font-medium text-[#2A173B] mt-1">Reading History</p>
          <p className="text-xs text-[#655576] mt-0.5">Jejak buku yang dibaca</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reading-recap')}
          className="bg-white border border-[#E5D9EC] rounded-xl p-5 text-left hover:border-[#48246A] transition-colors cursor-pointer"
        >
          <PieChart className="w-5 h-5 text-[#8F6314]" />
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#2A173B] mt-3">
            {readingProgress.reduce((acc, item) => acc + item.minutesRead, 0)}m
          </p>
          <p className="text-sm font-medium text-[#2A173B] mt-1">Reading Recap</p>
          <p className="text-xs text-[#655576] mt-0.5">Ringkasan statistik baca</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('notifications')}
          className="bg-white border border-[#E5D9EC] rounded-xl p-5 text-left hover:border-[#48246A] transition-colors cursor-pointer"
        >
          <Bell className="w-5 h-5 text-[#48246A]" />
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#2A173B] mt-3">
            {unreadNotifCount}
          </p>
          <p className="text-sm font-medium text-[#2A173B] mt-1">Notification Center</p>
          <p className="text-xs text-[#655576] mt-0.5">Pemberitahuan belum dibaca</p>
        </button>
      </div>

      {/* Profile Settings & Google Account Linking */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 bg-white border border-[#E5D9EC] rounded-xl p-6 sm:p-8 space-y-5"
        >
          <div className="space-y-1 border-b border-[#E5D9EC] pb-4">
            <h2 className="font-display text-xl font-semibold text-[#2A173B]">
              Pengaturan Profil Anggota
            </h2>
            <p className="text-xs text-[#655576]">
              Data email pemulihan disimpan terpisah di koleksi privat akun Anda.
            </p>
          </div>

          {statusMessage && (
            <p className="text-sm text-[#48246A] bg-[#F3EBF8] border border-[#D4BEE4] rounded-lg px-4 py-2.5">
              {statusMessage}
            </p>
          )}
          {authError && (
            <p className="text-sm text-[#8C2D19] bg-[#FDF2F0] border border-[#E8C5BE] rounded-lg px-4 py-2.5">
              {authError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="profile-username" className="block text-xs font-medium text-[#4A385C]">
                Username (Permanen)
              </label>
              <input
                id="profile-username"
                type="text"
                disabled
                value={profile.username}
                className="w-full px-3.5 py-2.5 bg-[#F3EBF8] border border-[#E5D9EC] rounded-lg text-sm text-[#655576] font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="profile-displayname" className="block text-xs font-medium text-[#4A385C]">
                Nama Tampilan
              </label>
              <input
                id="profile-displayname"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm text-[#2A173B] focus:outline-none focus:border-[#48246A]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-recovery" className="block text-xs font-medium text-[#4A385C]">
              Email Pemulihan Privat
            </label>
            <input
              id="profile-recovery"
              type="email"
              value={recoveryEmail}
              onChange={(e) => setRecoveryEmail(e.target.value)}
              placeholder="email@pemulihan.com"
              className="w-full px-3.5 py-2.5 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm text-[#2A173B] focus:outline-none focus:border-[#48246A]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-bio" className="block text-xs font-medium text-[#4A385C]">
              Catatan Literer / Bio Singkat
            </label>
            <textarea
              id="profile-bio"
              rows={3}
              maxLength={500}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F8F3F0] border border-[#DDD0E6] rounded-lg text-sm text-[#2A173B] focus:outline-none focus:border-[#48246A]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#48246A] text-white text-sm font-medium rounded-lg hover:bg-[#371A53] disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Profil'}
          </button>
        </form>

        {/* Google Account Linking & Security Panel */}
        <div className="lg:col-span-5 bg-white border border-[#E5D9EC] rounded-xl p-6 sm:p-8 space-y-5">
          <div className="space-y-1 border-b border-[#E5D9EC] pb-4">
            <h2 className="font-display text-xl font-semibold text-[#2A173B]">
              Metode Masuk & Pemulihan Google
            </h2>
            <p className="text-xs text-[#655576]">
              Kaitkan akun Google sebagai akses alternatif jika Anda lupa kata sandi.
            </p>
          </div>

          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-[#E5D9EC]">
              <dt className="text-[#655576]">Status Tautan Google</dt>
              <dd className="font-medium text-[#2A173B]">
                {profile.googleLinked ? 'Terhubung' : 'Belum Terhubung'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#E5D9EC]">
              <dt className="text-[#655576]">Metode Autentikasi</dt>
              <dd className="font-mono text-xs text-[#2A173B]">{profile.authMethod}</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[#655576]">Email Terdaftar</dt>
              <dd className="text-xs font-mono text-[#2A173B] truncate max-w-[200px]">
                {privateInfo?.email || 'Terisolasi'}
              </dd>
            </div>
          </dl>

          {!profile.googleLinked ? (
            <button
              type="button"
              disabled={linking}
              onClick={handleLinkGoogle}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#2A173B] text-white text-sm font-medium rounded-lg hover:bg-[#292524] disabled:opacity-50 cursor-pointer"
            >
              <Link2 className="w-4 h-4" />
              {linking ? 'Menghubungkan...' : 'Kaitkan Akun Google Sekarang'}
            </button>
          ) : (
            <p className="text-xs text-[#48246A] bg-[#F3EBF8] border border-[#D4BEE4] rounded-lg px-4 py-3 leading-relaxed">
              Akun Google Anda telah terhubung. Anda dapat masuk melalui tombol Google kapan
              saja untuk pemulihan akses.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
