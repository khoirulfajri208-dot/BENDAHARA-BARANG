import { useMemo, useState } from 'react';
import { Cloud, FileSpreadsheet, LogOut, Menu, X } from 'lucide-react';
import { AssetsView } from './components/AssetsView';
import { DashboardView } from './components/DashboardView';
import { DocumentsView } from './components/DocumentsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NotificationsView } from './components/NotificationsView';
import { OneClickReportView } from './components/OneClickReportView';
import { OpnameView } from './components/OpnameView';
import { ProcurementView } from './components/ProcurementView';
import { ReportsView } from './components/ReportsView';
import { SearchView } from './components/SearchView';
import { Sidebar } from './components/Sidebar';
import { StockHealthView } from './components/StockHealthView';
import { TemplatesView } from './components/TemplatesView';
import { TransactionsView } from './components/TransactionsView';
import { WarehouseView } from './components/WarehouseView';
import { useInventoryStore } from './hooks/useInventoryStore';
import type { MenuKey, StockTransaction } from './types/inventory';
import { buildDocumentFromTransaction, computeDashboardMetrics } from './utils/inventoryLogic';

const PAGE_TITLES: Record<MenuKey, string> = {
  dashboard: 'Dashboard Pekerjaan Hari Ini',
  cari: 'Pencarian Terpadu',
  masuk: 'Barang Masuk',
  keluar: 'Barang Keluar',
  gudang: 'Manajemen Gudang',
  opname: 'Stock Opname',
  aset: 'Inventaris Aset Sekolah',
  pengadaan: 'Pengadaan & Persetujuan',
  template: 'Template & Draft Dokumen',
  notifikasi: 'Pusat Notifikasi',
  'one-click-report': 'One Click Report',
  dokumen: 'Arsip Dokumen Resmi',
  'kesehatan-stok': 'Kesehatan Stok',
  laporan: 'Laporan Inventaris & Mutasi',
};

