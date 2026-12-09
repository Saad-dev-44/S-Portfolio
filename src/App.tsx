'use client'

import { useEffect, useState } from 'react'
import { ui } from './lib/store'
import { startLeadEngine, track } from './lib/leads'
import { scrollToId } from './lib/scroll'
import { Boot } from './components/Boot'
import { Cursor } from './components/Cursor'
import { GridLines } from './components/GridLines'
import { Nav } from './components/Nav'
import { Terminal } from './components/Terminal'
import { LeadPill } from './components/LeadPill'
import { BlueprintInspector, XRayHud } from './components/Modes'
import { Toasts } from './components/Toasts'
import { toast } from './components/toast'
import { Hero } from './sections/Hero'
import { Thesis } from './sections/Thesis'
import { Range } from './sections/Range'
import { Systems } from './sections/Systems'
import { Arsenal } from './sections/Arsenal'
import { Mastery } from './sections/Mastery'
import { Process } from './sections/Process'
import { Offers } from './sections/Offers'
import { Contact } from './sections/Contact'
import { Footer } from './sections/Footer'
import { Frieze } from './zellige/ornament'
import { Medals } from './components/Medals'
import { Observer } from './components/Observer'
import { startAchievements, unlock } from './lib/achievements'
import { WorldRoot } from './world/Root'
import { worldOn } from './world/state'
import { identity } from './lib/identity'
import { useStore } from './lib/store'
import { IdentityCard } from './components/Identity'
import { AlienRoot } from './alien/Root'

/** Which section is under the reading line → nav label + lead tracking. */
function useSectionTracking() {
  useEffect(() => {
    const seen = new WeakSet<Element>()
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          const el = e.target as HTMLElement
          const id = el.dataset.section!
          const label = el.dataset.label || id
          ui.set({ section: id, sectionLabel: label })
          if (!seen.has(el)) {
            seen.add(el)
            if (id !== 'hero') track.section(id, label)
          }
        }
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    const observe = () => document.querySelectorAll('[data-section]').forEach((el) => io.observe(el))
    observe()
    const mo = new MutationObserver(observe)
    mo.observe(document.body, { childList: true, subtree: true })
    return () => {
      io.disconnect()
      mo.disconnect()
    }
  }, [])
}

/** One shared IntersectionObserver reveals every [data-rv] element, including lazily mounted ones. */
function useReveal() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('in')
            io.unobserve(e.target)
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.01 },
    )
    const scan = () => document.querySelectorAll('[data-rv]:not(.in)').forEach((el) => io.observe(el))
    scan()
    const mo = new MutationObserver(scan)
    mo.observe(document.body, { childList: true, subtree: true })
    return () => {
      io.disconnect()
      mo.disconnect()
    }
  }, [])
}

/** In-page links land precisely even while lazy systems mount and shift the layout. */
function useAnchors() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element).closest?.('a[href^="#"]')
      const id = a?.getAttribute('href')?.slice(1)
      if (!id || !document.getElementById(id)) return
      e.preventDefault()
      scrollToId(id)
      if (location.hash !== '#' + id) history.pushState(null, '', '#' + id)
    }
    document.addEventListener('click', onClick)
    // Deep links (#sys-loadlab): the browser jumps before the lazy systems mount, so re-aim.
    const id = decodeURIComponent(location.hash.slice(1))
    const t = id ? window.setTimeout(() => scrollToId(id, { instant: true }), 120) : 0
    return () => {
      document.removeEventListener('click', onClick)
      clearTimeout(t)
    }
  }, [])
}

const KONAMI = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
]

function useKeys() {
  useEffect(() => {
    let k = 0
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        ui.set({ terminal: !ui.get().terminal })
        return
      }
      if (e.key === 'Escape') {
        if (ui.get().terminal) ui.set({ terminal: false })
        else if (ui.get().blueprint) ui.set({ blueprint: false })
        else if (ui.get().xray) ui.set({ xray: false })
        return
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return

      // Konami → psychopath mode
      k = e.key === KONAMI[k] || e.key.toLowerCase() === KONAMI[k] ? k + 1 : e.key === KONAMI[0] ? 1 : 0
      if (k === KONAMI.length) {
        k = 0
        ui.set({ blueprint: true })
        track.flag('blueprint', 'Entered Blueprint mode (Konami!)')
        unlock('konami')
        toast('KONAMI ACCEPTED — psychopath mode engaged.', 'accent', 3600)
        return
      }
      if (e.key === '/' || e.key === '`') {
        e.preventDefault()
        ui.set({ terminal: true })
      } else if (e.key === 'x' || e.key === 'X') {
        const on = !ui.get().xray
        ui.set({ xray: on })
        if (on) track.flag('xray', 'Turned on X-Ray mode')
      } else if ((e.key === 'b' || e.key === 'B') && k === 0) {
        const on = !ui.get().blueprint
        ui.set({ blueprint: on })
        if (on) track.flag('blueprint', 'Entered Blueprint mode')
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
}

export default function App() {
  const [webgl2] = useState(worldOn)
  const id = useStore(identity, (s) => s.id)
  const human = id === 'human'
  const [bootAtLoad] = useState(() => identity.get().id !== 'human')
  useEffect(() => startLeadEngine(), [])
  useEffect(() => startAchievements(), [])
  useEffect(() => {
    const onStage = (e: Event) => toast(`Lead stage → ${(e as CustomEvent).detail}. The site noticed.`, 'accent')
    addEventListener('sb:stage', onStage)
    return () => removeEventListener('sb:stage', onStage)
  }, [])
  useSectionTracking()
  useReveal()
  useKeys()
  useAnchors()

  return (
    <>
      {bootAtLoad && <Boot />}
      <WorldRoot enabled={webgl2 && id === 'psycho'} />
      <AlienRoot enabled={webgl2 && id === 'alien'} />
      {(human || !webgl2) && <GridLines />}
      <Nav />
      <main id="main">
        <Hero />
        <Frieze tone="line" height={30} />
        <Thesis />
        <Range />
        <Frieze height={46} />
        <Systems />
        <Frieze height={46} />
        <Arsenal />
        <Mastery />
        <Process />
        <Offers />
        <Contact />
      </main>
      <Frieze height={46} className="frieze--dark" />
      <Footer />
      {!human && <LeadPill />}
      <Terminal />
      <BlueprintInspector />
      <XRayHud />
      <Toasts />
      {!human && <Medals />}
      {!human && <Observer />}
      {!human && <Cursor />}
      <IdentityCard />
    </>
  )
}
