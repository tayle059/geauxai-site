import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// `server-only` throws outside a React server build, so tests get an empty module. The Next build is untouched.
const alias = {
  '@': path.resolve(import.meta.dirname),
  'server-only': path.resolve(import.meta.dirname, 'test/empty.ts'),
};

// Node environment by default; jsdom only for component tests (*.test.tsx).
export default defineConfig({
  plugins: [react()],
  resolve: { alias },
  test: {
    // The first run downloads a MySQL binary (mysql-memory-server), so hooks get a long timeout.
    hookTimeout: 180_000,
    testTimeout: 60_000,
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['**/*.test.ts'],
          exclude: ['node_modules/**', '.next/**', '.superpowers/**'],
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['**/*.test.tsx'],
          exclude: ['node_modules/**', '.next/**', '.superpowers/**'],
        },
      },
    ],
  },
});
