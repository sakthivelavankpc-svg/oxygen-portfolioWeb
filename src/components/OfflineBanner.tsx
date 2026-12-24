import React from 'react';
import { CloudOff, AlertCircle, X } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';
import { useAuth } from '../context/AuthContext';

export const OfflineBanner: React.FC = () => {
  const { isOnline, errorMessage, clearError } = usePortfolio();
  const { isDemoMode } = useAuth();

  return (
    <div className="no-print space-y-2">
      {!isOnline && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          <CloudOff className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            <strong>Offline Mode:</strong> Viewing cached application shell.{' '}
            {isDemoMode
              ? 'Local demo edits are saved on this device.'
              : 'Cloud synchronization requires an internet connection — saving changes is paused until you reconnect.'}
          </span>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={clearError}
            className="rounded-lg p-1 text-red-500 hover:bg-red-100"
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
};
