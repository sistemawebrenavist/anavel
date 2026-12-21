import React from 'react';
import { Mail, MessageCircle } from 'lucide-react';
import { AnavelLogo } from '../ui/AnavelLogo';
import { usePublicConfig } from '../../hooks/usePublicConfig';

export const Footer: React.FC = () => {
  const cfg = usePublicConfig();
  const whatsappDigits = (cfg.support_whatsapp || '').replace(/\D/g, '');
  const whatsappHref = whatsappDigits
    ? `https://wa.me/${whatsappDigits.startsWith('55') ? whatsappDigits : `55${whatsappDigits}`}`
    : '';

  return (
    <footer id="contato" className="scroll-mt-24 bg-white border-t border-slate-200 text-slate-700">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Logo */}
        <div className="lg:col-span-3 flex justify-center lg:justify-start">
          <AnavelLogo size="md" />
        </div>

        {/* Texto Institucional & CNPJ (vindos do banco PlatformSetting) */}
        <div className="lg:col-span-6 lg:border-x border-slate-200 lg:px-6 text-xs leading-relaxed text-center lg:text-left">
          <p>
            O Sistema ANAVEL é mantido pela{' '}
            <strong className="text-slate-900">
              ANAVEL (Associação Nacional dos Revendedores de Veículos)
            </strong>
            {cfg.company_legal_name ? (
              <>
                {' '}
                em parceria com <strong className="text-slate-900">{cfg.company_legal_name}</strong>,
                responsável pelo desenvolvimento, gestão, operação, manutenção e evolução da plataforma.
              </>
            ) : (
              ', plataforma nacional de consultas e banco de dados compartilhado para revendedores de veículos.'
            )}
          </p>
          {cfg.company_cnpj && (
            <p className="font-mono font-bold text-slate-900 mt-1.5">CNPJ: {cfg.company_cnpj}</p>
          )}
        </div>

        {/* Contatos (vindos do banco PlatformSetting) */}
        <div className="lg:col-span-3 flex flex-col items-center lg:items-start gap-2.5">
          {cfg.support_email && (
            <a
              href={`mailto:${cfg.support_email}`}
              className="inline-flex items-center gap-2.5 text-sm font-semibold text-slate-800 hover:text-anavel-blue transition-colors"
            >
              <Mail className="w-5 h-5 text-anavel-blueDark shrink-0" />
              <span>{cfg.support_email}</span>
            </a>
          )}
          {cfg.support_whatsapp && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 text-base font-extrabold text-anavel-blueDark hover:text-anavel-green transition-colors font-mono tabular-nums"
            >
              <MessageCircle className="w-5 h-5 text-anavel-green shrink-0" />
              <span>{cfg.support_whatsapp}</span>
            </a>
          )}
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
