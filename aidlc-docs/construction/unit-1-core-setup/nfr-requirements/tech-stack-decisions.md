# Unit 1 — Tech Stack Decisions

## Pinned Dependencies (`package.json`)

### Runtime Dependencies

| Package | Version | Purpose | Notes |
|---|---|---|---|
| `phaser` | `3.85.2` | Game engine | Pinned per Q1; mid-range stability |
| `i18next` | `^23.16.0` | i18n key management | Q9: i18n-ready; English-only shipped |
| `zod` | `^3.23.0` | Runtime JSON schema validation | Used in `DataManager` for fail-fast in dev |

### Development Dependencies

| Package | Version | Purpose | Notes |
|---|---|---|---|
| `typescript` | `^5.5.0` | TypeScript compiler | Latest stable 5.x |
| `vite` | `^6.0.0` | Bundler / dev server | Vite 6 stable as of late 2024 |
| `@types/node` | `^22.0.0` | Node types for build scripts | Match Node 20 LTS |
| `vitest` | `^2.1.0` | Test runner | Vite-native; fast HMR for tests |
| `@vitest/coverage-v8` | `^2.1.0` | Coverage reporter for Vitest | V8 coverage backend |
| `fast-check` | `^3.22.0` | Property-based testing framework | PBT-09 framework choice |
| `eslint` | `^9.0.0` | Linter | ESLint 9 flat config |
| `@typescript-eslint/parser` | `^8.0.0` | TS parsing for ESLint | Matches ESLint 9 |
| `@typescript-eslint/eslint-plugin` | `^8.0.0` | TS-specific ESLint rules | — |
| `prettier` | `^3.3.0` | Code formatter | — |
| `eslint-config-prettier` | `^9.1.0` | Disables ESLint formatting rules that conflict with Prettier | — |
| `jsdom` | `^25.0.0` | DOM for Vitest UI tests | — |

### Locked Versions (Exact Pins for Critical Packages)

```json
{
  "dependencies": {
    "phaser": "3.85.2"
  }
}
```

Phaser is pinned exactly because minor releases occasionally include API breakage. All other packages use caret ranges for security patches.

---

## Browser-Native APIs (No Library Needed)

| API | Used For | Why no library |
|---|---|---|
| `crypto.subtle.digest('SHA-256', ...)` | Save data checksums (SECURITY-13) | Built-in, secure, no dependency |
| `localStorage` | Save persistence | Synchronous, simple, sufficient for client-only |
| `FileReader` | Save import (read JSON file) | Built-in |
| `Blob` + `URL.createObjectURL` | Save export (file download) | Built-in |
| `requestAnimationFrame` | Phaser uses internally | — |
| `requestIdleCallback` | Defer non-urgent work (auto-save if needed) | Built-in (Chrome/Firefox); polyfill not needed for target browsers |

---

