import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    headers: securityHeaders,
    proxy: {
      '/games': `http://127.0.0.1:${process.env.PORT || 4000}`,
      '/api': {
        target: `http://127.0.0.1:${process.env.PORT || 4000}`,
        changeOrigin: false,
      },
    },
  },
  preview: {
    headers: securityHeaders,
  },
  build: {
    sourcemap: false,
    target: 'es2022',
  },
});
