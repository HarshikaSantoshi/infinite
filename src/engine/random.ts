export class SeededRandom {
  private value: number

  constructor(seed = 25) {
    this.value = seed >>> 0
  }

  next(): number {
    this.value += 0x6d2b79f5
    let t = this.value
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  range(min: number, max: number): number {
    return min + (max - min) * this.next()
  }

  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1))
  }

  pick<T>(items: T[]): T {
    return items[Math.floor(this.next() * items.length)]
  }
}

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
export const easeInOut = (t: number): number => t * t * (3 - 2 * t)
