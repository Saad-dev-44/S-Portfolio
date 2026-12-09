/** The four flagship builds, each loaded only when someone opens it. */
import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { BUILDS, BUILD_IDS, type BuildId } from './meta'

export const BUILD_COMPONENTS: Record<BuildId, LazyExoticComponent<ComponentType>> = {
  helm: lazy(() => import('./helm/Helm')),
  oracle: lazy(() => import('./oracle/Oracle')),
  relay: lazy(() => import('./relay/Relay')),
  closer: lazy(() => import('./closer/Closer')),
}

export { BUILDS, BUILD_IDS, type BuildId }
