import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En production, le site est servi par GitHub Pages sous /rami-71/.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/rami-71/' : '/',
  plugins: [react()],
  server: { port: 5173 },
  test: { include: ['shared/**/*.test.ts'] },
}) as any);
