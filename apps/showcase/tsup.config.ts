import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/main.ts'],
  format: ['esm'],
  platform: 'browser',
  outDir: 'dist',
  clean: true,
  noExternal: ['@aik3n/indimarx']
});
