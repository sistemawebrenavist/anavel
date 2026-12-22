import React from 'react';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Printer, ShieldCheck, Clock } from 'lucide-react';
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

function formatCellValue(val: any): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'boolean') return val ? 'Sim' : 'Não';
  if (Array.isArray(val)) {
    if (val.length === 0) return 'Nenhum registro';
    if (typeof val[0] === 'object') {
      return val
        .map((item, idx) =>
          `#${idx + 1}: ` +
          Object.entries(item)
            .filter(([, v]) => v !== null && v !== undefined && v !== '')
            .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
            .join(' | ')
        )
        .join('\n');
    }
    return val.join(', ');
  }
  if (typeof val === 'object') {
    return Object.entries(val)
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => `${k}: ${v}`)
      .join(' | ');
  }
  return String(val);
}

export const LaudoUniversal: React.FC<{ result: LaudoResult }> = ({ result }) => {
  const handleExportPdf = async () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    // Cabeçalho institucional ANAVEL com logo transparente
    doc.setFillColor(0, 51, 141);
    doc.rect(0, 0, 210, 4, 'F');
    try {
      doc.addImage(ANAVEL_LOGO_BASE64, 'PNG', 14, 9, 44, 16);
    } catch {
      // Fallback silencioso
    }

    doc.setFontSize(12);
    doc.setTextColor(0, 34, 102);
    doc.text(result.product.name, 64, 15);
    doc.setFontSize(9);
    doc.setTextColor(80, 90, 105);
    doc.text(`Parâmetro: ${result.identifier}  |  Emitido em: ${formatDateTime(result.consultedAt)}`, 64, 21);
    doc.text(`Hash de Autenticidade: ${result.pericialHash}`, 64, 26);

    // QR Code de verificação (quando disponível)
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
      autoTable(doc, {
        startY: cursorY,
        head: [[section.name, 'Informação']],
        body: section.items.map((item) => [item.label, formatCellValue(item.value)]),
        theme: 'grid',
        headStyles: { fillColor: [0, 51, 141], textColor: 255, fontSize: 9 },
        bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
        columnStyles: { 0: { cellWidth: 62, fontStyle: 'bold' } },
        margin: { left: 14, right: 14 },
      });
      cursorY = ((doc as any).lastAutoTable?.finalY || cursorY) + 6;
    }

    doc.save(`ANAVEL_${result.product.code}_${result.identifier}.pdf`);
  };

  const handleExportExcel = () => {
    const rows: Array<Record<string, string>> = [];
    for (const section of result.sections) {
      for (const item of section.items) {
        rows.push({
          Secao: section.name,
          Campo: item.label,
          Valor: formatCellValue(item.value),
        });
      }
    }
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Laudo ANAVEL');
    XLSX.writeFile(wb, `ANAVEL_${result.product.code}_${result.identifier}.xlsx`);
  };

  return (
    <div className="bg-white border border-anavel-border rounded-2xl shadow-xs overflow-hidden animate-fade-in-up">
      {/* Cabeçalho do Laudo */}
      <div className="p-5 border-b border-anavel-border bg-slate-50/70 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <AnavelLogo size="sm" />
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-anavel-blue text-white text-[11px] font-mono font-bold">
                {result.product.code}
              </span>
              <h2 className="text-base font-bold text-anavel-blueDark">{result.product.name}</h2>
            </div>
            <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-slate-500">
              <span>
                Parâmetro: <strong className="font-mono text-slate-800">{result.identifier}</strong>
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {formatDateTime(result.consultedAt)}
              </span>
              <span>·</span>
              <span className="font-mono text-[11px] text-slate-600">{result.pericialHash}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <span
            className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold tabular-nums border ${
              result.billedAmount === 0
                ? 'bg-anavel-greenSoft text-anavel-green border-green-200'
                : 'bg-anavel-blueSoft text-anavel-blue border-blue-200'
            }`}
          >
            {result.billedAmount === 0 ? 'Gratuito (R$ 0,00)' : formatCurrency(result.billedAmount)}
          </span>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-anavel-blue text-white text-xs font-semibold hover:bg-anavel-blueHover transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            PDF
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-anavel-green text-white text-xs font-semibold hover:bg-anavel-greenHover transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir
          </button>
        </div>
      </div>

      {/* Banner Verde ANAVEL de Reuso no Banco Compartilhado */}
      {result.sharedBanner && (
        <div
          role="status"
          aria-live="polite"
          className="mx-5 mt-5 p-4 rounded-xl bg-anavel-greenSoft border border-green-300 flex items-start gap-3"
        >
          <CheckCircle2 className="w-5 h-5 text-anavel-green shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-slate-800 leading-relaxed font-medium">
            {result.sharedBanner}
          </p>
        </div>
      )}

      {/* Quadros por Módulo (quando for Produto Composto com múltiplos módulos) */}
      {result.modules && result.modules.length > 0 && (
        <div className="px-5 pt-5 space-y-4">
          {result.modules.map((mod) => (
            <section key={mod.moduleKey} className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-anavel-blue text-white text-xs font-bold uppercase tracking-wide flex flex-wrap items-center justify-between gap-2">
                <span>{mod.moduleName || mod.moduleKey}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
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
                  <span>CONSULTA INDISPONÍVEL — Não foi possível concluir a verificação deste módulo no momento.</span>
                </div>
              ) : mod.data && typeof mod.data === 'object' ? (
                <div className="divide-y divide-slate-100">
                  {Object.entries(mod.data).map(([k, v]) => (
                    <div
                      key={k}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 px-4 py-2.5 text-xs hover:bg-slate-50/70"
                    >
                      <span className="font-semibold text-slate-600">{k.replace(/_/g, ' ')}</span>
                      <span className="sm:col-span-2 text-slate-900 font-mono whitespace-pre-wrap break-words">
                        {formatCellValue(v)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>
          ))}
        </div>
      )}

      {/* Seções Dinâmicas com apenas os parâmetros selecionados no Produto */}
      <div className="p-5 space-y-5">
        {result.sections.length === 0 && (!result.modules || result.modules.length === 0) ? (
          <div className="text-center py-8 text-sm text-slate-500">
            Nenhum dado retornado para os parâmetros configurados neste produto.
          </div>
        ) : (
          result.sections.map((section) => (
            <section key={section.name} className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-anavel-blue text-white text-xs font-bold uppercase tracking-wide">
                {section.name}
              </div>
              <div className="divide-y divide-slate-100">
                {section.items.map((item) => (
                  <div
                    key={item.key}
                    className="grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 px-4 py-2.5 text-xs hover:bg-slate-50/70 transition-colors"
                  >
                    <span className="font-semibold text-slate-600">{item.label}</span>
                    <span className="sm:col-span-2 text-slate-900 font-mono whitespace-pre-wrap break-words">
                      {formatCellValue(item.value)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ))
        )}
      </div>

      {/* Rodapé Pericial */}
      <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-anavel-green" />
          Documento emitido oficialmente pela plataforma ANAVEL
        </span>
        <span className="font-mono">Autenticidade: {result.pericialHash}</span>
      </div>
    </div>
  );
};
