import React from 'react';
import { Mail, MessageCircle } from 'lucide-react';
import { AnavelLogo } from '../ui/AnavelLogo';

export const Footer: React.FC = () => {
  return (
    <footer id="contato" className="scroll-mt-24 bg-white border-t border-slate-200 text-slate-700">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Logo */}
        <div className="lg:col-span-3 flex justify-center lg:justify-start">
          <AnavelLogo size="md" />
        </div>

        {/* Texto Institucional & CNPJ */}
        <div className="lg:col-span-6 lg:border-x border-slate-200 lg:px-6 text-xs leading-relaxed text-center lg:text-left">
          <p>
            O Sistema ANAVEL foi encomendado pela{' '}
            <strong className="text-slate-900">
              ANAVEL (Associação Nacional dos Revendedores de Veículos)
            </strong>{' '}
            à <strong className="text-slate-900">Godway Tecnologia LTDA</strong>, empresa responsável pelo
            desenvolvimento, gestão, operação, manutenção e evolução de toda a plataforma.
          </p>
          <p className="font-mono font-bold text-slate-900 mt-1.5">CNPJ: 64.267.984/0001-54</p>
        </div>

        {/* Contatos */}
        <div className="lg:col-span-3 flex flex-col items-center lg:items-start gap-2.5">
          <a
            href="mailto:anavel@godway.com.br"
            className="inline-flex items-center gap-2.5 text-sm font-semibold text-slate-800 hover:text-anavel-blue transition-colors"
          >
            <Mail className="w-5 h-5 text-anavel-blueDark shrink-0" />
            <span>anavel@godway.com.br</span>
          </a>
          <a
            href="https://wa.me/5541997165661"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2.5 text-base font-extrabold text-anavel-blueDark hover:text-anavel-green transition-colors font-mono tabular-nums"
          >
            <MessageCircle className="w-5 h-5 text-anavel-green shrink-0" />
            <span>(41) 99716-5661</span>
          </a>
        </div>
      </div>

      {/* Faixa inferior */}
      <div className="border-t border-slate-200 bg-slate-50/70">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <p>Associação dos revendedores de veículos • Informações veiculares • Atendemos todo o Brasil</p>
          <p>© {new Date().getFullYear()} ANAVEL. Todos os direitos reservados.</p>
        </div>
      </div>
    </footer>
  );
};
