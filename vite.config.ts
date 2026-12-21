import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// MBDS importe JetBrains Mono depuis Google Fonts. Rami 71 ne s'en sert pas (blocs de code et
// préfixes de champ uniquement) : l'import retardait le premier affichage et envoyait l'adresse IP
// de chaque visiteur à Google. On le retire ici, sans modifier les fichiers de MBDS.
function noGoogleFonts(): Plugin {
  return {
    name: 'rami71-no-google-fonts',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('/ds/mbds/') || !id.split('?')[0].endsWith('.css')) return null;
      const out = code.replace(/@import\s+url\(['"]?https:\/\/fonts\.googleapis\.com[^)]*\)\s*;?/g, '');
      return out === code ? null : { code: out, map: null };
    },
  };
}

// En production, le site est servi par GitHub Pages sous /rami-71/.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/rami-71/' : '/',
  plugins: [noGoogleFonts(), react()],
  server: { port: 5173 },
  test: { include: ['shared/**/*.test.ts'] },
}) as any);
