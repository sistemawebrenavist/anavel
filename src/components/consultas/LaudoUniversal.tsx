import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileSpreadsheet,
  Printer,
  Search,
  ShieldCheck,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';
import * as XLSX from 'xlsx';
import { ANAVEL_LOGO_BASE64 } from '../../assets/logoBase64';
import { formatCurrency, formatDateTime } from '../../utils/masks';
import { AnavelLogo } from '../ui/AnavelLogo';

export interface LaudoSection {
  name: string;
  items: Array<{ key: string; label: string; value: any }>;
}

export interface LaudoModuleResult {
  moduleKey: string;
  moduleName: string;
  moduleOrder: number;
  status: 'FOUND' | 'NOTHING_FOUND' | 'UNAVAILABLE';
  data: any;
  reusedFromSharedDb?: boolean;
}

export interface LaudoResult {
  queryId: string;
  pericialHash: string;
  verificationToken?: string | null;
  product: {
    code: string;
    name: string;
    category?: string | null;
  };
  identifier: string;
  executionMode: string;
  reusedFromSharedDb: boolean;
  sharedBanner?: string | null;
  billedAmount: number;
  processingTimeMs?: number;
  consultedAt: string;
  sections: LaudoSection[];
  modules?: LaudoModuleResult[];
}

const SECTION_TITLE_MAP: Record<string, string> = {
  data: 'Registros Localizados',
  content: 'Processos / Registros Localizados',
  items: 'Itens Localizados',
  results: 'Resultados',
  records: 'Registros',
};

const LABEL_MAP: Record<string, string> = {
  'cpf cnpj': 'CPF / CNPJ',
  'cpfcnpj': 'CPF / CNPJ',
  'numero processo': 'Número do Processo',
  'numero processo sintetico': 'Processo Sintético',
  'data hora atualizacao': 'Última Atualização',
  'data hora ultimo movimento': 'Último Movimento',
  'data hora ultima atualizacao codex': 'Atualização Codex',
  'number of elements': 'Registros Retornados',
  'max elements size': 'Limite por Página',
  'versao': 'Versão',
  'id': 'Identificador',
};

function humanizeSectionTitle(raw: string): string {
  const low = raw.trim().toLowerCase();
  return SECTION_TITLE_MAP[low] || raw;
}

function humanizeLabel(raw: string): string {
  const clean = raw
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim();
  const low = clean.toLowerCase();
  if (LABEL_MAP[low]) return LABEL_MAP[low];
  return clean.replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatCpfCnpj(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
  }
  if (digits.length === 14) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
  }
  return raw;
}

function formatSmartValue(val: any, fieldHint = ''): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'Sim' : 'Não';

  if (typeof val === 'string') {
    const trimmed = val.trim();
    // Data ISO (ex: 2026-12-18T10:25:57.212 ou 2026-12-18T10:25:57Z)
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(trimmed)) {
      const d = new Date(trimmed);
      if (!Number.isNaN(d.getTime())) {
        return d.toLocaleString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
      }
    }
    // Data YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [y, m, d] = trimmed.split('-');
      return `${d}/${m}/${y}`;
    }
    // CPF / CNPJ numérico puro
    if (
      /^\d{11}$/.test(trimmed) &&
      /(cpf|doc|proprietario|titular|parametro)/i.test(fieldHint)
    ) {
      return formatCpfCnpj(trimmed);
    }
    if (
      /^\d{14}$/.test(trimmed) &&
      /(cnpj|doc|empresa|parametro)/i.test(fieldHint)
    ) {
      return formatCpfCnpj(trimmed);
    }
    return trimmed;
  }

  if (Array.isArray(val)) {
    if (val.length === 0) return 'Nenhum registro';
    if (typeof val[0] === 'object') {
      return val
        .map((item, idx) =>
          `#${idx + 1}: ` +
          Object.entries(item)
            .filter(([, v]) => v !== null && v !== undefined && v !== '')
            .map(([k, v]) => `${humanizeLabel(k)}: ${formatSmartValue(v, k)}`)
            .join(' | ')
        )
        .join('\n');
    }
    return val.join(', ');
  }

  if (typeof val === 'object') {
    return Object.entries(val)
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => `${humanizeLabel(k)}: ${formatSmartValue(v, k)}`)
      .join(' | ');
  }

  return String(val);
}

