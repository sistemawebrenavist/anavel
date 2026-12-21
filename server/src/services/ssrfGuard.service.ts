import dns from 'dns/promises';
import net from 'net';

/**
 * Guarda Anti-SSRF (Security Audit Skill / ADR-003):
 * Impede que URLs dinâmicas cadastradas em IntegrationProvider apontem para
 * endereços internos, loopback, link-local ou metadados de cloud (169.254.169.254).
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/, '').toLowerCase();

  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map((n) => parseInt(n, 10));
    if (parts.length !== 4 || parts.some((n) => isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a >= 224) return true; // multicast/reserved
    return false;
  }

  if (net.isIPv6(clean)) {
    if (clean === '::1' || clean === '::') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true; // fc00::/7 ULA
    if (clean.startsWith('fe8') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
      return true; // fe80::/10 link-local
    }
    return false;
  }

  return true;
}

export async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('URL de integração inválida.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Apenas protocolos HTTP e HTTPS são permitidos para provedores externos.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Host interno ou loopback bloqueado por política de segurança (SSRF).');
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error('Endereço IP privado ou reservado bloqueado por política de segurança (SSRF).');
    }
    return parsed;
  }

  // Em testes unitários controlados, permite pular lookup DNS quando flag específica estiver ativa
  if (process.env.ANAVEL_SKIP_SSRF_DNS_FOR_TESTS === 'true') {
    return parsed;
  }

  try {
    const records = await dns.lookup(host, { all: true });
    if (!records || records.length === 0) {
      throw new Error('Não foi possível resolver o domínio do provedor.');
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        throw new Error('Domínio do provedor resolve para IP privado/reservado (bloqueado por SSRF).');
      }
    }
  } catch (err: any) {
    if (err?.message?.includes('SSRF') || err?.message?.includes('resolver')) {
      throw err;
    }
    throw new Error(`Falha na validação DNS do provedor: ${err.message}`);
  }

  return parsed;
}
