import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { execSync } from 'node:child_process'
import { gzipSync } from 'node:zlib'

/**
 * Build-stats plugin.
 * After bundling, measures every JS/CSS file (raw + gzip) and injects the real
 * numbers into the bundle so SYS-06 ("This Site") can report its own weight.
 */
function buildStats(): Plugin {
  return {
    name: 'sb-build-stats',
    apply: 'build',
    generateBundle(_opts, bundle) {
      let js = 0, jsGz = 0, css = 0, cssGz = 0, chunks = 0
      for (const file of Object.values(bundle)) {
        const src = file.type === 'chunk' ? file.code : file.source
        const buf = typeof src === 'string' ? Buffer.from(src) : Buffer.from(src)
        if (file.fileName.endsWith('.js')) {
          js += buf.length; jsGz += gzipSync(buf).length; chunks++
        } else if (file.fileName.endsWith('.css')) {
          css += buf.length; cssGz += gzipSync(buf).length
        }
      }
      const stats = JSON.stringify({ js, jsGz, css, cssGz, chunks })
      const literal = JSON.stringify(stats)
      for (const file of Object.values(bundle)) {
        if (file.type === 'chunk' && file.code.includes('__SB_BUILD_STATS__')) {
          file.code = file.code.replace(/(["'`])__SB_BUILD_STATS__\1/g, literal)
        }
      }
    },
  }
}

function commit(): string {
  // Hosts expose the commit themselves (Vercel, GitHub Actions, Netlify); fall back to git.
  const env = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || process.env.COMMIT_REF
  if (env) return env.slice(0, 7)
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'local'
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), buildStats()],
  define: {
    __COMMIT__: JSON.stringify(commit()),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  build: {
    target: 'es2022',
    cssMinify: true,
    reportCompressedSize: true,
  },
})
