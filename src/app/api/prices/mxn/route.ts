import { NextResponse } from 'next/server'
import { resolveEtherfuseRampContext } from '@/lib/seyf/etherfuse-ramp-context'
import { fetchDashboardCetesSaldo } from '@/lib/seyf/dashboard-cetes-saldo'
import { priceInMxn as reflectorPriceInMxn } from '@/lib/stellar/reflector'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * GET /api/prices/mxn?codes=XLM,USDC,CETES&wallet={publicKey}
 * Devuelve el precio real en MXN por unidad de cada activo:
 *  - MXN/MXNB → 1
 *  - CETES → quote offramp real de Etherfuse (CETES→MXN)
 *  - resto → Reflector (oráculo on-chain)
 * Precios ausentes (sin feed/quote) se omiten del mapa.
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const codes = (url.searchParams.get('codes') ?? '')
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
    const wallet = url.searchParams.get('wallet') ?? undefined

    const prices: Record<string, number> = {}
    const sources: Record<string, 'reflector' | 'etherfuse'> = {}

    await Promise.all(
      codes.map(async (code) => {
        if (code === 'MXN' || code === 'MXNB') {
          prices[code] = 1
          return
        }
        if (code === 'CETES') return // se resuelve abajo con Etherfuse

        const onchain = await reflectorPriceInMxn(code).catch(() => null)
        if (onchain != null) {
          prices[code] = onchain
          sources[code] = 'reflector'
        }
      }),
    )

    // CETES: precio real vía quote offramp de Etherfuse (requiere contexto de wallet).
    if (codes.includes('CETES') && wallet) {
      try {
        const ctx = await resolveEtherfuseRampContext({ walletPublicKeyHint: wallet })
        const saldo = await fetchDashboardCetesSaldo(ctx)
        if (saldo.kind === 'ok') {
          prices['CETES'] = saldo.mxnPerCetes
          sources['CETES'] = 'etherfuse'
        }
      } catch {
        // sin precio CETES → se omite
      }
    }

    return NextResponse.json(
      { prices, sources, at: Date.now() },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'error' }, { status: 502 })
  }
}
