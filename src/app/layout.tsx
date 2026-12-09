import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/archivo/wdth.css'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import '@/styles/globals.css'

import { identity } from '@/content/site'
import SmoothScroll from '@/components/layout/SmoothScroll'
import Preloader from '@/components/layout/Preloader'
import Header from '@/components/layout/Header'
import RevealController from '@/components/layout/RevealController'
import Cursor from '@/components/cursor/Cursor'
import SceneRoot from '@/components/scene/SceneRoot'

const title = `${identity.name} — ${identity.positioning.join(' · ')}`
const description =
  'Saad Bhalil engineers high-craft software systems, stress-tests frontier AI, executes in digital-asset markets and builds the commercial pipelines that turn technical leverage into revenue.'

/** Your final domain. On Vercel it is picked up automatically; set NEXT_PUBLIC_SITE_URL to override. */
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || (vercelUrl ? `https://${vercelUrl}/` : 'http://localhost:3000/')

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  applicationName: identity.name,
  authors: [{ name: identity.name }],
  openGraph: {
    type: 'website',
    title,
    description,
    siteName: identity.name,
    images: [{ url: 'og.png', width: 1200, height: 630, alt: title }],
  },
  twitter: { card: 'summary_large_image', title, description, images: ['og.png'] },
  robots: { index: true, follow: true },
}

export const viewport: Viewport = {
  themeColor: '#060608',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

/* Runs before paint: flags JS + reduced motion so reveal states never flash. */
const boot = `(function(){var d=document.documentElement;d.classList.add('js');if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)d.classList.add('reduced');})();`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
      </head>
      <body>
        <SmoothScroll />
        <SceneRoot />
        <Preloader />
        <Header />
        {children}
        <RevealController />
        <Cursor />
      </body>
    </html>
  )
}
