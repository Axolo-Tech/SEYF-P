/**
 * Utilidades de rendimiento para escenas WebGL / Three.js.
 * Permiten reducir consumo en móvil/gama baja y respetar prefers-reduced-motion.
 */

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function isLowPowerDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  const nav = navigator as Navigator & { deviceMemory?: number }
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 8
  const memory = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 8
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent || '')
  return isMobile || cores <= 4 || memory <= 4
}

export function getOptimalPixelRatio(lowPower = isLowPowerDevice()): number {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  return lowPower ? Math.min(dpr, 1.25) : Math.min(dpr, 2)
}

export function getTargetFrameIntervalMs(lowPower = isLowPowerDevice()): number {
  // 30 fps en móvil / gama baja (~33.3 ms), 60 fps en escritorio (~16.6 ms).
  return lowPower ? 1000 / 30 : 1000 / 60
}

export function shouldUseStatic3D(): boolean {
  return prefersReducedMotion() || isLowPowerDevice()
}
