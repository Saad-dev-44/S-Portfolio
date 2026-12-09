'use client'
/**
 * The shell. It owns nothing but the question of who built the site you are
 * looking at, and the transition between the answers.
 */
import { createElement, useEffect } from 'react'
import { useStore } from './lib/store'
import { identity } from './lib/identity'
import { Dock, IdentityFx } from './shell/Dock'
import { loadSite, preloadSites, sites } from './shell/sites'
import { startLeadEngine } from './lib/leads'

export default function App() {
  const id = useStore(identity, (s) => s.id)
  const Site = useStore(sites, (s) => s[id])

  useEffect(() => {
    document.documentElement.classList.add('has-app')
    void loadSite(identity.get().id).then(() => preloadSites(identity.get().id))
    return startLeadEngine()
  }, [])

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      {/* the site component comes from a store of loaded chunks, never created here */}
      {Site ? createElement(Site, { key: id }) : <div className="site-loading" aria-busy="true" />}
      <Dock />
      <IdentityFx />
    </>
  )
}
