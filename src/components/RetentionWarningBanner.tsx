import React from 'react';
import { AlertTriangle, FileSpreadsheet, Settings, X } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';

interface RetentionWarningBannerProps {
  onOpenSettings: () => void;
}

export const RetentionWarningBanner: React.FC<RetentionWarningBannerProps> = ({
  onOpenSettings,
}) => {
  const {
    storageReport,
    retentionNotice,
    dismissRetentionNotice,
    downloadFullExcelBackup,
  } = usePortfolio();

  return (
    <div className="no-print space-y-2">
      {retentionNotice && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-950">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0 text-blue-700" />
            <span>{retentionNotice}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={downloadFullExcelBackup}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Excel Backup
            </button>
            <button
              type="button"
              onClick={dismissRetentionNotice}
              className="rounded-lg p-1 text-blue-700 hover:bg-blue-100"
              aria-label="Dismiss notice"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {storageReport.shouldWarn && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold">
                Supabase 500 MB Storage &amp; Old Data Warning (
                {storageReport.retentionYears === 1 ? '1-Year' : '2-Year'} Retention)
              </p>
              <p className="mt-0.5 leading-relaxed text-amber-900">
                {storageReport.totalExpiredCount > 0 ? (
                  <>
                    You have <strong>{storageReport.totalExpiredCount} old history record(s)</strong>{' '}
                    older than{' '}
                    <strong>
                      {storageReport.retentionYears} year
                      {storageReport.retentionYears === 1 ? '' : 's'}
                    </strong>{' '}
                    ready for cleanup. Download an Excel backup first to preserve your full history.
                  </>
                ) : storageReport.expiringSoonCount > 0 ? (
                  <>
                    <strong>{storageReport.expiringSoonCount} old record(s)</strong> will cross your{' '}
                    <strong>
                      {storageReport.retentionYears}-year
                    </strong>{' '}
                    cleanup threshold within 30 days. Download an Excel backup to keep a permanent
                    offline copy.
                  </>
                ) : (
                  <>
                    Estimated database usage is{' '}
                    <strong>
                      {storageReport.estimatedUsedMb.toFixed(1)} MB / {storageReport.limitMb} MB
                    </strong>
                    . Back up to Excel and clean up old history to stay within Supabase&apos;s free
                    500 MB limit.
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadFullExcelBackup}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Download Excel Backup
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              <Settings className="h-3.5 w-3.5" />
              Manage Cleanup
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
