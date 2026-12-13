import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist', chunkSizeWarningLimit: 2000, assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096,
    rollupOptions: mode === 'single' ? {} : { output: { manualChunks: { three: ['three'], r3f: ['@react-three/fiber', '@react-three/drei'], fx: ['@react-three/postprocessing', 'postprocessing'], react: ['react', 'react-dom', 'zustand'] } } },
  },
  assetsInclude: ['**/*.glb'],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
}));
