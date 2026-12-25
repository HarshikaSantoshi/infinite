import type { PortalId, WorldId } from './types'

export const WORLD_ORDER: WorldId[] = ['cosmos', 'botopia', 'morph', 'abyss']

export const PORTAL_GRAPH: Record<PortalId, { from: WorldId; to: WorldId }> = {
  crystal: { from: 'cosmos', to: 'botopia' },
  workshop: { from: 'botopia', to: 'morph' },
  observatory: { from: 'botopia', to: 'abyss' },
  aperture: { from: 'morph', to: 'abyss' },
  core: { from: 'abyss', to: 'cosmos' },
}

export function portalsFor(world: WorldId): PortalId[] {
  return (Object.keys(PORTAL_GRAPH) as PortalId[]).filter((id) => PORTAL_GRAPH[id].from === world)
}

export function validateGraph(): boolean {
  const visited = new Set<WorldId>(['cosmos'])
  let changed = true
  while (changed) {
    changed = false
    for (const edge of Object.values(PORTAL_GRAPH)) {
      if (visited.has(edge.from) && !visited.has(edge.to)) {
        visited.add(edge.to)
        changed = true
      }
    }
  }
  return WORLD_ORDER.every((world) => visited.has(world)) && PORTAL_GRAPH.core.to === 'cosmos'
}
