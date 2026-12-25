import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { BaseWorld } from '../src/engine/BaseWorld'
import { ABYSS_REGIONS } from '../src/worlds/Abyss'
import { COSMOS_POIS, Cosmos } from '../src/worlds/Cosmos'
import { BOTOPIA_FOCUS_ITEMS, Botopia } from '../src/worlds/Botopia'
import { Morph, MORPH_SCULPTURES } from '../src/worlds/Morph'
import { BotopiaSimulation } from '../src/simulation/BotopiaSimulation'

class OrbitStub extends BaseWorld {
  id = 'cosmos' as const

  constructor() {
    super()
    this.minDistance = 2.5
    this.maxDistance = 8
    this.minPitch = 0.08
    this.maxPitch = 1.1
    this.panRadius = 2
    this.panCenter.set(0, 0, 0)
    this.setDefaultPose({ position: [0, 1, 6], target: [0, 0, 0] })
  }

  targetLength(): number {
    return this.target.length()
  }

  currentDistance(): number {
    return this.distance
  }

  currentPitch(): number {
    return this.pitch
  }
}

describe('exploration camera bounds', () => {
  it('clamps pan and forward movement inside the authored radius', () => {
    const world = new OrbitStub()
    const camera = new THREE.PerspectiveCamera(45, 1.6, 0.1, 100)
    world.enter(camera)
    for (let i = 0; i < 40; i += 1) world.pan(500, 500, camera)
    expect(world.targetLength()).toBeLessThanOrEqual(2.0001)
    for (let i = 0; i < 40; i += 1) world.move(10, camera)
    expect(world.targetLength()).toBeLessThanOrEqual(2.0001)
    expect(Number.isFinite(camera.position.x) && Number.isFinite(camera.position.z)).toBe(true)
  })

  it('keeps orbit zoom and pitch inside safe bounds', () => {
    const world = new OrbitStub()
    const camera = new THREE.PerspectiveCamera(45, 1.6, 0.1, 100)
    world.enter(camera)
    world.zoom(-100000, 0, 0, camera)
    expect(world.currentDistance()).toBe(2.5)
    world.zoom(100000, 0, 0, camera)
    expect(world.currentDistance()).toBe(8)
    world.drag(0, -100000, camera)
    expect(world.currentPitch()).toBeGreaterThanOrEqual(0.08)
    world.drag(0, 100000, camera)
    expect(world.currentPitch()).toBeLessThanOrEqual(1.1)
    world.pinch(0.5, camera, 100, 100)
    expect(world.currentDistance()).toBeLessThanOrEqual(8)
  })

  it('exposes multiple curated exploration discoveries', () => {
    expect(COSMOS_POIS.length).toBeGreaterThanOrEqual(4)
    expect(COSMOS_POIS.every((poi) => poi.title.length > 0 && poi.body.length > 0 && poi.prompt.length > 0)).toBe(true)
    expect(BOTOPIA_FOCUS_ITEMS.length).toBeGreaterThanOrEqual(4)
    expect(ABYSS_REGIONS.length).toBeGreaterThanOrEqual(3)
    expect(new Set(ABYSS_REGIONS.map((region) => region.id)).size).toBe(ABYSS_REGIONS.length)
    for (const region of ABYSS_REGIONS) {
      expect(region.center[0]).toBeGreaterThanOrEqual(-1.85)
      expect(region.center[0]).toBeLessThanOrEqual(0.15)
      expect(region.center[1]).toBeGreaterThanOrEqual(-0.45)
      expect(region.center[1]).toBeLessThanOrEqual(1.25)
      expect(region.zoom).toBeGreaterThanOrEqual(0.7)
      expect(region.zoom).toBeLessThanOrEqual(96)
    }
  })
})

describe('world enrichment state', () => {
  it('defines four distinct Morph sculptures with bounded focus poses', () => {
    expect(MORPH_SCULPTURES).toHaveLength(4)
    expect(new Set(MORPH_SCULPTURES.map((item) => item.id)).size).toBe(4)
    expect(new Set(MORPH_SCULPTURES.map((item) => item.name)).size).toBe(4)
    for (const sculpture of MORPH_SCULPTURES) {
      expect(sculpture.description.length).toBeGreaterThan(20)
      expect([...sculpture.focus.position, ...sculpture.focus.target].every(Number.isFinite)).toBe(true)
    }
  })

  it('keeps the Morph aperture recoverable and focuses sculptures smoothly', () => {
    const morph = new Morph()
    const camera = new THREE.PerspectiveCamera(45, 1.6, 0.1, 100)
    morph.enter(camera)
    const portal = morph.portals.find((item) => item.id === 'aperture')
    expect(portal?.target).toBe('abyss')
    expect(portal?.object.parent).not.toBeNull()
    expect(morph.focusOn('sculpture-gyroid')).toBe('The Gyroid')
    morph.updateWhilePaused(2, camera)
    const focus = MORPH_SCULPTURES[0].focus.target
    expect(morph.getPose().target[0]).toBeCloseTo(focus[0], 1)
    expect(morph.getPose().target[1]).toBeCloseTo(focus[1], 1)
    expect(morph.getPose().target[2]).toBeCloseTo(focus[2], 1)
    morph.dispose()
  })

  it('provides an Aurora Veil focus point with a dedicated viewing pose', () => {
    const index = COSMOS_POIS.findIndex((poi) => poi.id === 'aurora')
    const aurora = COSMOS_POIS[index]
    expect(index).toBeGreaterThanOrEqual(0)
    expect(aurora.focus).toBeDefined()
    expect(aurora.title).toBe('The Aurora Veil')
    expect([...aurora.focus!.position, ...aurora.focus!.target].every(Number.isFinite)).toBe(true)
    const cosmos = new Cosmos()
    const camera = new THREE.PerspectiveCamera(45, 1.6, 0.1, 120)
    cosmos.enter(camera)
    cosmos.lookTowardPoi(index)
    cosmos.updateWhilePaused(2, camera)
    const pose = cosmos.getPose()
    for (let axis = 0; axis < 3; axis += 1) {
      expect(pose.position[axis]).toBeCloseTo(aurora.focus!.position[axis], 1)
      expect(pose.target[axis]).toBeCloseTo(aurora.focus!.target[axis], 1)
    }
    cosmos.dispose()
  })

  it('cycles Botopia daylight, respects reduced motion and keeps tasks intact on greeting', () => {
    const simulation = new BotopiaSimulation(25)
    const botopia = new Botopia(simulation)
    const camera = new THREE.PerspectiveCamera(45, 1.6, 0.1, 100)
    expect(botopia.getDaylight()).toBeGreaterThan(0.99)
    expect(botopia.toggleDaylight()).toBe(true)
    expect(botopia.getDaylight()).toBeLessThan(0.01)
    expect(botopia.toggleDaylight()).toBe(false)
    expect(botopia.getDaylight()).toBeGreaterThan(0.99)
    botopia.setReducedMotion(true)
    botopia.update(5, 5, camera)
    expect(botopia.getDaylight()).toBeGreaterThan(0.99)
    botopia.setReducedMotion(false)
    botopia.update(20, 25, camera)
    expect(botopia.getDaylight()).toBeLessThan(0.95)
    const before = simulation.bots.map((bot) => ({ state: bot.state, energy: bot.energy, cargo: bot.cargo }))
    botopia.greetBot(0)
    const after = simulation.bots.map((bot) => ({ state: bot.state, energy: bot.energy, cargo: bot.cargo }))
    expect(after).toEqual(before)
    expect(simulation.constructionCelebrated).toBe(false)
    botopia.dispose()
  })
})
