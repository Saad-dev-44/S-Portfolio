import type { NextConfig } from 'next'

/**
 * Static export: the site is fully static, so it deploys to GitHub Pages,
 * Vercel, Netlify or any CDN. On GitHub Pages the workflow passes the
 * repository sub-path through NEXT_PUBLIC_BASE_PATH (e.g. "/S-Portfolio").
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || ''

const config: NextConfig = {
  output: 'export',
  basePath,
  trailingSlash: true,
  reactStrictMode: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  transpilePackages: ['three'],
}

export default config
