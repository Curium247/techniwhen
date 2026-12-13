import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// `vite build --mode android` produces the Android APK web bundle (UI + background job page).
export default defineConfig(({ mode }) => {
  const isAndroid = mode === 'android';
  return {
    plugins: [react()],
    publicDir: 'public',
    build: {
      outDir: isAndroid ? 'dist-android' : 'dist',
      emptyOutDir: true,
      sourcemap: false,
      target: isAndroid ? 'es2020' : 'es2022',
      rollupOptions: isAndroid
        ? {
            input: {
              main: resolve(__dirname, 'index.html'),
              bg: resolve(__dirname, 'bg.html'),
            },
          }
        : undefined,
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:8787',
          changeOrigin: true,
        },
      },
    },
  };
});
