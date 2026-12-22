import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { useAuth } from '../../contexts/AuthContext';

export const AppLayout: React.FC = () => {
  const { user, isImpersonating, stopImpersonation } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-anavel-bg flex">
      <Sidebar open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        {isImpersonating && (
          <div className="bg-amber-500 text-white px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold print:hidden">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                Modo Visualização: acessando o portal como{' '}
                <strong>{user?.company?.razaoSocial || user?.name}</strong> ({user?.email}).
              </span>
            </div>
            <button
              type="button"
              onClick={stopImpersonation}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white text-amber-900 font-bold hover:bg-amber-50 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar para SuperAdmin
            </button>
          </div>
        )}
        <Header onOpenMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
