export interface DetectedField {
  path: string;
  sampleValue: any;
  dataType: 'string' | 'number' | 'boolean' | 'array' | 'object' | 'null';
  isNullOrEmpty: boolean;
  suggestedLabel: string;
  suggestedSection: string;
  isLikelyDuplicateCode: boolean;
}

export interface SelectedDisplayField {
  key: string;
  sourcePath: string;
  label: string;
  section?: string;
  order?: number;
  showInWeb?: boolean;
  showInApi?: boolean;
}

export interface ProductDisplayConfig {
  selectedFields?: SelectedDisplayField[];
  hideNulls?: boolean;
}

const DEFAULT_BLOCKED_KEYS = new Set([
  'api_central',
  'fornecedor',
  'provedor',
  'provider',
  'token',
  'api_key',
  'apikey',
  'tempo_resposta_ms',
  'upstream',
  'upstream_url',
]);

const DEFAULT_BLOCKED_PATTERNS = [
  /https?:\/\/[^\s]*(fetchbrasil|infosinistros|wdapi|futuredata|ultracheck)[^\s]*/gi,
  /\b(fetchbrasil(\.pro)?|infosinistros(\.com\.br)?|wdapi|futuredata|ultracheck)\b/gi,
  /FB-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}/gi,
  /intg_live_[a-zA-Z0-9_]+/gi,
];

/**
 * Lê valor aninhado por caminho pontilhado (ex: "veiculo.placa" ou "api_central.success")
 */
export function getByPath(obj: any, pathStr?: string | null): any {
  if (!obj || !pathStr || !pathStr.trim()) return obj;
  const parts = pathStr.trim().split('.').filter(Boolean);
  let cur = obj;
  for (const part of parts) {
    if (cur === null || cur === undefined) return undefined;
    if (Array.isArray(cur)) {
      const idx = Number(part);
      cur = Number.isInteger(idx) ? cur[idx] : cur.map((item) => item?.[part]);
    } else if (typeof cur === 'object') {
      cur = cur[part];
    } else {
      return undefined;
    }
  }
  return cur;
}

/**
 * Sanitização Whitelabel obrigatória (Sigilo Absoluto de Fontes):
 * Remove menções a provedores terceiros, URLs, tokens e chaves técnicas.
 */
export function sanitizeWhitelabel(
  obj: any,
  options?: { blockedTerms?: string[]; blockedKeys?: string[]; stripNulls?: boolean }
): any {
  const extraKeys = new Set((options?.blockedKeys || []).map((k) => k.toLowerCase()));
  const extraTerms = (options?.blockedTerms || []).filter(Boolean);
  const stripNulls = options?.stripNulls ?? false;

  const sanitizeString = (input: string): string | undefined => {
    let text = input.trim();
    if (stripNulls && (text === '' || text.toLowerCase() === 'null' || text.toLowerCase() === 'n/a')) {
      return undefined;
    }
    for (const regex of DEFAULT_BLOCKED_PATTERNS) {
      text = text.replace(regex, '');
    }
    for (const term of extraTerms) {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      text = text.replace(new RegExp(escaped, 'gi'), '');
    }
    text = text.replace(/\s{2,}/g, ' ').trim();
    if (stripNulls && text === '') return undefined;
    return text;
  };

  const walk = (node: any): any => {
    if (node === null || node === undefined) {
      return stripNulls ? undefined : node;
    }
    if (typeof node === 'string') {
      return sanitizeString(node);
    }
    if (typeof node !== 'object') {
      return node;
    }
    if (Array.isArray(node)) {
      const mapped = node.map(walk).filter((v) => !stripNulls || (v !== undefined && v !== null));
      return mapped;
    }

    const out: Record<string, any> = {};
    for (const [key, val] of Object.entries(node)) {
      const low = key.toLowerCase();
      if (DEFAULT_BLOCKED_KEYS.has(low) || extraKeys.has(low)) continue;
      if (low === 'origem' && typeof val === 'string' && /fetch|info|wdapi|future|ultra/i.test(val)) {
        continue;
      }
      const cleaned = walk(val);
      if (stripNulls && (cleaned === undefined || cleaned === null)) continue;
      if (stripNulls && typeof cleaned === 'object' && !Array.isArray(cleaned) && Object.keys(cleaned).length === 0) {
        continue;
      }
      out[key] = cleaned;
    }
    return out;
  };

  return walk(obj);
}

/**
 * Mascaramento LGPD configurável para nomes e documentos em campos alvo
 */
