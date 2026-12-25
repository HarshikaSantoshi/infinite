import { describe, expect, it } from 'vitest'
import { TransitionMachine } from '../src/engine/transition'

describe('TransitionMachine', () => {
  it('blocks reentrant transitions and resets cleanly', () => {
    const machine = new TransitionMachine()
    expect(machine.begin('crystal', 2.05)).toBe(true)
    expect(machine.begin('workshop', 2.05)).toBe(false)
    expect(machine.portalId).toBe('crystal')
    machine.reset()
    expect(machine.active).toBe(false)
    expect(machine.begin('workshop', 2.05)).toBe(true)
  })

  it('moves through approach, crossing and arrival phases', () => {
    const machine = new TransitionMachine()
    machine.begin('crystal', 2)
    expect(machine.advance(0.5)).toMatchObject({ phase: 'approach', switchedNow: false, complete: false })
    const crossing = machine.advance(0.65)
    expect(crossing.progress).toBeCloseTo(0.575)
    expect(crossing.phase).toBe('crossing')
    expect(crossing.switchedNow).toBe(true)
    const secondCrossing = machine.advance(0.2)
    expect(secondCrossing.switchedNow).toBe(false)
    expect(secondCrossing.phase).toBe('crossing')
    expect(machine.advance(0.3).phase).toBe('arrival')
    const complete = machine.advance(1)
    expect(complete.complete).toBe(true)
    expect(complete.active).toBe(false)
    expect(machine.active).toBe(false)
  })

  it('uses a brief reduced-motion transition duration', () => {
    const machine = new TransitionMachine()
    machine.begin('aperture', 0.72)
    const step = machine.advance(0.4)
    expect(step.progress).toBeCloseTo(0.4 / 0.72)
    expect(step.phase).toBe('crossing')
    expect(step.switchedNow).toBe(true)
  })
})
