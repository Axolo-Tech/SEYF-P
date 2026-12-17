import { getSeyfApiUrl } from './config'

export interface CrossmintAuthResult {
  wallet: string
  token?: string
}

/**
 * Intercambia un JWT emitido por Crossmint por una sesión verificada en Seyf-API
 * (`POST /v1/auth/crossmint`).
 */
export async function exchangeCrossmintJwt(jwt: string): Promise<CrossmintAuthResult> {
  const baseUrl = getSeyfApiUrl()
  if (!baseUrl) {
    throw new Error('NEXT_PUBLIC_SEYF_API_URL no está configurada.')
  }
  const cleanJwt = jwt.trim()
  if (!cleanJwt) {
    throw new Error('JWT de Crossmint requerido.')
  }

  const res = await fetch(`${baseUrl}/v1/auth/crossmint`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cleanJwt}`,
      'Content-Type': 'application/json',
    },
    cache: 'no-store',
  })

  if (!res.ok) {
    let message = 'No se pudo iniciar sesión con Crossmint.'
    try {
      const data = (await res.json()) as { error?: string }
      if (typeof data.error === 'string' && data.error.trim()) {
        message = data.error
      }
    } catch {
      // Mantiene el mensaje genérico si la respuesta no es JSON.
    }
    throw new Error(message)
  }

  return (await res.json()) as CrossmintAuthResult
}