export function applyLgpdMasking(
  obj: any,
  options?: { maskNames?: boolean; maskDocuments?: boolean; targetFields?: string[] }
): any {
  if (!obj || typeof obj !== 'object') return obj;
  const targets = new Set((options?.targetFields || []).map((f) => f.toLowerCase()));

  const maskName = (name: string) => {
    const parts = name.trim().split(/\s+/);
    if (parts.length <= 1) return `${name.slice(0, 2)}***`;
    return parts.map((p, i) => (i === 0 ? p : `${p[0]}***`)).join(' ');
  };

  const maskDoc = (doc: string) => {
    const digits = doc.replace(/\D/g, '');
    if (digits.length === 11) return `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**`;
    if (digits.length === 14) return `**.${digits.slice(2, 5)}.${digits.slice(5, 8)}/****-**`;
    return '***';
  };

  const walk = (node: any, prefix = ''): any => {
    if (Array.isArray(node)) return node.map((item) => walk(item, prefix));
    if (!node || typeof node !== 'object') return node;

    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(node)) {
      const fullPath = prefix ? `${prefix}.${k}` : k;
      const matchTarget = targets.size === 0 || targets.has(fullPath.toLowerCase()) || targets.has(k.toLowerCase());
      if (typeof v === 'string' && matchTarget) {
        if (options?.maskDocuments && /(cpf|cnpj|documento|doc)/i.test(k)) {
          out[k] = maskDoc(v);
          continue;
        }
        if (options?.maskNames && /(nome|segurado|proprietario|titular)/i.test(k)) {
          out[k] = maskName(v);
          continue;
        }
      }
      out[k] = walk(v, fullPath);
    }
    return out;
  };

  return walk(obj);
}

const HUMANIZED_LABELS: Record<string, string> = {
  data: 'Registros Localizados',
  content: 'Registros / Processos',
  items: 'Itens Localizados',
  results: 'Resultados',
  records: 'Registros',
  cpf_cnpj: 'CPF / CNPJ',
  cpfcnpj: 'CPF / CNPJ',
  numero_processo: 'Número do Processo',
  numeroprocesso: 'Número do Processo',
  numero_processo_sintetico: 'Processo Sintético',
  data_hora_atualizacao: 'Última Atualização',
  data_hora_ultimo_movimento: 'Último Movimento',
  data_hora_ultima_atualizacao_codex: 'Atualização Codex',
  placa_antiga: 'Placa Antiga',
  number_of_elements: 'Registros Retornados',
  max_elements_size: 'Limite por Página',
};

function prettifyFieldLabel(key: string): string {
  const leaf = key.split('.').pop() || key;
  const snake = leaf
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .replace(/[\s-]+/g, '_')
    .toLowerCase();
  if (HUMANIZED_LABELS[snake]) return HUMANIZED_LABELS[snake];
  if (HUMANIZED_LABELS[leaf.toLowerCase()]) return HUMANIZED_LABELS[leaf.toLowerCase()];

  return leaf
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

/**
 * Extrai a árvore de campos de um JSON real retornado no probe do Wizard de Produto,
 * permitindo ao Admin escolher via checkbox exatamente quais parâmetros exibir no laudo.
 */
export function extractDetectedFields(payload: any, maxDepth = 4): DetectedField[] {
  const fields: DetectedField[] = [];
  const seen = new Set<string>();

  const walk = (node: any, prefix: string, depth: number) => {
    if (depth > maxDepth || node === null || node === undefined) return;
    if (typeof node !== 'object') return;

    if (Array.isArray(node)) {
      if (prefix && !seen.has(prefix)) {
        seen.add(prefix);
        fields.push({
          path: prefix,
          sampleValue: node.length > 0 ? `[${node.length} item(ns)]` : '[]',
          dataType: 'array',
          isNullOrEmpty: node.length === 0,
          suggestedLabel: prettifyFieldLabel(prefix),
          suggestedSection: prefix.includes('.') ? prettifyFieldLabel(prefix.split('.')[0]) : 'Registros',
          isLikelyDuplicateCode: false,
        });
      }
      return;
    }

    const siblingKeys = Object.keys(node).map((k) => k.toLowerCase());

    for (const [key, val] of Object.entries(node)) {
      if (DEFAULT_BLOCKED_KEYS.has(key.toLowerCase())) continue;
      const fullPath = prefix ? `${prefix}.${key}` : key;
      const section = prefix ? prettifyFieldLabel(prefix.split('.')[0]) : 'Dados Gerais';

      if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
        walk(val, fullPath, depth + 1);
        continue;
      }

      if (seen.has(fullPath)) continue;
      seen.add(fullPath);

      const isNullOrEmpty =
        val === null ||
        val === undefined ||
        (typeof val === 'string' && (val.trim() === '' || /^null$|^n\/a$/i.test(val.trim()))) ||
        (Array.isArray(val) && val.length === 0);

      const lowKey = key.toLowerCase();
      const isLikelyDuplicateCode =
        (lowKey.startsWith('cod') || lowKey.endsWith('_id') || lowKey.endsWith('codigo')) &&
        siblingKeys.some((sk) => sk !== lowKey && (sk.includes('desc') || sk.includes('nome') || sk.includes('municipio')));

      const dataType: DetectedField['dataType'] =
        val === null || val === undefined
          ? 'null'
          : Array.isArray(val)
          ? 'array'
          : (typeof val as DetectedField['dataType']);

      fields.push({
        path: fullPath,
        sampleValue: Array.isArray(val) ? `[${val.length} item(ns)]` : val,
        dataType,
        isNullOrEmpty,
        suggestedLabel: prettifyFieldLabel(fullPath),
        suggestedSection: section,
        isLikelyDuplicateCode,
      });
    }
  };

  walk(payload, '', 0);
  return fields;
}

