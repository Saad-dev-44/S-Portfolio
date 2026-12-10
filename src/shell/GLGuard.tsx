'use client'
/**
 * Not every visitor has WebGL: locked-down company laptops, remote desktops and
 * old phones often do not. Every 3D layer asks here first, and is wrapped in a
 * boundary so a context that fails late falls back instead of taking the page.
 */
import { Component, type ReactNode } from 'react'

let ok: boolean | null = null

export function hasWebGL(): boolean {
  if (ok !== null) return ok
  if (typeof window === 'undefined') return false
  try {
    const c = document.createElement('canvas')
    const g = (c.getContext('webgl2') ?? c.getContext('webgl')) as WebGLRenderingContext | null
    ok = !!g
    g?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    ok = false
  }
  return ok
}

export class GLBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
