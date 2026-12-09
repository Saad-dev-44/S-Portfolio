/** The ten tools. Metadata is eager and tiny; each tool's code loads when it is opened. */
import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { META, TOOL_IDS, type ToolId } from './meta'

const LOADERS: Record<ToolId, () => Promise<{ default: ComponentType }>> = {
  capacity: () => import('./Capacity'),
  stream: () => import('./Stream'),
  evals: () => import('./Evals'),
  router: () => import('./Router'),
  risk: () => import('./Risk'),
  amm: () => import('./Amm'),
  unit: () => import('./Unit'),
  experiment: () => import('./Experiment'),
  pipeline: () => import('./Pipeline'),
  offer: () => import('./Offer'),
}

export const TOOL_COMPONENTS = Object.fromEntries(TOOL_IDS.map((id) => [id, lazy(LOADERS[id])])) as Record<
  ToolId,
  LazyExoticComponent<ComponentType>
>
export const TOOLS = TOOL_IDS.map((id) => META[id])
export { META, TOOL_IDS, type ToolId }
