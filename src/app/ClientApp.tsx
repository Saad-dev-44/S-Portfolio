'use client'

import dynamic from 'next/dynamic'

/**
 * The portfolio is an instrument, not a document: every section reads the
 * visitor's device, time and behaviour. It renders on the client only, so the
 * server never has to guess — zero hydration mismatches by construction.
 * The static shell in page.tsx carries the readable content for crawlers.
 */
const App = dynamic(() => import('@/App'), { ssr: false, loading: () => null })

export default function ClientApp() {
  return <App />
}
