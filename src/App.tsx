import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { AppLayout } from './components/layout/AppLayout';

import Home from './pages/Home';
import Login from './pages/Login';
import Registro from './pages/Registro';
import NotFound from './pages/NotFound';
import DashboardCliente from './pages/assinante/DashboardCliente';
import CatalogoProdutos from './pages/assinante/CatalogoProdutos';
import HubConsulta from './pages/assinante/HubConsulta';
import RelatorioConsumo from './pages/assinante/RelatorioConsumo';
import MinhaAssinatura from './pages/assinante/MinhaAssinatura';
import GerenciarApi from './pages/assinante/GerenciarApi';
import PortalDevDocs from './pages/assinante/PortalDevDocs';
import ConfiguracoesCliente from './pages/assinante/ConfiguracoesCliente';

import DashboardAdmin from './pages/admin/DashboardAdmin';
import GerenciarProvedores from './pages/admin/GerenciarProvedores';
import GerenciarProdutos from './pages/admin/GerenciarProdutos';
import GerenciarCategorias from './pages/admin/GerenciarCategorias';
import GerenciarRegras from './pages/admin/GerenciarRegras';
import GerenciarClientes from './pages/admin/GerenciarClientes';
import TabelaPrecosAdmin from './pages/admin/TabelaPrecosAdmin';
import LogsApi from './pages/admin/LogsApi';
import ConfiguracoesAdmin from './pages/admin/ConfiguracoesAdmin';

const UnifiedDashboard: React.FC = () => {
  const { user } = useAuth();
  return user?.isSuperAdmin ? <DashboardAdmin /> : <DashboardCliente />;
};

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-anavel-bg flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-anavel-blue border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

const SuperAdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.isSuperAdmin) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/registro" element={<Registro />} />
        <Route path="/admin/login" element={<Navigate to="/login" replace />} />
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />

        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<UnifiedDashboard />} />
          <Route path="/painel" element={<Navigate to="/dashboard" replace />} />

          {/* Portal do Associado (mesma estrutura do Renacred) */}
          <Route path="/produtos" element={<CatalogoProdutos />} />
          <Route path="/catalogo" element={<Navigate to="/produtos" replace />} />
          <Route path="/consultar" element={<HubConsulta />} />
          <Route path="/relatorio-consumo" element={<RelatorioConsumo />} />
          <Route path="/extrato" element={<RelatorioConsumo />} />
          <Route path="/minha-assinatura" element={<MinhaAssinatura />} />
          <Route path="/pagamento/sucesso" element={<Navigate to="/minha-assinatura?paid=true" replace />} />
          <Route path="/api-keys" element={<GerenciarApi />} />
          <Route path="/docs" element={<PortalDevDocs />} />
          <Route path="/configuracoes" element={<ConfiguracoesCliente />} />

          {/* Painel Admin Modular (SuperAdmin) */}
          <Route path="/admin/dashboard" element={<SuperAdminRoute><DashboardAdmin /></SuperAdminRoute>} />
          <Route path="/admin/provedores" element={<SuperAdminRoute><GerenciarProvedores /></SuperAdminRoute>} />
          <Route path="/admin/produtos" element={<SuperAdminRoute><GerenciarProdutos /></SuperAdminRoute>} />
          <Route path="/admin/tabela-precos" element={<SuperAdminRoute><TabelaPrecosAdmin /></SuperAdminRoute>} />
          <Route path="/admin/categorias" element={<SuperAdminRoute><GerenciarCategorias /></SuperAdminRoute>} />
          <Route path="/admin/regras" element={<SuperAdminRoute><GerenciarRegras /></SuperAdminRoute>} />
          <Route path="/admin/clientes" element={<SuperAdminRoute><GerenciarClientes /></SuperAdminRoute>} />
          <Route path="/admin/logs" element={<SuperAdminRoute><LogsApi /></SuperAdminRoute>} />
          <Route path="/admin/configuracoes" element={<SuperAdminRoute><ConfiguracoesAdmin /></SuperAdminRoute>} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
