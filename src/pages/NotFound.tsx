import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Home as HomeIcon, LogIn } from 'lucide-react';
import { AnavelLogo } from '../components/ui/AnavelLogo';
import { Footer } from '../components/layout/Footer';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-anavel-bg flex flex-col justify-between">
      {/* Barra superior institucional */}
      <div className="bg-anavel-blueDark text-white text-xs py-2 px-4 text-center font-semibold">
        <span className="text-anavel-gold">ANAVEL</span> – Associação Nacional dos Revendedores de Veículos
      </div>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-anavel-border rounded-3xl p-8 sm:p-10 text-center shadow-sm">
          <div className="flex justify-center mb-6">
            <AnavelLogo size="md" />
          </div>

          <p className="text-6xl font-extrabold font-mono text-anavel-blue tracking-tight">404</p>
          <h1 className="text-xl font-extrabold text-anavel-blueDark mt-3">
            Página não encontrada
          </h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            O endereço acessado não existe ou foi movido. Volte para a página inicial ou acesse diretamente a Área do Associado.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold transition-colors"
            >
              <HomeIcon className="w-4 h-4" />
              Voltar ao Início
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold transition-colors"
            >
              <LogIn className="w-4 h-4" />
              Área do Associado
            </Link>
            <button
              type="button"
              onClick={() => window.history.back()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar
            </button>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
