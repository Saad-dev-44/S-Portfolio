/**
 * What the page can tell about you without asking: how you move, hesitate,
 * scroll and click. Measured on this device, never sent anywhere.
 */
export class Traits {
  x = 0
  y = 0
  vx = 0
  vy = 0
  /** Smoothed cursor speed, px/s. */
  speed = 0
  peak = 0
  /** How often the cursor changes its mind (direction changes per second). */
  jitter = 0
  /** Path straightness 0..1 over the last second. */
  straight = 1
  pauses = 0
  clicks = 0
  scrollSpeed = 0
  maxScroll = 0
  distance = 0
  started = performance.now()
  lastMove = performance.now()
  private lastT = performance.now()
  private lastAngle = 0
  private turns = 0
  private pathLen = 0
  private pathStart = { x: 0, y: 0, t: 0 }
  private lastScrollY = 0
  private lastScrollT = performance.now()
  private paused = false
  moved = false

  move(x: number, y: number) {
    const t = performance.now()
    const dt = Math.max(1, t - this.lastT) / 1000
    const dx = x - this.x
    const dy = y - this.y
    const d = Math.hypot(dx, dy)
    if (this.moved) {
      const v = d / dt
      this.vx = this.vx * 0.7 + (dx / dt) * 0.3
      this.vy = this.vy * 0.7 + (dy / dt) * 0.3
      this.speed = this.speed * 0.85 + Math.min(6000, v) * 0.15
      this.peak = Math.max(this.peak, this.speed)
      this.distance += d
      if (d > 2) {
        const a = Math.atan2(dy, dx)
        let da = Math.abs(a - this.lastAngle)
        if (da > Math.PI) da = 2 * Math.PI - da
        if (da > 1.2) this.turns++
        this.lastAngle = a
      }
      this.pathLen += d
      if (t - this.pathStart.t > 1000) {
        const chord = Math.hypot(x - this.pathStart.x, y - this.pathStart.y)
        this.straight = this.pathLen > 30 ? Math.min(1, chord / this.pathLen) : this.straight
        this.jitter = this.jitter * 0.6 + this.turns * 0.4
        this.turns = 0
        this.pathLen = 0
        this.pathStart = { x, y, t }
      }
    } else this.pathStart = { x, y, t }
    if (this.paused && d > 3) this.paused = false
    this.moved = true
    this.x = x
    this.y = y
    this.lastT = t
    this.lastMove = t
  }

  tick() {
    const t = performance.now()
    if (!this.paused && this.moved && t - this.lastMove > 700) {
      this.paused = true
      this.pauses++
    }
    if (t - this.lastMove > 120) {
      this.speed *= 0.9
      this.vx *= 0.8
      this.vy *= 0.8
    }
    this.scrollSpeed *= 0.92
  }

  scroll(y: number, max: number) {
    const t = performance.now()
    const v = Math.abs(y - this.lastScrollY) / Math.max(0.016, (t - this.lastScrollT) / 1000)
    this.scrollSpeed = this.scrollSpeed * 0.7 + Math.min(20000, v) * 0.3
    this.lastScrollY = y
    this.lastScrollT = t
    this.maxScroll = Math.max(this.maxScroll, max > 0 ? y / max : 0)
  }

  /** Where the cursor will be in `ms`, by its current velocity. */
  ahead(ms: number) {
    return { x: this.x + (this.vx * ms) / 1000, y: this.y + (this.vy * ms) / 1000 }
  }

  /** A one-line reading, stated with more confidence than it deserves. On purpose. */
  verdict() {
    if (!this.moved) return 'Still. Either careful, or on a phone.'
    if (this.speed > 1400) return 'Fast and direct. You decide before you read.'
    if (this.jitter > 3) return 'Restless. You check every option twice.'
    if (this.pauses > 6) return 'Deliberate. You stop to think, then commit.'
    if (this.straight > 0.85) return 'Economical. You go straight for what you want.'
    return 'Measured. You read before you act.'
  }
}
