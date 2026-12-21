import { useEffect, useState } from 'react';
import { api } from '../services/api';

export interface PublicPlatformConfig {
  support_email?: string;
  support_whatsapp?: string;
  company_legal_name?: string;
  company_cnpj?: string;
  trial_days?: number;
}

let cachedConfig: PublicPlatformConfig | null = null;
let inflightPromise: Promise<PublicPlatformConfig> | null = null;

async function fetchPublicConfig(): Promise<PublicPlatformConfig> {
  if (cachedConfig) return cachedConfig;
  if (!inflightPromise) {
    inflightPromise = api
      .get('/api/public/config')
      .then(({ data }) => {
        cachedConfig = data?.success && data.settings ? data.settings : {};
        return cachedConfig!;
      })
      .catch(() => ({}))
      .finally(() => {
        inflightPromise = null;
      });
  }
  return inflightPromise;
}

export function usePublicConfig(): PublicPlatformConfig {
  const [config, setConfig] = useState<PublicPlatformConfig>(cachedConfig || {});

  useEffect(() => {
    let active = true;
    fetchPublicConfig().then((cfg) => {
      if (active) setConfig(cfg);
    });
    return () => {
      active = false;
    };
  }, []);

  return config;
}
