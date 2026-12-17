import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const pkgDeps: string[] = [];
const deps = new Set([
  'react',
  'react/jsx-runtime',
  'react/jsx-dev-runtime',
  'react-dom',
  'react-dom/client',
  'react-dom/server',
  ...pkgDeps,
]);

export default defineConfig(() => ({
  build: { target: 'esnext', sourcemap: false, reportCompressedSize: false, chunkSizeWarningLimit: 1600 },
  server: {
    host: '::',
    port: 8080,
    cors: true,
    hmr: { overlay: false },
  },
  optimizeDeps: {
    include: [...deps],
    entries: ['index.html', 'src/**/*.{ts,tsx,js,jsx}'],
  },
  plugins: [react()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: { '@': path.resolve(__dirname, './src') },
  },
}));
