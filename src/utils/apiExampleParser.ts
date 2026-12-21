export interface ParsedApiExample {
  baseUrl: string;
  endpointPath: string;
  httpMethod: 'GET' | 'POST';
  authType: 'QUERY_PARAM' | 'HEADER' | 'BEARER' | 'NONE';
  authKeyName: string;
  authSecret: string;
  queryParamName: string;
  sampleQueryValue: string;
  extraParams: Record<string, any>;
  detectedSummary: string[];
}

const AUTH_QUERY_KEYS = ['token', 'apikey', 'api_key', 'key', 'chave', 'access_token', 'auth'];
const AUTH_HEADER_KEYS = ['x-api-key', 'api-key', 'apikey', 'token', 'x-token', 'x-auth-token'];
const QUERY_PARAM_CANDIDATES = [
  'placa',
  'cpf',
  'cnpj',
  'cpfcnpj',
  'cpf_cnpj',
  'documento',
  'doc',
  'chassi',
  'renavam',
  'query',
  'valor',
  'termo',
  'busca',
  'rg',
  'nome',
];

function isPlaceholder(val: string): boolean {
  const v = val.trim();
  return !v || /^<.*>$/.test(v) || /^\{.*\}$/.test(v) || /^SEU_|SUA_/i.test(v);
}

