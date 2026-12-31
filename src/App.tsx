import React from 'react';
import { Loader2 } from 'lucide-react';
import { PosProvider, usePos } from './context/PosContext';
import { IphoneLoginScreen } from './components/IphoneLoginScreen';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardPage } from './pages/DashboardPage';
import { PosPage } from './pages/PosPage';
import { ProductsPage } from './pages/ProductsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { StockPage } from './pages/StockPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { CashFlowPage } from './pages/CashFlowPage';
import { ReportsPage } from './pages/ReportsPage';
import { CustomersPage } from './pages/CustomersPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { SettingsPage } from './pages/SettingsPage';
import { ProductModal } from './components/ProductModal';
import { ReceiptModal } from './components/ReceiptModal';
import { AiCerdasDrawer } from './components/AiCerdasDrawer';
import { ToastContainer } from './components/ToastContainer';
import { MASCOT_URL } from './config/seedData';

const AppShell: React.FC = () => {
  const { currentUser, authLoading, activePage, setAiDrawerOpen, aiDrawerOpen } = usePos();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,#0A2E8A_0%,#04133D_70%)] text-white flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-[#00E5FF]" />
        <span className="text-xs text-blue-100">Menyiapkan sistem kasir Keranjang Pintar...</span>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <IphoneLoginScreen />
        <ToastContainer />
      </>
    );
  }

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'pos':
        return <PosPage />;
      case 'products':
        return <ProductsPage />;
      case 'categories':
        return <CategoriesPage />;
      case 'stock':
        return <StockPage />;
      case 'suppliers':
        return <SuppliersPage />;
      case 'purchases':
        return <PurchasesPage />;
      case 'transactions':
        return <TransactionsPage />;
      case 'cashflow':
        return <CashFlowPage />;
      case 'reports':
        return <ReportsPage />;
      case 'customers':
        return <CustomersPage />;
      case 'expenses':
        return <ExpensesPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <>
      <div className="min-h-screen flex bg-[#F0F5FF] dark:bg-[#040C24] text-slate-900 dark:text-slate-100 app-shell-root">
        <Sidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <TopBar />
          <main className="flex-1 p-4 lg:p-7 max-w-[1440px] w-full mx-auto">
            {renderPage()}
          </main>
        </div>

        {!aiDrawerOpen && (
          <button
            onClick={() => setAiDrawerOpen(true)}
            className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 pl-1.5 pr-4 py-1.5 rounded-full bg-gradient-to-r from-[#062473] via-[#0044CC] to-[#062473] hover:brightness-110 text-white text-[13px] font-bold shadow-[0_0_24px_rgba(0,180,255,0.45)] border-2 border-[#FFD400] transition-transform duration-150 hover:scale-[1.04] active:scale-[0.98] no-print cursor-pointer"
          >
            <img
              src={MASCOT_URL}
              alt="Maskot AI Cerdas"
              referrerPolicy="no-referrer"
              className="w-9 h-9 object-contain drop-shadow-[0_0_8px_rgba(0,229,255,0.75)] -my-1"
            />
            <span>Chat AI Cerdas</span>
          </button>
        )}
      </div>

      <ProductModal />
      <ReceiptModal />
      <AiCerdasDrawer />
      <ToastContainer />
    </>
  );
};

export default function App() {
  return (
    <PosProvider>
      <AppShell />
    </PosProvider>
  );
}
