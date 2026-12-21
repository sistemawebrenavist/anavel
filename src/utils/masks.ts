export function formatCurrency(value: number | string | null | undefined): string {
  const num = Number(value || 0);
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatDateTime(dateStr?: string | Date | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function maskInputByType(inputType: string, raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (inputType === 'CPF') {
    const d = digits.slice(0, 11);
    return d
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  if (inputType === 'CNPJ') {
    const d = digits.slice(0, 14);
    return d
      .replace(/^(\d{2})(\d)/, '$1.$2')
      .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1/$2')
      .replace(/(\d{4})(\d)/, '$1-$2');
  }
  if (inputType === 'CPF_CNPJ') {
    return digits.length <= 11 ? maskInputByType('CPF', raw) : maskInputByType('CNPJ', raw);
  }
  if (inputType === 'PLACA') {
    return raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 7);
  }
  if (inputType === 'CHASSI') {
    return raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 17);
  }
  if (inputType === 'RENAVAM') {
    return digits.slice(0, 11);
  }
  return raw;
}

export function getInputPlaceholder(inputType: string): string {
  switch (inputType) {
    case 'PLACA':
      return 'Ex: ABC1D23 ou ABC1234';
    case 'CPF':
      return '000.000.000-00';
    case 'CNPJ':
      return '00.000.000/0000-00';
    case 'CPF_CNPJ':
      return 'CPF ou CNPJ';
    case 'CHASSI':
      return '17 caracteres do chassi';
    case 'RENAVAM':
      return '9 a 11 dígitos do RENAVAM';
    case 'RG':
      return 'Número do RG';
    case 'NOME':
      return 'Nome completo';
    default:
      return 'Informe o parâmetro da consulta';
  }
}