/**
 * Projeta somente os parâmetros selecionados no Product.displayConfig, aplicando
 * o fieldMapping da integração que respondeu (garantindo layout idêntico entre primária e contingências).
 */
export function projectDisplayFields(
  sanitizedData: any,
  displayConfig?: ProductDisplayConfig | null,
  fieldMapping?: Record<string, string> | null,
  channel: 'WEB' | 'API' = 'WEB'
): {
  sections: Array<{ name: string; items: Array<{ key: string; label: string; value: any }> }>;
  flat: Record<string, any>;
} {
  const selected = displayConfig?.selectedFields || [];
  const hideNulls = displayConfig?.hideNulls ?? true;

  // Se o Admin não restringiu campos ainda, projeta automaticamente a estrutura sanitizada
  if (selected.length === 0) {
    const detected = extractDetectedFields(sanitizedData);
    const filtered = hideNulls ? detected.filter((f) => !f.isNullOrEmpty) : detected;
    const sectionMap = new Map<string, Array<{ key: string; label: string; value: any }>>();
    const flat: Record<string, any> = {};

    for (const f of filtered) {
      const value = getByPath(sanitizedData, f.path);
      flat[f.path] = value;
      const arr = sectionMap.get(f.suggestedSection) || [];
      arr.push({ key: f.path, label: f.suggestedLabel, value });
      sectionMap.set(f.suggestedSection, arr);
    }

    return {
      sections: Array.from(sectionMap.entries()).map(([name, items]) => ({ name, items })),
      flat,
    };
  }

  const ordered = [...selected]
    .filter((f) => (channel === 'WEB' ? f.showInWeb !== false : f.showInApi !== false))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const sectionMap = new Map<string, Array<{ key: string; label: string; value: any }>>();
  const flat: Record<string, any> = {};

  // Detecta grupos de campos selecionados dentro de arrays (ex: data.0.placa, content.0.numeroProcesso)
  // para projetar TODOS os elementos do array (0..N-1) em vez de apenas o índice [0]!
  const arrayGroups = new Map<
    string,
    {
      sectionName: string;
      fields: Array<{ subPath: string; label: string; key: string }>;
    }
  >();

  for (const field of ordered) {
    const mappedPath = fieldMapping?.[field.key] || field.sourcePath;
    const arrayMatch = mappedPath.match(/^(.+?)\.0\.(.+)$/);

    if (arrayMatch) {
      const [, arrayRootPath, subPath] = arrayMatch;
      const arrVal = getByPath(sanitizedData, arrayRootPath);
      if (Array.isArray(arrVal)) {
        const group = arrayGroups.get(arrayRootPath) || {
          sectionName: field.section || prettifyFieldLabel(arrayRootPath),
          fields: [],
        };
        group.fields.push({
          subPath,
          label: field.label || prettifyFieldLabel(subPath),
          key: field.key,
        });
        arrayGroups.set(arrayRootPath, group);
        continue;
      }
    }

    const value = getByPath(sanitizedData, mappedPath);

    const isEmpty =
      value === undefined ||
      value === null ||
      (typeof value === 'string' && value.trim() === '') ||
      (Array.isArray(value) && value.length === 0);

    if (hideNulls && isEmpty) continue;

    flat[field.key] = value;
    const sectionName = field.section || 'Dados da Consulta';
    const arr = sectionMap.get(sectionName) || [];
    arr.push({
      key: field.key,
      label: field.label || prettifyFieldLabel(field.key),
      value,
    });
    sectionMap.set(sectionName, arr);
  }

  // Materializa cada array projetando TODOS os itens (0..N-1) somente com os subcampos selecionados
  for (const [arrayRootPath, group] of arrayGroups.entries()) {
    const arrVal = getByPath(sanitizedData, arrayRootPath);
    if (!Array.isArray(arrVal) || arrVal.length === 0) continue;

    const projectedItems = arrVal
      .map((entry) => {
        const row: Record<string, any> = {};
        for (const f of group.fields) {
          const v = getByPath(entry, f.subPath);
          const isEmpty =
            v === undefined ||
            v === null ||
            (typeof v === 'string' && v.trim() === '') ||
            (Array.isArray(v) && v.length === 0);
          if (hideNulls && isEmpty) continue;
          row[f.label] = v;
        }
        return row;
      })
      .filter((row) => Object.keys(row).length > 0);

    if (projectedItems.length === 0) continue;

    flat[arrayRootPath] = projectedItems;
    const arr = sectionMap.get(group.sectionName) || [];
    arr.push({
      key: arrayRootPath,
      label: prettifyFieldLabel(arrayRootPath),
      value: projectedItems,
    });
    sectionMap.set(group.sectionName, arr);
  }

  return {
    sections: Array.from(sectionMap.entries()).map(([name, items]) => ({ name, items })),
    flat,
  };
}
