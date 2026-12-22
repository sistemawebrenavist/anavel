import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutGrid,
  Search,
  KeyRound,
  FileCode2,
  ShieldCheck,
  Users,
  Activity,
  LayoutDashboard,
  Settings,
  CreditCard,
  LogOut,
  FileSpreadsheet,
  Plug,
  Package,
  SlidersHorizontal,
  FolderTree,
  Coins,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { AnavelLogo } from '../ui/AnavelLogo';

interface SidebarLink {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface SidebarProps {
  open?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ open = false, onClose }) => {
  const { user, logout } = useAuth();
  const isSuperAdmin = !!user?.isSuperAdmin;

  const queryLinks: SidebarLink[] = [
    { to: '/produtos', label: 'Catálogo de Produtos', icon: LayoutGrid },
    { to: '/consultar', label: 'Nova Consulta', icon: Search },
  ];

  const adminManagementLinks: SidebarLink[] = [
    { to: '/admin/provedores', label: 'Provedores & APIs', icon: Plug },
    { to: '/admin/produtos', label: 'Produtos & Custos', icon: Package },
    { to: '/admin/tabela-precos', label: 'Tabela de Preços', icon: Coins },
    { to: '/admin/categorias', label: 'Categorias', icon: FolderTree },
    { to: '/admin/regras', label: 'Regras do Sistema', icon: SlidersHorizontal },
    { to: '/admin/clientes', label: 'Associados & Tarifas', icon: Users },
    { to: '/admin/logs', label: 'Auditoria de API', icon: Activity },
    { to: '/admin/configuracoes', label: 'Configurações', icon: Settings },
  ];

  const clientManagementLinks: SidebarLink[] = [
    { to: '/relatorio-consumo', label: 'Relatório de Consumo', icon: FileSpreadsheet },
    { to: '/minha-assinatura', label: 'Minha Assinatura', icon: CreditCard },
    { to: '/api-keys', label: 'Chaves de Acesso', icon: KeyRound },
    { to: '/docs', label: 'Guia de Integração', icon: FileCode2 },
    { to: '/configuracoes', label: 'Configurações', icon: Settings },
  ];

  const managementLinks = isSuperAdmin ? adminManagementLinks : clientManagementLinks;
  const sectionTitle = isSuperAdmin ? 'Portal de Gestão' : 'Portal do Associado';

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
      isActive
        ? isSuperAdmin
          ? 'bg-amber-50 text-anavel-goldDark font-semibold border border-amber-200/80'
          : 'bg-anavel-blueSoft text-anavel-blue font-semibold border border-blue-200/70'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <>
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden print:hidden"
          aria-hidden="true"
        />
      )}
      <aside
        aria-label="Navegação principal"
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-anavel-border flex flex-col h-screen select-none print:hidden shrink-0 transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:translate-x-0 ${
          open ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        {/* Topo com Logo Transparente ANAVEL */}
        <div className="px-5 py-5 border-b border-slate-100 flex items-center justify-center relative">
          <AnavelLogo size="md" />
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar menu"
              className="lg:hidden absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-anavel-green via-anavel-gold to-anavel-blue" />
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {/* Visão Geral */}
          <div>
            <p className="px-3 text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center">
              {isSuperAdmin && <ShieldCheck className="w-3.5 h-3.5 mr-1 text-anavel-goldDark" />}
              {sectionTitle}
            </p>
            <NavLink
              to={isSuperAdmin ? '/admin/dashboard' : '/dashboard'}
              onClick={onClose}
              className={navClass}
            >
              <LayoutDashboard className="w-4 h-4 mr-3 shrink-0" />
              <span>Visão Geral</span>
            </NavLink>
          </div>

          {/* Consultas */}
          <div>
            <p className="px-3 text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
              Consultas & Base Compartilhada
            </p>
            <nav className="space-y-1">
              {queryLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink key={item.to} to={item.to} onClick={onClose} className={navClass}>
                    <Icon className="w-4 h-4 mr-3 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* Gestão / Conta */}
          <div>
            <p className="px-3 text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
              {isSuperAdmin ? 'Motor Modular & Operação' : 'Conta & Integração B2B'}
            </p>
            <nav className="space-y-1">
              {managementLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink key={item.to} to={item.to} onClick={onClose} className={navClass}>
                    <Icon className="w-4 h-4 mr-3 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Rodapé Usuário */}
        <div className="p-3 border-t border-slate-100 bg-slate-50/70">
          <div className="px-2 py-1.5 mb-2">
            <p className="text-xs font-semibold text-slate-800 truncate">{user?.name}</p>
            <p className="text-[11px] text-slate-500 truncate">
              {isSuperAdmin ? 'Super Admin · ANAVEL' : user?.company?.nomeFantasia || user?.company?.razaoSocial}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair da conta</span>
          </button>
        </div>
      </aside>
    </>
  );
};
