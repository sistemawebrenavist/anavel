import { Request, Response } from 'express';
import crypto from 'crypto';
import { InvoiceStatus, TransactionType } from '@prisma/client';
import { prisma } from '../config/database';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { infinityPayService } from '../services/infinitypay.service';
import { ruleEngine } from '../services/ruleEngine.service';
import { logger } from '../utils/logger';

export const getSubscriptionSummary = async (req: AuthenticatedRequest, res: Response) => {
  const companyId = req.user!.companyId;
  const [company, invoices, payments, transactions, billingRule] = await Promise.all([
    prisma.company.findUnique({ where: { id: companyId } }),
    prisma.invoice.findMany({ where: { companyId }, orderBy: { dueDate: 'desc' }, take: 12 }),
    prisma.payment.findMany({ where: { companyId }, orderBy: { createdAt: 'desc' }, take: 20 }),
    prisma.creditTransaction.findMany({ where: { companyId }, orderBy: { createdAt: 'desc' }, take: 30 }),
    ruleEngine.resolve('BILLING_POLICY', { companyId }),
  ]);

  if (!company) return res.status(404).json({ success: false, message: 'Empresa não encontrada.' });

  const minCreditPurchase =
    billingRule.isEnabled && Number(billingRule.config?.minCreditPurchase) > 0
      ? Number(billingRule.config.minCreditPurchase)
      : null;

  const presetAmounts: number[] = Array.isArray(billingRule.config?.presetAmounts)
    ? billingRule.config.presetAmounts
        .map((v: any) => Number(String(v).replace(',', '.')))
        .filter((n: number) => !isNaN(n) && n > 0)
    : [];

  return res.json({
    success: true,
    minCreditPurchase,
    presetAmounts,
    company: {
      accountType: company.accountType,
      creditsBalance: Number(company.creditsBalance),
      creditLimit: Number(company.creditLimit),
      billingDueDate: company.billingDueDate,
      trialExpiresAt: company.trialExpiresAt,
      isUnlimited: company.isUnlimited,
    },
    invoices: invoices.map((i) => ({ ...i, totalAmount: Number(i.totalAmount) })),
    payments: payments.map((p) => ({ ...p, amount: Number(p.amount), paidAmount: p.paidAmount ? Number(p.paidAmount) : null })),
    transactions: transactions.map((t) => ({ ...t, amount: Number(t.amount), balance: Number(t.balance) })),
  });
};

