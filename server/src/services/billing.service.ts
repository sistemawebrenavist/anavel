import { InvoiceStatus, ProductExecutionMode, TransactionType } from '@prisma/client';
import { prisma } from '../config/database';
import { ruleEngine } from './ruleEngine.service';
import { logger } from '../utils/logger';

export interface BillingCheckResult {
  allowed: boolean;
  code?: string;
  message?: string;
  effectivePrice: number;
}

export function getBillingCycleDates(billingDueDate = 10): { cycleStart: Date; cycleEnd: Date; dueDate: Date } {
  const now = new Date();
  const day = Math.min(Math.max(billingDueDate || 10, 1), 31);
  let startYear = now.getFullYear();
  let startMonth = now.getMonth();

  if (now.getDate() < day) {
    startMonth -= 1;
    if (startMonth < 0) {
      startMonth = 11;
      startYear -= 1;
    }
  }

  const cycleStart = new Date(startYear, startMonth, day, 0, 0, 0, 0);
  let endMonth = startMonth + 1;
  let endYear = startYear;
  if (endMonth > 11) {
    endMonth = 0;
    endYear += 1;
  }

  const cycleEnd = new Date(endYear, endMonth, day, 0, 0, 0, 0);
  cycleEnd.setMilliseconds(-1);
  const dueDate = new Date(endYear, endMonth, day, 23, 59, 59, 999);

  return { cycleStart, cycleEnd, dueDate };
}

export function resolveCompanyProductPrice(
  company: { customPrices?: any },
  product: { id: string; code: string; salePrice: any }
): number {
  const custom = (company.customPrices as Record<string, number>) || {};
  if (typeof custom[product.id] === 'number') return Number(custom[product.id]);
  if (typeof custom[product.code] === 'number') return Number(custom[product.code]);
  if (typeof custom[product.code.toUpperCase()] === 'number') return Number(custom[product.code.toUpperCase()]);
  return Number(product.salePrice || 0);
}

export class BillingService {
  /**
   * Valida elegibilidade (Pré-pago, Pós-pago, Trial, Ilimitada, Cotas, Fatura OVERDUE).
   */
  public async checkEligibility(params: {
    companyId: string;
    product: { id: string; code: string; salePrice: any; executionMode: ProductExecutionMode };
    requestedMode: 'AUTO' | 'ONLINE' | 'OFFLINE_INTERNAL';
    isSuperAdmin?: boolean;
  }): Promise<BillingCheckResult> {
    const company = await prisma.company.findUnique({ where: { id: params.companyId } });
    if (!company) {
      return { allowed: false, code: 'COMPANY_NOT_FOUND', message: 'Empresa não encontrada.', effectivePrice: 0 };
    }
    if (!company.isActive) {
      return { allowed: false, code: 'COMPANY_BLOCKED', message: 'Conta inativa ou suspensa.', effectivePrice: 0 };
    }

    if (params.isSuperAdmin || company.isUnlimited) {
      return { allowed: true, effectivePrice: 0 };
    }

    // Verifica permissão do produto contratado
    const allowedProducts = company.allowedProducts || ['ALL'];
    const isAllowed =
      allowedProducts.includes('ALL') ||
      allowedProducts.includes(params.product.id) ||
      allowedProducts.some((p) => p.toUpperCase() === params.product.code.toUpperCase());

    if (!isAllowed) {
      return {
        allowed: false,
        code: 'PRODUCT_NOT_ALLOWED',
        message: `O produto ${params.product.code} não está liberado para sua conta. Solicite liberação à administração.`,
        effectivePrice: 0,
      };
    }

    const effectivePrice = resolveCompanyProductPrice(company, params.product);

    // Regras configuráveis de Faturamento, Cotas e Trial
    const [billingRule, quotaRule, lifecycleRule] = await Promise.all([
      ruleEngine.resolve('BILLING_POLICY', { productId: params.product.id, companyId: company.id }),
      ruleEngine.resolve('QUOTA_GOVERNANCE', { productId: params.product.id, companyId: company.id }),
      ruleEngine.resolve('SUBSCRIPTION_LIFECYCLE', { productId: params.product.id, companyId: company.id }),
    ]);

    // Regra de Trial (ex: 3 dias apenas base interna)
    if (company.accountType === 'TRIAL') {
      if (company.trialExpiresAt && new Date(company.trialExpiresAt) < new Date()) {
        return {
          allowed: false,
          code: 'TRIAL_EXPIRED',
          message: 'Seu período de teste gratuito expirou. Regularize sua associação para continuar consultando.',
          effectivePrice,
        };
      }
      const offlineOnly = lifecycleRule.isEnabled ? lifecycleRule.config?.trialOfflineOnly !== false : true;
      if (offlineOnly && params.requestedMode === 'ONLINE') {
        return {
          allowed: false,
          code: 'TRIAL_OFFLINE_ONLY',
          message: 'Contas em período de teste têm acesso apenas às consultas da base interna compartilhada.',
          effectivePrice,
        };
      }
      return { allowed: true, effectivePrice: 0 };
    }

    // Limite mensal de requisições + alertas de cota 80%/100%
    if (company.monthlyRequestLimit > 0) {
      const { cycleStart, cycleEnd } = getBillingCycleDates(company.billingDueDate ?? 10);
      const count = await prisma.query.count({
        where: {
          companyId: company.id,
          status: 'COMPLETED',
          createdAt: { gte: cycleStart, lte: cycleEnd },
        },
      });
      const pct = Math.round(((count + 1) / company.monthlyRequestLimit) * 100);
      if (quotaRule.isEnabled && quotaRule.config?.alertAt80Percent && pct === company.alertThresholdPct) {
        await prisma.notification
          .create({
            data: {
              companyId: company.id,
              title: 'Cota mensal atingiu 80%',
              message: `Sua conta atingiu ${count + 1} de ${company.monthlyRequestLimit} consultas no ciclo atual.`,
              type: 'warning',
              link: '/minha-assinatura',
            },
          })
          .catch(() => {});
      }

      const allowOveruse = company.allowOveruse || Boolean(quotaRule.isEnabled && quotaRule.config?.allowOveruseDefault);
      if (count >= company.monthlyRequestLimit && !allowOveruse) {
        return {
          allowed: false,
          code: 'REQUEST_LIMIT_EXCEEDED',
          message: `Limite mensal atingido (${count}/${company.monthlyRequestLimit} consultas no ciclo).`,
          effectivePrice,
        };
      }
    }

    // Bloqueio por fatura OVERDUE
    const blockOverdue = billingRule.isEnabled ? billingRule.config?.blockOnOverdueInvoice !== false : true;
    if (blockOverdue) {
      const overdue = await prisma.invoice.findFirst({
        where: { companyId: company.id, status: InvoiceStatus.OVERDUE },
      });
      if (overdue) {
        return {
          allowed: false,
          code: 'INVOICE_OVERDUE',
          message: 'Acesso temporariamente suspenso por fatura em atraso. Regularize em Minha Assinatura.',
          effectivePrice,
        };
      }
    }

    // Pré-pago: exige saldo >= preço (para consulta online ou potencialmente tarifada)
    if (company.accountType === 'PRE_PAID' && params.requestedMode !== 'OFFLINE_INTERNAL') {
      const balance = Number(company.creditsBalance);
      if (balance < effectivePrice) {
        return {
          allowed: false,
          code: 'INSUFFICIENT_CREDITS',
          message: `Saldo insuficiente (R$ ${balance.toFixed(2)}). O valor desta consulta é R$ ${effectivePrice.toFixed(2)}. Faça uma recarga via Pix.`,
          effectivePrice,
        };
      }
    }

    // Pós-pago: verifica limite financeiro no ciclo
    if (company.accountType === 'POST_PAID' && Number(company.creditLimit) > 0) {
      const { cycleStart, cycleEnd } = getBillingCycleDates(company.billingDueDate ?? 10);
      const agg = await prisma.query.aggregate({
        where: {
          companyId: company.id,
          status: 'COMPLETED',
          createdAt: { gte: cycleStart, lte: cycleEnd },
        },
        _sum: { cost: true },
      });
      const spent = Number(agg._sum.cost || 0);
      const limit = Number(company.creditLimit);
      if (spent + effectivePrice > limit) {
        return {
          allowed: false,
          code: 'CREDIT_LIMIT_EXCEEDED',
          message: `Limite pós-pago atingido (consumido R$ ${spent.toFixed(2)} de R$ ${limit.toFixed(2)}).`,
          effectivePrice,
        };
      }
    }

    return { allowed: true, effectivePrice };
  }

