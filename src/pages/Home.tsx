import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CalendarDays,
  Car,
  Check,
  ChevronRight,
  CloudDownload,
  Coins,
  CreditCard,
  Database,
  FileText,
  Handshake,
  Info,
  Laptop,
  MousePointerClick,
  Scale,
  Search,
  ShieldCheck,
  Store,
  Tag,
  TrendingUp,
  User,
  Users,
  Wifi,
} from 'lucide-react';
import { AnavelLogo } from '../components/ui/AnavelLogo';
import { Footer } from '../components/layout/Footer';
import { api } from '../services/api';
import { formatCurrency } from '../utils/masks';

interface PublicProduct {
  id: string;
  code: string;
  slug: string;
  name: string;
  description?: string | null;
  features: string[];
  inputType: string;
  executionMode: string;
  salePrice: number;
  category?: { name: string; slug: string } | null;
}

function getProductIcon(inputType: string, name: string) {
  const low = name.toLowerCase();
  if (low.includes('judicial') || low.includes('processo')) return Scale;
  if (inputType === 'CNPJ') return Building2;
  if (inputType === 'CPF' || inputType === 'CPF_CNPJ') return User;
  return Car;
}

export default function Home() {
  const [vitrine, setVitrine] = useState<PublicProduct[]>([]);
  const [loadingVitrine, setLoadingVitrine] = useState(true);
  const [activeSection, setActiveSection] = useState<string>('inicio');

  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => {
    e.preventDefault();
    setActiveSection(sectionId);
    const el = document.getElementById(sectionId);
    if (!el) return;
    const headerOffset = 84;
    const top = el.getBoundingClientRect().top + window.scrollY - headerOffset;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  };

  useEffect(() => {
    api
      .get('/api/consultas/vitrine')
      .then(({ data }) => {
        if (data?.success && Array.isArray(data.products)) {
          setVitrine(data.products);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingVitrine(false));
  }, []);

  return (
    <div className="min-h-screen bg-white flex flex-col scroll-smooth">
      {/* Faixa Superior Institucional */}
      <div className="bg-anavel-blueDark text-white text-xs relative overflow-hidden">
        <div
          className="hidden sm:block absolute left-0 top-0 bottom-0 w-6 bg-anavel-gold -skew-x-12 -ml-2"
          aria-hidden="true"
        />
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-2 flex flex-wrap items-center justify-center sm:justify-between gap-2 text-center">
          <p className="font-bold tracking-tight">
            <span className="text-anavel-gold">ANAVEL</span> – Associação Nacional dos Revendedores de Veículos
          </p>
          <span className="hidden md:inline text-white/30">|</span>
          <p className="text-blue-100 font-medium">
            Milhões de informações de veículos reunidas pela força dos lojistas de todo o Brasil.
          </p>
        </div>
      </div>

      {/* Navbar Principal */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-20 flex items-center justify-between gap-4">
          <Link to="/" className="shrink-0">
            <AnavelLogo size="md" />
          </Link>

          <nav aria-label="Menu institucional" className="hidden lg:flex items-center gap-6 text-sm font-semibold text-slate-800">
            {[
              { id: 'inicio', label: 'Início' },
              { id: 'associacao', label: 'A Associação' },
              { id: 'consultas', label: 'Consultas & Preços' },
              { id: 'vantagens', label: 'Vantagens' },
              { id: 'como-associar', label: 'Como se Associar' },
              { id: 'contato', label: 'Contato' },
            ].map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => scrollToSection(e, item.id)}
                className={`pb-1 transition-colors ${
                  activeSection === item.id
                    ? 'text-anavel-green border-b-2 border-anavel-green font-bold'
                    : 'hover:text-anavel-blue'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-800 shadow-xs transition-colors"
            >
              <User className="w-4 h-4 text-anavel-blue" />
              <span>Área do Associado</span>
            </Link>
            <Link
              to="/registro"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-gradient-to-b from-[#169C43] to-[#006B31] hover:from-[#18AE4B] hover:to-[#007B38] text-white text-xs sm:text-sm font-bold shadow-sm transition-all"
            >
              Associe-se à ANAVEL
            </Link>
          </div>
        </div>
      </header>

      {/* ================================================================= */}
      {/* 1. HERO PRINCIPAL                                                 */}
      {/* ================================================================= */}
      <section
        id="inicio"
        className="scroll-mt-20 relative bg-[#001D54] overflow-hidden flex items-center min-h-[590px]"
      >
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <div className="relative w-full lg:w-[68%] xl:w-[62%] h-full">
            <img
              src="/hero-anavel.jpg"
              alt="Associados ANAVEL reunidos na sala da associação"
              className="w-full h-full object-cover object-center select-none"
              draggable={false}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, #001D54 0%, rgba(0,29,84,0.85) 8%, rgba(0,29,84,0) 20%, rgba(0,29,84,0) 80%, rgba(0,29,84,0.85) 92%, #001D54 100%)',
              }}
            />
            <div
              className="absolute inset-x-0 bottom-0 h-36"
              style={{
                background: 'linear-gradient(180deg, rgba(0,29,84,0) 0%, rgba(0,29,84,0.82) 100%)',
              }}
            />
          </div>
        </div>

        <div className="relative z-10 max-w-[1440px] w-full mx-auto px-4 sm:px-8 py-8 lg:py-10 flex flex-col lg:flex-row items-center lg:items-stretch justify-between gap-8">
          <div className="w-full lg:w-[310px] xl:w-[330px] shrink-0 flex flex-col justify-center space-y-4 text-white">
            <h1 className="text-3xl xl:text-[34px] font-extrabold leading-[1.12] tracking-tight drop-shadow-sm">
              Milhões de informações de veículos{' '}
              <span className="text-anavel-gold">sinistrados grátis</span> para os associados.
            </h1>

            <p className="text-sm text-blue-100 leading-relaxed">
              A união dos revendedores de veículos do Brasil para ter informações veiculares e de crédito mais completas, seguras e com o{' '}
              <strong className="text-anavel-gold">menor preço do mercado.</strong>
            </p>

            <div className="inline-flex items-center gap-3 px-4 py-3 rounded-2xl border-2 border-anavel-gold bg-[#001D54]/90 shadow-lg">
              <Handshake className="w-8 h-8 text-anavel-gold shrink-0" />
              <div>
                <p className="text-sm font-extrabold text-anavel-gold leading-tight">
                  Compra direta na fonte
                </p>
                <p className="text-xs text-blue-100 leading-snug mt-0.5">
                  Sem distribuidores e sem intermediários.
                </p>
              </div>
            </div>
          </div>

          <div className="flex-1 flex flex-col items-center justify-end lg:min-h-[470px] pt-4 lg:pt-0">
            <Link
              to="/registro"
              className="group inline-flex items-center gap-3 px-6 py-3 rounded-full bg-gradient-to-b from-[#23B34C] to-[#00742F] hover:from-[#28C755] hover:to-[#00843D] border-2 border-white/90 text-white shadow-2xl transition-transform hover:scale-[1.02]"
            >
              <CalendarDays className="w-7 h-7 text-white shrink-0" />
              <div className="text-left leading-tight">
                <span className="block text-xl font-extrabold tracking-tight">
                  TESTE GRÁTIS
                </span>
                <span className="block text-sm font-bold text-anavel-gold">
                  Durante 3 dias
                </span>
              </div>
              <MousePointerClick className="w-5 h-5 text-white/95 shrink-0 ml-0.5" />
            </Link>

            <p className="text-[11px] text-blue-100/95 text-center mt-2.5 max-w-xs leading-snug drop-shadow">
              *Teste grátis apenas para a base interna, offline. Não contempla as consultas Essencial nem a Completa.
            </p>
          </div>

          <div className="w-full lg:w-[300px] xl:w-[320px] shrink-0 flex items-center justify-center lg:justify-end">
            <div className="w-full rounded-2xl overflow-hidden border-2 border-anavel-gold/90 bg-gradient-to-b from-[#FFFFFF] via-[#FFFDF2] to-[#FFF4B8] shadow-2xl">
              <div className="bg-gradient-to-b from-[#169C43] to-[#007332] px-4 py-2.5 text-center">
                <h2 className="text-base font-extrabold text-white tracking-tight">
                  Associe-se à ANAVEL
                </h2>
              </div>

              <ul className="p-4 space-y-3 text-slate-800 text-xs">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-anavel-green shrink-0 mt-0.5 stroke-[3]" />
                  <div>
                    <p className="font-bold text-slate-900 leading-snug">
                      Acesso a 4 modalidades de consultas tarifadas:
                    </p>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-anavel-blueDark text-white text-[11px] font-bold">
                        2 de Veículos
                      </span>
                      <span className="font-extrabold text-slate-700">+</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-anavel-blueDark text-white text-[11px] font-bold">
                        2 de Crédito
                      </span>
                    </div>
                  </div>
                </li>

                <li className="flex items-center gap-2 pt-2 border-t border-amber-200/70">
                  <Check className="w-4 h-4 text-anavel-green shrink-0 stroke-[3]" />
                  <div className="flex flex-wrap items-center gap-1.5 font-bold text-slate-900">
                    <span>Consultas a</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-anavel-blueDark text-white text-[11px] font-bold">
                      preço de custo.
                    </span>
                  </div>
                </li>

                <li className="flex items-start gap-2 pt-2 border-t border-amber-200/70">
                  <Check className="w-4 h-4 text-anavel-green shrink-0 mt-0.5 stroke-[3]" />
                  <p className="leading-snug">
                    <strong className="underline decoration-anavel-blueDark">Consultas gratuitas</strong> de veículos já pesquisados no nosso banco de dados.
                  </p>
                </li>

                <li className="flex items-start gap-2 pt-2 border-t border-amber-200/70">
                  <Check className="w-4 h-4 text-anavel-green shrink-0 mt-0.5 stroke-[3]" />
                  <p className="leading-snug">
                    <strong>Banco de dados compartilhado:</strong> mais informações e segurança para todos os associados.
                  </p>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 2. A ASSOCIAÇÃO                                                   */}
      {/* ================================================================= */}
      <section id="associacao" className="scroll-mt-20 bg-[#001D54] py-12 lg:py-14 overflow-hidden">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8 space-y-8">
          {/* Linha Superior: Texto à esquerda + Foto inteira dos 9 associados à direita (sem corte) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 text-white space-y-5">
              <div>
                <h2 className="text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight">
                  A união e a força dos{' '}
                  <span className="text-anavel-gold">revendedores de veículos</span> de todo o Brasil.
                </h2>
                <svg viewBox="0 0 280 12" className="w-60 h-3 mt-2" aria-hidden="true">
                  <path d="M4 10 Q 140 -2, 276 8" fill="none" stroke="#FFCC00" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </div>

              <div className="flex items-start gap-3.5">
                <Users className="w-9 h-9 text-anavel-gold shrink-0 mt-0.5" />
                <p className="text-sm sm:text-base text-blue-100 leading-relaxed">
                  <strong className="text-anavel-gold">Nós,</strong> proprietários e empresários do segmento de revenda de veículos, nos unimos para ter mais informação, segurança e melhores condições para o nosso negócio.
                </p>
              </div>

              <div className="flex items-start gap-3.5">
                <Handshake className="w-9 h-9 text-anavel-gold shrink-0 mt-0.5" />
                <p className="text-sm sm:text-base text-blue-100 leading-relaxed">
                  E, para informações atualizadas, contamos também com a{' '}
                  <strong className="text-anavel-gold">Consulta Oficial (Online),</strong> que acessa as bases públicas e oficiais do país.
                </p>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="relative rounded-2xl overflow-hidden shadow-2xl border border-white/15">
                <img
                  src="/associacao-anavel.jpg"
                  alt="Associados revendedores de veículos da ANAVEL"
                  className="w-full h-auto block object-cover select-none"
                  draggable={false}
                />
                <div
                  className="hidden lg:block absolute inset-y-0 left-0 w-24 pointer-events-none"
                  style={{
                    background: 'linear-gradient(90deg, rgba(0,29,84,0.85) 0%, rgba(0,29,84,0) 100%)',
                  }}
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>

          {/* Linha Inferior: Card Comparativo Bipartido (Banco Compartilhado vs Consulta Oficial) */}
          <div className="bg-white rounded-3xl shadow-2xl overflow-hidden border-2 border-white grid grid-cols-1 lg:grid-cols-2">
            {/* Lado Esquerdo: Banco Compartilhado */}
            <div className="flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200">
              <div className="bg-gradient-to-r from-[#00843D] to-[#005B28] px-6 py-4 text-white flex items-center gap-4">
                <Database className="w-10 h-10 text-anavel-gold shrink-0" />
                <div className="border-l border-white/30 pl-4">
                  <h3 className="text-lg font-extrabold leading-tight">Banco de Dados Compartilhado</h3>
                  <p className="text-sm font-bold text-anavel-gold">(Consulta Interna – Offline)</p>
                </div>
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                <ul className="space-y-2.5 text-sm text-slate-800">
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-anavel-green shrink-0 mt-1 stroke-[3]" />
                    <span>É o nosso <strong>acervo interno.</strong></span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-anavel-green shrink-0 mt-1 stroke-[3]" />
                    <span>Reúne os relatórios de consultas já realizadas por outros associados.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-anavel-green shrink-0 mt-1 stroke-[3]" />
                    <span>Ideal para consulta <strong>rápida</strong>, pesquisa histórica e <strong>comparação de informações.</strong></span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-anavel-green shrink-0 mt-1 stroke-[3]" />
                    <span><strong>Uso ilimitado e sem custo</strong> para o associado.</span>
                  </li>
                </ul>

                <div className="p-3 rounded-xl bg-anavel-greenSoft border border-green-200 flex items-start gap-2.5 text-xs text-slate-800">
                  <Info className="w-5 h-5 text-anavel-green shrink-0 mt-0.5" />
                  <p>
                    <strong className="text-anavel-green">Importante:</strong> são informações de consultas anteriores, não uma nova pesquisa em tempo real nas bases oficiais.
                  </p>
                </div>
              </div>
            </div>

            {/* Lado Direito: Consulta Oficial Online */}
            <div className="flex flex-col">
              <div className="bg-gradient-to-r from-[#0044AA] to-[#002266] px-6 py-4 text-white flex items-center gap-4">
                <Wifi className="w-10 h-10 text-white shrink-0" />
                <div className="border-l border-white/30 pl-4">
                  <h3 className="text-lg font-extrabold leading-tight">Consulta Oficial</h3>
                  <p className="text-sm font-bold text-anavel-gold">(Online – Preço de Custo)</p>
                </div>
              </div>
              <div className="p-6 flex-1">
                <ul className="space-y-3.5 text-sm text-slate-800">
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-anavel-blue shrink-0 mt-1 stroke-[3]" />
                    <span><strong>Consulta em tempo real,</strong> via integração (API) com bases e órgãos oficiais.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-anavel-blue shrink-0 mt-1 stroke-[3]" />
                    <span><strong>Traz a situação mais atual do veículo</strong> (débitos, restrições, sinistro, furto/roubo, etc.).</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-anavel-blue shrink-0 mt-1 stroke-[3]" />
                    <span><strong>Consulta paga, com preço especial para associados.</strong></span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 3. CONSULTAS & PREÇOS (100% DINÂMICO VIA BANCO DE DADOS)          */}
      {/* ================================================================= */}
      <section id="consultas" className="scroll-mt-20 bg-slate-50 pb-12">
        {/* Cabeçalho com Foto dos Carros Gerada no Nano Banana */}
        <div className="relative bg-[#001D54] overflow-hidden">
          <img
            src="/consultas-carros.jpg"
            alt="Showroom de veículos ANAVEL"
            className="absolute inset-0 w-full h-full object-cover object-right select-none"
            draggable={false}
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(90deg, #001D54 0%, #002776 38%, rgba(0,39,118,0.85) 54%, rgba(0,29,84,0.18) 78%, rgba(0,29,84,0.1) 100%)',
            }}
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-[1360px] mx-auto px-4 sm:px-8 pt-10 pb-24">
            <div className="flex items-center gap-4 max-w-2xl">
              <div className="w-16 h-16 rounded-full border-4 border-anavel-gold flex items-center justify-center shrink-0 bg-[#001D54]/60">
                <Car className="w-8 h-8 text-anavel-gold" />
              </div>
              <div>
                <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
                  Consultas & <span className="text-anavel-gold">Preços</span>
                </h2>
                <p className="text-sm sm:text-base text-blue-100 mt-1">
                  Consultas veiculares e de crédito com informações completas, seguras e a preço de custo, exclusivas para os associados da ANAVEL.
                </p>
                <svg viewBox="0 0 280 10" className="w-56 h-2.5 mt-2" aria-hidden="true">
                  <path d="M4 8 Q 140 -2, 276 7" fill="none" stroke="#FFCC00" strokeWidth="3.5" strokeLinecap="round" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Cards Dinâmicos vindos de GET /api/consultas/vitrine (zero array hardcoded) */}
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 -mt-14 relative z-20">
          {loadingVitrine ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500 shadow-sm">
              Carregando consultas disponíveis...
            </div>
          ) : vitrine.length === 0 ? (
            <div className="bg-gradient-to-b from-white to-[#F2FBF4] border-2 border-green-200/80 rounded-2xl p-10 text-center shadow-lg">
              <p className="text-lg font-extrabold text-anavel-blueDark">
                Nenhuma consulta disponível no momento
              </p>
              <p className="text-sm text-slate-600 mt-1.5">
                Assim que os produtos forem publicados pela administração, os valores e detalhes aparecerão automaticamente aqui.
              </p>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 mt-5 px-6 py-2.5 rounded-full bg-gradient-to-b from-[#169C43] to-[#006B31] hover:from-[#18AE4B] hover:to-[#007B38] text-white text-xs font-bold shadow-sm"
              >
                Acessar Área do Associado
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {vitrine.map((prod, idx) => {
                const Icon = getProductIcon(prod.inputType, prod.name);
                const isHighlight = idx === vitrine.length - 1 && vitrine.length >= 4;
                return (
                  <div
                    key={prod.id}
                    className={`rounded-2xl p-5 flex flex-col justify-between shadow-lg border-2 ${
                      isHighlight
                        ? 'bg-gradient-to-b from-[#FFFCE6] to-[#FFF2A8] border-anavel-gold'
                        : 'bg-gradient-to-b from-white to-[#F2FBF4] border-green-200/80'
                    }`}
                  >
                    <div>
                      <div className="flex justify-center mb-3">
                        <Icon className={`w-9 h-9 ${isHighlight ? 'text-anavel-blueDark' : 'text-anavel-green'}`} />
                      </div>
                      <h3 className="text-base font-extrabold text-anavel-blueDark text-center leading-snug">
                        {prod.name}
                      </h3>

                      {prod.features?.length > 0 ? (
                        <ul className="mt-4 space-y-1.5 text-xs text-slate-700">
                          {prod.features.map((feat, fIdx) => (
                            <li key={fIdx} className="flex items-start gap-1.5">
                              <Check className="w-3.5 h-3.5 text-anavel-green shrink-0 mt-0.5 stroke-[3]" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        prod.description && (
                          <p className="mt-3 text-xs text-slate-700 text-center leading-relaxed">
                            {prod.description}
                          </p>
                        )
                      )}
                    </div>

                    <Link
                      to="/login"
                      className="mt-5 block text-center py-2.5 px-3 rounded-xl bg-gradient-to-b from-[#169C43] to-[#006B31] hover:from-[#18AE4B] hover:to-[#007B38] text-white shadow-sm transition-all"
                    >
                      <span className="block text-xl font-extrabold font-mono tabular-nums leading-none">
                        {formatCurrency(prod.salePrice)}
                      </span>
                      <span className="block text-[11px] text-green-100 mt-0.5">por consulta</span>
                    </Link>
                  </div>
                );
              })}
            </div>
          )}

          {/* Barra Azul Inferior com 5 Selos */}
          <div className="mt-6 bg-anavel-blueDark text-white rounded-2xl px-6 py-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 text-xs font-semibold">
            <div className="flex items-center gap-2.5">
              <Users className="w-6 h-6 text-anavel-gold shrink-0" />
              <span>Rede nacional de lojistas</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Coins className="w-6 h-6 text-anavel-gold shrink-0" />
              <span>Informações mais completas</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CloudDownload className="w-6 h-6 text-anavel-gold shrink-0" />
              <span>Consultas gratuitas do nosso banco de dados</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Database className="w-6 h-6 text-anavel-gold shrink-0" />
              <span>Banco de dados sempre atualizado</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-6 h-6 text-anavel-gold shrink-0" />
              <span>Mais segurança nas suas negociações</span>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 4. VANTAGENS DE SER ASSOCIADO ANAVEL                              */}
      {/* ================================================================= */}
      <section id="vantagens" className="scroll-mt-20 bg-white py-14 border-t border-slate-100">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 text-center sm:text-left mb-10">
            <TrendingUp className="w-12 h-12 text-anavel-gold shrink-0" />
            <div className="sm:border-l-2 sm:border-slate-300 sm:pl-5">
              <h2 className="text-3xl sm:text-4xl font-extrabold text-anavel-blueDark tracking-tight">
                Vantagens de ser associado <span className="text-anavel-gold">ANAVEL</span>
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-1">
                Mais informação, mais economia, mais segurança e mais competitividade para o seu negócio.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Card 1 */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex items-center gap-5">
              <div className="w-20 h-20 rounded-2xl bg-anavel-blueSoft flex items-center justify-center shrink-0">
                <Database className="w-11 h-11 text-anavel-blue" />
              </div>
              <div className="border-l border-slate-200 pl-5">
                <h3 className="text-lg font-extrabold text-anavel-blueDark">Banco de dados compartilhado</h3>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  Milhões de informações de relatórios já realizados por outros associados, sempre disponíveis para você consultar, sem custo adicional.
                </p>
              </div>
            </div>

            {/* Card 2 */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex items-center gap-5">
              <div className="w-20 h-20 rounded-2xl bg-anavel-greenSoft border-2 border-anavel-green flex flex-col items-center justify-center shrink-0 text-center">
                <span className="text-base font-extrabold text-anavel-blueDark leading-none">+15 mil</span>
                <span className="text-[11px] font-bold text-anavel-green mt-0.5">por dia</span>
              </div>
              <div className="border-l border-slate-200 pl-5">
                <h3 className="text-lg font-extrabold text-anavel-blueDark">Mais de 15 mil consultas todos os dias</h3>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  Todas as consultas realizadas diariamente pela nossa rede ficam armazenadas em nossa base, ampliando cada vez mais o banco de dados para todos os associados.
                </p>
              </div>
            </div>

            {/* Card 3 */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex items-center gap-5">
              <div className="w-20 h-20 rounded-2xl bg-anavel-green flex items-center justify-center shrink-0">
                <span className="inline-flex items-center gap-1 text-white font-extrabold text-sm -rotate-12">
                  <Tag className="w-4 h-4" /> GRÁTIS
                </span>
              </div>
              <div className="border-l border-slate-200 pl-5">
                <h3 className="text-lg font-extrabold text-anavel-blueDark">Muitas informações gratuitas</h3>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  Acesse diversas informações do veículo sem pagar nada, com dados já coletados e disponíveis na base da associação.
                </p>
              </div>
            </div>

            {/* Card 4 */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex items-center gap-5">
              <div className="w-20 h-20 rounded-2xl bg-amber-50 flex items-center justify-center shrink-0">
                <Coins className="w-11 h-11 text-anavel-goldDark" />
              </div>
              <div className="border-l border-slate-200 pl-5">
                <h3 className="text-lg font-extrabold text-anavel-blueDark">Economia real nas consultas pagas</h3>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  Compramos em grande volume, em nome de todos os associados, e conseguimos preços muito mais baixos do que os praticados no mercado.
                </p>
              </div>
            </div>
          </div>

          {/* Barra Branca Inferior de 4 Selos */}
          <div className="mt-8 bg-slate-50 border border-slate-200 rounded-2xl px-6 py-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs font-bold text-anavel-blueDark">
            <div className="flex items-center gap-3">
              <Users className="w-7 h-7 text-anavel-blue shrink-0" />
              <span>Rede nacional de lojistas</span>
            </div>
            <div className="flex items-center gap-3">
              <Coins className="w-7 h-7 text-anavel-goldDark shrink-0" />
              <span>Informações mais completas</span>
            </div>
            <div className="flex items-center gap-3">
              <CloudDownload className="w-7 h-7 text-anavel-blue shrink-0" />
              <span>Consultas gratuitas no nosso banco de dados</span>
            </div>
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-7 h-7 text-anavel-green shrink-0" />
              <span>Mais segurança nas suas negociações</span>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 5. COMO SE ASSOCIAR À ANAVEL (5 PASSOS)                           */}
      {/* ================================================================= */}
      <section id="como-associar" className="scroll-mt-20 bg-slate-50/70 py-14 border-t border-slate-200">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 text-center sm:text-left mb-10">
            <Handshake className="w-12 h-12 text-anavel-blueDark shrink-0" />
            <div className="sm:border-l-2 sm:border-slate-300 sm:pl-5">
              <h2 className="text-3xl sm:text-4xl font-extrabold text-anavel-blueDark tracking-tight">
                Como se associar à <span className="text-anavel-gold">ANAVEL</span>
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-1">
                É simples, rápido e seguro. Siga o passo a passo e faça parte da nossa rede.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-stretch">
            {[
              {
                step: 'Passo 1',
                title: 'Clique em Associe-se',
                desc: 'Acesse o botão “Associe-se à ANAVEL” e inicie o seu cadastro.',
                Icon: Laptop,
              },
              {
                step: 'Passo 2',
                title: 'Envie os documentos',
                desc: 'Informe os dados da sua empresa e envie a documentação solicitada (CNPJ e demais comprovantes).',
                Icon: FileText,
              },
              {
                step: 'Passo 3',
                title: 'Auditoria e validação',
                desc: 'Nossa equipe verifica as informações e confirma se a empresa atua no segmento de revenda de veículos.',
                Icon: Store,
              },
              {
                step: 'Passo 4',
                title: 'Pagamento da taxa de associação',
                desc: 'Após a aprovação, realize o pagamento da taxa de associação (manutenção) para ativar o seu acesso.',
                Icon: CreditCard,
              },
              {
                step: 'Passo 5',
                title: 'Comece a usar',
                desc: 'Seu cadastro será liberado e você já poderá consultar o banco de dados, acessar as informações gratuitas e aproveitar todas as vantagens de ser associado ANAVEL.',
                Icon: ShieldCheck,
              },
            ].map((item, idx) => {
              const Icon = item.Icon;
              return (
                <div key={item.step} className="relative flex items-stretch">
                  <div className="w-full bg-gradient-to-b from-white via-white to-[#EEF9F1] border border-slate-200 rounded-2xl p-5 flex flex-col items-center text-center shadow-xs">
                    <div className="w-16 h-16 rounded-2xl bg-anavel-blueSoft flex items-center justify-center mb-4">
                      <Icon className="w-9 h-9 text-anavel-blueDark" />
                    </div>
                    <span className="px-4 py-1 rounded-full bg-anavel-blueDark text-white text-xs font-bold mb-3">
                      {item.step}
                    </span>
                    <h3 className="text-base font-extrabold text-anavel-blueDark leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 mt-2 leading-relaxed">{item.desc}</p>
                  </div>

                  {idx < 4 && (
                    <div
                      className="hidden lg:flex absolute -right-3.5 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-anavel-green text-white items-center justify-center shadow"
                      aria-hidden="true"
                    >
                      <ChevronRight className="w-4 h-4 stroke-[3]" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 6. RODAPÉ OFICIAL ANAVEL                                          */}
      {/* ================================================================= */}
      <Footer />
    </div>
  );
}
