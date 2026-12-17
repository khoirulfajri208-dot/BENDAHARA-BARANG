import {
  Activity,
  ArrowDownToLine,
  ArrowUpFromLine,
  Bell,
  Boxes,
  ClipboardCheck,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Landmark,
  LayoutDashboard,
  Search,
  ShoppingCart,
  X,
  Zap,
} from 'lucide-react';
import type { MenuKey } from '../types/inventory';

export interface NavItem {
  key: MenuKey;
  label: string;
  icon: typeof LayoutDashboard;
}

export const SIDEBAR_MENUS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'cari', label: 'Cari', icon: Search },
  { key: 'masuk', label: 'Masuk', icon: ArrowDownToLine },
  { key: 'keluar', label: 'Keluar', icon: ArrowUpFromLine },
  { key: 'gudang', label: 'Gudang', icon: Boxes },
  { key: 'opname', label: 'Opname', icon: ClipboardCheck },
  { key: 'aset', label: 'Aset', icon: Landmark },
  { key: 'pengadaan', label: 'Pengadaan', icon: ShoppingCart },
  { key: 'template', label: 'Template/Draft', icon: FileText },
  { key: 'notifikasi', label: 'Notifikasi', icon: Bell },
  { key: 'one-click-report', label: 'One Click Report', icon: Zap },
  { key: 'dokumen', label: 'Dokumen', icon: FileCheck2 },
  { key: 'kesehatan-stok', label: 'Kesehatan Stok', icon: Activity },
  { key: 'laporan', label: 'Laporan', icon: FileSpreadsheet },
];

interface SidebarProps {
  activeMenu: MenuKey;
  unreadNotifications: number;
  mobileOpen: boolean;
  onSelectMenu: (menu: MenuKey) => void;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeMenu,
  unreadNotifications,
  mobileOpen,
  onSelectMenu,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (key: MenuKey) => {
    onSelectMenu(key);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        aria-label="Navigasi Utama"
        className={`fixed inset-y-0 left-0 z-40 w-[236px] bg-[#083320] text-white flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 shrink-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 pt-5 pb-4 border-b border-white/15 flex items-start justify-between gap-2">
          <div>
            <div className="text-base font-bold tracking-tight text-white leading-snug">
              Bendahara Barang
            </div>
            <div className="text-xs text-emerald-100/75 mt-0.5">
              SDN Tangerang 6
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup menu navigasi"
            className="lg:hidden p-1.5 rounded-md text-emerald-100 hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
          {SIDEBAR_MENUS.map((item) => {
            const Icon = item.icon;
            const isActive = activeMenu === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelect(item.key)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap text-left ${
                  isActive
                    ? 'bg-[#124B31] text-white font-semibold'
                    : 'text-emerald-50/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0 opacity-90" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.key === 'notifikasi' && unreadNotifications > 0 && (
                  <span className="font-mono-tabular text-xs font-semibold text-amber-300">
                    {unreadNotifications}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
