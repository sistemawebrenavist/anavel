import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, LogIn } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { AnavelLogo } from '../components/ui/AnavelLogo';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error('Informe seu e-mail e senha para entrar.');
      return;
    }
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      toast.success('Acesso liberado.');
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'Não foi possível autenticar.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-anavel-bg flex flex-col lg:flex-row">
      {/* Coluna Esquerda: Formulário de Acesso (Layout Renacred + Identidade ANAVEL) */}
      <div className="w-full lg:w-[460px] bg-white border-r border-anavel-border flex flex-col justify-between p-8 lg:p-10 relative">
        <div>
          <div className="mb-8 flex justify-center lg:justify-start">
            <AnavelLogo size="lg" />
          </div>

          <h1 className="text-2xl font-extrabold text-anavel-blueDark tracking-tight">
            Acesse sua conta
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 mb-7">
            Consulte relatórios, histórico de veículos e acompanhe seu consumo no portal da associação.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Login ou e-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seuemail@empresa.com.br"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:border-anavel-blue focus:ring-2 focus:ring-anavel-blue/15 outline-none transition-colors"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Digite sua senha"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:border-anavel-blue focus:ring-2 focus:ring-anavel-blue/15 outline-none transition-colors"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-sm font-bold transition-colors disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span>{submitting ? 'Entrando...' : 'Entrar'}</span>
            </button>
          </form>
        </div>

        <div className="pt-8 mt-8 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
          <p className="font-semibold text-slate-700">
            ANAVEL — Associação Nacional dos Revendedores de Veículos
          </p>
          <p>Operado por Godway Tecnologia LTDA · CNPJ 64.267.984/0001-54</p>
          <p>Suporte: anavel@godway.com.br · (41) 99716-5661</p>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-anavel-green via-anavel-gold to-anavel-blue" />
      </div>

      {/* Coluna Direita: Foto Oficial da Tela de Login ANAVEL */}
      <div className="hidden lg:block flex-1 relative bg-anavel-blueDark overflow-hidden">
        <img
          src="/foto-login.png"
          alt="Associado ANAVEL consultando relatório veicular no banco de dados compartilhado"
          className="w-full h-full object-cover object-center select-none"
          draggable={false}
        />
      </div>
    </div>
  );
}
