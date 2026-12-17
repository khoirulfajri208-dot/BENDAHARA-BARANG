import { useState, type FormEvent } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Bell,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  Landmark,
  Pin,
  ScanBarcode,
  Search,
  ShoppingCart,
  Zap,
} from 'lucide-react';
import type { DashboardMetrics, MenuKey, WorkspaceState } from '../types/inventory';

interface DashboardViewProps {
  metrics: DashboardMetrics;
  state: WorkspaceState;
  onNavigate: (menu: MenuKey, context?: { itemId?: string; query?: string; scanMode?: boolean }) => void;
  onMarkNotificationRead: (id: string) => void;
}

export function DashboardView({
  metrics,
  state,
  onNavigate,
  onMarkNotificationRead,
}: DashboardViewProps) {
  const [searchInput, setSearchInput] = useState('');

  const unreadNotifications = state.notifications.filter((n) => !n.read);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    onNavigate('cari', { query: searchInput.trim() });
  };

  return (
    <div className="space-y-5">
      {/* Global Search Card */}
      <form
        onSubmit={handleSearchSubmit}
        className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="relative flex-1">
          <label htmlFor="dashboard-global-search" className="sr-only">
            Cari barang, guru, aset, transaksi
          </label>
          <input
            id="dashboard-global-search"
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari barang, guru, aset, transaksi..."
            className="w-full h-10 px-4 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C3A]/30 focus:border-[#0F5C3A]"
          />
        </div>
        <button
          type="submit"
          className="h-10 px-5 inline-flex items-center justify-center gap-2 bg-[#0F5C3A] hover:bg-[#0B472D] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Search className="w-4 h-4" />
          <span>Cari</span>
        </button>
      </form>

      {/* 4 KPI Summary Cards */}
      <section aria-label="Ringkasan Pekerjaan" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('kesehatan-stok')}
          className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-slate-300 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500">Tugas Hari Ini</div>
          <div className="mt-2 text-2xl font-bold text-slate-900 font-mono-tabular">
            {metrics.tasksTodayCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('pengadaan')}
          className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-slate-300 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500">Tugas Terlambat</div>
          <div className="mt-2 text-2xl font-bold text-slate-900 font-mono-tabular">
            {metrics.overdueCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('pengadaan')}
          className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-slate-300 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500">Approval</div>
          <div className="mt-2 text-2xl font-bold text-slate-900 font-mono-tabular">
            {metrics.approvalCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('notifikasi')}
          className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-slate-300 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500">Notifikasi</div>
          <div className="mt-2 text-2xl font-bold text-slate-900 font-mono-tabular">
            {metrics.unreadNotificationsCount}
          </div>
        </button>
      </section>

      {/* Main 2-Column Section: Tugas Hari Ini + Quick Action */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Tugas Hari Ini */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Pin className="w-4 h-4 text-rose-600" />
              <span>Tugas Hari Ini</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('kesehatan-stok')}
              className="text-xs font-medium text-[#0F5C3A] hover:underline whitespace-nowrap shrink-0"
            >
              Lihat Kesehatan Stok
            </button>
          </div>

          {metrics.tasksToday.length === 0 ? (
            <div className="py-8 text-sm text-slate-500">
              Semua stok barang berada di atas batas minimum. Tidak ada tugas mendesak hari ini.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {metrics.tasksToday.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(task.targetMenu, { itemId: task.itemId })}
                    className="w-full py-3.5 text-left hover:bg-slate-50/80 transition-colors rounded-lg px-2 -mx-2 flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 leading-snug">
                        {task.title}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 font-mono-tabular">
                        <span>{task.kind}</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.categoryLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.date}</span>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-[#0F5C3A] whitespace-nowrap shrink-0 mt-0.5">
                      Restock
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Right: Quick Action */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-600" />
              <span>Quick Action</span>
            </h2>
          </div>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('keluar')}
              className="px-4 py-2.5 rounded-lg bg-[#0F5C3A] hover:bg-[#0B472D] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowUpFromLine className="w-3.5 h-3.5" />
              <span>Barang Keluar</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('masuk')}
              className="px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 border border-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowDownToLine className="w-3.5 h-3.5 text-[#0F5C3A]" />
              <span>Barang Masuk</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('gudang', { scanMode: true })}
              className="px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 border border-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <ScanBarcode className="w-3.5 h-3.5 text-slate-600" />
              <span>Scan Gudang</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('opname')}
              className="px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 border border-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-slate-600" />
              <span>Stock Opname</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('aset')}
              className="px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 border border-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Landmark className="w-3.5 h-3.5 text-slate-600" />
              <span>Aset</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('pengadaan')}
              className="px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 border border-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingCart className="w-3.5 h-3.5 text-slate-600" />
              <span>Pengadaan</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('template')}
              className="px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 border border-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5 text-slate-600" />
              <span>Template</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('one-click-report')}
              className="px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 border border-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-600" />
              <span>Laporan Cepat</span>
            </button>
          </div>
        </div>
      </section>

      {/* Bottom Notification Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between gap-4 mb-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-500" />
            <span>Notifikasi</span>
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('notifikasi')}
            className="text-xs font-medium text-[#0F5C3A] hover:underline whitespace-nowrap shrink-0"
          >
            Kelola Notifikasi
          </button>
        </div>

        {unreadNotifications.length === 0 ? (
          <div className="rounded-lg border border-emerald-200/70 bg-[#F4F9F5] px-4 py-3 text-sm text-slate-700">
            Tidak ada notifikasi baru.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {unreadNotifications.slice(0, 4).map((notif) => (
              <li
                key={notif.id}
                className="px-4 py-3 flex items-start justify-between gap-4 bg-[#FAFCFB]"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900">{notif.title}</div>
                  <p className="text-xs text-slate-600 mt-0.5">{notif.message}</p>
                  <div className="text-xs text-slate-400 mt-1 font-mono-tabular">{notif.date}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onMarkNotificationRead(notif.id)}
                  className="text-xs font-medium text-[#0F5C3A] hover:underline whitespace-nowrap shrink-0"
                >
                  Tandai Dibaca
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
