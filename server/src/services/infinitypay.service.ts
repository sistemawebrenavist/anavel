import axios from 'axios';
import { logger } from '../utils/logger';

export interface CreateCheckoutParams {
  orderNsu: string; // Sempre prefixado com ANV-
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  redirectUrl?: string;
  metadata?: Record<string, string>;
  items: Array<{
    quantity: number;
    price: number; // em centavos
    description: string;
  }>;
}

/**
 * Integração com o gateway InfinityPay (mesma conta godwaytecnologia do Renacred e InfoSinistros),
 * isolada por prefixo ANV- no order_nsu e webhook dedicado /api/webhooks/infinitypay.
 */
export class InfinityPayService {
  private apiUrl: string;
  private handle: string;
  private redirectUrl: string;
  private webhookUrl: string;

  constructor() {
    this.apiUrl = process.env.INFINITYPAY_API_URL || 'https://api.checkout.infinitepay.io';
    this.handle = (process.env.INFINITYPAY_HANDLE || 'godwaytecnologia').replace('$', '');
    this.redirectUrl = process.env.INFINITYPAY_REDIRECT_URL || 'https://anavel.com.br/pagamento/sucesso';
    this.webhookUrl = process.env.INFINITYPAY_WEBHOOK_URL || 'https://api.anavel.com.br/api/webhooks/infinitypay';
  }

  public async createCheckoutLink(params: CreateCheckoutParams): Promise<{ url: string }> {
    const orderNsu = params.orderNsu.startsWith('ANV-') ? params.orderNsu : `ANV-${params.orderNsu}`;
    const payload: Record<string, any> = {
      handle: this.handle,
      redirect_url: params.redirectUrl || this.redirectUrl,
      webhook_url: this.webhookUrl,
      order_nsu: orderNsu,
      customer: {},
      billing: { address: { country_code: 'BR' } },
      items: params.items.map((item) => ({
        quantity: item.quantity,
        price: item.price,
        description: item.description,
      })),
    };

    if (params.customerName) payload.customer.name = params.customerName;
    if (params.customerEmail) payload.customer.email = params.customerEmail;
    if (params.customerPhone) payload.customer.phone = params.customerPhone;
    if (params.metadata) payload.metadata = params.metadata;

    try {
      logger.info(`[INFINITYPAY] Gerando link de pagamento ANAVEL para NSU ${orderNsu}`);
      const response = await axios.post(`${this.apiUrl}/links`, payload, { timeout: 15000 });
      return response.data;
    } catch (error: any) {
      const msg = error.response?.data?.message || error.message;
      logger.error(`[INFINITYPAY] Falha ao criar checkout ${orderNsu}: ${msg}`);
      throw new Error('Não foi possível gerar o link de pagamento no momento. Tente novamente.');
    }
  }
}

export const infinityPayService = new InfinityPayService();
