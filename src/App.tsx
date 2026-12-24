import React, { useState } from 'react';
import { NavigationTab } from './types';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PortfolioProvider, usePortfolio } from './context/PortfolioContext';
import { AuthScreen } from './components/AuthScreen';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { PortfolioPage } from './pages/PortfolioPage';
import { InvestPage } from './pages/InvestPage';
import { AssetManagementPage } from './pages/AssetManagementPage';
import { BankAccountsPage } from './pages/BankAccountsPage';
import { OxygenManagementPage } from './pages/OxygenManagementPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { HistoryPage } from './pages/HistoryPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const AuthenticatedShell: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavigationTab>('dashboard');
  const { loading } = usePortfolio();

  const renderPage = () => {
    if (loading) {
      return (
        <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sm text-slate-500">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-200 border-t-blue-700" />
          <p>Loading your Oxygen Portfolio...</p>
        </div>
      );
    }

    switch (activeTab) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActiveTab} />;
      case 'portfolio':
        return <PortfolioPage />;
      case 'invest':
        return <InvestPage />;
      case 'assets':
        return <AssetManagementPage />;
      case 'banks':
        return <BankAccountsPage />;
      case 'oxygen':
        return <OxygenManagementPage />;
      case 'transactions':
        return <TransactionsPage />;
      case 'history':
        return <HistoryPage />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
    }
  };

  return (
    <Layout activeTab={activeTab} onSelectTab={setActiveTab}>
      {renderPage()}
    </Layout>
  );
};

const RootRouter: React.FC = () => {
  const { user, isDemoMode, isPasswordRecovery, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-200 border-t-blue-700" />
      </div>
    );
  }

  if ((!user && !isDemoMode) || isPasswordRecovery) {
    return <AuthScreen />;
  }

  return (
    <PortfolioProvider>
      <AuthenticatedShell />
    </PortfolioProvider>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <RootRouter />
    </AuthProvider>
  );
};

export default App;
