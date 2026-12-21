import React from 'react';
import ConfiguracoesCliente from '../assinante/ConfiguracoesCliente';

export default function ConfiguracoesAdmin() {
  return (
    <div className="space-y-6">
      <div className="bg-anavel-blueSoft border border-blue-200 rounded-2xl p-4 text-xs text-anavel-blueDark max-w-3xl">
        <strong>Infraestrutura Isolada ANAVEL:</strong> API na porta <code className="font-mono">3004</code>, banco{' '}
        <code className="font-mono">anavel_production</code>, prefixo InfinityPay <code className="font-mono">ANV-</code> e
        regras gerenciadas em <strong>Regras do Sistema</strong>.
      </div>
      <ConfiguracoesCliente />
    </div>
  );
}
