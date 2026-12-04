import { NextResponse } from 'next/server'

/**
 * Guarda de los rieles heredados (Juno, Bitso, Dynerox): 404 en producción.
 *
 * Esas rutas operaban con las llaves del negocio sin sesión de usuario y ya se
 * retiraron. Hoy ninguna ruta coincide con el matcher.
 *
 * Antes de poner SEYF_LEGACY_RAILS_ENABLED=true en producción, cada ruta debe
 * exigir sesión (`requireSession` / `requireDbAccess`): el interruptor solo
 * abre la puerta, no agrega autenticación.
 */
export function proxy() {
  if (
    process.env.NODE_ENV !== 'production' ||
    process.env.SEYF_LEGACY_RAILS_ENABLED === 'true'
  ) {
    return NextResponse.next()
  }
  return NextResponse.json(
    { error: { message: 'Not available in production' } },
    { status: 404, headers: { 'Cache-Control': 'no-store' } },
  )
}

export const config = {
  matcher: [
    '/api/dynerox/:path*',
  ],
}
