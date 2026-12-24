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
  FileSpreadsheet,
  HardDrive,
  AlertTriangle,
  KeyRound,
  Mail,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePortfolio } from '../context/PortfolioContext';
import { DataRetentionYears } from '../types';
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
    updatePassword,
    updateEmail,
  } = useAuth();
  const {
    assetGroups,
    assets,
    banks,
    transactions,
    portfolioSnapshots,
    bankSnapshots,
    settings,
    storageReport,
    updateSettings,
    loadSampleData,
    clearAllData,
    importBackupJson,
    purgeOldData,
    downloadFullExcelBackup,
  } = usePortfolio();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmPurgeOpen, setConfirmPurgeOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [newEmailInput, setNewEmailInput] = useState('');
  const [credBusy, setCredBusy] = useState(false);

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

  const handlePurgeNow = async () => {
    const yrs: 1 | 2 = settings.dataRetentionYears === 1 ? 1 : 2;
    const res = await purgeOldData(yrs);
    const total =
      res.deletedTransactions +
      res.deletedPortfolioSnapshots +
      res.deletedBankSnapshots;
    setConfirmPurgeOpen(false);
    setStatusMsg(
      total > 0
        ? `Cleaned up ${total} old history record(s) older than ${yrs} year(s) (${res.deletedTransactions} transactions, ${res.deletedPortfolioSnapshots} portfolio snapshots, ${res.deletedBankSnapshots} bank snapshots). Your current holdings and balances are untouched.`
        : `No records older than ${yrs} year(s) were found.`
    );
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


      {/* Update Login Credentials (Password & Email) */}
      {!isDemoMode && isSupabaseReady && (
        <div className="card-surface p-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
            <KeyRound className="h-4 w-4 text-blue-700" />
            Update Login Credentials (Password &amp; Email ID)
          </h3>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Change Password */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (newPass.length < 6) {
                  setStatusMsg('New password must be at least 6 characters.');
                  return;
                }
                if (newPass !== confirmPass) {
                  setStatusMsg('Passwords do not match. Please re-enter.');
                  return;
                }
                setCredBusy(true);
                const res = await updatePassword(newPass);
                setCredBusy(false);
                if (res.error) {
                  setStatusMsg(`Password update failed: ${res.error}`);
                } else {
                  setNewPass('');
                  setConfirmPass('');
                  setStatusMsg('Your login password has been updated successfully.');
                }
              }}
              className="space-y-2.5 rounded-xl border border-slate-200 p-4"
            >
              <p className="text-xs font-bold text-slate-800">Change Password</p>
              <input
                type="password"
                minLength={6}
                required
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="New password (min 6 chars)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
              />
              <input
                type="password"
                minLength={6}
                required
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                placeholder="Confirm new password"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={credBusy}
                className="btn-blue w-full py-2 text-xs"
              >
                Update Password
              </button>
            </form>

            {/* Change Email ID */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newEmailInput.trim()) return;
                setCredBusy(true);
                const res = await updateEmail(newEmailInput.trim());
                setCredBusy(false);
                if (res.error) {
                  setStatusMsg(`Email update failed: ${res.error}`);
                } else {
                  setNewEmailInput('');
                  setStatusMsg(
                    'Verification email sent! Please confirm the link sent to your email address to complete the change.'
                  );
                }
              }}
              className="space-y-2.5 rounded-xl border border-slate-200 p-4"
            >
              <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Mail className="h-3.5 w-3.5 text-blue-700" />
                Change Login Email ID
              </p>
              <p className="text-[11px] text-slate-500">
                Current: <strong>{userEmail}</strong>
              </p>
              <input
                type="email"
                required
                value={newEmailInput}
                onChange={(e) => setNewEmailInput(e.target.value)}
                placeholder="Enter new email address"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={credBusy}
                className="btn-secondary w-full py-2 text-xs"
              >
                Send Email Change Link
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Supabase 500 MB Storage Monitor & 1-Year / 2-Year Auto-Cleanup */}
      <div className="card-surface p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <HardDrive className="h-4 w-4 text-blue-700" />
            Supabase 500 MB Storage &amp; Old Data Auto-Cleanup
          </h3>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">
            Est. {storageReport.estimatedUsedMb.toFixed(2)} MB / {storageReport.limitMb} MB (
            {storageReport.usagePercentage.toFixed(1)}%)
          </span>
        </div>

        {/* Storage Progress Bar */}
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all ${
              storageReport.usagePercentage >= 75
                ? 'bg-red-500'
                : storageReport.usagePercentage >= 50
                  ? 'bg-amber-500'
                  : 'bg-blue-600'
            }`}
            style={{ width: `${Math.max(2, storageReport.usagePercentage)}%` }}
          />
        </div>

        <p className="mt-2 text-xs text-slate-600">
          Total active rows: <strong>{storageReport.totalRows}</strong> ({transactions.length}{' '}
          transactions, {portfolioSnapshots.length} portfolio snapshots, {bankSnapshots.length} bank
          snapshots).
          {storageReport.oldestRecordDate && (
            <>
              {' '}
              Oldest history record: <strong>{storageReport.oldestRecordDate}</strong>.
            </>
          )}
        </p>

        {/* Retention Period Selector (1 Year / 2 Years / Manual) */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-3.5">
            <label className="block text-xs font-bold text-slate-800">
              Old History Cleanup Period (Warning &amp; Cleanup)
            </label>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Choose when old transactions &amp; snapshots should trigger a warning or auto-delete.
            </p>
            <select
              value={settings.dataRetentionYears}
              onChange={(e) =>
                void updateSettings({
                  dataRetentionYears: Number(e.target.value) as DataRetentionYears,
                })
              }
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-500"
            >
              <option value={1}>After 1 Year (Warn &amp; clean data older than 1 year)</option>
              <option value={2}>After 2 Years (Warn &amp; clean data older than 2 years)</option>
              <option value={0}>Manual Only (Never auto-delete old data)</option>
            </select>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 p-3.5">
            <div className="pr-3">
              <p className="text-xs font-bold text-slate-900">Automatically Delete Old Data</p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                When enabled, old history beyond{' '}
                {settings.dataRetentionYears === 0
                  ? 'your limit'
                  : `${settings.dataRetentionYears} year(s)`}{' '}
                is automatically removed on launch. Active Demat Accounts, Asset Categories &amp;
                Bank Balances are never deleted.
              </p>
            </div>
            <input
              type="checkbox"
              disabled={settings.dataRetentionYears === 0}
              checked={settings.dataRetentionYears !== 0 && settings.autoDeleteOldData}
              onChange={(e) => void updateSettings({ autoDeleteOldData: e.target.checked })}
              className="h-5 w-5 shrink-0 accent-blue-700"
            />
          </label>
        </div>

        {/* Warning Box & Manual Cleanup Action */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-950">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              {storageReport.totalExpiredCount > 0 ? (
                <p>
                  <strong>{storageReport.totalExpiredCount} old record(s)</strong> are older than{' '}
                  {storageReport.retentionYears} year(s) (before {storageReport.cutoffDateIso}).
                  Download an Excel backup before deleting.
                </p>
              ) : (
                <p>
                  Your database is clean! No historical records are currently older than{' '}
                  {settings.dataRetentionYears === 0
                    ? 'any retention cutoff'
                    : `${settings.dataRetentionYears} year(s)`}
                  .
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={downloadFullExcelBackup}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Excel Backup First
            </button>
            {settings.dataRetentionYears !== 0 && storageReport.totalExpiredCount > 0 && (
              <button
                type="button"
                onClick={() => setConfirmPurgeOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
              >
                <Trash2 className="h-4 w-4" />
                Clean Up Old Data ({storageReport.totalExpiredCount})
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
          full-screen standalone access. On iPhone/iPad Safari, tap{' '}
          <strong>Share → Add to Home Screen</strong>.
        </p>
        <InstallPwaBanner compact />
      </div>

      {/* Data Backup, Recovery & Sample Data */}
      <div className="card-surface p-5">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
          <Database className="h-4 w-4 text-blue-700" />
          Full Website Backup (Excel &amp; JSON), Recovery &amp; Sample Data
        </h3>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={downloadFullExcelBackup}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Download Full Excel Backup (.xlsx)
          </button>

          <button
            type="button"
            onClick={() =>
              exportFullBackupJson({
                exportedAt: new Date().toISOString(),
                app: 'Oxygen Portfolio',
                assetGroups,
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
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 sm:col-span-2"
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
            activity (one click in the Supabase dashboard resumes them). Use the 1-click{' '}
            <strong>Excel Backup (.xlsx)</strong> button anytime to keep a full offline copy.
          </li>
          <li>
            <strong>GitHub Free Account &amp; Pages:</strong> Source code stays safely inside your
            repository with automated GitHub Actions builds — never store passwords or Supabase
            service-role keys in the repository.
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
        open={confirmPurgeOpen}
        title={`Delete Old History Older Than ${settings.dataRetentionYears === 1 ? '1 Year' : '2 Years'}?`}
        message={`This will remove ${storageReport.totalExpiredCount} old transaction/snapshot record(s) dated before ${storageReport.cutoffDateIso ?? ''} to keep your 500 MB Supabase database light. Your current Demat Accounts, Asset Categories, and Bank Balances will NOT be affected. Have you downloaded an Excel backup first?`}
        confirmLabel="Yes, Delete Old History"
        onCancel={() => setConfirmPurgeOpen(false)}
        onConfirm={() => void handlePurgeNow()}
      />

      <ConfirmModal
        open={confirmClearOpen}
        title="Remove All Portfolio & Bank Data?"
        message="This will permanently clear all asset categories, bank accounts, transactions, and snapshots from your active workspace. Download an Excel or JSON backup first if you want to keep a copy."
        confirmLabel="Yes, Clear All Data"
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={async () => {
          await clearAllData();
          setConfirmClearOpen(false);
          setStatusMsg(
            'All data has been cleared. You can now add your own real accounts and assets.'
          );
        }}
      />
    </div>
  );
};
