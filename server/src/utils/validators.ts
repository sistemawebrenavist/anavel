import { ProductInputType } from '@prisma/client';
import { isValidBrazilianPlate, normalizePlate } from './plateUtils';

export function sanitizeDigits(val: string): string {
  return String(val || '').replace(/\D/g, '');
}

export function isValidCpf(cpfRaw: string): boolean {
  const cpf = sanitizeDigits(cpfRaw);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) sum += parseInt(cpf[i], 10) * (10 - i);
  let rev = 11 - (sum % 11);
  if (rev >= 10) rev = 0;
  if (rev !== parseInt(cpf[9], 10)) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(cpf[i], 10) * (11 - i);
  rev = 11 - (sum % 11);
  if (rev >= 10) rev = 0;
  return rev === parseInt(cpf[10], 10);
}

export function isValidCnpj(cnpjRaw: string): boolean {
  const cnpj = sanitizeDigits(cnpjRaw);
  if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false;

  const calc = (base: string, weights: number[]) => {
    const sum = base.split('').reduce((acc, digit, idx) => acc + parseInt(digit, 10) * weights[idx], 0);
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };

  const d1 = calc(cnpj.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calc(cnpj.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d1 === parseInt(cnpj[12], 10) && d2 === parseInt(cnpj[13], 10);
}

export function validateProductInput(
  inputType: ProductInputType | string,
  rawValue: string
): { valid: boolean; cleaned: string; error?: string } {
  if (!rawValue || typeof rawValue !== 'string' || !rawValue.trim()) {
    return { valid: false, cleaned: '', error: 'Informe o parâmetro de pesquisa.' };
  }

  const raw = rawValue.trim();

  switch (inputType) {
    case 'CPF': {
      const digits = sanitizeDigits(raw);
      if (!isValidCpf(digits)) {
        return { valid: false, cleaned: '', error: 'CPF inválido. Informe 11 dígitos numéricos válidos.' };
      }
      return { valid: true, cleaned: digits };
    }
    case 'CNPJ': {
      const digits = sanitizeDigits(raw);
      if (!isValidCnpj(digits)) {
        return { valid: false, cleaned: '', error: 'CNPJ inválido. Informe 14 dígitos numéricos válidos.' };
      }
      return { valid: true, cleaned: digits };
    }
    case 'CPF_CNPJ': {
      const digits = sanitizeDigits(raw);
      if (digits.length === 11 && isValidCpf(digits)) return { valid: true, cleaned: digits };
      if (digits.length === 14 && isValidCnpj(digits)) return { valid: true, cleaned: digits };
      return { valid: false, cleaned: '', error: 'Documento inválido. Informe um CPF ou CNPJ válido.' };
    }
    case 'PLACA': {
      const cleaned = normalizePlate(raw);
      if (!isValidBrazilianPlate(cleaned)) {
        return {
          valid: false,
          cleaned: '',
          error: 'Placa inválida. Use o formato tradicional (ABC-1234) ou Mercosul (ABC1D23).',
        };
      }
      return { valid: true, cleaned };
    }
    case 'CHASSI': {
      const cleaned = raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      if (cleaned.length !== 17) {
        return { valid: false, cleaned: '', error: 'Chassi deve conter exatamente 17 caracteres alfanuméricos.' };
      }
      return { valid: true, cleaned };
    }
    case 'RENAVAM': {
      const cleaned = sanitizeDigits(raw);
      if (cleaned.length < 9 || cleaned.length > 11) {
        return { valid: false, cleaned: '', error: 'RENAVAM deve conter entre 9 e 11 dígitos numéricos.' };
      }
      return { valid: true, cleaned };
    }
    case 'RG': {
      const cleaned = raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      if (cleaned.length < 3 || cleaned.length > 20) {
        return { valid: false, cleaned: '', error: 'RG deve conter entre 3 e 20 caracteres.' };
      }
      return { valid: true, cleaned };
    }
    case 'NOME': {
      const cleaned = raw.replace(/\s+/g, ' ').trim().toUpperCase();
      if (cleaned.split(' ').length < 2 || cleaned.length < 5) {
        return { valid: false, cleaned: '', error: 'Informe o nome completo (pelo menos nome e sobrenome).' };
      }
      return { valid: true, cleaned };
    }
    default:
      return { valid: true, cleaned: raw };
  }
}
