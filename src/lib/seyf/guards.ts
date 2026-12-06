/**
 * guards.ts — rate limits y locks onramp en Supabase.
 */

import { NextResponse } from 'next/server'
import {
  bumpRateLimitBucket,
  releaseOnrampLockRow,
  tryAcquireOnrampLock,
} from '@/lib/supabase/db'

// ─── 1. Rate Limiter ────────────────────────────────────────────────────────

export type RateLimitConfig = {
  key: string
  limit: number
  windowSec: number
}

export type RateLimitResult =
  | { allowed: true; remaining: number }
  | { allowed: false; retryAfterSec: number }

export async function checkRateLimit(cfg: RateLimitConfig): Promise<RateLimitResult> {
  try {
    const { hits, expiresAt } = await bumpRateLimitBucket(cfg.key, cfg.windowSec)
    if (hits > cfg.limit) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000),
      )
      return { allowed: false, retryAfterSec }
    }
    return { allowed: true, remaining: Math.max(0, cfg.limit - hits) }
  } catch (err) {
    // Sin contador la solicitud pasa, como antes; ahora queda en los registros.
    // Rechazar aquí espera a confirmar que el despliegue cuenta (ver #78 y #80).
    // Solo se registra el endpoint: la llave incluye la IP del cliente.
    const endpoint = cfg.key.slice(cfg.key.lastIndexOf(':') + 1)
    console.error(`[rate-limit] ${endpoint}: no se pudo contar, la solicitud pasa:`, err instanceof Error ? err.message : err)
    return { allowed: true, remaining: 1 }
  }
}

export async function rateLimitResponse(
  request: Request,
  endpoint: string,
  opts: { limit: number; windowSec: number },
): Promise<NextResponse | null> {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    request.headers.get('x-real-ip') ??
    'unknown'
  const result = await checkRateLimit({
    key: `${ip}:${endpoint}`,
    limit: opts.limit,
    windowSec: opts.windowSec,
  })
  if (!result.allowed) {
    return NextResponse.json(
      {
        error: {
          code: 'rate_limited',
          message_es: `Demasiadas solicitudes. Intenta de nuevo en ${result.retryAfterSec} segundos.`,
          retryable: true,
          retryAfterSec: result.retryAfterSec,
        },
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(result.retryAfterSec),
          'X-RateLimit-Limit': String(opts.limit),
        },
      },
    )
  }
  return null
}

// ─── 2. Distributed Lock (onramp idempotency) ───────────────────────────────

export async function acquireOnrampLock(customerId: string, ttlSec = 30): Promise<boolean> {
  try {
    return await tryAcquireOnrampLock(customerId, ttlSec)
  } catch {
    return true
  }
}

export async function releaseOnrampLock(customerId: string): Promise<void> {
  try {
    await releaseOnrampLockRow(customerId)
  } catch {
    /* noop */
  }
}
