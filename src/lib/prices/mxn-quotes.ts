/**
 * Cotizaciones en MXN con su antigüedad, y totales que no esconden los activos
 * sin precio. Sin React: lo usan useAssetPricesMxn y la pantalla de Inicio.
 */

export type Quote = { price: number; seenAt: number }
export type Quotes = Record<string, Quote>

/** Más de un refresco (60 s) sin precio nuevo: la cotización se marca como la última conocida. */
export const QUOTE_STALE_MS = 90_000
/** Desde aquí la última cotización deja de usarse para valuar y sumar. */
export const QUOTE_MAX_AGE_MS = 5 * 60_000

/**
 * Agrega los precios de una respuesta. Un activo ausente conserva su cotización
 * anterior con su hora original; así su antigüedad sigue contando.
 */
export function mergeQuotes(prev: Quotes, incoming: Record<string, number> | undefined, now: number): Quotes {
  const next: Quotes = { ...prev }
  for (const [code, price] of Object.entries(incoming ?? {})) {
    if (typeof price === 'number' && Number.isFinite(price) && price > 0) {
      next[code.toUpperCase()] = { price, seenAt: now }
    }
  }
  return next
}

export type QuoteState = 'fresh' | 'stale' | 'expired' | 'missing'

export function quoteState(q: Quote | undefined, now: number): QuoteState {
  if (!q) return 'missing'
  const age = now - q.seenAt
  if (age > QUOTE_MAX_AGE_MS) return 'expired'
  if (age > QUOTE_STALE_MS) return 'stale'
  return 'fresh'
}

/** Cotización utilizable (reciente o última conocida dentro del plazo), o null. */
export function usableQuote(quotes: Quotes, code: string, now: number): Quote | null {
  const q = quotes[code.toUpperCase()]
  const s = quoteState(q, now)
  return s === 'fresh' || s === 'stale' ? q! : null
}

export type Holding = { code: string; bal: number }

export type MxnTotal =
  /** No hay saldo: el $0 es real. */
  | { kind: 'empty' }
  /** Sin el precio de un activo principal, o sin ningún precio: mostrar saldos en su unidad. */
  | { kind: 'unpriced' }
  /**
   * Total en MXN de lo que sí tiene precio. `missing` son saldos que no entran por
   * falta de cotización; `staleSince` es la hora de la cotización más vieja usada,
   * si alguna ya no es reciente.
   */
  | { kind: 'total'; mxn: number; missing: Holding[]; staleSince: number | null }

/**
 * Suma en MXN. `core` son los activos sin los cuales el total no es confiable
 * (USDC y XLM en SEYF): si falta uno, no se da un total.
 */
export function totalInMxn(holdings: Holding[], quotes: Quotes, now: number, core: ReadonlySet<string>): MxnTotal {
  const withBalance = holdings.filter((h) => h.bal > 0)
  if (withBalance.length === 0) return { kind: 'empty' }

  let mxn = 0
  let priced = 0
  let staleSince: number | null = null
  const missing = new Map<string, number>()
  for (const h of withBalance) {
    const code = h.code.toUpperCase()
    const q = usableQuote(quotes, code, now)
    if (!q) {
      if (core.has(code)) return { kind: 'unpriced' }
      missing.set(code, (missing.get(code) ?? 0) + h.bal)
      continue
    }
    priced++
    mxn += h.bal * q.price
    if (quoteState(q, now) === 'stale') staleSince = staleSince == null ? q.seenAt : Math.min(staleSince, q.seenAt)
  }
  if (priced === 0) return { kind: 'unpriced' }
  return { kind: 'total', mxn, missing: [...missing].map(([code, bal]) => ({ code, bal })), staleSince }
}

/** "hace 3 min" para la etiqueta de la última cotización. */
export function quoteAgeLabel(seenAt: number, now: number): string {
  const min = Math.max(1, Math.round((now - seenAt) / 60_000))
  return `hace ${min} min`
}