## `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "noEmit": true,
    "resolveJsonModule": true,
    "allowImportingTsExtensions": false,
    "verbatimModuleSyntax": true,
    "useDefineForClassFields": true,
    "forceConsistentCasingInFileNames": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    }
  },
  "include": ["src/**/*", "tests/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

**Notes**:
- `strict: true` only (Q4 answer A); no `noUncheckedIndexedAccess` to reduce friction
- Path alias `@/*` for clean imports (e.g., `import { GameState } from '@/core/GameState'`)
- `target: ES2022` for native top-level await + private fields

---

## `vite.config.ts`

```typescript
import { defineConfig } from 'vite';
import path from 'node:path';

export default defineConfig({
  base: '/EverCrest/', // GitHub Pages repo name
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  build: {
    target: 'es2022',
    sourcemap: true, // Q7: public source maps
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,    // Strip console.* in production (SECURITY-09)
        drop_debugger: true,
        pure_funcs: ['Logger.debug'], // Strip debug-only logs
      },
    },
    rollupOptions: {
      output: {
        manualChunks: {
          phaser: ['phaser'],   // Separate Phaser chunk for caching
        },
      },
    },
    chunkSizeWarningLimit: 1100, // Phaser is ~1 MB
  },
  server: {
    port: 5173,
    open: true,
  },
});
```

**Key decisions**:
- `base: '/EverCrest/'` matches GitHub Pages URL path
- Source maps shipped publicly (Q7 answer C)
- `drop_console: true` strips all `console.*` in production (SECURITY-09)
- Phaser split into separate chunk for browser caching across deploys

---

## `vitest.config.ts`

```typescript
import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.{test,pbt.test}.ts'],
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
        'src/ui/**',          // UI panels covered by integration tests separately
        'src/scenes/**',      // Phaser scene create() methods difficult to test meaningfully
        'src/boot/**',        // Boot wiring covered by e2e
        '**/*.config.ts',
        'tests/**',
      ],
    },
  },
});
```

**Coverage threshold rationale**:
- 60% line coverage (Q5 answer B) is enforced
- UI / scene / boot directories excluded — they're tested via integration/e2e, not units
- Branches threshold set to 50% (slightly lower); branch coverage is the hardest to chase without test bloat

---

## `eslint.config.js` (ESLint 9 Flat Config)

```javascript
import eslint from '@eslint/js';
import tseslint from '@typescript-eslint/eslint-plugin';
import tsparser from '@typescript-eslint/parser';
import prettier from 'eslint-config-prettier';

export default [
  eslint.configs.recommended,
  {
    files: ['**/*.ts'],
    languageOptions: {
      parser: tsparser,
      parserOptions: { project: './tsconfig.json' },
    },
    plugins: { '@typescript-eslint': tseslint },
    rules: {
      ...tseslint.configs['recommended-type-checked'].rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/explicit-function-return-type': ['warn', { allowExpressions: true }],
    },
  },
  prettier,
];
```

---

## `.prettierrc.json`

```json
{
  "printWidth": 100,
  "tabWidth": 2,
  "useTabs": false,
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all",
  "arrowParens": "always",
  "endOfLine": "lf"
}
```

---

## `.github/workflows/ci.yml` (Outline)

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  build-test-deploy:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Lint
        run: npm run lint

      - name: Format check
        run: npm run format:check

      - name: Test (with coverage)
        run: npm run test:coverage

      - name: Audit dependencies
        run: npm audit --audit-level=high

      - name: Build
        run: npm run build

      - name: Deploy to GitHub Pages
        if: github.ref == 'refs/heads/main'
        uses: peaceiris/actions-gh-pages@v4
        with:
          github_token: ${{ secrets.GITHUB_TOKEN }}
          publish_dir: ./dist
```

**npm scripts** (in `package.json`):

```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:coverage": "vitest run --coverage",
    "test:watch": "vitest",
    "lint": "eslint 'src/**/*.ts' 'tests/**/*.ts'",
    "lint:fix": "eslint 'src/**/*.ts' 'tests/**/*.ts' --fix",
    "format": "prettier --write 'src/**/*.{ts,css,json}' 'tests/**/*.ts'",
    "format:check": "prettier --check 'src/**/*.{ts,css,json}' 'tests/**/*.ts'"
  }
}
```

---

## `public/_headers` (GitHub Pages Security Headers)

```
/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data:; font-src 'self' https://fonts.gstatic.com; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: geolocation=(), microphone=(), camera=()
```

**Note**: GitHub Pages historically did not honor `_headers` files (that was a Netlify/Cloudflare feature). For v1.0, fall back to setting headers via `<meta http-equiv>` in `index.html` where browser support exists (CSP yes, HSTS no — HSTS requires server header).

**Fallback for HSTS**: Recommend the player use a custom domain with Cloudflare in front of GitHub Pages for full header support. Document this in deployment readme.

---

## Library Choices Summary

| Concern | Library | Rationale |
|---|---|---|
| Game engine | Phaser 3.85.2 | Q1 |
| Bundler | Vite 6 | Fast, TypeScript-native, GitHub Pages friendly |
| Language | TypeScript 5.5 | Strict mode, modern features |
| Test runner | Vitest 2 | Vite-native, fast |
| PBT framework | fast-check 3 | PBT-09; TypeScript-friendly, excellent shrinking |
| Schema validation | Zod 3 | TypeScript-native, lightweight, great DX |
| i18n | i18next 23 | Mature, framework-agnostic |
| Linting | ESLint 9 + @typescript-eslint 8 | Standard TS toolchain |
| Formatting | Prettier 3 | Industry standard |
| Hashing | crypto.subtle (browser-native) | No dependency for SHA-256 |
| State | Custom GameState class | Per application-design.md decision |

---

## Excluded Technologies (Considered and Rejected)

| Tech | Reason for Exclusion |
|---|---|
| React / Vue / Svelte | Adds significant bundle size; HTML/CSS panels manageable with vanilla DOM (per app design Q2) |
| Redux / Zustand / MobX | GameState + EventBus pattern simpler for single-player game |
| Webpack | Vite is faster and simpler for this size of project |
| Jest | Vitest is faster and better-integrated with Vite |
| Sentry / Bugsnag | Q10 — no analytics; player privacy priority |
| PWA / Service Worker | Out of scope for v1.0; game is online-only initially |
| Lottie / GSAP | Phaser's tween system is sufficient for all v1.0 animations |
| Hand-rolled JSON validation | Zod provides better DX and error messages with minimal weight |

---

## Open Decisions Deferred to Other Units

| Decision | Deferred To |
|---|---|
| Specific sprite atlas tools (TexturePacker, Free Texture Packer) | Unit 2/3/5 — chosen when art assets created |
| Tween easing function library extensions | Unit 4/5 — Phaser has built-in easings; extend if needed |
| Save migration test data fixtures | Unit 6 — created alongside SaveMigrator |
