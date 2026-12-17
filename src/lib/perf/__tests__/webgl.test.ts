import { describe, expect, it } from 'vitest'
import { getOptimalPixelRatio, getTargetFrameIntervalMs } from '../webgl'

describe('webgl perf helpers', () => {
  it('limita pixelRatio a <= 1.25 en dispositivos low-power', () => {
    expect(getOptimalPixelRatio(true)).toBeLessThanOrEqual(1.25)
  })

  it('usa tope de 30 fps (~33.3ms) en dispositivos low-power', () => {
    expect(getTargetFrameIntervalMs(true)).toBeCloseTo(1000 / 30, 1)
    expect(getTargetFrameIntervalMs(false)).toBeCloseTo(1000 / 60, 1)
  })
})
