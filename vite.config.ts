import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The renderer is one bundle; the window picks its view from the URL hash
// (#/operator, #/output, #/stage).
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { port: 5173, strictPort: true },
  build: { outDir: 'dist', emptyOutDir: true },
});
