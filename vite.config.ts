import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the app from /hisaab-kitaab/.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/hisaab-kitaab/' : '/',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 700 },
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    environment: 'node',
  },
}));
