import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function appNameInHtml(): Plugin {
  return {
    name: 'app-name-in-html',
    transformIndexHtml(html) {
      const source = readFileSync(new URL('./src/config.ts', import.meta.url), 'utf8')
      const match = source.match(/export const APP_NAME\s*=\s*['"`](.+?)['"`]/)
      return html.replaceAll('%APP_NAME%', match?.[1] ?? 'Soundloop')
    },
  }
}

export default defineConfig(({ mode }) => {
  const isPreview = mode === 'preview'
  const apiTarget = process.env.VITE_DEV_SERVER_TARGET ?? 'http://127.0.0.1:3000'

  return {
    plugins: [react(), tailwindcss(), appNameInHtml()],
    base: isPreview ? './' : '/',
    server: {
      host: true,
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
        },
        '/uploads': {
          target: apiTarget,
          changeOrigin: true,
        },
        '/ws': {
          target: apiTarget.replace(/^http/, 'ws'),
          ws: true,
          changeOrigin: true,
        },
      },
    },
    build: {
      outDir: isPreview ? 'dist-preview' : 'dist',
      chunkSizeWarningLimit: 900,
      assetsInlineLimit: isPreview
        ? (file: string) => (file.endsWith('.woff2') ? true : undefined)
        : undefined,
    },
  }
})
