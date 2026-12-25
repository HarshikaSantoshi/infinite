import { describe, expect, it } from 'vitest'
import { cursorZoom } from '../src/engine/math'
import { clamp, easeInOut, SeededRandom } from '../src/engine/random'

describe('cursor-centered zoom', () => {
  it('keeps the world point under the cursor fixed while zooming', () => {
    const center: [number, number] = [-0.7, 0.2]
    const cursor: [number, number] = [0.35, -0.2]
    const zoom = 4
    const before = [center[0] + cursor[0] / zoom, center[1] + cursor[1] / zoom]
    const result = cursorZoom(center, zoom, -240, cursor)
    const after = [result.center[0] + cursor[0] / result.zoom, result.center[1] + cursor[1] / result.zoom]
    expect(result.zoom).toBeGreaterThan(zoom)
    expect(after[0]).toBeCloseTo(before[0], 10)
    expect(after[1]).toBeCloseTo(before[1], 10)
  })

  it('respects zoom bounds and is reversible', () => {
    const zoomedIn = cursorZoom([0, 0], 6, -100000, [0, 0])
    expect(zoomedIn.zoom).toBe(96)
    const zoomedOut = cursorZoom([0, 0], 6, 100000, [0, 0])
    expect(zoomedOut.zoom).toBe(0.7)
    const original = { center: [-0.5, 0.1] as [number, number], zoom: 3 }
    const moved = cursorZoom(original.center, original.zoom, -180, [0.2, 0.1])
    const back = cursorZoom(moved.center, moved.zoom, 180, [0.2, 0.1])
    expect(back.zoom).toBeCloseTo(original.zoom, 10)
    expect(back.center[0]).toBeCloseTo(original.center[0], 10)
    expect(back.center[1]).toBeCloseTo(original.center[1], 10)
  })
})

describe('seeded utilities', () => {
  it('is deterministic and bounded', () => {
    const a = new SeededRandom(25)
    const b = new SeededRandom(25)
    const valuesA = Array.from({ length: 20 }, () => a.next())
    const valuesB = Array.from({ length: 20 }, () => b.next())
    expect(valuesA).toEqual(valuesB)
    expect(valuesA.every((value) => value >= 0 && value < 1)).toBe(true)
    expect(clamp(12, 0, 10)).toBe(10)
    expect(easeInOut(0.5)).toBeCloseTo(0.5)
  })
})