export const createRechargeCheckout = async (req: AuthenticatedRequest, res: Response) => {
  const companyId = req.user!.companyId;
  const amount = Number(req.body?.amount || 0);
  const invoiceId = req.body?.invoiceId ? String(req.body.invoiceId) : null;

  const billingRule = await ruleEngine.resolve('BILLING_POLICY', { companyId });
  const minAmount =
    billingRule.isEnabled && Number(billingRule.config?.minCreditPurchase) > 0
      ? Number(billingRule.config.minCreditPurchase)
      : 1;

  if (!invoiceId && (isNaN(amount) || amount < minAmount)) {
    return res.status(400).json({
      success: false,
      message: `Informe um valor válido (mínimo R$ ${minAmount.toFixed(2)}).`,
    });
  }

  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) return res.status(404).json({ success: false, message: 'Empresa não encontrada.' });

  let finalAmount = amount;
  let description = `Recarga de Créditos ANAVEL - ${company.razaoSocial}`;

  if (invoiceId) {
    const inv = await prisma.invoice.findFirst({ where: { id: invoiceId, companyId } });
    if (!inv || inv.status === InvoiceStatus.PAID) {
      return res.status(400).json({ success: false, message: 'Fatura não encontrada ou já quitada.' });
    }
    finalAmount = Number(inv.totalAmount);
    description = `Pagamento de Fatura ANAVEL - ${company.razaoSocial}`;
  }

  // Prefixo exclusivo ANV- garante isolamento na conta compartilhada godwaytecnologia
  const orderNsu = `ANV-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  try {
    const checkout = await infinityPayService.createCheckoutLink({
      orderNsu,
      customerName: company.razaoSocial,
      customerEmail: company.email,
      customerPhone: company.telefone || undefined,
      items: [
        {
          quantity: 1,
          price: Math.round(finalAmount * 100),
          description,
        },
      ],
      metadata: {
        platform: 'ANAVEL',
        companyId: company.id,
        ...(invoiceId ? { invoiceId } : {}),
      },
    });

    const payment = await prisma.payment.create({
      data: {
        companyId: company.id,
        orderNsu,
        amount: finalAmount,
        status: 'PENDING',
        checkoutUrl: checkout.url,
        invoiceId,
      },
    });

    return res.status(201).json({
      success: true,
      paymentId: payment.id,
      orderNsu,
      checkoutUrl: checkout.url,
    });
  } catch (err: any) {
    return res.status(502).json({ success: false, message: err.message });
  }
};

/**
 * POST /api/webhooks/infinitypay (Idempotente e isolado por prefixo ANV-)
 */
export const handleInfinityPayWebhook = async (req: Request, res: Response) => {
  const payload = req.body || {};
  const orderNsu = String(payload.order_nsu || payload.orderNsu || '').trim();
  const transactionNsu = String(payload.transaction_nsu || payload.transactionNsu || '').trim() || null;
  const captureMethod = String(payload.capture_method || payload.captureMethod || 'pix').toLowerCase();
  const paidAmountCents = Number(payload.paid_amount || payload.amount || 0);

  if (!orderNsu || !orderNsu.startsWith('ANV-')) {
    // Ignora silenciosamente eventos que não pertencem ao ANAVEL
    return res.status(200).json({ received: true, ignored: true });
  }

  const payment = await prisma.payment.findUnique({ where: { orderNsu } });
  if (!payment) {
    logger.warn(`[WEBHOOK INFINITYPAY] Pedido não localizado no ANAVEL: ${orderNsu}`);
    return res.status(200).json({ received: true, found: false });
  }

  if (payment.status === 'PAID') {
    return res.status(200).json({ received: true, alreadyProcessed: true });
  }

  const paidAmount = paidAmountCents > 0 ? paidAmountCents / 100 : Number(payment.amount);

  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: 'PAID',
        transactionNsu,
        captureMethod,
        paidAmount,
        paidAt: new Date(),
      },
    });

    if (payment.invoiceId) {
      await tx.invoice.update({
        where: { id: payment.invoiceId },
        data: { status: InvoiceStatus.PAID, paidAt: new Date() },
      });
      const company = await tx.company.findUnique({ where: { id: payment.companyId } });
      await tx.creditTransaction.create({
        data: {
          companyId: payment.companyId,
          type: TransactionType.INVOICE_PAYMENT,
          amount: paidAmount,
          balance: company ? company.creditsBalance : 0,
          description: `Quitação de fatura via InfinityPay (${orderNsu})`,
        },
      });
    } else {
      const updated = await tx.company.update({
        where: { id: payment.companyId },
        data: { creditsBalance: { increment: paidAmount } },
      });
      await tx.creditTransaction.create({
        data: {
          companyId: payment.companyId,
          type: TransactionType.RECHARGE,
          amount: paidAmount,
          balance: updated.creditsBalance,
          description: `Recarga via InfinityPay (${captureMethod.toUpperCase()} - ${orderNsu})`,
        },
      });
    }

    await tx.notification.create({
      data: {
        companyId: payment.companyId,
        title: 'Pagamento confirmado',
        message: `Seu pagamento de R$ ${paidAmount.toFixed(2)} foi confirmado com sucesso.`,
        type: 'success',
        link: '/minha-assinatura',
      },
    });
  });

  logger.info(`[WEBHOOK INFINITYPAY] Pagamento ANAVEL confirmado: ${orderNsu} (R$ ${paidAmount.toFixed(2)})`);
  return res.status(200).json({ received: true, processed: true });
};
