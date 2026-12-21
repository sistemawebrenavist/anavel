import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, LogIn, ShieldCheck, User } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';

export default function LoginAdmin() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error('Informe seu e-mail administrativo e senha.');
      return;
    }
    setSubmitting(true);
    try {
      await login(email.trim(), password, 'ADMIN');
      toast.success('Acesso administrativo liberado.');
      navigate('/admin/dashboard', { replace: true });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'Credenciais administrativas inválidas.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-anavel-blueDark flex items-center justify-center p-4 relative overflow-hidden">
      <div className="w-full max-w-[440px] bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden relative">
        <div className="px-8 pt-8 pb-16">
          <div className="flex flex-col items-center mb-6">
            <img
              src="/logo-anavel.png"
              alt="ANAVEL — Portal Administrativo"
              className="w-full max-w-[260px] h-auto object-contain select-none"
              draggable={false}
            />
            <span className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-anavel-goldDark text-xs font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              Portal Super Admin · Acesso Restrito
            </span>
          </div>

          <div className="mb-5 text-center">
            <h1 className="text-xl font-extrabold text-anavel-blueDark tracking-tight">
              Acesso Administrativo
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Gestão de provedores, produtos, custos, regras e associados ANAVEL.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label htmlFor="admin-email" className="sr-only">
                E-mail do Super Admin
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="E-mail administrativo"
                  className="w-full pl-11 pr-4 py-2.5 rounded-full border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:border-anavel-blue focus:ring-2 focus:ring-anavel-blue/15 outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-password" className="sr-only">
                Senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Senha"
                  className="w-full pl-11 pr-11 py-2.5 rounded-full border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:border-anavel-blue focus:ring-2 focus:ring-anavel-blue/15 outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-anavel-blueDark"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 py-3 px-6 rounded-full bg-gradient-to-b from-[#0A4BB5] to-[#002B7A] hover:from-[#0C56CE] hover:to-[#00338D] text-white text-sm font-bold shadow-md transition-all disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span>{submitting ? 'Autenticando...' : 'Entrar no Painel Admin'}</span>
            </button>
          </form>
        </div>

        <svg
          viewBox="0 0 440 48"
          preserveAspectRatio="none"
          className="w-full h-10 absolute bottom-0 left-0 right-0 pointer-events-none select-none"
          aria-hidden="true"
        >
          <path d="M0,12 Q180,44 440,4 L440,48 L0,48 Z" fill="#FFCC00" />
          <path d="M0,16 Q160,48 440,12 L440,48 L0,48 Z" fill="#00843D" />
          <path d="M0,28 Q210,50 440,16 L440,48 L0,48 Z" fill="#002B7A" />
        </svg>
      </div>
    </div>
  );
}
