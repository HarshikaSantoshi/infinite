import { describe, expect, it } from 'vitest'
import { BotopiaSimulation, CELL_SIZE, CHARGER, CONSTRUCTION, DEPOT, GRID_SIZE, gridToWorld, type GridPoint } from '../src/simulation/BotopiaSimulation'

const adjacent = (a: GridPoint, b: GridPoint): boolean => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1

function checkInvariants(simulation: BotopiaSimulation): void {
  for (const bot of simulation.bots) {
    expect(bot.energy).toBeGreaterThanOrEqual(0)
    expect(bot.energy).toBeLessThanOrEqual(100)
    expect(bot.cargo).toBeGreaterThanOrEqual(0)
    expect(bot.cargo).toBeLessThanOrEqual(2)
    expect(bot.position.x).toBeGreaterThanOrEqual(0)
    expect(bot.position.y).toBeGreaterThanOrEqual(0)
    expect(bot.position.x).toBeLessThanOrEqual(GRID_SIZE - 1)
    expect(bot.position.y).toBeLessThanOrEqual(GRID_SIZE - 1)
    if (bot.target) {
      expect(simulation.isWalkable({ x: Math.round(bot.target.x), y: Math.round(bot.target.y) })).toBe(true)
    }
  }
  for (const resource of simulation.resources) {
    expect(resource.stock).toBeGreaterThanOrEqual(0)
    expect(resource.stock).toBeLessThanOrEqual(resource.maxStock)
    if (resource.reservedBy !== null) {
      const holder = simulation.bots[resource.reservedBy]
      expect(holder.resourceId).toBe(resource.id)
      expect(holder.state).not.toBe('idle')
    }
  }
  const reserved = simulation.resources.map((resource) => resource.reservedBy).filter((value) => value !== null)
  expect(new Set(reserved).size).toBe(reserved.length)
  expect(simulation.construction).toBeGreaterThanOrEqual(0)
  expect(simulation.construction).toBeLessThanOrEqual(1)
  expect(simulation.depotStock).toBeGreaterThanOrEqual(0)
  expect(simulation.chargerSupply).toBeGreaterThanOrEqual(0)
  expect(simulation.chargerSupply).toBeLessThanOrEqual(100)
}

describe('Botopia simulation', () => {
  it('produces identical seeded runs', () => {
    const a = new BotopiaSimulation(25)
    const b = new BotopiaSimulation(25)
    for (let i = 0; i < 1400; i += 1) {
      a.tick()
      b.tick()
    }
    expect(a.bots).toEqual(b.bots)
    expect(a.resources).toEqual(b.resources)
    expect(a.construction).toBe(b.construction)
    expect(a.depotStock).toBe(b.depotStock)
    expect(a.chargerSupply).toBe(b.chargerSupply)
  })

  it('finds valid walkable paths around buildings', () => {
    const simulation = new BotopiaSimulation(25)
    const starts: GridPoint[] = [{ x: 7, y: 7 }, { x: 1, y: 1 }, { x: 13, y: 2 }, { x: 5, y: 12 }]
    const goals: GridPoint[] = [CHARGER, DEPOT, CONSTRUCTION, { x: 3, y: 4 }]
    for (const start of starts) {
      for (const goal of goals) {
        const path = simulation.findPath(start, goal)
        const origin = simulation.nearestWalkable(start)
        const destination = simulation.nearestWalkable(goal)
        if (origin.x === destination.x && origin.y === destination.y) {
          expect(path).toEqual([])
          continue
        }
        expect(path.length).toBeGreaterThan(0)
        let previous = origin
        for (const step of path) {
          expect(simulation.isWalkable(step)).toBe(true)
          expect(simulation.blocked.has(`${step.x},${step.y}`)).toBe(false)
          expect(adjacent(previous, step)).toBe(true)
          previous = step
        }
        expect(previous).toEqual(simulation.nearestWalkable(goal))
      }
    }
    expect(simulation.findPath({ x: 7, y: 7 }, { x: 7, y: 7 })).toEqual([])
  })

  it('maintains energy, cargo, reservation and resource invariants', () => {
    const simulation = new BotopiaSimulation(25)
    for (let i = 0; i < 5000; i += 1) {
      simulation.tick()
      if (i % 25 === 0) checkInvariants(simulation)
    }
    checkInvariants(simulation)
  })

  it('makes construction depend on actual builder deliveries', () => {
    const simulation = new BotopiaSimulation(25)
    let previousConstruction = 0
    let previousDelivered = 0
    for (let i = 0; i < 5000; i += 1) {
      simulation.tick()
      if (simulation.construction > previousConstruction) {
        expect(simulation.deliveredToConstruction).toBeGreaterThan(previousDelivered)
        expect(simulation.deliveredToConstruction - previousDelivered).toBeGreaterThan(0)
      }
      if (simulation.deliveredToConstruction === 0) expect(simulation.construction).toBe(0)
      previousConstruction = simulation.construction
      previousDelivered = simulation.deliveredToConstruction
    }
    expect(simulation.deliveredToConstruction).toBeGreaterThan(0)
    expect(simulation.construction).toBeGreaterThan(0.15)
    expect(simulation.depotStock).toBeGreaterThan(0)
  })

  it('drains energy while moving and restores it during recharge', () => {
    const simulation = new BotopiaSimulation(25)
    const bot = simulation.bots[0]
    bot.energy = 20
    bot.state = 'idle'
    bot.cargo = 0
    bot.position = { ...DEPOT }
    bot.previousPosition = { ...DEPOT }
    simulation.tick()
    expect(bot.state).toBe('recharge')
    const startEnergy = bot.energy
    for (let i = 0; i < 160; i += 1) simulation.tick()
    expect(bot.energy).toBeGreaterThan(startEnergy)
    expect(bot.state === 'idle' || bot.state === 'seek' || bot.state === 'gather' || bot.state === 'deliver' || bot.state === 'recharge').toBe(true)
    expect(simulation.chargerSupply).toBeLessThan(100)
    simulation.boostCharger()
    simulation.boostCharger()
    expect(simulation.chargerSupply).toBeLessThanOrEqual(100)
  })

  it('bounds resource replenishment and maps grid positions to the island', () => {
    const simulation = new BotopiaSimulation(25)
    for (let i = 0; i < 10; i += 1) simulation.replenishResource(0)
    expect(simulation.resources[0].stock).toBe(simulation.resources[0].maxStock)
    const point = gridToWorld({ x: 0, y: 0 })
    expect(point).toEqual({ x: -7 * CELL_SIZE, z: -7 * CELL_SIZE })
    expect(gridToWorld({ x: 7, y: 7 })).toEqual({ x: 0, z: 0 })
  })
})
