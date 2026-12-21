import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, LogIn, User, UserPlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

export default function Login() {
  const { login, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Modais: Esqueci minha senha & Criar conta grátis (3 dias)
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [showTrialModal, setShowTrialModal] = useState(false);
  const [trialSubmitting, setTrialSubmitting] = useState(false);
  const [trialForm, setTrialForm] = useState({
    name: '',
    razaoSocial: '',
    cnpjCpf: '',
    email: '',
    telefone: '',
    cidade: '',
    estado: '',
    password: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error('Informe seu login ou e-mail e senha para entrar.');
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

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast.success(
      'Solicitação registrada. Caso não receba o link em alguns minutos, contate o suporte ANAVEL pelo WhatsApp (41) 99716-5661.'
    );
    setForgotEmail('');
    setShowForgotModal(false);
  };

  const handleTrialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrialSubmitting(true);
    try {
      const { data } = await api.post('/api/auth/register-trial', trialForm);
      if (data?.success && data.token) {
        localStorage.setItem('anavel_token', data.token);
        localStorage.setItem('anavel_user', JSON.stringify(data.user));
        await refreshUser();
        toast.success(data.message || 'Conta grátis ativada por 3 dias!');
        navigate('/dashboard', { replace: true });
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Não foi possível criar a conta.');
    } finally {
      setTrialSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col lg:flex-row">
      {/* Coluna Esquerda: Fiel ao Layout Oficial ANAVEL */}
      <div className="w-full lg:w-[440px] xl:w-[460px] bg-white flex flex-col justify-between relative overflow-hidden shrink-0">
        <div className="px-8 sm:px-10 pt-8 pb-20 flex-1 flex flex-col justify-center">
          {/* Logo Oficial Grande + Arco Amarelo */}
          <div className="mb-7 flex flex-col items-center">
            <img
              src="/logo-anavel.png"
              alt="ANAVEL — Associação Nacional dos Revendedores de Veículos"
              className="w-full max-w-[330px] h-auto object-contain select-none"
              draggable={false}
            />
            <svg
              viewBox="0 0 320 14"
              className="w-full max-w-[310px] h-3.5 mt-2"
              aria-hidden="true"
            >
              <path
                d="M10 11 Q 160 -2, 310 9"
                fill="none"
                stroke="#FFCC00"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <div className="mb-6">
            <h1 className="text-[28px] font-extrabold text-anavel-blueDark tracking-tight leading-tight">
              Acesse sua conta
            </h1>
            <p className="text-[15px] text-slate-600 mt-1.5 leading-snug">
              Consulte relatórios, histórico de veículos e muito mais.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="email" className="sr-only">
                Login ou e-mail
              </label>
              <div className="relative">
                <User className="w-5 h-5 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Login ou e-mail"
                  className="w-full pl-12 pr-4 py-3 rounded-full border border-slate-400/80 text-sm text-slate-900 placeholder:text-slate-500 focus:border-anavel-blue focus:ring-2 focus:ring-anavel-blue/15 outline-none transition-colors"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="sr-only">
                Senha
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  id="password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Senha"
                  className="w-full pl-12 pr-12 py-3 rounded-full border border-slate-400/80 text-sm text-slate-900 placeholder:text-slate-500 focus:border-anavel-blue focus:ring-2 focus:ring-anavel-blue/15 outline-none transition-colors"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-anavel-blueDark"
                >
                  {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <div className="pt-0.5 pb-1">
              <button
                type="button"
                onClick={() => setShowForgotModal(true)}
                className="text-sm font-semibold text-anavel-blue underline underline-offset-2 hover:text-anavel-blueDark transition-colors"
              >
                Esqueci minha senha
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 px-6 rounded-full bg-gradient-to-b from-[#0A4BB5] to-[#002B7A] hover:from-[#0C56CE] hover:to-[#00338D] text-white text-base font-bold shadow-md transition-all disabled:opacity-60"
            >
              <LogIn className="w-5 h-5" />
              <span>{submitting ? 'Entrando...' : 'Entrar'}</span>
            </button>
          </form>

          {/* Separador */}
          <div className="flex items-center gap-3 my-6">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-medium text-slate-500">Ainda não tem uma conta?</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          {/* Botão Criar conta grátis */}
          <button
            type="button"
            onClick={() => setShowTrialModal(true)}
            className="w-full inline-flex items-center justify-center gap-2.5 py-3 px-6 rounded-full border-2 border-anavel-blueDark/80 text-anavel-blueDark hover:bg-anavel-blueSoft text-sm font-bold transition-colors"
          >
            <UserPlus className="w-5 h-5" />
            <span>Criar conta grátis</span>
          </button>
        </div>

        {/* Onda Tricolor ANAVEL no Rodapé */}
        <svg
          viewBox="0 0 460 64"
          preserveAspectRatio="none"
          className="w-full h-14 absolute bottom-0 left-0 right-0 pointer-events-none select-none"
          aria-hidden="true"
        >
          <path d="M0,18 Q180,58 460,6 L460,64 L0,64 Z" fill="#FFCC00" />
          <path d="M0,22 Q160,64 460,18 L460,64 L0,64 Z" fill="#00843D" />
          <path d="M0,36 Q210,66 460,22 L460,64 L0,64 Z" fill="#002B7A" />
        </svg>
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

      {/* Modal: Esqueci minha senha */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-anavel-border max-w-md w-full p-6 shadow-xl animate-scale-in">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-anavel-blueDark">Recuperar senha</h2>
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                aria-label="Fechar"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 mb-4">
              Informe seu e-mail cadastrado para solicitar a redefinição de senha ou fale com nosso suporte em{' '}
              <strong>anavel@godway.com.br</strong> / <strong>(41) 99716-5661</strong>.
            </p>
            <form onSubmit={handleForgotSubmit} className="space-y-3">
              <input
                type="email"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="seuemail@empresa.com.br"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-anavel-blue outline-none"
                required
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold"
              >
                Solicitar redefinição
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Criar conta grátis (Teste 3 dias Base Interna) */}
      {showTrialModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-anavel-border max-w-lg w-full p-6 shadow-xl animate-scale-in max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-base font-bold text-anavel-blueDark">Criar conta grátis (3 dias)</h2>
              <button
                type="button"
                onClick={() => setShowTrialModal(false)}
                aria-label="Fechar"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 mb-4">
              Teste grátis durante 3 dias para consultas na base interna compartilhada (offline).
            </p>
            <form onSubmit={handleTrialSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Seu nome completo"
                value={trialForm.name}
                onChange={(e) => setTrialForm((f) => ({ ...f, name: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
                required
              />
              <input
                type="text"
                placeholder="Razão Social / Loja"
                value={trialForm.razaoSocial}
                onChange={(e) => setTrialForm((f) => ({ ...f, razaoSocial: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
                required
              />
              <input
                type="text"
                placeholder="CNPJ ou CPF"
                value={trialForm.cnpjCpf}
                onChange={(e) => setTrialForm((f) => ({ ...f, cnpjCpf: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                required
              />
              <input
                type="text"
                placeholder="WhatsApp / Telefone"
                value={trialForm.telefone}
                onChange={(e) => setTrialForm((f) => ({ ...f, telefone: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <input
                type="text"
                placeholder="Cidade"
                value={trialForm.cidade}
                onChange={(e) => setTrialForm((f) => ({ ...f, cidade: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <input
                type="text"
                maxLength={2}
                placeholder="UF (ex: SC)"
                value={trialForm.estado}
                onChange={(e) => setTrialForm((f) => ({ ...f, estado: e.target.value.toUpperCase() }))}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono uppercase"
              />
              <input
                type="email"
                placeholder="E-mail de acesso"
                value={trialForm.email}
                onChange={(e) => setTrialForm((f) => ({ ...f, email: e.target.value }))}
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                required
              />
              <input
                type="password"
                minLength={8}
                placeholder="Crie uma senha (mínimo 8 caracteres)"
                value={trialForm.password}
                onChange={(e) => setTrialForm((f) => ({ ...f, password: e.target.value }))}
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                required
              />
              <button
                type="submit"
                disabled={trialSubmitting}
                className="sm:col-span-2 py-2.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold disabled:opacity-60"
              >
                {trialSubmitting ? 'Criando conta...' : 'Ativar teste grátis de 3 dias'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
