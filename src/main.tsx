import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import '@fontsource-variable/bodoni-moda/opsz.css'
import '@fontsource-variable/bodoni-moda/opsz-italic.css'
import '@fontsource-variable/reem-kufi'
import './styles/tokens.css'
import './styles/base.css'
import './styles/shell.css'
import './styles/sections.css'
import './styles/systems.css'
import './styles/ornament.css'
import App from './App'
import { scrollToId } from './lib/scroll'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// A note for the people who open DevTools. You're my people.
const s = 'font: 600 13px/1.6 ui-monospace, monospace;'
console.log(
  '%c┌─ saad.sys ─────────────────────────────────┐\n│ You opened the console. Respect.            │\n│ Everything here is hand-built — read away.  │\n│ Type  hire()  to skip the small talk.       │\n└─────────────────────────────────────────────┘',
  s + 'color:#e2a948',
)
;(window as unknown as { hire: () => string }).hire = () => {
  scrollToId('contact')
  return '→ Scrolling you to the contact form. Good call.'
}
