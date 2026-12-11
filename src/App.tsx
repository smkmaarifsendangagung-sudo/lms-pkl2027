/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Inbox,
  LayoutDashboard,
  LogOut,
  NotebookPen,
  RotateCcw,
  Settings,
  WifiOff,
  X,
} from 'lucide-react';
import { getAllowedNavTabs, type NavTabId } from './domain/rbac';
import { toJakartaDateString, toJakartaTimeString } from './domain/time';
import { LmsProvider, useLms } from './services/lmsStore';
import { AdminManagementView } from './components/AdminManagementView';
import { AttendanceView } from './components/AttendanceView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { KbmView } from './components/KbmView';
import { LoginView } from './components/LoginView';
import { MentorInboxView } from './components/MentorInboxView';
import { ReportsView } from './components/ReportsView';
import { StudentJournalView } from './components/StudentJournalView';

const CREST_EMBLEM = '/src/assets/images/smk_crest_emblem_1796991126837.jpg';

const NAV_META: Record<
  NavTabId,
  { label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }
> = {
  beranda: { label: 'Beranda', shortLabel: 'Beranda', icon: LayoutDashboard },
  absensi: { label: 'Jadwal & Absensi', shortLabel: 'Absensi', icon: ClipboardCheck },
  kbm: { label: 'Materi & Tugas', shortLabel: 'Materi', icon: BookOpen },
  jurnal: { label: 'Jurnal PKL', shortLabel: 'Jurnal', icon: NotebookPen },
  pembimbing: { label: 'Inbox Pembimbing', shortLabel: 'Pembimbing', icon: Inbox },
  admin: { label: 'Tata Kelola Admin', shortLabel: 'Admin', icon: Settings },
  laporan: { label: 'Laporan & Ekspor', shortLabel: 'Laporan', icon: BarChart3 },
};

