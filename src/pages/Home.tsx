import React from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Check, Handshake, User, MousePointerClick } from 'lucide-react';
import { AnavelLogo } from '../components/ui/AnavelLogo';

export default function Home() {
  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Faixa Superior Institucional */}
      <div className="bg-anavel-blueDark text-white text-xs relative overflow-hidden">
        <div
          className="hidden sm:block absolute left-0 top-0 bottom-0 w-6 bg-anavel-gold -skew-x-12 -ml-2"
          aria-hidden="true"
        />
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 py-2 flex flex-wrap items-center justify-center sm:justify-between gap-2 text-center">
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
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 h-20 flex items-center justify-between gap-4">
          <Link to="/" className="shrink-0">
            <AnavelLogo size="md" />
          </Link>

          <nav aria-label="Menu institucional" className="hidden lg:flex items-center gap-6 text-sm font-semibold text-slate-800">
            <a href="#inicio" className="text-anavel-green border-b-2 border-anavel-green pb-1">
              Início
            </a>
            <a href="#associacao" className="hover:text-anavel-blue transition-colors">
              A Associação
            </a>
            <a href="#consultas" className="hover:text-anavel-blue transition-colors">
              Consultas
            </a>
            <a href="#vantagens" className="hover:text-anavel-blue transition-colors">
              Vantagens
            </a>
            <a href="#como-associar" className="hover:text-anavel-blue transition-colors">
              Como se Associar
            </a>
            <a href="#contato" className="hover:text-anavel-blue transition-colors">
              Contato
            </a>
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
              to="/login"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-gradient-to-b from-[#169C43] to-[#006B31] hover:from-[#18AE4B] hover:to-[#007B38] text-white text-xs sm:text-sm font-bold shadow-sm transition-all"
            >
              Associe-se à ANAVEL
            </Link>
          </div>
        </div>
      </header>

      {/* HERO PRINCIPAL (Fiel à Referência ANAVEL) */}
      <section
        id="inicio"
        className="relative flex-1 bg-[#001D54] overflow-hidden flex items-center"
      >
        {/* Foto de Fundo Gerada no Nano Banana */}
        <img
          src="/hero-anavel.jpg"
          alt="Associados ANAVEL reunidos na sala da associação"
          className="absolute inset-0 w-full h-full object-cover object-center select-none"
          draggable={false}
        />

        {/* Degradês laterais azul marinho para contraste perfeito do texto e do card */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(0,26,77,0.96) 0%, rgba(0,26,77,0.88) 24%, rgba(0,26,77,0.18) 42%, rgba(0,26,77,0.18) 58%, rgba(0,26,77,0.86) 78%, rgba(0,26,77,0.96) 100%)',
          }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-x-0 bottom-0 h-44 pointer-events-none"
          style={{
            background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,18,56,0.78) 100%)',
          }}
          aria-hidden="true"
        />

        {/* Conteúdo sobreposto em 3 colunas (Esquerda: Headline + Badge | Centro: CTA Teste Grátis | Direita: Card Associe-se) */}
        <div className="relative z-10 max-w-[1360px] w-full mx-auto px-4 sm:px-8 py-10 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Coluna Esquerda */}
          <div className="lg:col-span-4 space-y-5 text-white">
            <h1 className="text-3xl sm:text-4xl xl:text-[40px] font-extrabold leading-[1.12] tracking-tight drop-shadow-sm">
              Milhões de informações de veículos{' '}
              <span className="text-anavel-gold">sinistrados grátis</span> para os associados.
            </h1>

            <p className="text-sm sm:text-base text-blue-100 leading-relaxed">
              A união dos revendedores de veículos do Brasil para ter informações veiculares e de crédito mais completas, seguras e com o{' '}
              <strong className="text-anavel-gold">menor preço do mercado.</strong>
            </p>

            {/* Box Compra Direta na Fonte */}
            <div className="inline-flex items-center gap-3.5 px-4 py-3 rounded-2xl border-2 border-anavel-gold bg-[#001D54]/85 backdrop-blur-xs shadow-lg">
              <Handshake className="w-9 h-9 text-anavel-gold shrink-0" />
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

          {/* Coluna Central (Espaço limpo para mostrar a mesa/logo + Botão Teste Grátis na base) */}
          <div className="lg:col-span-4 flex flex-col items-center justify-end lg:min-h-[430px] pt-6 lg:pt-0">
            <Link
              to="/login"
              className="group relative inline-flex items-center gap-3.5 px-7 py-3.5 rounded-full bg-gradient-to-b from-[#23B34C] to-[#00742F] hover:from-[#28C755] hover:to-[#00843D] border-2 border-white/90 text-white shadow-2xl transition-transform hover:scale-[1.02]"
            >
              <CalendarDays className="w-8 h-8 text-white shrink-0" />
              <div className="text-left leading-tight">
                <span className="block text-xl sm:text-2xl font-extrabold tracking-tight">
                  TESTE GRÁTIS
                </span>
                <span className="block text-sm sm:text-base font-bold text-anavel-gold">
                  Durante 3 dias
                </span>
              </div>
              <MousePointerClick className="w-6 h-6 text-white/95 shrink-0 ml-1" />
            </Link>

            <p className="text-[11px] sm:text-xs text-blue-100/95 text-center mt-3 max-w-xs leading-snug drop-shadow">
              *Teste grátis apenas para a base interna, offline. Não contempla as consultas Essencial nem a Completa.
            </p>
          </div>

          {/* Coluna Direita: Card Associe-se à ANAVEL */}
          <div className="lg:col-span-4 flex justify-center lg:justify-end">
            <div className="w-full max-w-[350px] rounded-2xl overflow-hidden border-2 border-anavel-gold/90 bg-gradient-to-b from-[#FFFFFF] via-[#FFFDF2] to-[#FFF4B8] shadow-2xl">
              <div className="bg-gradient-to-b from-[#169C43] to-[#007332] px-5 py-3 text-center">
                <h2 className="text-lg font-extrabold text-white tracking-tight">
                  Associe-se à ANAVEL
                </h2>
              </div>

              <ul className="p-5 space-y-3.5 text-slate-800 text-xs sm:text-[13px]">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-anavel-green shrink-0 mt-0.5 stroke-[3]" />
                  <div>
                    <p className="font-bold text-slate-900 leading-snug">
                      Acesso a 4 modalidades de consultas tarifadas:
                    </p>
                    <div className="flex items-center gap-1.5 mt-2">
                      <span className="px-2.5 py-1 rounded-full bg-anavel-blueDark text-white text-[11px] font-bold">
                        2 de Veículos
                      </span>
                      <span className="font-extrabold text-slate-700">+</span>
                      <span className="px-2.5 py-1 rounded-full bg-anavel-blueDark text-white text-[11px] font-bold">
                        2 de Crédito
                      </span>
                    </div>
                  </div>
                </li>

                <li className="flex items-center gap-2.5 pt-1 border-t border-amber-200/70">
                  <Check className="w-4 h-4 text-anavel-green shrink-0 stroke-[3]" />
                  <div className="flex flex-wrap items-center gap-1.5 font-bold text-slate-900">
                    <span>Consultas a</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-anavel-blueDark text-white text-[11px] font-bold">
                      preço de custo.
                    </span>
                  </div>
                </li>

                <li className="flex items-start gap-2.5 pt-1 border-t border-amber-200/70">
                  <Check className="w-4 h-4 text-anavel-green shrink-0 mt-0.5 stroke-[3]" />
                  <p className="leading-snug">
                    <strong className="underline decoration-anavel-blueDark">Consultas gratuitas</strong> de veículos já pesquisados no nosso banco de dados.
                  </p>
                </li>

                <li className="flex items-start gap-2.5 pt-1 border-t border-amber-200/70">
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
    </div>
  );
}
