import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import '@fontsource-variable/bodoni-moda/opsz.css'
import '@fontsource-variable/bodoni-moda/opsz-italic.css'
import '@fontsource-variable/reem-kufi'
import '@/styles/tokens.css'
import '@/styles/base.css'
import '@/styles/shell.css'
import '@/styles/sections.css'
import '@/styles/systems.css'
import '@/styles/ornament.css'
import '@/styles/world.css'
import '@/styles/identity.css'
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
  themeColor: '#09090a',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  )
}
