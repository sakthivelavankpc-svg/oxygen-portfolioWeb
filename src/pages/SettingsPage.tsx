import React, { useRef, useState } from 'react';
import {
  ShieldCheck,
  Database,
  Upload,
  Download,
  Trash2,
  Sparkles,
  LogOut,
  Info,
  Cloud,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePortfolio } from '../context/PortfolioContext';
import { exportFullBackupJson } from '../lib/csvExport';
import { ConfirmModal } from '../components/ConfirmModal';
import { InstallPwaBanner } from '../components/InstallPwaBanner';

export const SettingsPage: React.FC = () => {
  const {
    displayName,
    userEmail,
    isDemoMode,
    isSupabaseReady,
    signOut,
    exitDemoMode,
  } = useAuth();
  const {
    assets,
    banks,
    transactions,
    portfolioSnapshots,
    bankSnapshots,
    settings,
    updateSettings,
    loadSampleData,
    clearAllData,
    importBackupJson,
  } = usePortfolio();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importBackupJson(text);
      setStatusMsg('Backup restored successfully.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to import backup.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      {statusMsg && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-medium text-blue-900">
          {statusMsg}
        </div>
      )}

      {/* Account & Cloud Connection Status */}
      <div className="card-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-700 text-lg font-extrabold text-white">
              {displayName.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">{displayName}</h2>
              <p className="text-xs text-slate-500">{userEmail}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {isDemoMode && isSupabaseReady && (
              <button type="button" onClick={exitDemoMode} className="btn-blue">
                <Cloud className="h-4 w-4" />
                Sign In to Supabase Cloud
              </button>
            )}
            {!isDemoMode && (
              <button type="button" onClick={() => void signOut()} className="btn-secondary">
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Display Preferences */}
      <div className="card-surface p-5">
        <h3 className="mb-4 text-sm font-bold text-slate-900">Display &amp; Privacy Preferences</h3>
        <div className="space-y-3">
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 p-3.5">
            <div>
              <p className="text-sm font-semibold text-slate-900">Mask Bank Account Numbers</p>
              <p className="text-xs text-slate-500">
                Show only the last 4 characters (•••• 1234) on cards and dashboards.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.maskAccountNumbers}
              onChange={(e) => void updateSettings({ maskAccountNumbers: e.target.checked })}
              className="h-5 w-5 accent-blue-700"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 p-3.5">
            <div>
              <p className="text-sm font-semibold text-slate-900">Show Paise (.00) in Amounts</p>
              <p className="text-xs text-slate-500">
                Display exact two-decimal Indian Rupee formatting (₹1,00,000.00).
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.showPaise}
              onChange={(e) => void updateSettings({ showPaise: e.target.checked })}
              className="h-5 w-5 accent-blue-700"
            />
          </label>
        </div>
      </div>

      {/* PWA Install Section */}
      <div className="card-surface p-5">
        <h3 className="mb-2 text-sm font-bold text-slate-900">Installable Application (PWA)</h3>
        <p className="mb-3 text-xs text-slate-600">
          Install Oxygen Portfolio on your Android phone, iPhone, iPad, or desktop computer for
          full-screen standalone access. On iPhone/iPad Safari, tap <strong>Share → Add to Home Screen</strong>.
        </p>
        <InstallPwaBanner compact />
      </div>

      {/* Data Backup, Recovery & Sample Data */}
      <div className="card-surface p-5">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
          <Database className="h-4 w-4 text-blue-700" />
          Data Backup, Recovery &amp; Sample Data
        </h3>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() =>
              exportFullBackupJson({
                exportedAt: new Date().toISOString(),
                app: 'Oxygen Portfolio',
                assets,
                banks,
                transactions,
                portfolioSnapshots,
                bankSnapshots,
                settings,
              })
            }
            className="btn-blue"
          >
            <Download className="h-4 w-4" />
            Download Full JSON Backup
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-secondary"
          >
            <Upload className="h-4 w-4" />
            Restore from JSON Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={(e) => void handleImport(e)}
            className="hidden"
          />

          <button
            type="button"
            onClick={async () => {
              await loadSampleData();
              setStatusMsg('Demonstration sample data loaded.');
            }}
            className="btn-secondary"
          >
            <Sparkles className="h-4 w-4 text-orange-500" />
            Load Demonstration Sample Data
          </button>

          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100"
          >
            <Trash2 className="h-4 w-4" />
            Remove All / Clear Sample Data
          </button>
        </div>
      </div>

      {/* Free-Tier Transparency & Security Note */}
      <div className="card-surface p-5">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-900">
          <Info className="h-4 w-4 text-blue-700" />
          Free-Tier Architecture &amp; Limitations
        </h3>
        <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-600">
          <li>
            <strong>Supabase Free Tier:</strong> Includes 500 MB PostgreSQL storage, 50,000 monthly
            active users, and Row Level Security. Free projects pause after 7 days of zero database
            activity (one click in the Supabase dashboard resumes them). Automated daily backups
            require a paid Supabase plan, so download a monthly JSON/CSV backup above.
          </li>
          <li>
            <strong>GitHub Free Account &amp; Pages:</strong> Source code stays safely inside your
            repository with automated GitHub Actions builds. Note that GitHub Pages on a Free
            account requires either a public repository or GitHub Pro for private-repo Pages hosting
            — never store passwords or Supabase service-role keys in the repository.
          </li>
          <li>
            <strong>Security:</strong>{' '}
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" /> Row Level Security isolates every user&apos;s
              financial records at the database level.
            </span>
          </li>
        </ul>
      </div>

      <ConfirmModal
        open={confirmClearOpen}
        title="Remove All Portfolio & Bank Data?"
        message="This will permanently clear all asset categories, bank accounts, transactions, and snapshots from your active workspace. Download a JSON backup first if you want to keep a copy."
        confirmLabel="Yes, Clear All Data"
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={async () => {
          await clearAllData();
          setConfirmClearOpen(false);
          setStatusMsg('All data has been cleared. You can now add your own real accounts and assets.');
        }}
      />
    </div>
  );
};
