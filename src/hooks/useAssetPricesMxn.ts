'use client'

import { useCallback, useEffect, useState } from 'react'
import { mergeQuotes, quoteState, totalInMxn, usableQuote, type Holding, type Quotes } from '@/lib/prices/mxn-quotes'

/**
 * Precios reales en MXN por unidad de cada activo (vía /api/prices/mxn: Reflector, y
 * Etherfuse para CETES). Refresca cada 60 s.
 *
 * Si una respuesta no trae un precio, se sigue usando el último durante
 * QUOTE_MAX_AGE_MS y se marca como tal (`staleSince`); después deja de contar y
 * el activo queda sin cotización. `valueOf(code, bal)` devuelve 0 sin precio.
 */
export function useAssetPricesMxn(codes: string[], wallet?: string | null) {
  const [quotes, setQuotes] = useState<Quotes>({})
  // Hora de la última consulta terminada: vuelve a pintar cada minuto aunque no
  // lleguen precios, para que una cotización vieja venza a tiempo.
  const [checkedAt, setCheckedAt] = useState(() => Date.now())
  // Clave cuya primera respuesta ya llegó (con o sin éxito): permite esperar a los precios sin colgarse.
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  // Clave estable para no re-fetch en cada render por identidad del array.
  const key = codes.map((c) => c.toUpperCase()).sort().join(',')

  const refresh = useCallback(async () => {
    if (!key) return
    try {
      const qs = new URLSearchParams({ codes: key })
      if (wallet) qs.set('wallet', wallet)
      const r = await fetch(`/api/prices/mxn?${qs.toString()}`)
      const d = (await r.json().catch(() => ({}))) as { prices?: Record<string, number> }
      const now = Date.now()
      setQuotes((prev) => mergeQuotes(prev, d.prices, now))
    } catch {
      // sin respuesta: las cotizaciones guardadas siguen envejeciendo
    }
    setCheckedAt(Date.now())
    setLoadedKey(key)
  }, [key, wallet])

  useEffect(() => {
    // refresh() es async: el setState ocurre tras el await, no síncrono.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
  }, [refresh])

  useEffect(() => {
    const id = setInterval(() => void refresh(), 60_000)
    return () => clearInterval(id)
  }, [refresh])

  const valueOf = useCallback(
    (code: string, bal: number): number => {
      const q = usableQuote(quotes, code, checkedAt)
      return q ? bal * q.price : 0
    },
    [quotes, checkedAt],
  )

  /** Hay cotización utilizable para el activo (sin ella, `valueOf` devuelve 0). */
  const hasPrice = useCallback((code: string) => usableQuote(quotes, code, checkedAt) != null, [quotes, checkedAt])

  /** Hora de la última cotización si ya no es reciente pero aún se usa; si no, null. */
  const staleSince = useCallback(
    (code: string): number | null => {
      const q = quotes[code.toUpperCase()]
      return quoteState(q, checkedAt) === 'stale' ? q.seenAt : null
    },
    [quotes, checkedAt],
  )

  /** Total en MXN que distingue saldo cero, activos sin cotización y cotizaciones viejas. */
  const totalOf = useCallback(
    (holdings: Holding[], core: ReadonlySet<string>) => totalInMxn(holdings, quotes, checkedAt, core),
    [quotes, checkedAt],
  )

  /** Ya respondió el primer fetch para el conjunto actual de activos. */
  const loaded = !key || loadedKey === key

  return { valueOf, hasPrice, staleSince, totalOf, checkedAt, loaded, refresh }
}