function getRecordHeadline(record: Record<string, any>, idx: number): string {
  const priorityKeys = [
    'placa',
    'Placa',
    'numeroProcesso',
    'Numero Processo',
    'Número do Processo',
    'numero_processo',
    'modelo',
    'Modelo',
    'nome',
    'Nome',
    'razaoSocial',
  ];
  for (const k of priorityKeys) {
    if (record[k] !== undefined && record[k] !== null && String(record[k]).trim() !== '') {
      return String(record[k]);
    }
  }
  return `Registro #${idx + 1}`;
}

const RecordListSection: React.FC<{
  title: string;
  records: Array<Record<string, any>>;
}> = ({ title, records }) => {
  const [filter, setFilter] = useState('');
  const [expandedAll, setExpandedAll] = useState(records.length <= 6);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return records;
    return records.filter((rec) =>
      Object.values(rec).some((v) => String(v ?? '').toLowerCase().includes(q))
    );
  }, [records, filter]);

  const visible = expandedAll ? filtered : filtered.slice(0, 6);

  return (
    <section className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
      <div className="px-4 py-3 bg-anavel-blue text-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wide">{title}</span>
          <span className="px-2 py-0.5 rounded-full bg-white/20 text-[11px] font-mono font-bold">
            {records.length} {records.length === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        {records.length > 5 && (
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-blue-200 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filtrar registros..."
              className="pl-8 pr-3 py-1 rounded-lg bg-white/15 border border-white/25 text-white placeholder:text-blue-200 text-xs focus:bg-white focus:text-slate-900 focus:placeholder:text-slate-400 outline-none w-52 transition-colors"
            />
          </div>
        )}
      </div>

      <div className="p-4 space-y-3 bg-slate-50/50">
        {filtered.length === 0 ? (
          <p className="text-center text-xs text-slate-500 py-6">
            Nenhum registro encontrado para "{filter}".
          </p>
        ) : (
          visible.map((rec, idx) => {
            const entries = Object.entries(rec).filter(
              ([, v]) => v !== null && v !== undefined && String(v).trim() !== ''
            );
            return (
              <div
                key={idx}
                className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs"
              >
                <div className="px-4 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded-md bg-anavel-blueSoft text-anavel-blue text-[11px] font-mono font-extrabold shrink-0">
                      #{idx + 1}
                    </span>
                    <span className="text-xs font-extrabold text-anavel-blueDark font-mono truncate">
                      {getRecordHeadline(rec, idx)}
                    </span>
                  </div>
                </div>

                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3">
                  {entries.map(([k, v]) => (
                    <div key={k} className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {humanizeLabel(k)}
                      </p>
                      <p className="text-xs font-semibold text-slate-800 font-mono mt-0.5 break-words whitespace-pre-wrap">
                        {formatSmartValue(v, k)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        )}

        {filtered.length > 6 && (
          <div className="pt-1 flex justify-center">
            <button
              type="button"
              onClick={() => setExpandedAll((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-anavel-blue/30 bg-white text-anavel-blue text-xs font-bold hover:bg-anavel-blueSoft transition-colors"
            >
              {expandedAll ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" /> Mostrar menos
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" /> Ver todos os {filtered.length} registros
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

export const LaudoUniversal: React.FC<{ result: LaudoResult }> = ({ result }) => {
  const formattedIdentifier = formatCpfCnpj(result.identifier);

  // Calcula contagem total de registros localizados para o KPI de resumo
  const totalRecordsFound = useMemo(() => {
    let count = 0;
    for (const sec of result.sections) {
      for (const item of sec.items) {
        if (Array.isArray(item.value)) {
          count += item.value.length;
        }
      }
    }
    if (count === 0) {
      for (const sec of result.sections) {
        for (const item of sec.items) {
          if (item.key.toLowerCase() === 'total' && !Number.isNaN(Number(item.value))) {
            return Number(item.value);
          }
        }
      }
    }
    return count;
  }, [result.sections]);

  const handleExportPdf = async () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    doc.setFillColor(0, 132, 61);
    doc.rect(0, 0, 70, 3.5, 'F');
    doc.setFillColor(255, 204, 0);
    doc.rect(70, 0, 70, 3.5, 'F');
    doc.setFillColor(0, 51, 141);
    doc.rect(140, 0, 70, 3.5, 'F');

    try {
      doc.addImage(ANAVEL_LOGO_BASE64, 'PNG', 14, 9, 44, 16);
    } catch {
      // Fallback silencioso
    }

    doc.setFontSize(12);
    doc.setTextColor(0, 34, 102);
    doc.text(`[${result.product.code}] ${result.product.name}`, 64, 15);
    doc.setFontSize(9);
    doc.setTextColor(80, 90, 105);
    doc.text(`Parâmetro: ${formattedIdentifier}  |  Emitido em: ${formatDateTime(result.consultedAt)}`, 64, 21);
    doc.text(`Hash de Autenticidade: ${result.pericialHash}`, 64, 26);

    if (result.verificationToken) {
      try {
        const verifyUrl = `${window.location.origin}/api/laudos/verificar/${result.verificationToken}`;
        const qrDataUrl = await QRCode.toDataURL(verifyUrl, { margin: 1, width: 120 });
        doc.addImage(qrDataUrl, 'PNG', 176, 8, 20, 20);
      } catch {
        // Ignora erro de QR
      }
    }

    let cursorY = 34;

    if (result.sharedBanner) {
      doc.setFillColor(240, 253, 244);
      doc.setDrawColor(134, 239, 172);
      doc.roundedRect(14, cursorY, 182, 12, 2, 2, 'FD');
      doc.setFontSize(8.5);
      doc.setTextColor(0, 132, 61);
      doc.text(doc.splitTextToSize(result.sharedBanner, 174), 18, cursorY + 5);
      cursorY += 16;
    }

    for (const section of result.sections) {
      const rows: string[][] = [];
      for (const item of section.items) {
        if (Array.isArray(item.value) && item.value.length > 0 && typeof item.value[0] === 'object') {
          item.value.forEach((rec: Record<string, any>, idx: number) => {
            const summary = Object.entries(rec)
              .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
              .map(([k, v]) => `${humanizeLabel(k)}: ${formatSmartValue(v, k)}`)
              .join('  |  ');
            rows.push([`#${idx + 1} · ${getRecordHeadline(rec, idx)}`, summary]);
          });
        } else {
          rows.push([humanizeLabel(item.label), formatSmartValue(item.value, item.key)]);
        }
      }

      if (rows.length === 0) continue;

      autoTable(doc, {
        startY: cursorY,
        head: [[humanizeSectionTitle(section.name), 'Informação']],
        body: rows,
        theme: 'grid',
        headStyles: { fillColor: [0, 51, 141], textColor: 255, fontSize: 9 },
        bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
        columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold' } },
        margin: { left: 14, right: 14 },
      });
      cursorY = ((doc as any).lastAutoTable?.finalY || cursorY) + 6;
    }

    doc.save(`ANAVEL_${result.product.code}_${result.identifier}.pdf`);
  };

  const handleExportExcel = () => {
    const rows: Array<Record<string, string>> = [];
    for (const section of result.sections) {
      const secTitle = humanizeSectionTitle(section.name);
      for (const item of section.items) {
        if (Array.isArray(item.value) && item.value.length > 0 && typeof item.value[0] === 'object') {
          item.value.forEach((rec: Record<string, any>, idx: number) => {
            for (const [k, v] of Object.entries(rec)) {
              if (v === null || v === undefined || String(v).trim() === '') continue;
              rows.push({
                Secao: `${secTitle} #${idx + 1}`,
                Campo: humanizeLabel(k),
                Valor: formatSmartValue(v, k),
              });
            }
          });
        } else {
          rows.push({
            Secao: secTitle,
            Campo: humanizeLabel(item.label),
            Valor: formatSmartValue(item.value, item.key),
          });
        }
      }
    }
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Laudo ANAVEL');
    XLSX.writeFile(wb, `ANAVEL_${result.product.code}_${result.identifier}.xlsx`);
  };

  return (
    <div className="bg-white border border-anavel-border rounded-3xl shadow-sm overflow-hidden animate-fade-in-up">
      {/* Faixa Tricolor Institucional ANAVEL */}
      <div className="h-1.5 w-full bg-gradient-to-r from-anavel-green via-anavel-gold to-anavel-blue" />

      {/* Cabeçalho Pericial ANAVEL */}
      <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-b from-slate-50/80 to-white">
        <div className="flex items-center gap-4 min-w-0">
          <AnavelLogo size="sm" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-lg bg-anavel-blue text-white text-[11px] font-mono font-bold">
                {result.product.code}
              </span>
              <h2 className="text-base sm:text-lg font-extrabold text-anavel-blueDark leading-tight">
                {result.product.name}
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2.5">
              <span>
                Parâmetro: <strong className="font-mono text-slate-800">{formattedIdentifier}</strong>
              </span>
              <span className="text-slate-300">•</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                {formatDateTime(result.consultedAt)}
              </span>
            </p>
          </div>
        </div>

        {/* Ações do Laudo */}
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <span
            className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold ${
              result.billedAmount === 0
                ? 'bg-anavel-greenSoft text-anavel-green border border-green-200'
                : 'bg-anavel-blueSoft text-anavel-blue border border-blue-200'
            }`}
          >
            {result.billedAmount === 0 ? 'Gratuito (R$ 0,00)' : formatCurrency(result.billedAmount)}
          </span>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-anavel-blue text-white text-xs font-bold hover:bg-anavel-blueHover transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            PDF
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-anavel-green text-white text-xs font-bold hover:bg-anavel-greenHover transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir
          </button>
        </div>
      </div>

      {/* Faixa de Resumo Executivo (KPI Strip) */}
      <div className="px-5 sm:px-6 pt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Parâmetro Consultado</p>
          <p className="text-sm font-extrabold font-mono text-anavel-blueDark mt-0.5 truncate">
            {formattedIdentifier}
          </p>
        </div>
        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Registros Localizados</p>
          <p className="text-sm font-extrabold font-mono text-slate-900 mt-0.5">
            {totalRecordsFound > 0 ? totalRecordsFound : result.sections.length}
          </p>
        </div>
        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Origem do Relatório</p>
          <p className="text-sm font-extrabold text-slate-800 mt-0.5">
            {result.reusedFromSharedDb ? 'Base Compartilhada' : 'Consulta Oficial Online'}
          </p>
        </div>
        <div className="p-3 rounded-2xl bg-anavel-greenSoft/70 border border-green-200">
          <p className="text-[10px] font-bold uppercase tracking-wider text-anavel-green">Autenticidade</p>
          <p className="text-xs font-extrabold font-mono text-anavel-green mt-1 truncate">
            {result.pericialHash}
          </p>
        </div>
      </div>

      {/* Banner Verde ANAVEL de Reuso no Banco Compartilhado */}
      {result.sharedBanner && (
        <div
          role="status"
          aria-live="polite"
          className="mx-5 sm:mx-6 mt-4 p-4 rounded-2xl bg-anavel-greenSoft border border-green-300 flex items-start gap-3"
        >
          <CheckCircle2 className="w-5 h-5 text-anavel-green shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-slate-800 leading-relaxed font-medium">
            {result.sharedBanner}
          </p>
        </div>
      )}

      {/* Quadros por Módulo (quando for Produto Composto com múltiplos módulos) */}
      {result.modules && result.modules.length > 0 && (
        <div className="px-5 sm:px-6 pt-5 space-y-4">
          {result.modules.map((mod) => (
            <section key={mod.moduleKey} className="border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 bg-anavel-blue text-white text-xs font-extrabold uppercase tracking-wide flex flex-wrap items-center justify-between gap-2">
                <span>{mod.moduleName || mod.moduleKey}</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    mod.status === 'FOUND'
                      ? 'bg-white/20 text-white'
                      : mod.status === 'NOTHING_FOUND'
                      ? 'bg-anavel-green text-white'
                      : 'bg-amber-500 text-white'
                  }`}
                >
                  {mod.status === 'FOUND'
                    ? 'Dados localizados'
                    : mod.status === 'NOTHING_FOUND'
                    ? 'NADA CONSTA'
                    : 'CONSULTA INDISPONÍVEL'}
                </span>
              </div>

              {mod.status === 'NOTHING_FOUND' ? (
                <div className="p-4 bg-anavel-greenSoft/60 text-xs font-semibold text-anavel-green flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>NADA CONSTA — Não foram identificados registros na fonte consultada.</span>
                </div>
              ) : mod.status === 'UNAVAILABLE' ? (
                <div className="p-4 bg-amber-50 text-xs font-semibold text-amber-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    CONSULTA INDISPONÍVEL — Não foi possível concluir a verificação deste módulo no momento.
                  </span>
                </div>
              ) : mod.data && typeof mod.data === 'object' ? (
                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3">
                  {Object.entries(mod.data).map(([k, v]) => (
                    <div key={k} className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {humanizeLabel(k)}
                      </p>
                      <p className="text-xs font-semibold text-slate-800 font-mono mt-0.5 break-words whitespace-pre-wrap">
                        {formatSmartValue(v, k)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>
          ))}
        </div>
      )}

      {/* Seções Dinâmicas com Cards Numerados para Listas + Grid 2/3 Colunas para Dados Simples */}
      <div className="p-5 sm:p-6 space-y-5">
        {result.sections.length === 0 && (!result.modules || result.modules.length === 0) ? (
          <div className="text-center py-8 text-sm text-slate-500">
            Nenhum dado retornado para os parâmetros configurados neste produto.
          </div>
        ) : (
          result.sections.map((section) => {
            const arrayItems = section.items.filter(
              (item) => Array.isArray(item.value) && item.value.length > 0 && typeof item.value[0] === 'object'
            );
            const scalarItems = section.items.filter(
              (item) => !(Array.isArray(item.value) && item.value.length > 0 && typeof item.value[0] === 'object')
            );
            const sectionTitle = humanizeSectionTitle(section.name);

            return (
              <div key={section.name} className="space-y-4">
                {scalarItems.length > 0 && (
                  <section className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
                    <div className="px-4 py-2.5 bg-anavel-blue text-white text-xs font-extrabold uppercase tracking-wide">
                      {sectionTitle}
                    </div>
                    <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3.5">
                      {scalarItems.map((item) => (
                        <div key={item.key} className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {humanizeLabel(item.label)}
                          </p>
                          <p className="text-xs font-semibold text-slate-900 font-mono mt-0.5 break-words whitespace-pre-wrap">
                            {formatSmartValue(item.value, item.key)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {arrayItems.map((arrItem) => (
                  <RecordListSection
                    key={arrItem.key}
                    title={
                      arrayItems.length === 1 && scalarItems.length === 0
                        ? sectionTitle
                        : humanizeSectionTitle(arrItem.label)
                    }
                    records={arrItem.value}
                  />
                ))}
              </div>
            );
          })
        )}
      </div>

      {/* Rodapé Pericial */}
      <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <ShieldCheck className="w-4 h-4 text-anavel-green" />
          Documento emitido oficialmente pela plataforma ANAVEL
        </span>
        <span className="font-mono">Autenticidade: {result.pericialHash}</span>
      </div>
    </div>
  );
};
