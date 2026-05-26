import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      phaser: path.resolve(__dirname, 'tests/__mocks__/phaser.ts'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.{test,pbt.test}.ts'],
    exclude: ['tests/e2e/**', 'node_modules/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      thresholds: {
        lines: 60,
        functions: 60,
        branches: 50,
        statements: 60,
      },
      exclude: [
        'src/scenes/**',
        'src/boot/**',
        '**/*.config.ts',
        'tests/**',
        'src/**/*.d.ts',
        'tests/e2e/**',
      ],
    },
    benchmark: {
      include: ['tests/perf/**/*.bench.ts'],
    },
  },
});
