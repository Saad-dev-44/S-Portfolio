/**
 * The twin's mutable state, shared by whoever drives it (a site's scroll, a
 * lab's engine) and the scene that draws it. Plain fields, read every frame:
 * no React re-render ever touches the 3D.
 */
import { edgeKey, type GraphId } from './graphs'

export type Tone = 'ok' | 'hot' | 'down' | 'guard' | 'bad' | 'good'
export type PulseTone = 'accent' | 'good' | 'bad' | 'warn'

export interface Pulse {
  edge: string
  tone: PulseTone
  n: number
}

export class TwinState {
  graph: GraphId = 'company'
  /** Packets per second on an edge ("a>b"). Missing edges use `ambient`. */
  rates: Record<string, number> = {}
  ambient = 0.9
  /** Per-node state. */
  tones: Record<string, Tone> = {}
  /** 0..1 load shown as heat. */
  heat: Record<string, number> = {}
  /** Extra number shown in a node's tooltip. */
  stat: Record<string, string> = {}
  queue: Pulse[] = []
  /** A node to keep highlighted (e.g. the one a story step is about). */
  focus: string | null = null
  /** Framing: fraction of the viewport to push the graph right (x) and down (y). */
  frameX = 0
  frameY = 0
  /** Camera distance multiplier, on top of the distance that fits the model. */
  zoom = 1
  /** The share of the viewport (width, height) the model must fit in; null = all of it around the frame. */
  room: [number, number] | null = null
  /** Pointer in -1..1, fed by the host. */
  px = 0
  py = 0
  reduced = false
  /** Multiplies the flow of time in the scene (the alien slows it when you rush). */
  timeScale = 1

  /** Where the graph sits on screen and how close the camera is. */
  place(frameX: number, frameY: number, zoom = 1, room: [number, number] | null = null) {
    this.frameX = frameX
    this.frameY = frameY
    this.zoom = zoom
    this.room = room
  }
  setAmbient(v: number) {
    this.ambient = v
  }
  setFocus(id: string | null) {
    this.focus = id
  }
  setHeat(id: string, v: number) {
    this.heat[id] = v
  }
  setStat(id: string, v: string) {
    this.stat[id] = v
  }
  setTime(scale: number) {
    this.timeScale = scale
  }
  setZoom(z: number) {
    this.zoom = z
  }
  point(x: number, y: number) {
    this.px = x
    this.py = y
  }

  setGraph(g: GraphId) {
    if (g === this.graph) return
    this.graph = g
    this.rates = {}
    this.tones = {}
    this.heat = {}
    this.stat = {}
    this.queue = []
    this.focus = null
  }
  flow(a: string, b: string, rate: number) {
    this.rates[edgeKey(a, b)] = rate
  }
  pulse(a: string, b: string, tone: PulseTone = 'accent', count = 1) {
    if (this.queue.length < 400) this.queue.push({ edge: edgeKey(a, b), tone, n: count })
  }
  tone(node: string, t: Tone) {
    this.tones[node] = t
  }
}
