/**
 * Texto para la persona a partir del campo `error` de una respuesta de /api.
 *
 * Las rutas devuelven un texto o el objeto estándar `{ code, message_es }`
 * (`rateLimitResponse` en `guards.ts`, `lib/seyf/api-error.ts`). Pasar el objeto
 * directo a `new Error()` muestra "[object Object]" en pantalla.
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'string' && error.trim()) return error.trim()
  if (error && typeof error === 'object') {
    const { message_es, message } = error as { message_es?: unknown; message?: unknown }
    for (const m of [message_es, message]) {
      if (typeof m === 'string' && m.trim()) return m.trim()
    }
  }
  return fallback
}
