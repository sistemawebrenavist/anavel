import React, { useState } from 'react';
import { BookOpen, Check, Copy, X } from 'lucide-react';
import { toast } from 'sonner';

interface ApiIntegrationGuideModalProps {
  open: boolean;
  onClose: () => void;
  onApplyExample?: (exampleText: string) => void;
}

const GUIDE_TABS = [
  {
    id: 'fetch',
    label: 'FetchBrasil',
    badge: 'GET · Query Param',
    summary:
      'Na FetchBrasil, a consulta normalmente é feita via GET enviando o token, o nome do serviço (parâmetro api) e o dado consultado (placa, cpf ou cnpj) diretamente na URL.',
    steps: [
      'Copie a URL de exemplo da consulta desejada na sua documentação da FetchBrasil.',
      'Cole no campo "Preenchimento Automático" e substitua <SEU_TOKEN> pelo seu token real.',
      'Clique em "Preencher Automaticamente" — o sistema separa URL Base, Token e Parâmetros extras sozinho.',
      'No Wizard de Produto, informe uma placa/CPF real e clique em "Testar e Carregar JSON" para escolher os campos no JSON formatado.',
      'Dica de Contingência: se o endpoint historico_proprietario responder HTTP 503, adicione uma Contingência com o parâmetro extra combaseem = gravame.',
    ],
    example:
      'https://api.fetchbrasil.pro/?token=<SEU_TOKEN>&api=placa_serpro&placa=<PLACA>',
  },
  {
    id: 'infosinistros',
    label: 'InfoSinistros',
    badge: 'POST / GET · Header Key',
    summary:
      'No InfoSinistros, a autenticação costuma ser enviada no cabeçalho (Header x-api-key ou Authorization: Bearer) com o endpoint específico do produto.',
    steps: [
      'Pegue o comando cURL ou endpoint na documentação da sua conta InfoSinistros.',
      'Cole o comando cURL completo no "Preenchimento Automático" e troque <SUA_CHAVE> pela sua chave real.',
      'O sistema identifica automaticamente se é POST ou GET, o Header de autenticação e o nome do parâmetro (ex: query ou placa).',
      'Depois, clique em "Testar e Carregar Resultado" para marcar os blocos do JSON que deseja exibir no laudo.',
    ],
    example: `curl -X POST "https://api.infosinistros.com.br/v1/consulta/veicular" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: <SUA_CHAVE>" \\
  -d '{"query": "<PLACA>"}'`,
  },
  {
    id: 'rest',
    label: 'Qualquer API REST',
    badge: 'GET ou POST',
    summary:
      'Se você usa qualquer outro fornecedor de dados (veicular, crédito ou judicial), basta colar um exemplo da documentação dele aqui.',
    steps: [
      'GET: os dados vão na própria URL depois do "?" (ex: ?token=123&placa=ABC1D23).',
      'POST: os dados vão no corpo (body) da requisição JSON, geralmente mostrados em exemplos cURL com -d.',
      'Autenticação: pode ser na URL (Query Param), em um Header próprio (x-api-key) ou Bearer Token.',
      'Dica: você não precisa decorar nada disso — basta colar a URL ou o cURL da documentação no Assistente Automático!',
    ],
    example: `curl -X GET "https://api.fornecedor.com.br/v1/veiculos?placa=<PLACA>" \\
  -H "Authorization: Bearer <SEU_TOKEN>"`,
  },
];

export const ApiIntegrationGuideModal: React.FC<ApiIntegrationGuideModalProps> = ({
  open,
  onClose,
  onApplyExample,
}) => {
  const [activeTab, setActiveTab] = useState('fetch');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  const current = GUIDE_TABS.find((t) => t.id === activeTab) || GUIDE_TABS[0];

  const handleCopy = () => {
    navigator.clipboard.writeText(current.example);
    setCopiedId(current.id);
    toast.success('Exemplo copiado.');
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 max-w-2xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-anavel-blueSoft flex items-center justify-center text-anavel-blue shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-anavel-blueDark">
                Guia Rápido de Integração de APIs
              </h2>
              <p className="text-xs text-slate-500">
                Ajuda exclusiva do SuperAdmin para configurar GET, POST, Token e Endpoints sem código.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar guia"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Abas */}
        <div className="flex flex-wrap gap-2">
          {GUIDE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                activeTab === tab.id
                  ? 'bg-anavel-blue text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Conteúdo da Aba */}
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-anavel-blueDark">{current.label}</h3>
              <span className="px-2.5 py-0.5 rounded-full bg-anavel-blueSoft text-anavel-blue text-[11px] font-mono font-bold">
                {current.badge}
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{current.summary}</p>
          </div>

          <div>
            <p className="text-xs font-bold text-slate-700 mb-2">Passo a passo simplificado:</p>
            <ol className="space-y-2 text-xs text-slate-600 list-decimal pl-5">
              {current.steps.map((step, i) => (
                <li key={i} className="leading-relaxed">
                  {step}
                </li>
              ))}
            </ol>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">Modelo de exemplo (substitua o token):</span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-anavel-blue hover:underline"
              >
                {copiedId === current.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === current.id ? 'Copiado' : 'Copiar'}
              </button>
            </div>
            <pre className="p-3.5 rounded-2xl bg-anavel-navy text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
              {current.example}
            </pre>
          </div>

          <p className="text-[11px] text-slate-500 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            <strong>Privacidade garantida:</strong> este guia existe apenas como referência para você. Nomes de
            provedores e credenciais nunca são exibidos aos associados.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Fechar
          </button>
          {onApplyExample && (
            <button
              type="button"
              onClick={() => {
                onApplyExample(current.example);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold"
            >
              Colar este modelo no Assistente
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
