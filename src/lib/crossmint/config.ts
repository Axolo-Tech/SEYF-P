/**
 * Configuración de Crossmint detrás de bandera de despliegue.
 * Por defecto está apagada (`false`) para mantener Pollar activo en paralelo.
 */

export function isCrossmintEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_CROSSMINT?.trim().toLowerCase() === 'true'
}

export function getCrossmintClientApiKey(): string | null {
  const key = process.env.NEXT_PUBLIC_CROSSMINT_CLIENT_API_KEY?.trim()
  return key || null
}

export function getSeyfApiUrl(): string | null {
  const url = process.env.NEXT_PUBLIC_SEYF_API_URL?.trim().replace(/\/+$/, '')
  return url || null
}

export function isCrossmintConfigured(): boolean {
  return isCrossmintEnabled() && getCrossmintClientApiKey() !== null
}
