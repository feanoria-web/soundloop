import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// index.html'deki %APP_NAME% yer tutucusunu src/config.ts'teki değerle doldurur,
// böylece platformun adı yalnızca tek bir yerde durur.
function appNameInHtml(): Plugin {
  return {
    name: 'app-name-in-html',
    transformIndexHtml(html) {
      const source = readFileSync(new URL('./src/config.ts', import.meta.url), 'utf8')
      const match = source.match(/export const APP_NAME\s*=\s*['"`](.+?)['"`]/)
      return html.replaceAll('%APP_NAME%', match?.[1] ?? 'Müzik')
    },
  }
}

export default defineConfig(({ mode }) => {
  // "preview" modu: tek klasörlük, statik barındırılabilir önizleme derlemesi
  // (göreli yollar, bellek içi yönlendirme, gömülü fontlar).
  const isPreview = mode === 'preview'
  return {
    plugins: [react(), tailwindcss(), appNameInHtml()],
    base: isPreview ? './' : '/',
    build: {
      outDir: isPreview ? 'dist-preview' : 'dist',
      chunkSizeWarningLimit: 900,
      assetsInlineLimit: isPreview
        ? (file: string) => (file.endsWith('.woff2') ? true : undefined)
        : undefined,
    },
  }
})
