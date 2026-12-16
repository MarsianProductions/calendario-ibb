import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('gsap')) return 'vendor-gsap';
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('react-dom') || id.includes('/react/') || id.includes('scheduler')) {
              return 'vendor-react';
            }
            if (id.includes('canvas-confetti')) return undefined;
            return 'vendor-supabase';
          }
          if (
            id.includes('/src/lib/security') ||
            id.includes('/src/lib/supabaseConfig') ||
            id.endsWith('/src/types.ts')
          ) {
            return 'security-core';
          }
          return undefined;
        },
      },
    },
  },
});
