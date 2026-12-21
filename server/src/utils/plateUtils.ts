/**
 * Utilitários para normalização de placas brasileiras e conversão Mercosul <-> Antiga.
 * Exemplo: AZZ2H58 <-> AZZ2758
 */
const LETRA_PARA_DIGITO: Record<string, string> = {
  A: '0', B: '1', C: '2', D: '3', E: '4',
  F: '5', G: '6', H: '7', I: '8', J: '9',
};

const DIGITO_PARA_LETRA: Record<string, string> = {
  '0': 'A', '1': 'B', '2': 'C', '3': 'D', '4': 'E',
  '5': 'F', '6': 'G', '7': 'H', '8': 'I', '9': 'J',
};

export function normalizePlate(raw: string): string {
  return String(raw || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().trim();
}

export function isValidBrazilianPlate(raw: string): boolean {
  const clean = normalizePlate(raw);
  return /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(clean);
}

/**
 * Gera todas as variações possíveis da placa (original + convertida Mercosul/Antiga)
 */
export function generatePlateVariations(raw: string): string[] {
  const clean = normalizePlate(raw);
  const variations = new Set<string>([clean]);

  if (clean.length !== 7 || !isValidBrazilianPlate(clean)) {
    return Array.from(variations);
  }

  const fifth = clean[4];
  if (LETRA_PARA_DIGITO[fifth]) {
    // Mercosul -> Antiga
    variations.add(`${clean.slice(0, 4)}${LETRA_PARA_DIGITO[fifth]}${clean.slice(5)}`);
  } else if (DIGITO_PARA_LETRA[fifth]) {
    // Antiga -> Mercosul
    variations.add(`${clean.slice(0, 4)}${DIGITO_PARA_LETRA[fifth]}${clean.slice(5)}`);
  }

  return Array.from(variations);
}
