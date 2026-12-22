import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  const rawFlag = process.env.VITE_ENABLE_CONDITION_GUIDES?.trim().toLowerCase();
  const conditionGuidesEnabled = rawFlag === 'false' || rawFlag === '0' ? false : true;

  return {
    base: './',
    define: {
      'import.meta.env.VITE_ENABLE_CONDITION_GUIDES': JSON.stringify(
        String(conditionGuidesEnabled)
      ),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.svg',
          'favicon.ico',
          'apple-touch-icon.png',
          'icon-192x192.png',
          'icon-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: './',
          name: 'MIZANUTRA — Algerian Clinical Nutrition',
          short_name: 'MIZANUTRA',
          description:
            'Trilingual EN/FR/AR Algerian food composition encyclopedia, nutrition calculators, and recipe analyzer.',
          theme_color: '#0F4C45',
          background_color: '#FAFAF7',
          display: 'standalone',
          start_url: './',
          scope: './',
          icons: [
            {
              src: './icon-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: './icon-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: './pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,avif,woff,woff2}'],
          navigateFallbackDenylist: [
            /\.xml(\?.*)?$/i,
            /\.txt(\?.*)?$/i,
            /^\/sitemap\.xml$/i,
            /^\/robots\.txt$/i,
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      {
        name: 'sitemap-content-type',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url && /^\/sitemap\.xml(\?|$)/i.test(req.url)) {
              res.setHeader('Content-Type', 'application/xml; charset=utf-8');
            }
            next();
          });
        },
        configurePreviewServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url && /^\/sitemap\.xml(\?|$)/i.test(req.url)) {
              res.setHeader('Content-Type', 'application/xml; charset=utf-8');
            }
            next();
          });
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/scheduler/')
            ) {
              return 'react-vendor';
            }
            if (id.includes('node_modules/lucide-react')) {
              return 'icons';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
