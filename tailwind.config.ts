import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        anavel: {
          blue: '#00338D',       // Azul institucional oficial ANAVEL
          blueDark: '#002266',   // Azul marinho profundo (header / hover)
          blueHover: '#0042B3',  // Hover de botões azuis
          blueSoft: '#EFF6FF',   // Fundo suave para itens ativos
          green: '#00843D',      // Verde bandeira ANAVEL (CTA, gratuidade, banco compartilhado)
          greenHover: '#006B31', // Hover de botões verdes
          greenSoft: '#F0FDF4',  // Banner de economia / banco compartilhado
          gold: '#FFCC00',       // Amarelo ouro ANAVEL
          goldDark: '#B45309',   // Texto âmbar de alto contraste (WCAG AA)
          surface: '#FFFFFF',    // Superfície de cards e sidebar
          bg: '#F8FAFC',         // Fundo principal do portal
          border: '#E2E8F0',     // Bordas limpas
          navy: '#0B1325',       // Superfície escura opcional (code blocks / API docs)
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'Menlo', 'monospace'],
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        'fade-in-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.97)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
      animation: {
        'fade-in-up': 'fade-in-up 220ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'scale-in': 'scale-in 180ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
