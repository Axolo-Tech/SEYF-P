import { describe, expect, it } from 'vitest'
import { getActiveWebGLConsumerCount, releaseSharedWebGLRenderer } from '../webglHost'

describe('webglHost singleton', () => {
  it('inicia con 0 consumidores y no baja de 0 al liberar', () => {
    expect(getActiveWebGLConsumerCount()).toBe(0)
    releaseSharedWebGLRenderer()
    expect(getActiveWebGLConsumerCount()).toBe(0)
  })
})
