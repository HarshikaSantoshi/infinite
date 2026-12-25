import { SeededRandom, clamp } from '../engine/random'

export type BotState = 'idle' | 'seek' | 'gather' | 'deliver' | 'recharge'
export type BotRole = 'forager' | 'builder' | 'courier'
export interface GridPoint { x: number; y: number }
export interface ResourceSite { id: number; position: GridPoint; stock: number; maxStock: number; reservedBy: number | null }
export interface Bot {
  id: number
  name: string
  role: BotRole
  accent: string
  position: GridPoint
  previousPosition: GridPoint
  energy: number
  cargo: number
  state: BotState
  target: GridPoint | null
  path: GridPoint[]
  pathIndex: number
  stateTime: number
  resourceId: number | null
  speed: number
}

export const GRID_SIZE = 15
export const CELL_SIZE = 0.58
export const GRID_ORIGIN = -7 * CELL_SIZE
export const DEPOT: GridPoint = { x: 7, y: 7 }
export const CHARGER: GridPoint = { x: 11, y: 4 }
export const CONSTRUCTION: GridPoint = { x: 9, y: 10 }

const RESOURCE_POSITIONS: GridPoint[] = [{ x: 3, y: 4 }, { x: 11, y: 9 }, { x: 5, y: 12 }]
const BLOCKED: GridPoint[] = [
  { x: 4, y: 7 }, { x: 5, y: 7 }, { x: 4, y: 8 }, { x: 5, y: 8 },
  { x: 9, y: 5 }, { x: 10, y: 5 }, { x: 9, y: 6 }, { x: 10, y: 6 },
  { x: 6, y: 3 }, { x: 7, y: 3 }, { x: 6, y: 4 }, { x: 7, y: 4 },
  { x: 2, y: 9 }, { x: 3, y: 9 }, { x: 2, y: 10 }, { x: 3, y: 10 },
]
const NAMES = ['Moss', 'Pip', 'Solder', 'Juniper', 'Tink', 'Clover', 'Bramble', 'Lumen', 'Peat', 'Wren']
const ACCENTS = ['#d18b62', '#7ba69a', '#d7b56d', '#a68bb8', '#c8755d', '#7d9db2', '#c5a05e', '#9aaf7c', '#c78386', '#829d8e']
const key = (p: GridPoint): string => `${p.x},${p.y}`
const copy = (p: GridPoint): GridPoint => ({ x: p.x, y: p.y })
const same = (a: GridPoint, b: GridPoint): boolean => a.x === b.x && a.y === b.y
const distance = (a: GridPoint, b: GridPoint): number => Math.hypot(a.x - b.x, a.y - b.y)

export function gridToWorld(p: GridPoint): { x: number; z: number } {
  return { x: GRID_ORIGIN + p.x * CELL_SIZE, z: GRID_ORIGIN + p.y * CELL_SIZE }
}

export class BotopiaSimulation {
  readonly bots: Bot[] = []
  readonly resources: ResourceSite[] = RESOURCE_POSITIONS.map((position, id) => ({ id, position: copy(position), stock: 5, maxStock: 8, reservedBy: null }))
  readonly blocked = new Set(BLOCKED.map(key))
  depotStock = 0
  chargerSupply = 100
  construction = 0
  constructionCelebrated = false
  deliveredToConstruction = 0
  elapsed = 0
  private accumulator = 0
  private random: SeededRandom

  constructor(seed = 25) {
    this.random = new SeededRandom(seed)
    for (let id = 0; id < 10; id += 1) {
      const position = { x: 6 + (id % 3), y: 6 + Math.floor(id / 3) }
      if (this.blocked.has(key(position))) {
        position.x = 7
        position.y = 7
      }
      this.bots.push({
        id,
        name: NAMES[id],
        role: id % 3 === 0 ? 'builder' : id % 3 === 1 ? 'forager' : 'courier',
        accent: ACCENTS[id],
        position: copy(position),
        previousPosition: copy(position),
        energy: this.random.range(72, 98),
        cargo: 0,
        state: 'idle',
        target: null,
        path: [],
        pathIndex: 0,
        stateTime: 0,
        resourceId: null,
        speed: this.random.range(1.7, 2.25),
      })
    }
  }

