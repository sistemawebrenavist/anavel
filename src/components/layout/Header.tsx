import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Menu, PlusCircle, ShieldCheck, Wallet, CalendarClock } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../utils/masks';
import { api } from '../../services/api';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

interface HeaderProps {
  onOpenMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMenu }) => {
  const { user } = useAuth();
  const [openNotif, setOpenNotif] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    api
      .get('/api/notifications')
      .then(({ data }) => {
        if (data?.success) {
          setUnreadCount(data.unreadCount || 0);
          setNotifications(data.notifications || []);
        }
      })
      .catch(() => {});
  }, []);

  const handleOpenNotifications = async () => {
    const next = !openNotif;
    setOpenNotif(next);
    if (next && unreadCount > 0) {
      await api.post('/api/notifications/read-all').catch(() => {});
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    }
  };

  const company = user?.company;
  const isSuperAdmin = !!user?.isSuperAdmin;

  return (
    <header className="h-16 bg-white border-b border-anavel-border px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20 print:hidden">
      <div className="flex items-center gap-3 min-w-0">
        {onOpenMenu && (
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Abrir menu de navegação"
            className="lg:hidden p-2 rounded-xl border border-anavel-border text-slate-600 hover:bg-slate-50 transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="min-w-0">
          <p className="text-xs font-semibold text-anavel-blueDark truncate">
            {company?.nomeFantasia || company?.razaoSocial || 'ANAVEL'}
          </p>
          <p className="text-[11px] text-slate-500 truncate">
            {company?.cidade && company?.estado
              ? `${company.cidade}/${company.estado}`
              : 'Associação Nacional dos Revendedores de Veículos'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Badge Financeiro de Saldo / Ciclo (sem valores hardcoded quando não definido) */}
        {isSuperAdmin || company?.isUnlimited ? (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-anavel-goldDark text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Conta Matriz · Super Admin</span>
          </div>
        ) : company?.accountType === 'PRE_PAID' ? (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-anavel-greenSoft border border-green-200 text-anavel-green text-xs font-semibold font-mono tabular-nums">
              <Wallet className="w-3.5 h-3.5" />
              <span>Saldo: {formatCurrency(company.creditsBalance)}</span>
            </div>
            <Link
              to="/minha-assinatura"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-anavel-green text-white text-xs font-semibold hover:bg-anavel-greenHover transition-colors"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Recarregar Pix</span>
            </Link>
          </div>
        ) : company?.accountType === 'TRIAL' ? (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-anavel-blueSoft border border-blue-200 text-anavel-blue text-xs font-semibold">
            <CalendarClock className="w-3.5 h-3.5" />
            <span>Período de Teste (Base Interna)</span>
          </div>
        ) : company?.accountType === 'POST_PAID' ? (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-anavel-blueSoft border border-blue-200 text-anavel-blue text-xs font-semibold font-mono tabular-nums">
            <CalendarClock className="w-3.5 h-3.5" />
            <span>
              Pós-pago{company.billingDueDate ? ` · Venc. dia ${company.billingDueDate}` : ''}
            </span>
          </div>
        ) : null}

        {/* Central de Notificações Interna */}
        <div className="relative">
          <button
            type="button"
            onClick={handleOpenNotifications}
            aria-label="Notificações"
            className="relative p-2 rounded-xl border border-anavel-border text-slate-600 hover:bg-slate-50 transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-anavel-green text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {openNotif && (
            <div className="absolute right-0 mt-2 w-80 bg-white border border-anavel-border rounded-2xl shadow-lg p-3 z-30 animate-scale-in">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-800">Notificações</span>
                <span className="text-[11px] text-slate-400">{notifications.length} registro(s)</span>
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">Nenhuma notificação no momento.</p>
              ) : (
                <ul className="space-y-2 max-h-64 overflow-y-auto">
                  {notifications.map((n) => (
                    <li key={n.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-xs font-semibold text-slate-800">{n.title}</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">{n.message}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
