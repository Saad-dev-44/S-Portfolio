import { useStore } from '../lib/store'
import { toasts } from './toast'

export function Toasts() {
  const list = useStore(toasts, (s) => s.list)
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={`toast dark toast--${t.tone}`}>
          <span className="toast__dot" />
          {t.text}
        </div>
      ))}
    </div>
  )
}
