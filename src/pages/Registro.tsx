import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Database,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  MailCheck,
  Phone,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../services/api';
import { usePublicConfig } from '../hooks/usePublicConfig';

function formatCNPJ(value: string): string {
  const n = value.replace(/\D/g, '').slice(0, 14);
  if (n.length <= 2) return n;
  if (n.length <= 5) return `${n.slice(0, 2)}.${n.slice(2)}`;
  if (n.length <= 8) return `${n.slice(0, 2)}.${n.slice(2, 5)}.${n.slice(5)}`;
  if (n.length <= 12) return `${n.slice(0, 2)}.${n.slice(2, 5)}.${n.slice(5, 8)}/${n.slice(8)}`;
  return `${n.slice(0, 2)}.${n.slice(2, 5)}.${n.slice(5, 8)}/${n.slice(8, 12)}-${n.slice(12, 14)}`;
}

function formatPhone(value: string): string {
  const n = value.replace(/\D/g, '').slice(0, 11);
  if (n.length <= 2) return n;
  if (n.length <= 6) return `(${n.slice(0, 2)}) ${n.slice(2)}`;
  if (n.length <= 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7, 11)}`;
}

function validarDigitosCNPJ(cnpj: string): boolean {
  const clean = cnpj.replace(/\D/g, '');
  if (clean.length !== 14 || /^(\d)\1{13}$/.test(clean)) return false;

  const calc = (base: string, weights: number[]) => {
    const sum = base.split('').reduce((acc, d, idx) => acc + parseInt(d, 10) * weights[idx], 0);
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };

  const d1 = calc(clean.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calc(clean.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d1 === parseInt(clean[12], 10) && d2 === parseInt(clean[13], 10);
}

export default function Registro() {
  const navigate = useNavigate();
  const publicCfg = usePublicConfig();
  const trialDays = Number(publicCfg.trial_days || 0);
  const [loadingCNPJ, setLoadingCNPJ] = useState(false);
  const [loadingSubmit, setLoadingSubmit] = useState(false);
  const [cnpjValidated, setCnpjValidated] = useState(false);
  const [isEligible, setIsEligible] = useState(false);
  const [isApprovedAutomatic, setIsApprovedAutomatic] = useState(false);
  const [isPendingApproval, setIsPendingApproval] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [cnpjInfo, setCnpjInfo] = useState<any>(null);

  const [formData, setFormData] = useState({
    cnpj: '',
    razaoSocial: '',
    nomeFantasia: '',
    cidade: '',
    estado: '',
    email: '',
    whatsapp: '',
    password: '',
    confirmPassword: '',
  });

  const handleCNPJChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCNPJ(e.target.value);
    setFormData((prev) => ({ ...prev, cnpj: formatted }));

    const digits = formatted.replace(/\D/g, '');
    if (digits.length === 14) {
      if (!validarDigitosCNPJ(digits)) {
        toast.error('CNPJ inválido. Verifique os números informados.');
        return;
      }

      setLoadingCNPJ(true);
      try {
        const { data } = await api.get(`/api/auth/cnpj/${digits}`);
        if (data?.success && data.data) {
          const info = data.data;
          setCnpjInfo(info);
          setCnpjValidated(true);
          setIsEligible(Boolean(info.elegivelAutoAprovacao));
          setFormData((prev) => ({
            ...prev,
            razaoSocial: info.razaoSocial || prev.razaoSocial,
            nomeFantasia: info.nomeFantasia || prev.nomeFantasia,
            cidade: info.cidade || prev.cidade,
            estado: info.estado || prev.estado,
            whatsapp: info.telefone && !prev.whatsapp ? formatPhone(info.telefone) : prev.whatsapp,
          }));
          if (info.elegivelAutoAprovacao) {
            toast.success(`Empresa identificada: ${info.razaoSocial}`);
          } else {
            toast.info('Empresa identificada. Seu cadastro passará por validação da equipe.');
          }
        }
      } catch (err: any) {
        toast.error(err?.response?.data?.message || 'Não foi possível consultar este CNPJ no momento.');
      } finally {
        setLoadingCNPJ(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cnpjValidated) {
      toast.error('Informe um CNPJ válido para identificar sua empresa.');
      return;
    }
    if (isEligible) {
      if (formData.password.length < 6) {
        toast.error('A senha deve ter no mínimo 6 caracteres.');
        return;
      }
      if (formData.password !== formData.confirmPassword) {
        toast.error('As senhas não coincidem.');
        return;
      }
    }

    setLoadingSubmit(true);
    try {
      const { data } = await api.post('/api/auth/register-trial', {
        cnpjCpf: formData.cnpj.replace(/\D/g, ''),
        razaoSocial: formData.razaoSocial,
        nomeFantasia: formData.nomeFantasia,
        cidade: formData.cidade,
        estado: formData.estado,
        email: formData.email,
        telefone: formData.whatsapp,
        password: isEligible ? formData.password : undefined,
        elegivelAutoAprovacao: isEligible,
      });

      if (data?.success) {
        if (data.aprovadoAutomaticamente) {
          setIsApprovedAutomatic(true);
          toast.success('Conta criada com sucesso! Redirecionando para o login...');
          setTimeout(() => navigate('/login'), 3000);
        } else {
          setIsPendingApproval(true);
          toast.info('Solicitação enviada para análise!');
        }
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao criar conta. Tente novamente.');
    } finally {
      setLoadingSubmit(false);
    }
  };

  if (isApprovedAutomatic) {
    return (
      <div className="min-h-screen flex items-center justify-center relative p-4 bg-anavel-blueDark">
        <img
          src="/foto-login.jpg"
          alt="Fundo ANAVEL"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
        />
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 relative z-10 text-center">
          <div className="w-20 h-20 bg-anavel-greenSoft rounded-full flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 className="w-12 h-12 text-anavel-green" />
          </div>
          <h2 className="text-2xl font-extrabold text-anavel-blueDark mb-2">Cadastro Concluído!</h2>
          <p className="text-slate-600 mb-5 text-sm">
            Sua conta foi <strong>criada e ativada</strong> com sucesso!
          </p>
          <div className="bg-anavel-greenSoft border border-green-200 rounded-2xl p-4 mb-6 text-left">
            <p className="text-xs font-bold text-anavel-green uppercase mb-2">Benefícios Liberados</p>
            <ul className="text-xs text-slate-700 space-y-1.5">
              <li>
                •{' '}
                {trialDays > 0 ? (
                  <>
                    <strong>{trialDays} dias</strong> de teste grátis na base interna compartilhada
                  </>
                ) : (
                  'Acesso liberado à base interna compartilhada'
                )}
              </li>
              <li>• Acesso ao Portal do Associado ANAVEL</li>
              <li>• Consultas a preço de custo para associados</li>
            </ul>
          </div>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="w-full py-3 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-sm font-bold"
          >
            Ir para Login Agora
          </button>
        </div>
      </div>
    );
  }

  if (isPendingApproval) {
    return (
      <div className="min-h-screen flex items-center justify-center relative p-4 bg-anavel-blueDark">
        <img
          src="/foto-login.jpg"
          alt="Fundo ANAVEL"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
        />
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 relative z-10 text-center">
          <div className="w-20 h-20 bg-anavel-blueSoft rounded-full flex items-center justify-center mx-auto mb-5">
            <Clock className="w-10 h-10 text-anavel-blue" />
          </div>
          <h2 className="text-2xl font-extrabold text-anavel-blueDark mb-2">Solicitação em Análise</h2>
          <p className="text-slate-600 mb-5 text-sm">
            Recebemos seu cadastro! Nossa equipe validará seu CNPJ e CNAE em até <strong>24 horas</strong>.
          </p>
          <div className="bg-anavel-blueSoft border border-blue-200 rounded-2xl p-4 mb-6 text-left">
            <p className="text-xs font-bold text-anavel-blue uppercase mb-2 flex items-center gap-1.5">
              <MailCheck className="w-4 h-4" /> Próximos Passos
            </p>
            <ul className="text-xs text-slate-700 space-y-1.5">
              <li>• Nossa equipe confirma a atuação da empresa no segmento automotivo.</li>
              <li>• Assim que aprovado, você receberá confirmação no e-mail cadastrado.</li>
            </ul>
          </div>
          <Link
            to="/"
            className="block w-full py-3 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-sm font-bold"
          >
            Voltar ao Início
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center relative p-4 bg-anavel-blueDark">
      {/* Background */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        <div className="absolute inset-0 bg-[#001D54]/80 z-10" />
        <img src="/foto-login.jpg" alt="Background ANAVEL" className="w-full h-full object-cover" />
      </div>

      {/* Container Split Layout (mesmo layout do InfoSinistros com Design System ANAVEL) */}
      <div className="w-full max-w-5xl bg-white rounded-[2rem] shadow-2xl overflow-hidden relative z-20 flex flex-col lg:flex-row">
        {/* Painel Esquerdo: Branding ANAVEL */}
        <div className="lg:w-[42%] bg-anavel-blueDark p-6 lg:p-8 text-white flex flex-col justify-between relative overflow-hidden">
          <div className="relative z-10 space-y-4">
            <Link to="/" className="flex justify-center bg-white rounded-2xl p-3">
              <img src="/logo-anavel.png" alt="ANAVEL" className="h-12 w-auto object-contain" />
            </Link>

            <h2 className="text-xl font-extrabold leading-tight text-center pt-2">
              A união dos <span className="text-anavel-gold">revendedores de veículos</span> de todo o Brasil.
            </h2>

            <div className="bg-white/10 backdrop-blur-md rounded-xl p-3.5 border border-white/15 flex items-start gap-3">
              <div className="w-9 h-9 bg-anavel-green rounded-full flex items-center justify-center shrink-0">
                <Database className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-white">Banco de Dados Compartilhado</h3>
                <p className="text-[11px] text-blue-100 leading-snug mt-0.5">
                  {trialDays > 0
                    ? `Teste grátis durante ${trialDays} dias na base interna compartilhada entre associados.`
                    : 'Acesso à base interna compartilhada entre associados ANAVEL.'}
                </p>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md rounded-xl p-3.5 border border-white/15 flex items-start gap-3">
              <div className="w-9 h-9 bg-anavel-green rounded-full flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-white">Segurança nas Negociações</h3>
                <p className="text-[11px] text-blue-100 leading-snug mt-0.5">
                  Relatórios estruturados com hash de autenticidade e QR Code verificável.
                </p>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md rounded-xl p-3.5 border border-white/15 flex items-start gap-3">
              <div className="w-9 h-9 bg-anavel-green rounded-full flex items-center justify-center shrink-0">
                <Search className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-white">Consultas a Preço de Custo</h3>
                <p className="text-[11px] text-blue-100 leading-snug mt-0.5">
                  Compra direta em volume para todos os associados ANAVEL.
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-6 pt-3 border-t border-white/10 text-[10px] text-blue-200/80 text-center">
            © {new Date().getFullYear()} ANAVEL
            {publicCfg.company_legal_name ? ` · ${publicCfg.company_legal_name}` : ''}
          </div>
        </div>

        {/* Painel Direito: Formulário com Identificação Automática de CNPJ */}
        <div className="flex-1 p-6 lg:p-8 bg-white">
          <div className="mb-5">
            <h1 className="text-2xl font-extrabold text-anavel-blueDark">Comece Agora</h1>
            <p className="text-xs text-slate-500 mt-1">
              Informe o CNPJ da sua empresa abaixo para identificar seus dados e liberar seu acesso grátis.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* CNPJ com mascaramento e identificação automática */}
            <div>
              <label htmlFor="cnpj" className="block text-xs font-bold text-anavel-blueDark mb-1">
                CNPJ da Empresa *
              </label>
              <div className="relative">
                <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  id="cnpj"
                  type="text"
                  placeholder="00.000.000/0000-00"
                  value={formData.cnpj}
                  onChange={handleCNPJChange}
                  maxLength={18}
                  disabled={cnpjValidated || loadingCNPJ || loadingSubmit}
                  readOnly={cnpjValidated}
                  autoFocus
                  required
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:border-anavel-blue focus:ring-2 focus:ring-anavel-blue/15 outline-none disabled:bg-slate-100"
                />
                {loadingCNPJ && (
                  <Loader2 className="w-4 h-4 text-anavel-blue animate-spin absolute right-3.5 top-1/2 -translate-y-1/2" />
                )}
              </div>

              {/* Card de Empresa Identificada */}
              {cnpjValidated && (
                <div
                  className={`mt-2.5 p-3.5 rounded-xl border flex items-start gap-3 ${
                    isEligible
                      ? 'bg-anavel-greenSoft border-green-200'
                      : 'bg-amber-50 border-amber-200'
                  }`}
                >
                  {isEligible ? (
                    <CheckCircle2 className="w-5 h-5 text-anavel-green shrink-0 mt-0.5" />
                  ) : (
                    <Clock className="w-5 h-5 text-anavel-goldDark shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1 text-xs">
                    <p
                      className={`font-bold uppercase tracking-wider text-[11px] ${
                        isEligible ? 'text-anavel-green' : 'text-anavel-goldDark'
                      }`}
                    >
                      {isEligible ? 'Empresa Identificada — Aprovação Imediata' : 'Empresa Identificada — Em Análise'}
                    </p>
                    <p className="font-bold text-slate-900 mt-0.5">{formData.razaoSocial}</p>
                    {(formData.cidade || cnpjInfo?.cnaeDescricao) && (
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        {formData.cidade && formData.estado ? `${formData.cidade}/${formData.estado}` : ''}
                        {cnpjInfo?.cnaeDescricao ? ` · ${cnpjInfo.cnaeDescricao}` : ''}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setCnpjValidated(false);
                        setCnpjInfo(null);
                        setIsEligible(false);
                        setFormData((f) => ({
                          ...f,
                          cnpj: '',
                          razaoSocial: '',
                          nomeFantasia: '',
                          cidade: '',
                          estado: '',
                        }));
                      }}
                      className="text-[11px] font-bold underline text-anavel-blue mt-1.5"
                    >
                      Alterar CNPJ
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="email" className="block text-xs font-bold text-anavel-blueDark mb-1">
                  E-mail Corporativo *
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    id="email"
                    type="email"
                    placeholder="contato@sualoja.com.br"
                    value={formData.email}
                    onChange={(e) => setFormData((f) => ({ ...f, email: e.target.value }))}
                    required
                    className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:border-anavel-blue outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="whatsapp" className="block text-xs font-bold text-anavel-blueDark mb-1">
                  WhatsApp de Contato *
                </label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    id="whatsapp"
                    type="text"
                    placeholder="(00) 00000-0000"
                    value={formData.whatsapp}
                    onChange={(e) => setFormData((f) => ({ ...f, whatsapp: formatPhone(e.target.value) }))}
                    maxLength={15}
                    required
                    className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:border-anavel-blue outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Senha apenas quando elegível para aprovação imediata */}
            {cnpjValidated && isEligible && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="password" className="block text-xs font-bold text-anavel-blueDark mb-1">
                    Senha de Acesso *
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Mínimo 6 caracteres"
                      value={formData.password}
                      onChange={(e) => setFormData((f) => ({ ...f, password: e.target.value }))}
                      minLength={6}
                      required
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-anavel-blue outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-anavel-blue"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="confirmPassword" className="block text-xs font-bold text-anavel-blueDark mb-1">
                    Confirmar Senha *
                  </label>
                  <div className="relative">
                    <input
                      id="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      placeholder="Repita a senha"
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData((f) => ({ ...f, confirmPassword: e.target.value }))}
                      minLength={6}
                      required
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-anavel-blue outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-anavel-blue"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {cnpjValidated && !isEligible && (
              <div className="p-3.5 rounded-xl bg-anavel-blueSoft border border-blue-200 flex items-start gap-2.5 text-xs text-slate-700">
                <MailCheck className="w-4 h-4 text-anavel-blue shrink-0 mt-0.5" />
                <p>
                  Após a validação do seu CNPJ pela equipe ANAVEL, você receberá as instruções de acesso no e-mail informado.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={loadingSubmit || !cnpjValidated}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-6 rounded-xl bg-gradient-to-b from-[#169C43] to-[#006B31] hover:from-[#18AE4B] hover:to-[#007B38] text-white text-sm font-bold shadow-md transition-all disabled:opacity-50"
            >
              <span>
                {loadingSubmit
                  ? 'Processando...'
                  : isEligible
                  ? trialDays > 0
                    ? `Criar Conta Grátis (${trialDays} dias)`
                    : 'Criar Conta Grátis'
                  : 'Enviar Solicitação para Análise'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <p className="text-center text-xs text-slate-500 pt-1">
              Já é associado?{' '}
              <Link to="/login" className="font-bold text-anavel-blue hover:underline">
                Entrar na Área do Associado
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
