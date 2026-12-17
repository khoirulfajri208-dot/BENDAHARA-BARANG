import { useState } from 'react';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import type { AppNotification } from '../types/inventory';

interface NotificationsViewProps {
  notifications: AppNotification[];
  onMarkRead: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onDeleteNotification: (id: string) => Promise<unknown>;
}

export function NotificationsView({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onDeleteNotification,
}: NotificationsViewProps) {
  const [filter, setFilter] = useState<'semua' | 'belum-dibaca'>('semua');

  const filtered =
    filter === 'belum-dibaca' ? notifications.filter((n) => !n.read) : notifications;
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setFilter('semua')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md ${
              filter === 'semua' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Semua ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('belum-dibaca')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md ${
              filter === 'belum-dibaca' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Belum Dibaca ({unreadCount})
          </button>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="h-9 px-3.5 text-xs font-semibold text-[#0F5C3A] bg-emerald-50 hover:bg-emerald-100 rounded-lg inline-flex items-center gap-1.5 w-fit whitespace-nowrap shrink-0"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Tandai Semua Sudah Dibaca</span>
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="pb-3 border-b border-slate-100 flex items-center gap-2">
          <Bell className="w-4 h-4 text-amber-500" />
          <h2 className="text-sm font-bold text-slate-900">Pusat Notifikasi</h2>
        </div>

        {filtered.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Tidak ada notifikasi baru pada filter ini.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((n) => (
              <li key={n.id} className="py-3.5 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">{n.title}</span>
                    {!n.read && (
                      <span className="text-xs font-semibold text-amber-700">· Baru</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                  <div className="text-xs text-slate-400 font-mono-tabular mt-1">
                    {n.severity.toUpperCase()} · {n.date}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(n.id)}
                      className="px-3 py-1.5 text-xs font-medium text-[#0F5C3A] hover:bg-emerald-50 rounded-lg whitespace-nowrap"
                    >
                      Tandai Dibaca
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteNotification(n.id)}
                    aria-label={`Hapus notifikasi ${n.title}`}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