function AppContent() {
  const store = useInventoryStore();
  const [activeMenu, setActiveMenu] = useState<MenuKey>('dashboard');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [preselectedItemId, setPreselectedItemId] = useState<string | undefined>(undefined);
  const [warehouseScanMode, setWarehouseScanMode] = useState(false);
  const [sheetsFocusTrigger, setSheetsFocusTrigger] = useState(0);

  const metrics = useMemo(() => computeDashboardMetrics(store.state), [store.state]);

  const handleNavigate = (
    menu: MenuKey,
    context?: { itemId?: string; query?: string; scanMode?: boolean; focusSheets?: boolean },
  ) => {
    setActiveMenu(menu);
    if (context?.query !== undefined) {
      setSearchQuery(context.query);
    }
    setPreselectedItemId(context?.itemId);
    setWarehouseScanMode(Boolean(context?.scanMode));
    if (menu === 'laporan' && context?.focusSheets) {
      setSheetsFocusTrigger((prev) => prev + 1);
    } else {
      setSheetsFocusTrigger(0);
    }
  };

  const operatorLabel = store.user?.displayName || 'Khoirul Fajri';

  const handleCreateBastFromTx = async (tx: StockTransaction) => {
    const created = await store.createDocument(buildDocumentFromTransaction(tx, operatorLabel));
    if (created) {
      setActiveMenu('dokumen');
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F4F7F5] text-slate-900">
      <Sidebar
        activeMenu={activeMenu}
        unreadNotifications={metrics.unreadNotificationsCount}
        mobileOpen={mobileSidebarOpen}
        onSelectMenu={(menu) => handleNavigate(menu)}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="px-5 lg:px-7 pt-5 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/70 bg-[#F4F7F5] no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight text-slate-900 truncate">
                {PAGE_TITLES[activeMenu]}
              </h1>
              <p className="text-xs font-medium text-slate-500 mt-0.5">SDN Tangerang 6</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="text-xs font-semibold text-[#0F5C3A] whitespace-nowrap hidden sm:inline">
              {operatorLabel} · Admin
            </span>

            <button
              type="button"
              onClick={() => handleNavigate('laporan', { focusSheets: true })}
              className="h-9 px-3 bg-white hover:bg-emerald-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title="Kelola pencatatan dan pemulihan data via Google Sheets"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#0F5C3A]" />
              <span>{store.sheetsConfig ? 'Sheets Terhubung' : 'Google Sheets'}</span>
            </button>

            {store.cloudSeedNeeded && (
              <button
                type="button"
                onClick={store.seedCloudFromCurrent}
                disabled={store.syncing}
                className="h-9 px-3 bg-[#0F5C3A] hover:bg-[#0B472D] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                {store.syncing ? 'Menyinkronkan...' : 'Simpan Data ke Cloud'}
              </button>
            )}

            {store.user ? (
              <button
                type="button"
                onClick={store.logoutGoogle}
                className="h-9 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar Cloud</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={store.loginGoogle}
                className="h-9 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Cloud className="w-3.5 h-3.5 text-[#0F5C3A]" />
                <span>Sinkron Cloud</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-7 max-w-[1440px] w-full mx-auto space-y-5">
          {store.feedback && (
            <div
              role="status"
              className={`px-4 py-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 no-print ${
                store.feedback.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              <span>{store.feedback.text}</span>
              <button
                type="button"
                onClick={store.clearFeedback}
                aria-label="Tutup pemberitahuan"
                className="p-1 rounded hover:bg-black/5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {activeMenu === 'dashboard' && (
            <DashboardView
              metrics={metrics}
              state={store.state}
              onNavigate={handleNavigate}
              onMarkNotificationRead={store.markNotificationRead}
            />
          )}

          {activeMenu === 'cari' && (
            <SearchView
              state={store.state}
              initialQuery={searchQuery}
              onNavigate={(menu) => handleNavigate(menu)}
            />
          )}

          {activeMenu === 'masuk' && (
            <TransactionsView
              key="masuk"
              mode="masuk"
              items={store.state.items}
              transactions={store.state.transactions}
              preselectedItemId={preselectedItemId}
              onSubmitTransaction={store.recordTransaction}
              onCreateBastFromTx={handleCreateBastFromTx}
            />
          )}

          {activeMenu === 'keluar' && (
            <TransactionsView
              key="keluar"
              mode="keluar"
              items={store.state.items}
              transactions={store.state.transactions}
              preselectedItemId={preselectedItemId}
              onSubmitTransaction={store.recordTransaction}
              onCreateBastFromTx={handleCreateBastFromTx}
            />
          )}

          {activeMenu === 'gudang' && (
            <WarehouseView
              items={store.state.items}
              transactions={store.state.transactions}
              opnames={store.state.opnames}
              initialScanMode={warehouseScanMode}
              onAddItem={store.addItem}
              onUpdateItem={store.updateItem}
              onDeleteItem={store.deleteItem}
              onNavigateTransaction={(menu, id) => handleNavigate(menu, { itemId: id })}
            />
          )}

          {activeMenu === 'opname' && (
            <OpnameView
              items={store.state.items}
              opnames={store.state.opnames}
              operatorName={operatorLabel}
              onRecordOpname={store.recordOpname}
              onCreateBeritaAcara={store.createDocument}
            />
          )}

          {activeMenu === 'aset' && (
            <AssetsView
              assets={store.state.assets}
              onSaveAsset={store.saveAsset}
              onDeleteAsset={store.deleteAsset}
            />
          )}

          {activeMenu === 'pengadaan' && (
            <ProcurementView
              items={store.state.items}
              procurements={store.state.procurements}
              onCreateProcurement={store.createProcurement}
              onUpdateStatus={store.updateProcurementStatus}
              onDeleteProcurement={store.deleteProcurement}
            />
          )}

          {activeMenu === 'template' && (
            <TemplatesView
              templates={store.state.templates}
              operatorName={operatorLabel}
              onSaveTemplate={store.saveTemplate}
              onDeleteTemplate={store.deleteTemplate}
              onPromoteToDocument={store.createDocument}
            />
          )}

          {activeMenu === 'notifikasi' && (
            <NotificationsView
              notifications={store.state.notifications}
              onMarkRead={store.markNotificationRead}
              onMarkAllRead={store.markAllNotificationsRead}
              onDeleteNotification={store.deleteNotification}
            />
          )}

          {activeMenu === 'one-click-report' && (
            <OneClickReportView state={store.state} operatorName={operatorLabel} />
          )}

          {activeMenu === 'dokumen' && (
            <DocumentsView
              documents={store.state.documents}
              operatorName={operatorLabel}
              onCreateDocument={store.createDocument}
              onDeleteDocument={store.deleteDocument}
            />
          )}

          {activeMenu === 'kesehatan-stok' && (
            <StockHealthView
              items={store.state.items}
              onRestockItem={(menu, itemId) => handleNavigate(menu, { itemId })}
            />
          )}

          {activeMenu === 'laporan' && (
            <ReportsView
              state={store.state}
              hasSheetsToken={store.hasSheetsToken}
              sheetsSyncing={store.sheetsSyncing}
              sheetsConfig={store.sheetsConfig}
              focusSheetsTrigger={sheetsFocusTrigger}
              onSignInGoogle={store.loginGoogle}
              onCreateSpreadsheet={store.createAndConnectSpreadsheet}
              onConnectSpreadsheet={store.connectExistingSpreadsheet}
              onPushToSpreadsheet={store.pushAllToSpreadsheet}
              onPullFromSpreadsheet={store.pullAllFromSpreadsheet}
              onDisconnectSpreadsheet={store.disconnectSpreadsheet}
              onToggleAutoAppend={store.setAutoAppendSheets}
              onRestoreBackup={store.restoreFromBackup}
              onResetDemoData={store.resetLocalDemoData}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