  /**
   * Efetiva a cobrança de uma consulta concluída (se amount > 0).
   */
  public async chargeQuery(params: {
    companyId: string;
    queryId: string;
    productCode: string;
    amount: number;
  }): Promise<void> {
    if (params.amount <= 0) return;

    const company = await prisma.company.findUnique({ where: { id: params.companyId } });
    if (!company || company.isUnlimited || company.accountType === 'TRIAL') return;

    if (company.accountType === 'PRE_PAID') {
      await prisma.$transaction(async (tx) => {
        const updated = await tx.company.update({
          where: { id: company.id },
          data: { creditsBalance: { decrement: params.amount } },
        });
        await tx.creditTransaction.create({
          data: {
            companyId: company.id,
            type: TransactionType.QUERY_DEBIT,
            amount: -params.amount,
            balance: updated.creditsBalance,
            description: `Consulta ${params.productCode}`,
            relatedQueryId: params.queryId,
          },
        });
      });
      return;
    }

    if (company.accountType === 'POST_PAID') {
      const { cycleStart, cycleEnd, dueDate } = getBillingCycleDates(company.billingDueDate ?? 10);
      const openInvoice = await prisma.invoice.findFirst({
        where: {
          companyId: company.id,
          status: InvoiceStatus.OPEN,
          cycleStart: { gte: cycleStart },
        },
      });

      if (openInvoice) {
        await prisma.invoice.update({
          where: { id: openInvoice.id },
          data: {
            totalQueries: { increment: 1 },
            totalAmount: { increment: params.amount },
          },
        });
      } else {
        await prisma.invoice.create({
          data: {
            companyId: company.id,
            cycleStart,
            cycleEnd,
            dueDate,
            totalQueries: 1,
            totalAmount: params.amount,
            status: InvoiceStatus.OPEN,
          },
        });
      }
      logger.info(`[BILLING] Fatura pós-paga atualizada para ${company.razaoSocial}: +R$ ${params.amount.toFixed(2)}`);
    }
  }
}

export const billingService = new BillingService();
