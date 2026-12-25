import { describe, expect, it } from 'vitest'
import { PORTAL_GRAPH, WORLD_ORDER, portalsFor, validateGraph } from '../src/engine/graph'

describe('portal graph', () => {
  it('connects every world from Cosmos and loops the core back to Cosmos', () => {
    expect(validateGraph()).toBe(true)
    expect(WORLD_ORDER).toEqual(['cosmos', 'botopia', 'morph', 'abyss'])
    expect(PORTAL_GRAPH.core).toEqual({ from: 'abyss', to: 'cosmos' })
  })

  it('exposes the authored branching edges', () => {
    expect(portalsFor('cosmos')).toEqual(['crystal'])
    expect(portalsFor('botopia')).toEqual(['workshop', 'observatory'])
    expect(portalsFor('morph')).toEqual(['aperture'])
    expect(portalsFor('abyss')).toEqual(['core'])
    expect(PORTAL_GRAPH.workshop.to).toBe('morph')
    expect(PORTAL_GRAPH.observatory.to).toBe('abyss')
  })
})
