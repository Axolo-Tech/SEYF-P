import * as THREE from 'three'
import { getOptimalPixelRatio, isLowPowerDevice } from './webgl'

/**
 * Singleton que garantiza máximo 1 contexto WebGL activo por página.
 * Los componentes registran un canvas 2D destino y una función render(renderer).
 */
let sharedRenderer: THREE.WebGLRenderer | null = null
let activeConsumers = 0

export function acquireSharedWebGLRenderer(): THREE.WebGLRenderer | null {
  if (typeof window === 'undefined') return null
  if (!sharedRenderer) {
    const lowPower =
      window.matchMedia('(max-width: 880px), (pointer: coarse)').matches || isLowPowerDevice()
    try {
      sharedRenderer = new THREE.WebGLRenderer({
        antialias: !lowPower,
        alpha: true,
        powerPreference: lowPower ? 'low-power' : 'default',
        preserveDrawingBuffer: true,
      })
      sharedRenderer.setPixelRatio(getOptimalPixelRatio(lowPower))
      sharedRenderer.toneMapping = THREE.ACESFilmicToneMapping
    } catch {
      return null
    }
  }
  activeConsumers += 1
  return sharedRenderer
}

export function releaseSharedWebGLRenderer(): void {
  activeConsumers = Math.max(0, activeConsumers - 1)
  if (activeConsumers === 0 && sharedRenderer) {
    sharedRenderer.dispose()
    sharedRenderer = null
  }
}

export function getActiveWebGLConsumerCount(): number {
  return activeConsumers
}

export function copyRendererToCanvas(
  renderer: THREE.WebGLRenderer,
  target: HTMLCanvasElement,
  width: number,
  height: number,
): void {
  if (width <= 0 || height <= 0) return
  if (target.width !== width || target.height !== height) {
    target.width = width
    target.height = height
  }
  const ctx = target.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, width, height)
  ctx.drawImage(renderer.domElement, 0, 0, width, height)
}
