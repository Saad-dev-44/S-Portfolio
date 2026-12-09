import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import '@fontsource/instrument-serif/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import '@fontsource/special-elite/400.css'
import '@fontsource-variable/caveat'
import '@fontsource-variable/unbounded'
import '@/shell/core.css'
import '@/tools/kit/kit.css'
import { profile } from '@/content/profile'

const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || (vercelUrl ? `https://${vercelUrl}/` : 'http://localhost:3000/')
const title = `${profile.name} — ${profile.role}`

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description: profile.summary,
  applicationName: profile.name,
  authors: [{ name: profile.name }],
  openGraph: {
    type: 'website',
    title,
    description: profile.summary,
    siteName: profile.name,
    images: [{ url: 'og.png', width: 1200, height: 630, alt: title }],
  },
  twitter: { card: 'summary_large_image', title, description: profile.summary, images: ['og.png'] },
}

export const viewport: Viewport = {
  themeColor: '#f4f1ea',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-identity="human" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  )
}