function AppShell() {
  const {
    mode,
    authReady,
    isOnline,
    currentUser,
    getNowMs,
    toasts,
    dismissToast,
    logout,
    resetDemoData,
  } = useLms();

  const [activeTab, setActiveTab] = useState<NavTabId>('beranda');
  const [journalInitialDate, setJournalInitialDate] = useState<string | undefined>(undefined);
  const [clockText, setClockText] = useState(() => toJakartaTimeString(getNowMs(), false));

  // Perbarui jam Asia/Jakarta (WIB) setiap 15 detik
  useEffect(() => {
    setClockText(toJakartaTimeString(getNowMs(), false));
    const timer = setInterval(() => {
      setClockText(toJakartaTimeString(getNowMs(), false));
    }, 15_000);
    return () => clearInterval(timer);
  }, [getNowMs]);

  // Reset ke Beranda setiap kali pengguna login/ganti akun agar tidak tertinggal di tab akun sebelumnya
  useEffect(() => {
    setActiveTab('beranda');
    setJournalInitialDate(undefined);
  }, [currentUser?.uid]);

  // Pastikan tab aktif sesuai peran saat profil diperbarui
  useEffect(() => {
    if (!currentUser) return;
    const allowed = getAllowedNavTabs(currentUser);
    if (!allowed.includes(activeTab)) {
      setActiveTab('beranda');
    }
  }, [currentUser, activeTab]);

  const handleLogout = async () => {
    setActiveTab('beranda');
    setJournalInitialDate(undefined);
    await logout();
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 rounded-full border-2 border-[#C59B38] border-t-transparent animate-spin mx-auto" />
          <p className="text-sm font-medium text-[#57493F]">Menyiapkan sesi LMS PKL...</p>
        </div>
      </div>
    );
  }

  if (mode === 'unauthenticated' || !currentUser) {
    return <LoginView />;
  }

  const allowedTabs = getAllowedNavTabs(currentUser);
  const mobileTabs = allowedTabs.slice(0, 5);

  const openJournalToday = () => {
    setJournalInitialDate(toJakartaDateString(getNowMs()));
    setActiveTab('jurnal');
  };

  const roleSummary =
    currentUser.role === 'admin'
      ? 'Admin Sekolah'
      : currentUser.role === 'student'
      ? 'Siswa PKL'
      : [currentUser.isPengampu ? 'Pengampu' : null, currentUser.isPembimbing ? 'Pembimbing' : null]
          .filter(Boolean)
          .join(' & ') || 'Guru';

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#241912] flex">
      {/* Sidebar Desktop (260px Deep Espresso Walnut) */}
      <aside className="no-print hidden lg:flex lg:flex-col w-[260px] shrink-0 bg-[#2C1D14] text-[#FAF8F5] fixed inset-y-0 left-0 z-30 border-r border-[#3B261B]">
        <div className="p-5 border-b border-white/10 flex items-center gap-3">
          <img
            src={CREST_EMBLEM}
            alt="SMK Ma'rif 1 Sendang Agung"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-lg object-cover border border-[#C59B38]/70 shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">LMS PKL</p>
            <p className="text-[11px] text-[#E5C675] truncate">SMK Ma&apos;rif 1 Sendang Agung</p>
          </div>
        </div>

        <nav aria-label="Menu utama" className="flex-1 p-3 space-y-1 overflow-y-auto">
          {allowedTabs.map((tabId) => {
            const meta = NAV_META[tabId];
            const Icon = meta.icon;
            const active = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors min-h-[44px] ${
                  active
                    ? 'bg-[#1B3A5C] text-white font-semibold'
                    : 'text-[#D8CEC0] hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#E5C675]' : ''}`} aria-hidden="true" />
                <span className="truncate">{meta.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-white truncate">{currentUser.name}</p>
            <p className="text-[#D8CEC0] text-[11px] truncate">
              {roleSummary} · {mode === 'demo' ? 'Mode Uji Coba' : 'Firebase Live'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {mode === 'demo' ? (
              <button
                type="button"
                onClick={resetDemoData}
                title="Atur ulang data demo"
                aria-label="Atur ulang data demo"
                className="p-2 rounded-lg border border-white/15 text-[#D8CEC0] hover:bg-white/10 min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-white/15 text-xs font-medium text-[#FAF8F5] hover:bg-white/10 min-h-[40px]"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Keluar
            </button>
          </div>
        </div>
      </aside>

      {/* Kolom Konten Utama */}
      <div className="flex-1 lg:pl-[260px] flex flex-col min-w-0">
        {/* Top Bar (Compact 52px di ponsel agar gabungan sticky <= 15%) */}
        <header className="no-print sticky top-0 z-20 h-[52px] lg:h-16 bg-white/95 backdrop-blur-sm border-b border-[#E7E1D8] px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={CREST_EMBLEM}
              alt=""
              referrerPolicy="no-referrer"
              className="lg:hidden w-8 h-8 rounded-md object-cover border border-[#C59B38]/60 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#241912] truncate whitespace-nowrap">
                {NAV_META[activeTab].label}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="text-xs font-mono tabular-nums text-[#57493F] whitespace-nowrap">
              {clockText}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Keluar dari akun"
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D8CEC0] text-xs font-medium text-[#241912] min-h-[38px]"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Keluar
            </button>
          </div>
        </header>

        {/* Banner Offline */}
        {!isOnline ? (
          <div
            role="status"
            className="no-print bg-[#FEF2F2] border-b border-[#FECACA] px-4 lg:px-8 py-2.5 text-xs text-[#991B1B] flex items-center gap-2"
          >
            <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Koneksi internet terputus. Isian formulir tetap dipertahankan di layar sampai koneksi kembali pulih.
            </span>
          </div>
        ) : null}

        {/* Viewport Konten */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {activeTab === 'beranda' && (
            <DashboardView onNavigate={setActiveTab} onOpenJournalToday={openJournalToday} />
          )}
          {activeTab === 'absensi' && <AttendanceView />}
          {activeTab === 'kbm' && <KbmView />}
          {activeTab === 'jurnal' && <StudentJournalView initialDate={journalInitialDate} />}
          {activeTab === 'pembimbing' && <MentorInboxView />}
          {activeTab === 'admin' && <AdminManagementView />}
          {activeTab === 'laporan' && <ReportsView />}
        </main>

        {/* Bottom Navigation Tab Bar Khusus Ponsel (60px -> total sticky 112px/844px = 13.2% < 15%) */}
        <nav
          aria-label="Navigasi bawah ponsel"
          className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 h-[60px] bg-white/95 backdrop-blur-md border-t border-[#E7E1D8] grid"
          style={{ gridTemplateColumns: `repeat(${mobileTabs.length}, minmax(0, 1fr))` }}
        >
          {mobileTabs.map((tabId) => {
            const meta = NAV_META[tabId];
            const Icon = meta.icon;
            const active = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition-colors ${
                  active ? 'text-[#1B3A5C] font-semibold' : 'text-[#6B5B4E]'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'text-[#C59B38]' : ''}`} aria-hidden="true" />
                <span className="text-[10px] leading-tight whitespace-nowrap truncate max-w-full px-1">
                  {meta.shortLabel}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Notifikasi Toast */}
      {toasts.length > 0 ? (
        <div
          aria-live="polite"
          className="no-print fixed bottom-[72px] lg:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)]"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`rounded-xl border px-4 py-3 shadow-sm flex items-start justify-between gap-3 text-xs bg-white ${
                t.tone === 'error'
                  ? 'border-[#FECACA] text-[#991B1B]'
                  : t.tone === 'success'
                  ? 'border-[#BBF7D0] text-[#166534]'
                  : 'border-[#D8CEC0] text-[#241912]'
              }`}
            >
              <div>
                <p className="font-semibold">{t.title}</p>
                {t.detail ? <p className="opacity-90 mt-0.5">{t.detail}</p> : null}
              </div>
              <button
                type="button"
                aria-label="Tutup pemberitahuan"
                onClick={() => dismissToast(t.id)}
                className="p-1 rounded hover:bg-black/5 shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LmsProvider>
        <AppShell />
      </LmsProvider>
    </ErrorBoundary>
  );
}