  isWalkable(p: GridPoint): boolean {
    return p.x >= 0 && p.y >= 0 && p.x < GRID_SIZE && p.y < GRID_SIZE && !this.blocked.has(key(p))
  }

  findPath(start: GridPoint, goal: GridPoint): GridPoint[] {
    const origin = { x: Math.round(start.x), y: Math.round(start.y) }
    const destination = this.nearestWalkable(goal)
    if (!this.isWalkable(origin) || !this.isWalkable(destination)) return []
    if (same(origin, destination)) return []
    const queue: GridPoint[] = [origin]
    const cameFrom = new Map<string, GridPoint | null>([[key(origin), null]])
    const directions = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]
    for (let index = 0; index < queue.length; index += 1) {
      const current = queue[index]
      if (same(current, destination)) break
      for (const direction of directions) {
        const next = { x: current.x + direction.x, y: current.y + direction.y }
        if (!this.isWalkable(next) || cameFrom.has(key(next))) continue
        cameFrom.set(key(next), current)
        queue.push(next)
      }
    }
    if (!cameFrom.has(key(destination))) return []
    const path: GridPoint[] = []
    let cursor: GridPoint | null = destination
    while (cursor && !same(cursor, origin)) {
      path.unshift(copy(cursor))
      cursor = cameFrom.get(key(cursor)) ?? null
    }
    return path
  }

  nearestWalkable(point: GridPoint): GridPoint {
    if (this.isWalkable(point)) return copy(point)
    for (let radius = 1; radius < GRID_SIZE; radius += 1) {
      for (let x = point.x - radius; x <= point.x + radius; x += 1) {
        for (let y = point.y - radius; y <= point.y + radius; y += 1) {
          const candidate = { x, y }
          if (this.isWalkable(candidate)) return candidate
        }
      }
    }
    return copy(DEPOT)
  }

  update(dt: number): number {
    this.accumulator += Math.min(dt, 0.25)
    let ticks = 0
    while (this.accumulator >= 0.1) {
      this.accumulator -= 0.1
      this.tick()
      ticks += 1
    }
    return ticks
  }

  tick(): void {
    this.elapsed += 0.1
    for (const resource of this.resources) resource.stock = clamp(resource.stock + 0.003, 0, resource.maxStock)
    for (const bot of this.bots) {
      bot.previousPosition = copy(bot.position)
      bot.stateTime += 0.1
      if (bot.state === 'idle') this.chooseTask(bot)
      if (bot.state === 'seek') this.updateSeek(bot)
      else if (bot.state === 'gather') this.updateGather(bot)
      else if (bot.state === 'deliver') this.updateDeliver(bot)
      else if (bot.state === 'recharge') this.updateRecharge(bot)
      bot.energy = clamp(bot.energy, 0, 100)
      bot.cargo = clamp(bot.cargo, 0, 2)
    }
  }

  replenishResource(id: number): void {
    const resource = this.resources[id]
    if (resource) resource.stock = clamp(resource.stock + 3, 0, resource.maxStock)
  }

  boostCharger(): void {
    this.chargerSupply = clamp(this.chargerSupply + 25, 0, 100)
  }

  getBot(id: number): Bot | undefined {
    return this.bots[id]
  }

  private chooseTask(bot: Bot): void {
    bot.stateTime = 0
    if (bot.energy < 24) {
      this.assign(bot, 'recharge', CHARGER)
      return
    }
    if (bot.cargo > 0) {
      this.assignDelivery(bot)
      return
    }
    const available = this.resources.filter((resource) => resource.stock >= 1 && (resource.reservedBy === null || resource.reservedBy === bot.id))
    if (!available.length) {
      bot.target = null
      bot.path = []
      return
    }
    available.sort((a, b) => distance(bot.position, a.position) - distance(bot.position, b.position))
    const resource = available[bot.id % Math.min(available.length, 2)]
    resource.reservedBy = bot.id
    bot.resourceId = resource.id
    this.assign(bot, 'seek', resource.position)
  }

  private assignDelivery(bot: Bot): void {
    this.assign(bot, 'deliver', bot.role === 'builder' ? CONSTRUCTION : DEPOT)
  }

  private assign(bot: Bot, state: BotState, target: GridPoint): void {
    bot.state = state
    bot.target = this.nearestWalkable(target)
    bot.path = this.findPath(bot.position, bot.target)
    bot.pathIndex = 0
    bot.stateTime = 0
  }

  private updateSeek(bot: Bot): void {
    if (bot.energy < 18) {
      this.release(bot)
      this.assign(bot, 'recharge', CHARGER)
      return
    }
    if (this.moveAlongPath(bot)) {
      bot.state = 'gather'
      bot.stateTime = 0
    } else if (bot.stateTime > 12) {
      this.release(bot)
      bot.state = 'idle'
    }
  }

  private updateGather(bot: Bot): void {
    if (bot.stateTime < 0.8) return
    const resource = bot.resourceId === null ? undefined : this.resources[bot.resourceId]
    if (resource && resource.stock >= 1 && resource.reservedBy === bot.id) {
      resource.stock -= 1
      bot.cargo = clamp(bot.cargo + 1, 0, 2)
    }
    this.release(bot)
    if (bot.cargo > 0) this.assignDelivery(bot)
    else bot.state = 'idle'
  }

  private updateDeliver(bot: Bot): void {
    if (this.moveAlongPath(bot)) {
      if (bot.cargo > 0) {
        if (bot.role === 'builder') {
          this.construction = clamp(this.construction + bot.cargo * 0.09, 0, 1)
          this.deliveredToConstruction += bot.cargo
        } else {
          this.depotStock += bot.cargo
        }
        bot.cargo = 0
      }
      bot.state = 'idle'
      bot.target = null
      bot.stateTime = 0
    } else if (bot.stateTime > 14) {
      bot.state = 'idle'
      bot.path = []
    }
  }

  private updateRecharge(bot: Bot): void {
    if (!this.moveAlongPath(bot)) return
    if (this.chargerSupply > 0) {
      const charge = Math.min(1.8, this.chargerSupply)
      bot.energy = clamp(bot.energy + charge, 0, 100)
      this.chargerSupply -= charge
    } else {
      bot.energy = clamp(bot.energy + 0.35, 0, 100)
    }
    if (bot.energy >= 96) {
      bot.state = 'idle'
      bot.target = null
      bot.stateTime = 0
    }
  }

  private moveAlongPath(bot: Bot): boolean {
    if (!bot.target) return true
    let remaining = bot.speed * 0.1
    while (remaining > 0 && bot.pathIndex < bot.path.length) {
      const waypoint = bot.path[bot.pathIndex]
      const dx = waypoint.x - bot.position.x
      const dy = waypoint.y - bot.position.y
      const length = Math.hypot(dx, dy)
      if (length < 0.001) {
        bot.position = copy(waypoint)
        bot.pathIndex += 1
        continue
      }
      const step = Math.min(remaining, length)
      bot.position = { x: bot.position.x + (dx / length) * step, y: bot.position.y + (dy / length) * step }
      remaining -= step
      bot.energy -= step * 0.42
      if (step >= length - 0.001) bot.pathIndex += 1
    }
    if (bot.pathIndex >= bot.path.length || distance(bot.position, bot.target) < 0.18) {
      bot.position = copy(bot.target)
      return true
    }
    return false
  }

  private release(bot: Bot): void {
    if (bot.resourceId !== null) {
      const resource = this.resources[bot.resourceId]
      if (resource?.reservedBy === bot.id) resource.reservedBy = null
    }
    bot.resourceId = null
  }
}
