import React, { useState } from 'react';
import {
  LayoutDashboard,
  PieChart,
  TrendingUp,
  Layers,
  Landmark,
  ShieldPlus,
  ArrowLeftRight,
  History,
  FileText,
  Settings,
  MoreHorizontal,
  X,
  Cloud,
  CloudOff,
  RefreshCw,
  FileSpreadsheet,
} from 'lucide-react';
import { NavigationTab } from '../types';
import { usePortfolio } from '../context/PortfolioContext';
import { useAuth } from '../context/AuthContext';
import { OfflineBanner } from './OfflineBanner';
import { InstallPwaBanner } from './InstallPwaBanner';
import { RetentionWarningBanner } from './RetentionWarningBanner';

export interface NavItem {
  id: NavigationTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'portfolio', label: 'Portfolio', shortLabel: 'Portfolio', icon: PieChart },
  { id: 'invest', label: 'Invest', shortLabel: 'Invest', icon: TrendingUp },
  { id: 'assets', label: 'Asset Management', shortLabel: 'Assets', icon: Layers },
  { id: 'banks', label: 'Bank Accounts', shortLabel: 'Banks', icon: Landmark },
  { id: 'oxygen', label: 'Oxygen Management', shortLabel: 'Oxygen', icon: ShieldPlus },
  { id: 'transactions', label: 'Transactions', shortLabel: 'Txns', icon: ArrowLeftRight },
  { id: 'history', label: 'History', shortLabel: 'History', icon: History },
  { id: 'reports', label: 'Reports', shortLabel: 'Reports', icon: FileText },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

const MOBILE_PRIMARY_TABS: NavigationTab[] = ['dashboard', 'portfolio', 'invest', 'oxygen'];

interface LayoutProps {
  activeTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ activeTab, onSelectTab, children }) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const { syncStatus, refreshData, downloadFullExcelBackup } = usePortfolio();
  const { displayName, isDemoMode } = useAuth();

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  const syncBadge = () => {
    if (syncStatus === 'offline') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900">
          <CloudOff className="h-3 w-3" /> Offline
        </span>
      );
    }
    if (syncStatus === 'syncing') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-1 text-[11px] font-semibold text-blue-800">
          <RefreshCw className="h-3 w-3 animate-spin" /> Syncing
        </span>
      );
    }
    if (isDemoMode) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-1 text-[11px] font-semibold text-orange-800">
          Local Demo
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
        <Cloud className="h-3 w-3" /> Cloud Synced
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {/* Desktop Sidebar Navigation */}
      <aside className="no-print hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white">
        <div className="oxygen-topbar flex items-center gap-3 px-5 py-5 text-white">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-lg font-extrabold">
            O<span className="text-orange-400">₂</span>
          </div>
          <div>
            <div className="text-base font-bold leading-tight">Oxygen Portfolio</div>
            <div className="text-[11px] text-blue-100">Wealth &amp; Emergency Cash</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                  active
                    ? 'bg-blue-50 text-blue-700 shadow-sm ring-1 ring-blue-200/70'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-blue-700' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Always-Available Full Excel Backup + User Sync Status */}
        <div className="space-y-3 border-t border-slate-100 p-4">
          <button
            type="button"
            onClick={downloadFullExcelBackup}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
            title="Download a complete Excel (.xlsx) backup of your entire website"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Download Excel Backup
          </button>

          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-800">{displayName}</p>
              <div className="mt-1">{syncBadge()}</div>
            </div>
            <button
              type="button"
              onClick={() => void refreshData()}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-blue-700"
              title="Refresh data"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        {/* Top App Bar */}
        <header className="no-print oxygen-topbar sticky top-0 z-30 flex items-center justify-between px-4 py-3.5 text-white shadow-sm lg:border-b lg:border-slate-200 lg:bg-white lg:bg-none lg:px-8 lg:text-slate-900 lg:shadow-none">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-sm font-extrabold lg:hidden">
              O<span className="text-orange-400">₂</span>
            </div>
            <h1 className="text-lg font-bold tracking-tight lg:text-xl">{currentNav.label}</h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={downloadFullExcelBackup}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/25 lg:border lg:border-emerald-200 lg:bg-emerald-50 lg:text-emerald-800 lg:hover:bg-emerald-100"
              title="Download full Excel (.xlsx) backup"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span className="hidden sm:inline">Excel Backup</span>
            </button>
            <div className="lg:hidden">{syncBadge()}</div>
            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              className="rounded-lg p-2 text-white/90 hover:bg-white/15 lg:text-slate-500 lg:hover:bg-slate-100"
              aria-label="Open Settings"
            >
              <Settings className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-4 sm:px-6 lg:px-8 lg:pb-10 lg:pt-6">
          <InstallPwaBanner />
          <OfflineBanner />
          <RetentionWarningBanner onOpenSettings={() => onSelectTab('settings')} />
          <div className="mt-2">{children}</div>
        </main>
      </div>

      {/* Mobile & Tablet Bottom Navigation Bar */}
      <nav className="no-print pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-5 px-1 pt-1.5">
          {MOBILE_PRIMARY_TABS.map((tabId) => {
            const item = NAV_ITEMS.find((n) => n.id === tabId)!;
            const Icon = item.icon;
            const active = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onSelectTab(tabId);
                }}
                className="flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-semibold"
              >
                <span
                  className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                    active ? 'bg-blue-100 text-blue-700' : 'text-slate-500'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className={active ? 'text-blue-700' : 'text-slate-600'}>
                  {item.shortLabel}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className="flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-semibold"
          >
            <span
              className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                moreOpen || !MOBILE_PRIMARY_TABS.includes(activeTab)
                  ? 'bg-blue-100 text-blue-700'
                  : 'text-slate-500'
              }`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </span>
            <span
              className={
                moreOpen || !MOBILE_PRIMARY_TABS.includes(activeTab)
                  ? 'text-blue-700'
                  : 'text-slate-600'
              }
            >
              More
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile Slide-Up Drawer for All 10 Sections */}
      {moreOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end bg-slate-900/40 lg:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="pb-safe w-full rounded-t-3xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">All Sections</h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setMoreOpen(false);
                    }}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center text-xs font-semibold transition ${
                      active
                        ? 'border-blue-300 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="leading-tight">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
