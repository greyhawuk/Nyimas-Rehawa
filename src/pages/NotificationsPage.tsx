import { useMemo, useState } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import type { NotificationItem, NotificationType } from '../types/library';
import { resolveDateFromUnknown } from '../utils/reminderAndTtsLogic';

interface NotificationsPageProps {
  notifications: NotificationItem[];
  onMarkRead: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
}

type FilterKey = 'all' | 'loan_alerts' | 'renewal' | 'moderation' | 'announcement';

const TYPE_META: Record<NotificationType, { label: string; accent: string }> = {
  loan: { label: 'Sirkulasi Pinjam / Kembali', accent: 'text-[#48246A]' },
  due_soon: { label: 'Pengingat Jatuh Tempo', accent: 'text-[#8F6314]' },
  overdue: { label: 'Keterlambatan Pengembalian', accent: 'text-[#8C2D19]' },
  renewal: { label: 'Perpanjangan Masa Pinjam', accent: 'text-[#48246A]' },
  moderation: { label: 'Status Moderasi Karya', accent: 'text-[#8F6314]' },
  announcement: { label: 'Pengumuman Perpustakaan', accent: 'text-[#48246A]' },
  system: { label: 'Informasi Sistem', accent: 'text-[#5E4D6E]' },
};

export function NotificationsPage({
  notifications,
  onMarkRead,
  onMarkAllRead,
}: NotificationsPageProps) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [busyAll, setBusyAll] = useState(false);

  const sorted = useMemo(() => {
    return [...notifications].sort((a, b) => {
      const da = resolveDateFromUnknown(a.createdAt)?.getTime() || 0;
      const db = resolveDateFromUnknown(b.createdAt)?.getTime() || 0;
      return db - da;
    });
  }, [notifications]);

  const filtered = useMemo(() => {
    return sorted.filter((n) => {
      if (filter === 'all') return true;
      if (filter === 'loan_alerts') {
        return n.type === 'loan' || n.type === 'due_soon' || n.type === 'overdue';
      }
      return n.type === filter;
    });
  }, [sorted, filter]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5D9EC] pb-6">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#655576]">
            Pusat Pemberitahuan Anggota
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#2A173B]">
            Notification Center
          </h1>
          <p className="text-sm text-[#5E4D6E]">
            Pantau bukti peminjaman, pengingat jatuh tempo, keterlambatan, status perpanjangan,
            moderasi kontributor, dan pengumuman resmi.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            disabled={busyAll}
            onClick={async () => {
              setBusyAll(true);
              try {
                await onMarkAllRead();
              } finally {
                setBusyAll(false);
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#48246A] text-white text-xs font-medium rounded-lg hover:bg-[#371A53] disabled:opacity-50 cursor-pointer self-start sm:self-auto"
          >
            <CheckCheck className="w-4 h-4" />
            {busyAll ? 'Memproses...' : `Tandai Semua Dibaca (${unreadCount})`}
          </button>
        )}
      </div>

      {/* Category filter tabs */}
      <div className="flex flex-wrap gap-2 bg-[#F3EBF8] p-1.5 rounded-xl w-fit">
        {[
          { key: 'all' as FilterKey, label: `Semua (${notifications.length})` },
          { key: 'loan_alerts' as FilterKey, label: 'Peminjaman & Jatuh Tempo' },
          { key: 'renewal' as FilterKey, label: 'Perpanjangan' },
          { key: 'moderation' as FilterKey, label: 'Moderasi' },
          { key: 'announcement' as FilterKey, label: 'Pengumuman' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilter(item.key)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              filter === item.key ? 'bg-white text-[#2A173B] shadow-sm' : 'text-[#5E4D6E]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5D9EC] rounded-xl p-10 text-center space-y-2">
          <Bell className="w-6 h-6 text-[#655576] mx-auto" />
          <p className="text-sm text-[#5E4D6E]">
            Belum ada pemberitahuan pada kategori ini.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E5D9EC] rounded-xl divide-y divide-[#E5D9EC]">
          {filtered.map((n) => {
            const meta = TYPE_META[n.type] || TYPE_META.system;
            const createdDate = resolveDateFromUnknown(n.createdAt);
            return (
              <div
                key={n.id}
                className={`p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                  n.isRead ? 'opacity-75' : 'bg-[#F8F3F0]/75'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`font-medium uppercase tracking-wider ${meta.accent}`}>
                      {meta.label}
                    </span>
                    <span aria-hidden="true" className="text-[#A8A095]">
                      ·
                    </span>
                    <span className="text-[#655576]">
                      {n.isRead ? 'Sudah dibaca' : 'Belum dibaca'}
                    </span>
                    {createdDate && (
                      <>
                        <span aria-hidden="true" className="text-[#A8A095]">
                          ·
                        </span>
                        <span className="font-mono text-[11px] text-[#655576]">
                          {createdDate.toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="font-medium text-base text-[#2A173B]">{n.title}</h2>
                  <p className="text-sm text-[#5E4D6E] leading-relaxed">{n.message}</p>
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => void onMarkRead(n.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#DDD0E6] text-xs font-medium text-[#48246A] rounded-lg hover:bg-[#F3EBF8] shrink-0 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Tandai Dibaca
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