function unquote(str: string): string {
  const s = str.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

/**
 * Faz o parse de uma URL de exemplo ou comando cURL colado pelo SuperAdmin
 * e extrai automaticamente URL Base, Endpoint, Método, Autenticação, Token e Parâmetros.
 */
export function parseApiExample(rawInput: string): ParsedApiExample {
  const cleaned = rawInput
    .replace(/\\\r?\n/g, ' ')
    .replace(/\r?\n/g, ' ')
    .trim();

  if (!cleaned) {
    throw new Error('Cole uma URL completa ou um comando cURL de exemplo.');
  }

  let httpMethod: 'GET' | 'POST' = 'GET';
  let rawUrl = '';
  const headers: Record<string, string> = {};
  let bodyData: Record<string, any> | null = null;

  if (/^curl\b/i.test(cleaned)) {
    // Método explícito (-X POST / --request POST)
    const methodMatch = cleaned.match(/(?:-X|--request)\s+['"]?(GET|POST|PUT|PATCH|DELETE)['"]?/i);
    if (methodMatch && methodMatch[1].toUpperCase() === 'POST') {
      httpMethod = 'POST';
    }

    // Headers (-H "Key: Value" ou --header 'Key: Value')
    const headerRegex = /(?:-H|--header)\s+(['"])(.*?)\1/gi;
    let hMatch: RegExpExecArray | null;
    while ((hMatch = headerRegex.exec(cleaned)) !== null) {
      const colonIdx = hMatch[2].indexOf(':');
      if (colonIdx > 0) {
        const k = hMatch[2].slice(0, colonIdx).trim();
        const v = hMatch[2].slice(colonIdx + 1).trim();
        headers[k] = v;
      }
    }

    // Body JSON (-d '{...}' / --data / --data-raw)
    const dataMatch = cleaned.match(/(?:-d|--data|--data-raw|--data-binary)\s+(['"])([\s\S]*?)\1/i);
    if (dataMatch) {
      httpMethod = 'POST';
      const rawBody = dataMatch[2].trim();
      try {
        const parsed = JSON.parse(rawBody);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          bodyData = parsed;
        }
      } catch {
        // Tenta form-urlencoded (chave=valor&...)
        const sp = new URLSearchParams(rawBody);
        const obj: Record<string, string> = {};
        sp.forEach((v, k) => {
          obj[k] = v;
        });
        if (Object.keys(obj).length > 0) {
          bodyData = obj;
        }
      }
    }

    // URL dentro do cURL
    const urlMatch = cleaned.match(/https?:\/\/[^\s'"]+/i);
    if (!urlMatch) {
      throw new Error('Não encontramos uma URL válida (http:// ou https://) no comando cURL.');
    }
    rawUrl = unquote(urlMatch[0]);
  } else {
    const urlMatch = cleaned.match(/https?:\/\/[^\s'"]+/i);
    if (!urlMatch) {
      throw new Error('Cole uma URL começando com https:// ou um comando cURL.');
    }
    rawUrl = unquote(urlMatch[0]);
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    throw new Error('A URL informada não é válida.');
  }

  const baseUrl = parsedUrl.origin;
  const endpointPath = parsedUrl.pathname === '/' ? '' : parsedUrl.pathname;

  let authType: ParsedApiExample['authType'] = 'NONE';
  let authKeyName = '';
  let authSecret = '';

  // 1. Detectar autenticação nos Headers
  for (const [hKey, hVal] of Object.entries(headers)) {
    const lower = hKey.toLowerCase();
    if (lower === 'authorization') {
      if (/^bearer\s+/i.test(hVal)) {
        authType = 'BEARER';
        authKeyName = 'Authorization';
        const tok = hVal.replace(/^bearer\s+/i, '').trim();
        authSecret = isPlaceholder(tok) ? '' : tok;
      } else {
        authType = 'HEADER';
        authKeyName = hKey;
        authSecret = isPlaceholder(hVal) ? '' : hVal;
      }
      break;
    }
    if (AUTH_HEADER_KEYS.includes(lower)) {
      authType = 'HEADER';
      authKeyName = hKey;
      authSecret = isPlaceholder(hVal) ? '' : hVal;
      break;
    }
  }

  // 2. Consolidar parâmetros de Query String e Body
  const allParams: Record<string, any> = {};
  parsedUrl.searchParams.forEach((v, k) => {
    allParams[k] = v;
  });
  if (bodyData) {
    Object.assign(allParams, bodyData);
  }

  // 3. Detectar autenticação em Query/Body se ainda não encontrada nos Headers
  if (authType === 'NONE') {
    for (const [pKey, pVal] of Object.entries(allParams)) {
      if (AUTH_QUERY_KEYS.includes(pKey.toLowerCase())) {
        authType = 'QUERY_PARAM';
        authKeyName = pKey;
        const valStr = String(pVal ?? '');
        authSecret = isPlaceholder(valStr) ? '' : valStr;
        delete allParams[pKey];
        break;
      }
    }
  }

  // 4. Detectar parâmetro principal da consulta (placa, cpf, cnpj, query, etc.)
  let queryParamName = '';
  let sampleQueryValue = '';
  for (const candidate of QUERY_PARAM_CANDIDATES) {
    const foundKey = Object.keys(allParams).find((k) => k.toLowerCase() === candidate);
    if (foundKey) {
      queryParamName = foundKey;
      const valStr = String(allParams[foundKey] ?? '');
      sampleQueryValue = isPlaceholder(valStr) ? '' : valStr;
      delete allParams[foundKey];
      break;
    }
  }

  // Se não achou candidato conhecido mas existe 1 parâmetro restante, usa-o como parâmetro principal
  const remainingKeys = Object.keys(allParams);
  if (!queryParamName && remainingKeys.length === 1) {
    const onlyKey = remainingKeys[0];
    queryParamName = onlyKey;
    const valStr = String(allParams[onlyKey] ?? '');
    sampleQueryValue = isPlaceholder(valStr) ? '' : valStr;
    delete allParams[onlyKey];
  }

  const detectedSummary: string[] = [
    `Método ${httpMethod}`,
    `URL Base: ${baseUrl}`,
    ...(endpointPath ? [`Endpoint: ${endpointPath}`] : []),
    `Auth: ${authType}${authKeyName ? ` (${authKeyName})` : ''}`,
    ...(queryParamName ? [`Parâmetro: ${queryParamName}`] : []),
    ...(Object.keys(allParams).length > 0 ? [`${Object.keys(allParams).length} parâmetro(s) extra(s)`] : []),
  ];

  return {
    baseUrl,
    endpointPath,
    httpMethod,
    authType,
    authKeyName,
    authSecret,
    queryParamName,
    sampleQueryValue,
    extraParams: allParams,
    detectedSummary,
  };
}
